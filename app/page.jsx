import Link from 'next/link';
import { MessageSquare, BarChart3, Clock, CheckCircle, ChevronRight, Zap } from 'lucide-react';

export const metadata = {
    title: 'ADVFLOW — Captação de clientes no WhatsApp',
    description: 'Seu escritório recebe, qualifica e organiza leads do WhatsApp automaticamente.',
};

const STEPS = [
    {
        n: '01',
        title: 'Cliente envia mensagem',
        body: 'O cliente manda uma mensagem no WhatsApp do seu escritório. Resposta imediata, qualquer hora do dia.',
    },
    {
        n: '02',
        title: 'Coleta o briefing completo',
        body: 'Nome, escritório, especialidade e diferencial são coletados em uma conversa natural, sem formulário.',
    },
    {
        n: '03',
        title: 'Aparece pronto no seu painel',
        body: 'Os dados chegam organizados com status e histórico. Você abre o painel e vê o cliente pronto pra contato.',
    },
];

const FEATURES = [
    {
        Icon: Clock,
        title: 'Sem horário de atendimento',
        body: 'Leads captados às 23h aparecem no painel quando você chegar. Nenhum cliente perdido por falta de resposta.',
    },
    {
        Icon: MessageSquare,
        title: 'Conversa natural',
        body: 'O atendimento não parece formulário. O cliente responde no próprio ritmo, sem campos obrigatórios ou links estranhos.',
    },
    {
        Icon: BarChart3,
        title: 'Pipeline sempre atualizado',
        body: 'Visualize em aberto, em andamento e concluídos. Saiba exatamente em que ponto está cada cliente.',
    },
    {
        Icon: CheckCircle,
        title: 'Briefing estruturado',
        body: 'Cada lead chega com nome do advogado, escritório, especialidades e diferencial já preenchidos.',
    },
];

export default function Landing() {
    return (
        <div className="min-h-screen bg-white font-sans text-slate-900">

            {/* Nav */}
            <nav className="fixed top-0 inset-x-0 z-50 bg-white/90 backdrop-blur border-b border-slate-100">
                <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-xl">
                        <Zap className="text-amber-500 fill-amber-500" size={22} />
                        <span className="text-[#0a0f1e]">ADV<span className="text-amber-500">FLOW</span></span>
                    </div>
                    <Link href="/login"
                        className="text-sm font-semibold text-slate-600 hover:text-slate-900 transition">
                        Entrar
                    </Link>
                </div>
            </nav>

            {/* Hero */}
            <section className="bg-[#0a0f1e] pt-32 pb-24 px-6 text-white text-center">
                <div className="max-w-3xl mx-auto">
                    <span className="inline-block text-xs font-bold tracking-widest uppercase text-amber-400 mb-6 px-4 py-1.5 rounded-full border border-amber-400/30 bg-amber-400/5">
                        Para escritórios de advocacia
                    </span>
                    <h1 className="text-4xl md:text-5xl font-extrabold leading-tight mb-6 tracking-tight">
                        Feche mais clientes<br />
                        <span className="text-amber-400">enquanto você dorme</span>
                    </h1>
                    <p className="text-lg text-slate-300 max-w-xl mx-auto mb-10 leading-relaxed">
                        Seu escritório capta, qualifica e organiza leads do WhatsApp automaticamente.
                        Briefing completo antes do primeiro contato humano.
                    </p>
                    <Link href="/login"
                        className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-[#0a0f1e] font-bold px-8 py-4 rounded-2xl text-base transition shadow-lg shadow-amber-500/20">
                        Começar agora <ChevronRight size={18} />
                    </Link>
                    <p className="text-xs text-slate-500 mt-4">Gratuito · Sem cartão de crédito</p>
                </div>

                {/* Dashboard preview */}
                <div className="max-w-4xl mx-auto mt-16 rounded-2xl overflow-hidden border border-white/10 shadow-2xl shadow-black/40">
                    <div className="bg-slate-800/60 px-4 py-2.5 flex items-center gap-2 border-b border-white/5">
                        <span className="w-3 h-3 rounded-full bg-red-500/70" />
                        <span className="w-3 h-3 rounded-full bg-amber-500/70" />
                        <span className="w-3 h-3 rounded-full bg-green-500/70" />
                        <span className="ml-3 text-xs text-slate-500 font-mono">advflow.app/dashboard</span>
                    </div>
                    <div className="bg-[#0d1424] p-6 text-left">
                        <div className="flex gap-4 mb-5">
                            {[['TOTAL DE LEADS', '12', 'text-white'], ['EM ABERTO', '5', 'text-amber-400'], ['CONCLUÍDOS', '7', 'text-green-400']].map(([label, val, color]) => (
                                <div key={label} className="flex-1 bg-white/5 rounded-xl p-4 border border-white/5">
                                    <div className="text-[10px] font-bold text-slate-500 uppercase mb-1">{label}</div>
                                    <div className={`text-2xl font-bold ${color}`}>{val}</div>
                                </div>
                            ))}
                        </div>
                        <div className="bg-white/5 rounded-xl border border-white/5 overflow-hidden">
                            {[
                                ['Dr. Rafael Costa', 'Direito Trabalhista', 'Briefing Concluído', 'green'],
                                ['Dra. Ana Lima', 'Direito de Família', 'Em Aberto', 'amber'],
                                ['Dr. Bruno Melo', 'Direito Empresarial', 'Em Aberto', 'amber'],
                            ].map(([nome, area, status, color]) => (
                                <div key={nome} className="flex items-center justify-between px-5 py-3.5 border-b border-white/5 last:border-0">
                                    <div>
                                        <div className="text-sm font-semibold text-white">{nome}</div>
                                        <div className="text-xs text-slate-500">{area}</div>
                                    </div>
                                    <span className={`text-[10px] font-bold uppercase px-3 py-1 rounded-full ${color === 'green' ? 'bg-green-500/10 text-green-400' : 'bg-amber-500/10 text-amber-400'}`}>
                                        {status}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            {/* Como funciona */}
            <section className="py-24 px-6 bg-white">
                <div className="max-w-5xl mx-auto">
                    <div className="text-center mb-16">
                        <p className="text-xs font-bold tracking-widest uppercase text-amber-500 mb-3">Como funciona</p>
                        <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight">Três passos, zero trabalho manual</h2>
                    </div>
                    <div className="grid md:grid-cols-3 gap-8">
                        {STEPS.map(({ n, title, body }) => (
                            <div key={n} className="relative">
                                <div className="text-6xl font-black text-slate-100 mb-4 leading-none select-none">{n}</div>
                                <h3 className="text-lg font-bold mb-2">{title}</h3>
                                <p className="text-slate-500 text-sm leading-relaxed">{body}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Features */}
            <section className="py-24 px-6 bg-slate-50">
                <div className="max-w-5xl mx-auto">
                    <div className="text-center mb-16">
                        <p className="text-xs font-bold tracking-widest uppercase text-amber-500 mb-3">Funcionalidades</p>
                        <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight">Tudo que seu escritório precisa</h2>
                    </div>
                    <div className="grid md:grid-cols-2 gap-6">
                        {FEATURES.map(({ Icon, title, body }) => (
                            <div key={title} className="bg-white rounded-2xl p-7 border border-slate-100 shadow-sm flex gap-5">
                                <div className="shrink-0 w-11 h-11 rounded-xl bg-amber-50 flex items-center justify-center">
                                    <Icon size={20} className="text-amber-500" />
                                </div>
                                <div>
                                    <h3 className="font-bold mb-1">{title}</h3>
                                    <p className="text-slate-500 text-sm leading-relaxed">{body}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* CTA final */}
            <section className="py-24 px-6 bg-[#0a0f1e] text-white text-center">
                <div className="max-w-2xl mx-auto">
                    <h2 className="text-3xl md:text-4xl font-extrabold mb-4 tracking-tight">
                        Pronto para começar?
                    </h2>
                    <p className="text-slate-400 mb-10">
                        Configure em menos de 5 minutos e receba o primeiro lead hoje.
                    </p>
                    <Link href="/login"
                        className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-[#0a0f1e] font-bold px-10 py-4 rounded-2xl text-base transition shadow-lg shadow-amber-500/20">
                        Criar conta grátis <ChevronRight size={18} />
                    </Link>
                </div>
            </section>

            {/* Footer */}
            <footer className="bg-[#0a0f1e] border-t border-white/5 py-8 px-6">
                <div className="max-w-6xl mx-auto flex items-center justify-between">
                    <div className="flex items-center gap-2 font-bold text-white">
                        <Zap className="text-amber-500 fill-amber-500" size={18} />
                        <span>ADV<span className="text-amber-500">FLOW</span></span>
                    </div>
                    <p className="text-xs text-slate-600">© {new Date().getFullYear()} ADVFLOW</p>
                </div>
            </footer>

        </div>
    );
}
