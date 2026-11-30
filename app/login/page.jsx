'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Zap } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function Login() {
    const router = useRouter();
    const supabase = createClient();

    const [mode, setMode]       = useState('login'); // 'login' | 'register'
    const [email, setEmail]     = useState('');
    const [password, setPassword] = useState('');
    const [error, setError]     = useState('');
    const [loading, setLoading] = useState(false);

    const handle = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            if (mode === 'register') {
                const { error } = await supabase.auth.signUp({ email, password });
                if (error) throw error;
                // Supabase envia e-mail de confirmação por padrão;
                // para portfólio, desabilite isso no dashboard do Supabase:
                // Authentication → Settings → "Confirm email" → off
                router.push('/dashboard');
            } else {
                const { error } = await supabase.auth.signInWithPassword({ email, password });
                if (error) throw error;
                router.push('/dashboard');
            }
        } catch (err) {
            setError(err.message || 'Algo deu errado.');
        } finally {
            setLoading(false);
        }
    };

    const inputCls = 'w-full bg-slate-800 text-white rounded-xl px-4 py-3.5 outline-none focus:ring-2 focus:ring-amber-500 transition placeholder-slate-500 text-sm';

    return (
        <div className="min-h-screen bg-[#0a0f1e] flex flex-col items-center justify-center px-4">
            <Link href="/" className="flex items-center gap-2 font-bold text-xl text-white mb-10">
                <Zap className="text-amber-500 fill-amber-500" size={22} />
                ADV<span className="text-amber-500">FLOW</span>
            </Link>

            <div className="w-full max-w-sm bg-[#111827] border border-white/10 rounded-3xl p-8 shadow-2xl">
                {/* Toggle */}
                <div className="flex bg-slate-800 rounded-xl p-1 mb-7">
                    {[['login', 'Entrar'], ['register', 'Criar conta']].map(([m, label]) => (
                        <button key={m} type="button" onClick={() => { setMode(m); setError(''); }}
                            className={`flex-1 py-2 rounded-lg text-sm font-semibold transition ${mode === m ? 'bg-amber-500 text-[#0a0f1e]' : 'text-slate-400 hover:text-white'}`}>
                            {label}
                        </button>
                    ))}
                </div>

                <form onSubmit={handle} className="space-y-4">
                    <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">E-mail</label>
                        <input type="email" required value={email} onChange={e => setEmail(e.target.value)}
                            placeholder="voce@escritorio.com.br" className={inputCls} />
                    </div>
                    <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1.5">Senha</label>
                        <input type="password" required value={password} onChange={e => setPassword(e.target.value)}
                            placeholder="••••••••" className={inputCls} />
                    </div>

                    {error && <p className="text-red-400 text-xs text-center">{error}</p>}

                    <button type="submit" disabled={loading}
                        className="w-full bg-amber-500 hover:bg-amber-400 text-[#0a0f1e] font-bold py-3.5 rounded-xl transition disabled:opacity-50 text-sm mt-2">
                        {loading ? 'Aguarde...' : mode === 'login' ? 'Entrar' : 'Criar conta'}
                    </button>
                </form>
            </div>

            <Link href="/" className="mt-6 text-xs text-slate-600 hover:text-slate-400 transition">
                ← Voltar para o início
            </Link>
        </div>
    );
}
