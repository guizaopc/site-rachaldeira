import Link from 'next/link';
import { ArrowRight, Radio } from 'lucide-react';
import { TeamCrest } from './team-crest';
import type { LiveNow } from '@/lib/festival-server';

/** Aviso de "ao vivo" na home, por cima da foto do hero. */
export function LiveBanner({ live }: { live: LiveNow }) {
    const m = live.match;
    return (
        <Link
            href={`/festival/${live.festivalId}`}
            className="group mt-8 flex flex-wrap items-center gap-4 rounded-2xl bg-black/40 backdrop-blur-md ring-1 ring-white/15 p-4 pr-5 max-w-xl hover:bg-black/55 transition-colors"
        >
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e02418] px-3 py-1 text-[11px] font-black uppercase tracking-widest text-white">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" /> Ao vivo
            </span>
            <div className="min-w-0 flex-1">
                <p className="text-[11px] font-bold uppercase tracking-widest text-white/60 truncate">{live.festivalName}</p>
                {m ? (
                    <div className="flex items-center gap-2 text-white font-bold">
                        <TeamCrest team={m.team_a} size="xs" />
                        <span className="truncate">{m.team_a.name}</span>
                        <span className="font-black tabular-nums text-lg">{m.score_a ?? 0} × {m.score_b ?? 0}</span>
                        <span className="truncate">{m.team_b.name}</span>
                        <TeamCrest team={m.team_b} size="xs" />
                    </div>
                ) : (
                    <p className="text-white font-bold flex items-center gap-1.5"><Radio size={15} /> Transmissão no ar</p>
                )}
            </div>
            <span className="inline-flex items-center gap-1 text-sm font-bold text-white">
                {live.hasStream ? 'Assistir' : 'Acompanhar'} <ArrowRight size={15} className="group-hover:translate-x-1 transition-transform" />
            </span>
        </Link>
    );
}
