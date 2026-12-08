import Link from 'next/link';
import { Radio, Goal } from 'lucide-react';
import { TeamCrest } from './team-crest';
import { LiveRefresher } from './live-refresher';
import {
    MATCH_STAGE, streamFor, youtubeId,
    type Festival, type FestivalEvent, type FestivalMatch, type FestivalMember, type FestivalTeam,
} from '@/lib/festival';

/** Bloco "Ao vivo": player do YouTube + placar grande dos jogos rolando. */
export function LiveSection({ festival, liveMatches, teams, events, members }: {
    festival: Festival;
    liveMatches: FestivalMatch[];
    teams: Map<string, FestivalTeam>;
    events: FestivalEvent[];
    members: Map<string, FestivalMember>;
}) {
    const featured = liveMatches[0] ?? null;
    const videoId = featured ? streamFor(featured, festival) : youtubeId(festival.stream_url);

    return (
        <section className="rounded-3xl bg-[#061f57] text-white shadow-2xl overflow-hidden ring-1 ring-white/10">
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 md:px-6 py-4 border-b border-white/10">
                <h2 className="flex items-center gap-2.5 text-xl md:text-2xl font-black tracking-tight">
                    <span className="relative flex w-3 h-3">
                        <span className="absolute inset-0 rounded-full bg-[#e02418] animate-ping opacity-75" />
                        <span className="relative w-3 h-3 rounded-full bg-[#e02418]" />
                    </span>
                    Ao vivo
                </h2>
                <div className="[&_span]:!text-blue-200/70"><LiveRefresher festivalId={festival.id} /></div>
            </div>

            <div className={videoId ? 'grid lg:grid-cols-[1.7fr_1fr]' : ''}>
                {videoId && (
                    <div className="relative aspect-video bg-black">
                        <iframe
                            src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&mute=1&playsinline=1&rel=0`}
                            title={`Transmissão ao vivo — ${festival.name}`}
                            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                            allowFullScreen
                            className="absolute inset-0 w-full h-full"
                        />
                    </div>
                )}

                <div className="p-5 md:p-6 space-y-4">
                    {liveMatches.length === 0 && (
                        <div className="h-full flex flex-col items-center justify-center text-center py-6 text-blue-100/80">
                            <Radio size={28} className="mb-2 text-[#e02418]" />
                            <p className="font-semibold">Transmissão no ar</p>
                            <p className="text-sm text-blue-200/60">O placar aparece aqui quando a bola rolar.</p>
                        </div>
                    )}
                    {liveMatches.map(m => {
                        const a = teams.get(m.team_a_id);
                        const b = teams.get(m.team_b_id);
                        if (!a || !b) return null;
                        const goals = events.filter(e => e.match_id === m.id && e.type === 'gol');
                        return (
                            <div key={m.id} className="rounded-2xl bg-white/[0.06] ring-1 ring-white/10 p-4">
                                <p className="text-[10px] font-black uppercase tracking-widest text-blue-200/70 mb-3">{MATCH_STAGE[m.stage]}</p>
                                <div className="flex items-center gap-3">
                                    <Link href={`/festival/${festival.id}/times/${a.id}`} className="flex-1 min-w-0 flex flex-col items-center gap-2 text-center">
                                        <TeamCrest team={a} size="md" />
                                        <span className="text-sm font-bold truncate max-w-full">{a.name}</span>
                                    </Link>
                                    <div className="text-4xl md:text-5xl font-black tabular-nums tracking-tight">
                                        {m.score_a ?? 0}<span className="text-white/30 mx-2">×</span>{m.score_b ?? 0}
                                    </div>
                                    <Link href={`/festival/${festival.id}/times/${b.id}`} className="flex-1 min-w-0 flex flex-col items-center gap-2 text-center">
                                        <TeamCrest team={b} size="md" />
                                        <span className="text-sm font-bold truncate max-w-full">{b.name}</span>
                                    </Link>
                                </div>
                                {goals.length > 0 && (
                                    <ul className="mt-4 pt-3 border-t border-white/10 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-blue-100/90">
                                        {goals.map(g => (
                                            <li key={g.id} className={`flex items-center gap-1.5 ${g.team_id === b.id ? 'col-start-2 justify-end text-right' : 'col-start-1'}`}>
                                                <Goal size={11} className="text-[#e02418] flex-shrink-0" />
                                                <span className="truncate">{members.get(g.member_id)?.name.split(' ')[0] ?? 'Gol'}</span>
                                                {g.minute !== null && <span className="text-blue-200/50">{g.minute}&apos;</span>}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
