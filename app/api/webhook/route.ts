import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Service role: bypassa RLS — nunca exposta no browser
const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// ── Helpers ───────────────────────────────────────────────────────────────────

async function fetchWithRetry(url: string, options: RequestInit, retries = 5, backoff = 1000): Promise<any> {
    try {
        const res = await fetch(url, options);
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
        return await res.json();
    } catch (err) {
        if (retries <= 0) throw err;
        await new Promise(r => setTimeout(r, backoff));
        return fetchWithRetry(url, options, retries - 1, backoff * 2);
    }
}

type Turn = { role: 'user' | 'model'; parts: { text: string }[] };

async function callGemini(systemPrompt: string, history: Turn[], userMessage: string, apiKey: string, model: string): Promise<string> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const res = await fetchWithRetry(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            system_instruction: { parts: [{ text: systemPrompt }] },
            contents: [...history, { role: 'user', parts: [{ text: userMessage }] }],
        }),
    });
    return res.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
}

async function callGroq(systemPrompt: string, history: Turn[], userMessage: string, apiKey: string, model: string): Promise<string> {
    const messages = [
        { role: 'system', content: systemPrompt },
        ...history.map(m => ({ role: m.role === 'model' ? 'assistant' : m.role, content: m.parts[0].text })),
        { role: 'user', content: userMessage },
    ];
    const res = await fetchWithRetry('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ model, messages, temperature: 0.7 }),
    });
    return res.choices?.[0]?.message?.content ?? '';
}

// ── Webhook ───────────────────────────────────────────────────────────────────

export async function POST(req: Request) {
    try {
        // 1. Autenticar pelo token único do usuário
        const { searchParams } = new URL(req.url);
        const token = searchParams.get('token');
        if (!token) return NextResponse.json({ error: 'Token obrigatório' }, { status: 401 });

        // 2. Buscar configuração do usuário pelo token (service role ignora RLS)
        const { data: config, error: cfgErr } = await supabase
            .from('configuracoes')
            .select('*')
            .eq('webhook_token', token)
            .single();

        if (cfgErr || !config) return NextResponse.json({ error: 'Token inválido' }, { status: 401 });

        const userId: string = config.user_id;

        // 3. Filtrar eventos
        const body = await req.json();
        if (body.event !== 'messages.upsert') return NextResponse.json({ ok: true });
        const messageData = body.data?.messages?.[0];
        if (!messageData || messageData.key.fromMe) return NextResponse.json({ ok: true });

        const whatsappId: string = messageData.key.remoteJid;
        const userMessage: string | undefined =
            messageData.message?.conversation ??
            messageData.message?.extendedTextMessage?.text;
        if (!userMessage) return NextResponse.json({ ok: true });

        // 4. Histórico da conversa (escopo por user_id + whatsapp_id)
        const { data: history } = await supabase
            .from('mensagens')
            .select('role, content')
            .eq('user_id', userId)
            .eq('whatsapp_id', whatsappId)
            .order('created_at', { ascending: true })
            .limit(40);

        const formattedHistory: Turn[] = (history ?? []).map(m => ({
            role: m.role as 'user' | 'model',
            parts: [{ text: m.content }],
        }));

        // 5. Chamar a IA
        const systemPrompt = `Você é um assistente de vendas da ADV Digital.
Seu objetivo é coletar dados para criar um site jurídico em 48h.
Colete os seguintes dados, um por vez:
1. Nome do Advogado
2. Nome do Escritório
3. Especialidades (áreas de atuação)
4. Principal Diferencial

Seja formal, mas prestativo. Pergunte uma coisa por vez e confirme cada resposta antes de avançar.

IMPORTANTE: Quando o usuário fornecer todos os 4 dados acima, encerre a conversa com exatamente este formato — sem markdown, sem backticks, sem texto antes do [FINALIZADO]:

[FINALIZADO]
{"nome_advogado":"Nome completo","nome_escritorio":"Nome do escritório","especialidades":"Áreas separadas por vírgula","diferencial":"Texto do diferencial"}`;

        let aiText: string;

        if (config.ai_provider === 'groq') {
            aiText = await callGroq(
                systemPrompt, formattedHistory, userMessage,
                config.groq_api_key ?? '',
                config.groq_model ?? 'llama-3.3-70b-versatile'
            );
        } else {
            aiText = await callGemini(
                systemPrompt, formattedHistory, userMessage,
                config.gemini_api_key ?? '',
                config.gemini_model ?? 'gemini-2.5-flash'
            );
        }

        if (!aiText) aiText = 'Desculpe, não entendi. Pode repetir?';

        // 6. Salvar histórico (com user_id)
        await supabase.from('mensagens').insert([
            { user_id: userId, whatsapp_id: whatsappId, role: 'user',  content: userMessage },
            { user_id: userId, whatsapp_id: whatsappId, role: 'model', content: aiText },
        ]);

        let responseText = aiText;

        // 7. Extração de lead
        if (aiText.includes('[FINALIZADO]')) {
            try {
                const jsonMatch = aiText.match(/\[FINALIZADO\]\s*(\{[\s\S]*?\})/);
                if (jsonMatch?.[1]) {
                    const leadData = JSON.parse(jsonMatch[1]);
                    await supabase.from('leads').upsert(
                        {
                            user_id: userId,
                            whatsapp_id: whatsappId,
                            status: 'Briefing Concluído',
                            nome_advogado:   leadData.nome_advogado   ?? null,
                            nome_escritorio: leadData.nome_escritorio ?? null,
                            especialidades:  leadData.especialidades  ?? null,
                            diferencial:     leadData.diferencial     ?? null,
                            updated_at: new Date().toISOString(),
                        },
                        { onConflict: 'user_id,whatsapp_id' }
                    );
                    responseText = aiText.replace(jsonMatch[0], '').trim();
                    if (!responseText) responseText = 'Obrigado! Recebi todos os seus dados. Nossa equipe entrará em contato em breve.';
                }
            } catch (e) {
                console.error('Parse do JSON do lead falhou:', e);
            }
        } else {
            await supabase.from('leads').upsert(
                {
                    user_id: userId,
                    whatsapp_id: whatsappId,
                    status: 'Em Aberto',
                    updated_at: new Date().toISOString(),
                },
                { onConflict: 'user_id,whatsapp_id', ignoreDuplicates: true }
            );
        }

        // 8. Enviar resposta via Evolution API
        await fetch(`${config.evolution_api_url}/message/sendText/${config.evolution_instance}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', apikey: config.evolution_api_key ?? '' },
            body: JSON.stringify({ number: whatsappId, text: responseText || 'Recebido.' }),
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Erro no Webhook:', error);
        return NextResponse.json({ error: 'Internal Error' }, { status: 500 });
    }
}
