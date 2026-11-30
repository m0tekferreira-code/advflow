import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
    title: 'ADVFLOW — Agente IA',
    description: 'Captação de briefing jurídico via WhatsApp',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="pt-BR">
            <body>{children}</body>
        </html>
    );
}
