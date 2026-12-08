'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

/**
 * Mantém a página em dia durante o festival: escuta o Realtime do Supabase
 * (jogos e lances) e pede ao servidor a versão nova da página. Se o Realtime
 * cair, recarrega os dados a cada `fallbackSeconds`.
 */
export function LiveRefresher({ festivalId, fallbackSeconds = 30, showBadge = true }: { festivalId: string; fallbackSeconds?: number; showBadge?: boolean }) {
    const router = useRouter();
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [connected, setConnected] = useState(false);

    useEffect(() => {
        const refresh = () => {
            if (timer.current) clearTimeout(timer.current);
            timer.current = setTimeout(() => router.refresh(), 400);
        };

        const supabase = createClient();
        const channel = supabase
            .channel(`festival-${festivalId}`)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'festival_matches', filter: `festival_id=eq.${festivalId}` }, refresh)
            .on('postgres_changes', { event: '*', schema: 'public', table: 'festival_match_events', filter: `festival_id=eq.${festivalId}` }, refresh)
            .subscribe(status => setConnected(status === 'SUBSCRIBED'));

        const poll = setInterval(() => {
            if (document.visibilityState === 'visible') router.refresh();
        }, fallbackSeconds * 1000);

        return () => {
            clearInterval(poll);
            if (timer.current) clearTimeout(timer.current);
            supabase.removeChannel(channel);
        };
    }, [festivalId, fallbackSeconds, router]);

    if (!showBadge) return null;
    return (
        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-gray-400" title={connected ? 'Placar atualiza sozinho' : 'Atualizando a cada poucos segundos'}>
            <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-green-500' : 'bg-gray-300'}`} />
            {connected ? 'Atualização automática' : 'Conectando…'}
        </span>
    );
}
