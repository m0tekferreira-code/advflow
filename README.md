# ADVFLOW

Agente de IA para escritórios de advocacia que capta e qualifica leads via WhatsApp automaticamente. O cliente manda uma mensagem, o agente coleta nome, escritório, especialidades e diferencial em conversa natural, e o briefing aparece organizado no painel — sem intervenção humana.

---

## Como funciona

```
Cliente (WhatsApp)
      │
      ▼ mensagem
Evolution API ──► POST /api/webhook
                        │
                        ├─ busca config por x-webhook-token
                        ├─ carrega histórico (últimas 40 mensagens)
                        │
                        ├─► Gemini 2.5 Flash  ┐  function calling nativo
                        │   ou Groq Llama 70B ┘  (tool: registrar_lead)
                        │
                        ├─ se tool chamada → salva lead no Supabase
                        ├─ salva turno no histórico
                        │
                        └─► Evolution API → resposta ao cliente
```

---

## Conceitos de IA utilizados

### Function Calling (Tool Use)
O agente não usa regex para extrair dados. Ele declara uma função `registrar_lead` para o modelo, com os parâmetros tipados (`nome_advogado`, `nome_escritorio`, `especialidades`, `diferencial`). Quando o modelo decide que coletou todos os dados confirmados, ele chama a função em vez de gerar texto — e o servidor captura os argumentos estruturados diretamente.

Isso é mais robusto que parsing de texto: o modelo só chama a função quando tem certeza, e os dados chegam no tipo correto sem risco de falhar num JSON malformado.

### Multi-provider: Gemini e Groq
O usuário escolhe o provedor no painel. Os dois suportam function calling, mas com schemas de API diferentes:

| | Gemini | Groq (OpenAI-compatible) |
|---|---|---|
| Declaração | `tools[].function_declarations` | `tools[].function.{name,parameters}` |
| Resposta | `parts[].functionCall.args` | `message.tool_calls[].function.arguments` |
| Config | `tool_config.function_calling_config` | `tool_choice: "auto"` |

### Memória por conversa (janela deslizante)
O histórico de cada conversa fica no Supabase. A cada turno, o webhook busca as **40 mensagens mais recentes** (ordem decrescente, depois invertida para o modelo), garantindo que a janela de contexto sempre contenha as trocas mais atuais — conversas longas não ficam presas nos primeiros 40 turnos.

### Multi-tenancy
Cada escritório tem um `webhook_token` único gerado automaticamente. O webhook autentica por esse token (header `x-webhook-token`) e todas as queries ao banco são escopadas pelo `user_id` correspondente. RLS (Row Level Security) no Supabase garante isolamento mesmo se a service role key for usada.

---

## Stack

| Camada | Tecnologia |
|---|---|
| Framework | Next.js 15 (App Router) |
| Auth | Supabase Auth + @supabase/ssr |
| Banco | Supabase (PostgreSQL) + RLS |
| IA — opção 1 | Google Gemini 2.5 Flash |
| IA — opção 2 | Groq Llama 3.3 70B Versatile |
| WhatsApp | Evolution API |
| Deploy | Vercel |

---

## Estrutura

```
app/
├── page.jsx                    # Landing page (pública)
├── login/page.jsx              # Login / cadastro (Supabase Auth)
├── dashboard/page.jsx          # Painel de leads + configurações
└── api/
    ├── webhook/route.ts        # Agente IA + function calling
    └── auth/callback/route.ts  # Callback OAuth do Supabase
lib/
├── supabase/client.js          # Browser client (@supabase/ssr)
└── supabase/server.js          # Server client (cookies)
middleware.ts                   # Proteção de rotas /dashboard
setup_database.sql              # Schema completo + RLS policies
```

---

## Banco de dados

```sql
-- Uma linha por usuário; webhook_token gerado automaticamente (gen_random_uuid())
configuracoes (user_id, webhook_token, ai_provider, gemini_api_key,
               gemini_model, groq_api_key, groq_model,
               evolution_api_url, evolution_api_key, evolution_instance)

-- Histórico de cada conversa, escopado por user_id
mensagens (user_id, whatsapp_id, role, content, created_at)

-- Leads captados, unicidade por (user_id, whatsapp_id)
leads (user_id, whatsapp_id, status, nome_advogado, nome_escritorio,
       especialidades, diferencial, created_at, updated_at)
```

RLS habilitado em todas as tabelas. O webhook usa a service role key (bypass de RLS) e filtra manualmente por `user_id`.

---

## Configuração

### 1. Supabase

No **SQL Editor** do Supabase, execute o arquivo `setup_database.sql`.

Em **Authentication → Settings**, desative "Confirm email" se quiser cadastro direto (recomendado para portfólio).

### 2. Variáveis de ambiente

```env
# Supabase — anon key (pública, usada no frontend)
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...

# Supabase — service role key (privada, usada apenas no webhook server-side)
SUPABASE_SERVICE_ROLE_KEY=eyJ...
```

> A `SUPABASE_SERVICE_ROLE_KEY` **nunca** deve ir para o browser. No Vercel, adicione-a como variável de ambiente sem o prefixo `NEXT_PUBLIC_`.

### 3. Configurações no painel

Após criar sua conta, acesse **Integrações** no dashboard e configure:

- **Provedor de IA**: Gemini (Google AI Studio) ou Groq (console.groq.com)
- **Evolution API**: URL do servidor, nome da instância, API key

### 4. Evolution API

No painel da Evolution API, configure o webhook da sua instância:

- **URL**: `https://seu-dominio.vercel.app/api/webhook`
- **Header**: `x-webhook-token: <token exibido no painel>`
- **Evento**: `messages.upsert`

O token fica no header (não na URL) para não aparecer em logs de acesso.

---

## Rodando localmente

```bash
npm install
cp .env.example .env   # preencha com suas credenciais
npm run dev            # → http://localhost:3000
```

---

## Deploy

Conecte o repositório na [Vercel](https://vercel.com) e adicione as três variáveis de ambiente. O deploy é automático a cada push na branch `main`.
