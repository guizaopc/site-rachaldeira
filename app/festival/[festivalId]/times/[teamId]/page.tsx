import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Crown, Pencil, Shield, Users, Goal, Handshake, Swords } from 'lucide-react';
import { getViewer, loadFestivalBundle } from '@/lib/festival-server';
import { computeStandings, readableOn, matchWinner, type FestivalMatch } from '@/lib/festival';
import { TeamCrest } from '@/components/festival/team-crest';
import { MemberAvatar } from '@/components/festival/member-avatar';
import { MatchCard } from '@/components/festival/match-card';
import { LiveRefresher } from '@/components/festival/live-refresher';

export const dynamic = 'force-dynamic';

export default async function TeamPage({ params }: { params: Promise<{ festivalId: string; teamId: string }> }) {
    const { festivalId, teamId } = await params;
    const viewer = await getViewer();
    const bundle = await loadFestivalBundle(festivalId, viewer);
    if (!bundle) notFound();

    const { festival, teams, players, matches, events, members } = bundle;
    const team = teams.find(t => t.id === teamId);
    if (!team) notFound();

    const teamMap = new Map(teams.map(t => [t.id, t]));
    const captain = members.get(team.captain_member_id);
    const roster = players
        .filter(p => p.team_id === team.id)
        .sort((a, b) => (a.member_id === team.captain_member_id ? -1 : b.member_id === team.captain_member_id ? 1 : (a.shirt_number ?? 999) - (b.shirt_number ?? 999)));
    const fg = readableOn(team.primary_color);
    const canEdit = !!viewer && (viewer.isAdmin || viewer.memberId === team.captain_member_id) && festival.status !== 'finalizado';
    const isChampion = festival.champion_team_id === team.id;

    const teamMatches = matches.filter((m: FestivalMatch) => m.team_a_id === team.id || m.team_b_id === team.id);
    const finished = teamMatches.filter(m => m.status === 'finalizado');
    const wins = finished.filter(m => matchWinner(m) === team.id).length;
    const losses = finished.filter(m => { const w = matchWinner(m); return w && w !== team.id; }).length;
    const draws = finished.length - wins - losses;
    const goalsFor = finished.reduce((s, m) => s + ((m.team_a_id === team.id ? m.score_a : m.score_b) ?? 0), 0);
    const position = computeStandings(teams, matches).findIndex(r => r.team.id === team.id) + 1;
    const hasGroupGames = matches.some(m => m.stage === 'grupos' && m.status === 'finalizado');

    const statsOf = (memberId: string) => {
        const mine = events.filter(e => e.member_id === memberId && e.team_id === team.id);
        return {
            gols: mine.filter(e => e.type === 'gol').length,
            assist: mine.filter(e => e.type === 'assistencia').length,
            amarelo: mine.filter(e => e.type === 'amarelo').length,
            vermelho: mine.filter(e => e.type === 'vermelho').length,
        };
    };

    return (
        <main className="min-h-screen bg-gray-50 pb-24">
            {festival.status === 'em_andamento' && <LiveRefresher festivalId={festival.id} showBadge={false} />}
            {/* ===== Hero nas cores do time ===== */}
            <section className="relative -mt-24 overflow-hidden" style={{ background: team.primary_color, color: fg }}>
                <div className="absolute inset-0" style={{ background: `linear-gradient(115deg, transparent 0%, transparent 62%, ${team.secondary_color} 62%, ${team.secondary_color} 70%, transparent 70%)`, opacity: 0.9 }} />
                <div className="absolute inset-0 bg-gradient-to-t from-black/35 to-transparent" />

                <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-36 md:pt-40 pb-12">
                    <Link href={`/festival/${festival.id}`} className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest opacity-80 hover:opacity-100">
                        <ArrowLeft size={14} /> {festival.name}
                    </Link>
                    <div className="mt-6 flex flex-col md:flex-row md:items-center gap-6 md:gap-10">
                        <TeamCrest team={team} size="xl" className="animate-fade-in-up" />
                        <div className="flex-1 animate-fade-in-up">
                            {isChampion && (
                                <span className="inline-flex items-center gap-2 rounded-full bg-amber-400 text-amber-950 px-3 py-1 text-[11px] font-black uppercase tracking-widest mb-3">
                                    <Crown size={14} /> Campeão
                                </span>
                            )}
                            <h1 className="text-4xl sm:text-5xl md:text-7xl font-black tracking-tight leading-[0.95] drop-shadow-sm">{team.name}</h1>
                            {team.slogan && <p className="mt-3 text-lg italic opacity-85">&ldquo;{team.slogan}&rdquo;</p>}
                            <div className="mt-5 flex items-center gap-3">
                                <MemberAvatar member={captain} size="md" />
                                <div>
                                    <p className="text-[10px] font-black uppercase tracking-widest opacity-70">Capitão</p>
                                    <p className="font-bold text-lg leading-tight">{captain?.name}</p>
                                </div>
                            </div>
                        </div>
                        {canEdit && (
                            <Link
                                href={`/festival/${festival.id}/times/${team.id}/editar`}
                                className="self-start md:self-center inline-flex items-center gap-2 rounded-full bg-white text-gray-900 px-6 py-3 text-sm font-bold shadow-lg hover:bg-gray-100 transition-colors"
                            >
                                <Pencil size={15} /> Editar time
                            </Link>
                        )}
                    </div>
                </div>
                <div className="h-[6px]" style={{ background: team.secondary_color }} />
            </section>

            <div className="max-w-6xl mx-auto px-4 sm:px-6">
                {/* ===== Números ===== */}
                <div className="grid grid-cols-3 md:grid-cols-6 gap-3 -translate-y-6">
                    {[
                        { label: 'Posição', value: hasGroupGames ? `${position}º` : '—' },
                        { label: 'Jogos', value: finished.length },
                        { label: 'Vitórias', value: wins },
                        { label: 'Empates', value: draws },
                        { label: 'Derrotas', value: losses },
                        { label: 'Gols', value: goalsFor },
                    ].map(s => (
                        <div key={s.label} className="bg-white rounded-2xl border border-gray-100 shadow-md p-4 text-center">
                            <p className="text-2xl font-black text-gray-900 tabular-nums leading-none">{s.value}</p>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mt-1.5">{s.label}</p>
                        </div>
                    ))}
                </div>

                <div className="grid lg:grid-cols-[1.4fr_1fr] gap-8 mt-4">
                    {/* ===== Elenco ===== */}
                    <section>
                        <h2 className="text-2xl font-black text-gray-900 tracking-tight flex items-center gap-3 mb-5">
                            <span className="w-10 h-10 rounded-xl flex items-center justify-center shadow-sm" style={{ background: team.primary_color, color: fg }}><Users size={20} /></span>
                            Elenco
                            <span className="text-sm font-semibold text-gray-400">{roster.length}/{festival.max_players_per_team}</span>
                        </h2>
                        <div className="grid sm:grid-cols-2 gap-3">
                            {roster.map(p => {
                                const m = members.get(p.member_id);
                                const s = statsOf(p.member_id);
                                const isCap = p.member_id === team.captain_member_id;
                                return (
                                    <Link key={p.member_id} href={`/perfil/${p.member_id}`} className="group bg-white rounded-2xl border border-gray-100 shadow-sm p-3 flex items-center gap-3 hover:shadow-md transition-all">
                                        <div className="relative">
                                            <MemberAvatar member={m} size="md" />
                                            {p.shirt_number !== null && (
                                                <span className="absolute -bottom-1 -right-1 min-w-[22px] h-[22px] px-1 rounded-full text-[10px] font-black flex items-center justify-center ring-2 ring-white" style={{ background: team.primary_color, color: fg }}>
                                                    {p.shirt_number}
                                                </span>
                                            )}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="font-bold text-gray-900 truncate group-hover:text-[#093a9f]">{m?.name ?? 'Jogador'}</p>
                                            <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                                                {isCap ? <span className="text-[#af1c15]">Capitão</span> : (m?.position || 'Jogador')}
                                            </p>
                                        </div>
                                        <div className="flex gap-2 text-xs font-bold text-gray-500">
                                            {s.gols > 0 && <span className="flex items-center gap-0.5"><Goal size={12} />{s.gols}</span>}
                                            {s.assist > 0 && <span className="flex items-center gap-0.5"><Handshake size={12} />{s.assist}</span>}
                                            {s.amarelo > 0 && <span className="w-2.5 h-3.5 rounded-[2px] bg-yellow-400" title={`${s.amarelo} amarelo(s)`} />}
                                            {s.vermelho > 0 && <span className="w-2.5 h-3.5 rounded-[2px] bg-red-600" title={`${s.vermelho} vermelho(s)`} />}
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                        {roster.length <= 1 && (
                            <p className="mt-4 text-sm text-gray-500 bg-white rounded-2xl border border-dashed border-gray-200 p-5 text-center">
                                O capitão ainda está montando o elenco.
                            </p>
                        )}
                    </section>

                    {/* ===== Jogos do time ===== */}
                    <section>
                        <h2 className="text-2xl font-black text-gray-900 tracking-tight flex items-center gap-3 mb-5">
                            <span className="w-10 h-10 rounded-xl bg-[#093a9f] text-white flex items-center justify-center shadow-sm"><Swords size={20} /></span>
                            Jogos
                        </h2>
                        {teamMatches.length === 0 ? (
                            <p className="text-sm text-gray-500 bg-white rounded-2xl border border-dashed border-gray-200 p-5 text-center">Tabela ainda não divulgada.</p>
                        ) : (
                            <div className="space-y-3">
                                {teamMatches.map(m => <MatchCard key={m.id} match={m} teams={teamMap} festivalId={festival.id} />)}
                            </div>
                        )}
                    </section>
                </div>

                {/* ===== Outros times ===== */}
                {teams.length > 1 && (
                    <section className="mt-16">
                        <h2 className="text-sm font-black uppercase tracking-widest text-gray-400 mb-4 flex items-center gap-2"><Shield size={14} /> Outros times</h2>
                        <div className="flex flex-wrap gap-3">
                            {teams.filter(t => t.id !== team.id).map(t => (
                                <Link key={t.id} href={`/festival/${festival.id}/times/${t.id}`} className="inline-flex items-center gap-2.5 rounded-full bg-white border border-gray-100 shadow-sm pl-1.5 pr-4 py-1.5 hover:shadow-md transition-all">
                                    <TeamCrest team={t} size="sm" />
                                    <span className="text-sm font-bold text-gray-800">{t.name}</span>
                                </Link>
                            ))}
                        </div>
                    </section>
                )}
            </div>
        </main>
    );
}
