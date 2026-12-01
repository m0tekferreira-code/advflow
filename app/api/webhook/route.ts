import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Service role: bypassa RLS — nunca exposta no browser
const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
);

// ── Tipos ─────────────────────────────────────────────────────────────────────

type Turn = { role: 'user' | 'model'; parts: { text: string }[] };

type LeadData = {
    nome_advogado:   string;
    nome_escritorio: string;
    especialidades:  string;
    diferencial:     string;
};

type AIResult = { text: string; leadData: LeadData | null };

// ── Definição da função (tool) compartilhada ──────────────────────────────────

const TOOL_NAME = 'registrar_lead';

const TOOL_PARAMS = {
    type: 'object',
    properties: {
        nome_advogado:   { type: 'string', description: 'Nome completo do advogado' },
        nome_escritorio: { type: 'string', description: 'Nome do escritório de advocacia' },
        especialidades:  { type: 'string', description: 'Áreas de atuação separadas por vírgula' },
        diferencial:     { type: 'string', description: 'Principal diferencial do escritório' },
    },
    required: ['nome_advogado', 'nome_escritorio', 'especialidades', 'diferencial'],
};

const TOOL_DESCRIPTION = 'Registra os dados completos do lead após confirmar todas as informações com o advogado.';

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

// ── Gemini: function calling nativo ──────────────────────────────────────────

async function callGemini(
    systemPrompt: string,
    history: Turn[],
    userMessage: string,
    apiKey: string,
    model: string,
): Promise<AIResult> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const res = await fetchWithRetry(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            system_instruction: { parts: [{ text: systemPrompt }] },
            contents: [...history, { role: 'user', parts: [{ text: userMessage }] }],
            tools: [{
                function_declarations: [{
                    name: TOOL_NAME,
                    description: TOOL_DESCRIPTION,
                    parameters: TOOL_PARAMS,
                }],
            }],
            tool_config: { function_calling_config: { mode: 'AUTO' } },
        }),
    });

    const parts: any[] = res.candidates?.[0]?.content?.parts ?? [];
    const funcPart = parts.find((p: any) => p.functionCall?.name === TOOL_NAME);
    const textPart = parts.find((p: any) => p.text);

    return {
        text:     textPart?.text ?? '',
        leadData: funcPart?.functionCall?.args ?? null,
    };
}

// ── Groq: tool calling compatível com OpenAI ─────────────────────────────────

async function callGroq(
    systemPrompt: string,
    history: Turn[],
    userMessage: string,
    apiKey: string,
    model: string,
): Promise<AIResult> {
    const messages = [
        { role: 'system', content: systemPrompt },
        ...history.map(m => ({
            role: m.role === 'model' ? 'assistant' : m.role,
            content: m.parts[0].text,
        })),
        { role: 'user', content: userMessage },
    ];

    const res = await fetchWithRetry('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
            model,
            messages,
            temperature: 0.7,
            tools: [{
                type: 'function',
                function: {
                    name: TOOL_NAME,
                    description: TOOL_DESCRIPTION,
                    parameters: TOOL_PARAMS,
                },
            }],
            tool_choice: 'auto',
        }),
    });

    const msg = res.choices?.[0]?.message;
    const toolCall = msg?.tool_calls?.find((t: any) => t.function?.name === TOOL_NAME);

    let leadData: LeadData | null = null;
    if (toolCall) {
        try { leadData = JSON.parse(toolCall.function.arguments); } catch {}
    }

    return { text: msg?.content ?? '', leadData };
}

// ── Webhook ───────────────────────────────────────────────────────────────────

const SYSTEM_PROMPT = `Você é um assistente de vendas da ADV Digital.
Seu objetivo é coletar dados para criar um site jurídico em 48h.
Colete os seguintes dados, um por vez:
1. Nome do Advogado
2. Nome do Escritório
3. Especialidades (áreas de atuação)
4. Principal Diferencial

Seja formal, mas prestativo. Pergunte uma coisa por vez e confirme cada resposta antes de avançar.
Quando tiver todos os 4 dados confirmados pelo advogado, chame a função registrar_lead.`;

export async function POST(req: Request) {
    try {
        // 1. Autenticar pelo header x-webhook-token (não expõe o token em logs de URL)
        const token = req.headers.get('x-webhook-token');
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

        // 4. Histórico — pega as 40 mensagens MAIS RECENTES, depois inverte para ordem cronológica
        const { data: historyRaw } = await supabase
            .from('mensagens')
            .select('role, content')
            .eq('user_id', userId)
            .eq('whatsapp_id', whatsappId)
            .order('created_at', { ascending: false })
            .limit(40);

        const formattedHistory: Turn[] = (historyRaw ?? [])
            .reverse()
            .map(m => ({
                role: m.role as 'user' | 'model',
                parts: [{ text: m.content }],
            }));

        // 5. Chamar a IA com function calling
        let result: AIResult;

        if (config.ai_provider === 'groq') {
            result = await callGroq(
                SYSTEM_PROMPT, formattedHistory, userMessage,
                config.groq_api_key ?? '',
                config.groq_model ?? 'llama-3.3-70b-versatile',
            );
        } else {
            result = await callGemini(
                SYSTEM_PROMPT, formattedHistory, userMessage,
                config.gemini_api_key ?? '',
                config.gemini_model ?? 'gemini-2.5-flash',
            );
        }

        const { text, leadData } = result;
        let responseText = text || 'Desculpe, não entendi. Pode repetir?';

        // 6. Salvar histórico (texto do modelo, sem os metadados da tool call)
        await supabase.from('mensagens').insert([
            { user_id: userId, whatsapp_id: whatsappId, role: 'user',  content: userMessage },
            { user_id: userId, whatsapp_id: whatsappId, role: 'model', content: responseText },
        ]);

        // 7. Processar resultado do function calling
        if (leadData) {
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
                { onConflict: 'user_id,whatsapp_id' },
            );
            if (!responseText) {
                responseText = 'Obrigado! Recebi todos os seus dados. Nossa equipe entrará em contato em breve.';
            }
        } else {
            await supabase.from('leads').upsert(
                {
                    user_id: userId,
                    whatsapp_id: whatsappId,
                    status: 'Em Aberto',
                    updated_at: new Date().toISOString(),
                },
                { onConflict: 'user_id,whatsapp_id', ignoreDuplicates: true },
            );
        }

        // 8. Enviar resposta via Evolution API
        await fetch(`${config.evolution_api_url}/message/sendText/${config.evolution_instance}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', apikey: config.evolution_api_key ?? '' },
            body: JSON.stringify({ number: whatsappId, text: responseText }),
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Erro no Webhook:', error);
        return NextResponse.json({ error: 'Internal Error' }, { status: 500 });
    }
}
