'use client';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Settings, Database, LayoutDashboard, MessageSquare, Zap, RefreshCw, Save, Bot, LogOut, Copy, Check } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

const GEMINI_MODELS = [
    { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash — recomendado' },
    { value: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash — estável' },
    { value: 'gemini-2.5-pro',   label: 'Gemini 2.5 Pro — máxima qualidade' },
];
const GROQ_MODELS = [
    { value: 'llama-3.3-70b-versatile', label: 'Llama 3.3 70B — recomendado' },
    { value: 'llama-3.1-8b-instant',    label: 'Llama 3.1 8B — mais rápido' },
    { value: 'gemma2-9b-it',            label: 'Gemma 2 9B — alternativo' },
];

const inputCls  = 'w-full bg-slate-800 border-none rounded-xl px-4 py-4 text-white focus:ring-2 focus:ring-amber-500 transition outline-none text-sm';
const labelCls  = 'block text-[10px] font-bold text-slate-500 uppercase mb-2 tracking-widest';
const selectCls = `${inputCls} appearance-none cursor-pointer`;

export default function Dashboard() {
    const router   = useRouter();
    const supabase = createClient();

    const [user, setUser]         = useState(null);
    const [activeTab, setActiveTab] = useState('dashboard');
    const [loading, setLoading]   = useState(false);
    const [leads, setLeads]       = useState([]);
    const [saveStatus, setSaveStatus] = useState('');
    const [copied, setCopied]     = useState(false);
    const [config, setConfig] = useState({
        ai_provider: 'gemini', gemini_api_key: '', gemini_model: 'gemini-2.5-flash',
        groq_api_key: '', groq_model: 'llama-3.3-70b-versatile',
        evolution_api_url: '', evolution_api_key: '', evolution_instance: '',
        webhook_token: '',
    });

    // Verificar sessão
    useEffect(() => {
        supabase.auth.getUser().then(({ data: { user } }) => {
            if (!user) { router.push('/login'); return; }
            setUser(user);
        });
    }, []);

    const fetchLeads = useCallback(async () => {
        const { data } = await supabase.from('leads').select('*').order('created_at', { ascending: false });
        if (data) setLeads(data);
    }, []);

    const fetchConfig = useCallback(async () => {
        const { data } = await supabase.from('configuracoes').select('*').single();
        if (data) setConfig(prev => ({ ...prev, ...Object.fromEntries(Object.entries(data).filter(([, v]) => v !== null)) }));
    }, []);

    useEffect(() => {
        if (user) { fetchLeads(); fetchConfig(); }
    }, [user]);

    const handleSaveConfig = async (e) => {
        e.preventDefault();
        setLoading(true);
        setSaveStatus('Salvando...');
        try {
            const { data: { user } } = await supabase.auth.getUser();
            // onConflict='user_id': cada usuário tem exatamente uma linha de config
            const { error } = await supabase
                .from('configuracoes')
                .upsert({ user_id: user.id, ...config }, { onConflict: 'user_id' });
            if (error) throw error;
            setSaveStatus('Salvo!');
            setTimeout(() => setSaveStatus(''), 3000);
        } catch (err) {
            console.error(err);
            setSaveStatus('Erro ao salvar.');
        } finally {
            setLoading(false);
        }
    };

    const handleLogout = async () => {
        await supabase.auth.signOut();
        router.push('/');
    };

    const webhookUrl = typeof window !== 'undefined' ? `${window.location.origin}/api/webhook` : '';

    const copyWebhookUrl = () => {
        navigator.clipboard.writeText(webhookUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const [copiedToken, setCopiedToken] = useState(false);
    const copyToken = () => {
        navigator.clipboard.writeText(config.webhook_token);
        setCopiedToken(true);
        setTimeout(() => setCopiedToken(false), 2000);
    };

    const set = (field) => (e) => setConfig(c => ({ ...c, [field]: e.target.value }));
    const formatDate = (d) => d ? new Date(d).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '-';

    return (
        <div className="min-h-screen bg-slate-50 flex font-sans text-slate-900">

            {/* Sidebar */}
            <aside className="w-64 bg-[#0a0f1e] text-white flex flex-col p-6 shadow-xl shrink-0">
                <div className="text-2xl font-bold mb-10 flex items-center gap-2">
                    <Zap className="text-amber-500 fill-amber-500" />
                    <span>ADV<span className="text-amber-500">FLOW</span></span>
                </div>
                <nav className="space-y-1 flex-1">
                    {[{ id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard }, { id: 'integrations', label: 'Integrações', Icon: Settings }].map(({ id, label, Icon }) => (
                        <button key={id} onClick={() => setActiveTab(id)}
                            className={`w-full flex items-center gap-3 p-3 rounded-xl transition ${activeTab === id ? 'bg-amber-500 text-white' : 'text-slate-400 hover:bg-slate-800'}`}>
                            <Icon size={20} /> {label}
                        </button>
                    ))}
                </nav>
                <div className="space-y-3">
                    <div className="p-4 bg-slate-800/40 rounded-2xl border border-slate-700/50">
                        <div className="flex items-center gap-2 text-[10px] font-bold text-amber-500 uppercase mb-1">
                            <Database size={10} /> Supabase
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">{user?.email}</div>
                    </div>
                    <button onClick={handleLogout}
                        className="w-full flex items-center gap-2 text-slate-500 hover:text-red-400 text-xs p-2 rounded-xl hover:bg-slate-800 transition">
                        <LogOut size={14} /> Sair
                    </button>
                </div>
            </aside>

            {/* Main */}
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className="h-20 bg-white border-b border-slate-200 flex items-center justify-between px-10 shrink-0">
                    <h1 className="text-lg font-bold text-slate-800 uppercase tracking-widest">
                        {activeTab === 'dashboard' ? 'Fila de Produção' : 'Painel de Controle'}
                    </h1>
                    <div className="flex items-center gap-4">
                        <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                        <span className="text-xs font-bold text-slate-500">Sistema Online</span>
                    </div>
                </header>

                <main className="p-10 overflow-y-auto flex-1">

                    {/* Dashboard */}
                    {activeTab === 'dashboard' && (
                        <div className="space-y-8">
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                {[
                                    { label: 'Total de Leads', value: leads.length, color: 'text-slate-900' },
                                    { label: 'Em Aberto', value: leads.filter(l => l.status === 'Em Aberto').length, color: 'text-amber-600' },
                                    { label: 'Briefings Concluídos', value: leads.filter(l => l.status === 'Briefing Concluído').length, color: 'text-green-600' },
                                ].map(({ label, value, color }) => (
                                    <div key={label} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                                        <div className="text-slate-400 text-xs font-bold uppercase mb-1">{label}</div>
                                        <div className={`text-3xl font-bold ${color}`}>{value}</div>
                                    </div>
                                ))}
                            </div>
                            <div className="flex justify-end">
                                <button onClick={fetchLeads} className="flex items-center gap-2 text-sm text-slate-500 hover:text-amber-500 transition">
                                    <RefreshCw size={14} /> Atualizar
                                </button>
                            </div>
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                                {leads.length === 0 ? (
                                    <div className="p-10 text-center text-slate-400">Nenhum lead ainda. Configure seu webhook e conecte o WhatsApp.</div>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left">
                                            <thead className="bg-slate-50 text-slate-400 text-[10px] uppercase font-bold border-b border-slate-100">
                                                <tr>{['Advogado', 'Status', 'Data', 'Especialidades'].map(h => <th key={h} className="px-8 py-4">{h}</th>)}</tr>
                                            </thead>
                                            <tbody className="divide-y divide-slate-100">
                                                {leads.map(l => (
                                                    <tr key={l.id} className="hover:bg-slate-50/50 transition">
                                                        <td className="px-8 py-5">
                                                            <div className="font-bold">{l.nome_advogado || 'Em Prospecção'}</div>
                                                            <div className="text-xs text-slate-400">{l.nome_escritorio || l.whatsapp_id}</div>
                                                        </td>
                                                        <td className="px-8 py-5">
                                                            <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase ${l.status === 'Briefing Concluído' ? 'bg-green-50 text-green-700' : 'bg-amber-50 text-amber-700'}`}>
                                                                {l.status}
                                                            </span>
                                                        </td>
                                                        <td className="px-8 py-5 text-slate-400 text-xs">{formatDate(l.created_at)}</td>
                                                        <td className="px-8 py-5 text-xs text-slate-500 max-w-xs truncate">{l.especialidades || '-'}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Integrações */}
                    {activeTab === 'integrations' && (
                        <form onSubmit={handleSaveConfig} className="max-w-3xl mx-auto space-y-6">
                            <div className="bg-slate-900 text-white p-8 rounded-3xl shadow-2xl space-y-8">

                                {/* URL do Webhook */}
                                {config.webhook_token && (
                                    <div>
                                        <h2 className="text-xl font-bold mb-2">Webhook</h2>
                                        <p className="text-slate-400 text-sm mb-4">Configure na Evolution API: URL abaixo + header <code className="text-amber-400 text-xs">x-webhook-token</code> com o token.</p>
                                        <div className="space-y-3">
                                            <div>
                                                <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">URL</div>
                                                <div className="flex items-center gap-2 bg-slate-800 rounded-xl px-4 py-3">
                                                    <code className="text-xs text-amber-400 flex-1 truncate">{webhookUrl}</code>
                                                    <button type="button" onClick={copyWebhookUrl} className="shrink-0 text-slate-400 hover:text-white transition">
                                                        {copied ? <Check size={16} className="text-green-400" /> : <Copy size={16} />}
                                                    </button>
                                                </div>
                                            </div>
                                            <div>
                                                <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Header: x-webhook-token</div>
                                                <div className="flex items-center gap-2 bg-slate-800 rounded-xl px-4 py-3">
                                                    <code className="text-xs text-slate-400 flex-1 truncate">{config.webhook_token}</code>
                                                    <button type="button" onClick={copyToken} className="shrink-0 text-slate-400 hover:text-white transition">
                                                        {copiedToken ? <Check size={16} className="text-green-400" /> : <Copy size={16} />}
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Provedor de IA */}
                                <div className={config.webhook_token ? 'pt-8 border-t border-slate-800' : ''}>
                                    <h2 className="text-xl font-bold mb-2 flex items-center gap-2">
                                        <Bot className="text-amber-500" size={20} /> Provedor de IA
                                    </h2>
                                    <div className="flex gap-3 mt-4 mb-5">
                                        {[{ id: 'gemini', label: 'Google Gemini' }, { id: 'groq', label: 'Groq' }].map(({ id, label }) => (
                                            <button key={id} type="button" onClick={() => setConfig(c => ({ ...c, ai_provider: id }))}
                                                className={`flex-1 py-3 rounded-xl font-bold text-sm transition ${config.ai_provider === id ? 'bg-amber-500 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}>
                                                {label}
                                            </button>
                                        ))}
                                    </div>
                                    {config.ai_provider === 'gemini' && (
                                        <div className="space-y-4">
                                            <div><label className={labelCls}>Gemini API Key</label><input type="password" value={config.gemini_api_key} onChange={set('gemini_api_key')} placeholder="AIza..." className={inputCls} /></div>
                                            <div><label className={labelCls}>Modelo</label><select value={config.gemini_model} onChange={set('gemini_model')} className={selectCls}>{GEMINI_MODELS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}</select></div>
                                        </div>
                                    )}
                                    {config.ai_provider === 'groq' && (
                                        <div className="space-y-4">
                                            <div><label className={labelCls}>Groq API Key</label><input type="password" value={config.groq_api_key} onChange={set('groq_api_key')} placeholder="gsk_..." className={inputCls} /></div>
                                            <div><label className={labelCls}>Modelo</label><select value={config.groq_model} onChange={set('groq_model')} className={selectCls}>{GROQ_MODELS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}</select></div>
                                        </div>
                                    )}
                                </div>

                                {/* Evolution API */}
                                <div className="pt-8 border-t border-slate-800">
                                    <h2 className="text-xl font-bold mb-2 flex items-center gap-2">
                                        <MessageSquare className="text-blue-500" size={20} /> Evolution API
                                    </h2>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-5">
                                        <div className="md:col-span-2"><label className={labelCls}>URL do Servidor</label><input type="text" value={config.evolution_api_url} onChange={set('evolution_api_url')} placeholder="https://sua-api.com" className={inputCls} /></div>
                                        <div><label className={labelCls}>Nome da Instância</label><input type="text" value={config.evolution_instance} onChange={set('evolution_instance')} className={inputCls} /></div>
                                        <div><label className={labelCls}>API Key Global</label><input type="password" value={config.evolution_api_key} onChange={set('evolution_api_key')} className={inputCls} /></div>
                                    </div>
                                </div>

                                <div className="pt-8 flex items-center justify-between">
                                    <span className={`text-sm font-bold ${saveStatus.includes('Erro') ? 'text-red-400' : 'text-green-400'}`}>{saveStatus}</span>
                                    <button type="submit" disabled={loading}
                                        className="bg-amber-500 text-white px-10 py-4 rounded-2xl font-bold hover:bg-amber-400 transition flex items-center gap-2 disabled:opacity-50">
                                        {loading ? <RefreshCw className="animate-spin" size={20} /> : <Save size={20} />}
                                        {loading ? 'Salvando...' : 'Salvar'}
                                    </button>
                                </div>
                            </div>
                        </form>
                    )}
                </main>
            </div>
        </div>
    );
}
