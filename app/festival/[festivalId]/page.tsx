import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
    CalendarDays, MapPin, Gift, Users, Crown, ArrowRight, Shield, Goal, Handshake,
    ScrollText, Settings, PartyPopper, Swords,
} from 'lucide-react';
import { getViewer, loadFestivalBundle, loadActiveMembers } from '@/lib/festival-server';
import {
    FESTIVAL_STATUS, MATCH_STAGE, youtubeId, computeLeaders, computeStandings, formatDate, formatDateTime, readableOn,
    type FestivalMatch, type FestivalMember, type MatchStage,
} from '@/lib/festival';
import { TeamCrest } from '@/components/festival/team-crest';
import { MemberAvatar } from '@/components/festival/member-avatar';
import { MatchCard } from '@/components/festival/match-card';
import { FestivalCountdown } from '@/components/festival/festival-countdown';
import { LiveSection } from '@/components/festival/live-section';
import { LiveRefresher } from '@/components/festival/live-refresher';

export const dynamic = 'force-dynamic';

const STAGE_ORDER: MatchStage[] = ['final', 'terceiro', 'semi', 'quartas', 'grupos', 'amistoso'];

function SectionTitle({ icon: Icon, children, aside }: { icon: any; children: React.ReactNode; aside?: React.ReactNode }) {
    return (
        <div className="flex items-end justify-between gap-4 mb-6">
            <h2 className="text-2xl md:text-3xl font-black text-gray-900 tracking-tight flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-[#093a9f] text-white flex items-center justify-center shadow-sm"><Icon size={20} /></span>
                {children}
            </h2>
            {aside}
        </div>
    );
}

export default async function FestivalPage({ params }: { params: Promise<{ festivalId: string }> }) {
    const { festivalId } = await params;
    const viewer = await getViewer();
    const bundle = await loadFestivalBundle(festivalId, viewer);
    if (!bundle) notFound();

    const { festival, teams, players, matches, events, members } = bundle;
    const teamMap = new Map(teams.map(t => [t.id, t]));
    const status = FESTIVAL_STATUS[festival.status];
    const champion = festival.champion_team_id ? teamMap.get(festival.champion_team_id) : null;
    const myTeam = viewer?.memberId ? teams.find(t => t.captain_member_id === viewer.memberId) : null;
    const myPlayerTeam = viewer?.memberId ? players.find(p => p.member_id === viewer.memberId) : null;

    const standings = computeStandings(teams, matches);
    const hasGroupGames = matches.some(m => m.stage === 'grupos');
    const scorers = computeLeaders(events, 'gol', 8);
    const assists = computeLeaders(events, 'assistencia', 8);
    const live = matches.filter(m => m.status === 'ao_vivo');
    const showLive = live.length > 0 || (!!youtubeId(festival.stream_url) && festival.status === 'em_andamento');

    const matchesByStage = STAGE_ORDER
        .map(stage => ({ stage, list: matches.filter(m => m.stage === stage) }))
        .filter(g => g.list.length > 0);

    // Mercado da bola: integrantes ainda sem time durante a montagem
    let freeAgents: FestivalMember[] = [];
    if (festival.status === 'montagem') {
        const taken = new Set(players.map(p => p.member_id));
        freeAgents = (await loadActiveMembers()).filter(m => !taken.has(m.id));
    }

    const totalGoals = events.filter(e => e.type === 'gol').length;
    const finishedGames = matches.filter(m => m.status === 'finalizado').length;
    const startsInFuture = festival.start_date && new Date(festival.start_date) > new Date();

    return (
        <main className="min-h-screen bg-gray-50 pb-24">
            {/* ===== Hero ===== */}
            <section className="relative -mt-24 bg-[#093a9f] overflow-hidden">
                {festival.banner_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={festival.banner_url} alt="" className="absolute inset-0 w-full h-full object-cover" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#061f57] via-[#093a9f]/85 to-[#093a9f]/60" />
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_85%_15%,rgba(224,36,24,0.35),transparent_45%)]" />

                <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-36 md:pt-40 pb-12">
                    <div className="flex flex-col md:flex-row md:items-end gap-8">
                        {festival.logo_url && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={festival.logo_url} alt={festival.name} className="w-36 h-36 md:w-48 md:h-48 object-contain drop-shadow-2xl animate-fade-in-up" />
                        )}
                        <div className="flex-1 animate-fade-in-up">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className={`px-3 py-1 text-[10px] font-black uppercase rounded-full tracking-wide ${status.chip}`}>{status.label}</span>
                                {festival.edition && (
                                    <span className="px-3 py-1 text-[10px] font-black uppercase rounded-full tracking-widest bg-white/10 text-white ring-1 ring-white/20">{festival.edition}</span>
                                )}
                            </div>
                            <h1 className="mt-3 text-4xl sm:text-5xl md:text-7xl font-black text-white tracking-tight leading-[0.95]">{festival.name}</h1>
                            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-blue-100">
                                {festival.start_date && (
                                    <span className="flex items-center gap-1.5"><CalendarDays size={16} />
                                        {formatDate(festival.start_date, { weekday: 'short', day: '2-digit', month: 'long' })}
                                        {festival.end_date && ` – ${formatDate(festival.end_date, { day: '2-digit', month: 'long' })}`}
                                    </span>
                                )}
                                {festival.location && <span className="flex items-center gap-1.5"><MapPin size={16} /> {festival.location}</span>}
                                {festival.prize && <span className="flex items-center gap-1.5"><Gift size={16} /> {festival.prize}</span>}
                            </div>
                        </div>
                        {startsInFuture && festival.status !== 'finalizado' && (
                            <div className="animate-fade-in-up">
                                <p className="text-[11px] font-bold uppercase tracking-widest text-blue-200 mb-2">Começa em</p>
                                <FestivalCountdown target={festival.start_date!} />
                            </div>
                        )}
                    </div>

                    {/* Ações */}
                    <div className="mt-8 flex flex-wrap gap-3">
                        {myTeam && (
                            <Link href={`/festival/${festival.id}/times/${myTeam.id}/editar`} className="inline-flex items-center gap-2 rounded-full bg-[#af1c15] hover:bg-[#c62b23] text-white px-6 py-3 text-sm font-bold shadow-lg shadow-red-950/30 transition-colors">
                                <Shield size={16} /> Gerenciar meu time
                            </Link>
                        )}
                        {!myTeam && myPlayerTeam && teamMap.get(myPlayerTeam.team_id) && (
                            <Link href={`/festival/${festival.id}/times/${myPlayerTeam.team_id}`} className="inline-flex items-center gap-2 rounded-full bg-white text-[#093a9f] px-6 py-3 text-sm font-bold shadow-lg hover:bg-blue-50 transition-colors">
                                <Shield size={16} /> Você joga no {teamMap.get(myPlayerTeam.team_id)!.name}
                            </Link>
                        )}
                        {viewer?.isAdmin && (
                            <Link href={`/admin/festival/${festival.id}`} className="inline-flex items-center gap-2 rounded-full bg-white/10 hover:bg-white/20 ring-1 ring-white/25 text-white px-5 py-3 text-sm font-bold transition-colors">
                                <Settings size={16} /> Administrar
                            </Link>
                        )}
                    </div>
                </div>
                <div className="h-[6px] bg-[#af1c15]" />
            </section>

            {/* ===== Números ===== */}
            <div className="max-w-6xl mx-auto px-4 sm:px-6 -mt-0">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 -translate-y-6">
                    {[
                        { label: 'Times', value: teams.length, icon: Shield },
                        { label: 'Jogadores', value: players.length, icon: Users },
                        { label: 'Jogos encerrados', value: `${finishedGames}/${matches.length}`, icon: Swords },
                        { label: 'Gols', value: totalGoals, icon: Goal },
                    ].map(s => (
                        <div key={s.label} className="bg-white rounded-2xl border border-gray-100 shadow-md p-4 flex items-center gap-3">
                            <span className="w-10 h-10 rounded-xl bg-blue-50 text-[#093a9f] flex items-center justify-center"><s.icon size={18} /></span>
                            <div>
                                <p className="text-2xl font-black text-gray-900 leading-none tabular-nums">{s.value}</p>
                                <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mt-1">{s.label}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-16 mt-6">
                {/* ===== Ao vivo ===== */}
                {showLive ? (
                    <LiveSection festival={festival} liveMatches={live} teams={teamMap} events={events} members={members} />
                ) : festival.status === 'em_andamento' ? (
                    <LiveRefresher festivalId={festival.id} showBadge={false} />
                ) : null}

                {/* ===== Campeão ===== */}
                {champion && (
                    <Link href={`/festival/${festival.id}/times/${champion.id}`} className="group block">
                        <section
                            className="relative overflow-hidden rounded-3xl p-8 md:p-10 shadow-xl"
                            style={{ background: `linear-gradient(120deg, ${champion.primary_color}, #061f57)` }}
                        >
                            <div className="absolute -right-10 -top-10 w-64 h-64 rounded-full bg-amber-300/20 blur-3xl" />
                            <div className="relative flex flex-col sm:flex-row items-center gap-6 text-center sm:text-left">
                                <TeamCrest team={champion} size="xl" />
                                <div>
                                    <p className="inline-flex items-center gap-2 rounded-full bg-amber-400 text-amber-950 px-3 py-1 text-[11px] font-black uppercase tracking-widest">
                                        <Crown size={14} /> Campeão
                                    </p>
                                    <h2 className="mt-3 text-4xl md:text-5xl font-black tracking-tight text-white">{champion.name}</h2>
                                    {champion.slogan && <p className="mt-2 text-white/80 italic">&ldquo;{champion.slogan}&rdquo;</p>}
                                    <p className="mt-3 text-sm text-white/70">Capitão: <strong className="text-white">{members.get(champion.captain_member_id)?.name}</strong></p>
                                </div>
                            </div>
                        </section>
                    </Link>
                )}

                {/* ===== Times ===== */}
                <section>
                    <SectionTitle
                        icon={Shield}
                        aside={festival.draft_deadline && festival.status === 'montagem' ? (
                            <span className="hidden sm:inline text-xs font-semibold text-gray-500">Elencos fecham em {formatDateTime(festival.draft_deadline)}</span>
                        ) : null}
                    >
                        Os times
                    </SectionTitle>

                    {teams.length === 0 ? (
                        <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-10 text-center text-gray-500">
                            A diretoria ainda vai definir os capitães.
                        </div>
                    ) : (
                        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                            {teams.map(team => {
                                const roster = players.filter(p => p.team_id === team.id);
                                const captain = members.get(team.captain_member_id);
                                const fg = readableOn(team.primary_color);
                                return (
                                    <Link key={team.id} href={`/festival/${festival.id}/times/${team.id}`} className="group block">
                                        <article className="h-full overflow-hidden rounded-3xl bg-white border border-gray-100 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300">
                                            <div className="relative h-32 flex items-end px-5 pb-0" style={{ background: `linear-gradient(135deg, ${team.primary_color} 0%, ${team.primary_color} 60%, ${team.secondary_color} 60%)` }}>
                                                <div className="absolute top-3 right-4 text-[10px] font-black uppercase tracking-widest opacity-80" style={{ color: fg }}>
                                                    {roster.length}/{festival.max_players_per_team} jogadores
                                                </div>
                                                <div className="translate-y-1/2">
                                                    <TeamCrest team={team} size="lg" className="bg-white rounded-full p-1.5" />
                                                </div>
                                                {champion?.id === team.id && (
                                                    <Crown className="absolute top-3 left-4 text-amber-300 drop-shadow" size={22} />
                                                )}
                                            </div>
                                            <div className="pt-14 px-5 pb-5">
                                                <h3 className="text-xl font-black text-gray-900 tracking-tight group-hover:text-[#093a9f] transition-colors">{team.name}</h3>
                                                {team.slogan && <p className="text-sm text-gray-500 italic line-clamp-1">&ldquo;{team.slogan}&rdquo;</p>}
                                                <div className="mt-4 flex items-center gap-2.5">
                                                    <MemberAvatar member={captain} size="sm" />
                                                    <div className="min-w-0">
                                                        <p className="text-[10px] font-bold uppercase tracking-widest text-[#af1c15]">Capitão</p>
                                                        <p className="text-sm font-bold text-gray-900 truncate">{captain?.name ?? '—'}</p>
                                                    </div>
                                                </div>
                                                <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between">
                                                    <div className="flex -space-x-2">
                                                        {roster.filter(p => p.member_id !== team.captain_member_id).slice(0, 6).map(p => (
                                                            <MemberAvatar key={p.member_id} member={members.get(p.member_id)} size="xs" />
                                                        ))}
                                                        {roster.length <= 1 && <span className="text-xs text-gray-400">Elenco em montagem</span>}
                                                    </div>
                                                    <ArrowRight size={16} className="text-gray-300 group-hover:text-[#093a9f] group-hover:translate-x-1 transition-all" />
                                                </div>
                                            </div>
                                        </article>
                                    </Link>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* ===== Classificação ===== */}
                {hasGroupGames && teams.length > 1 && (
                    <section>
                        <SectionTitle icon={Crown}>Classificação</SectionTitle>
                        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="bg-gray-50 text-[11px] uppercase tracking-wider text-gray-500">
                                        <th className="text-left font-bold py-3 pl-4 pr-2 w-10">#</th>
                                        <th className="text-left font-bold py-3 px-2">Time</th>
                                        <th className="font-bold py-3 px-2">P</th>
                                        <th className="font-bold py-3 px-2">J</th>
                                        <th className="font-bold py-3 px-2">V</th>
                                        <th className="font-bold py-3 px-2">E</th>
                                        <th className="font-bold py-3 px-2">D</th>
                                        <th className="font-bold py-3 px-2 hidden sm:table-cell">GP</th>
                                        <th className="font-bold py-3 px-2 hidden sm:table-cell">GC</th>
                                        <th className="font-bold py-3 px-2">SG</th>
                                        <th className="font-bold py-3 px-4 hidden md:table-cell">Últimos</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {standings.map((row, i) => (
                                        <tr key={row.team.id} className="border-t border-gray-50 hover:bg-blue-50/40">
                                            <td className="py-3 pl-4 pr-2">
                                                <span className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-xs font-black ${i === 0 ? 'bg-[#093a9f] text-white' : 'text-gray-500'}`}>{i + 1}</span>
                                            </td>
                                            <td className="py-3 px-2">
                                                <Link href={`/festival/${festival.id}/times/${row.team.id}`} className="flex items-center gap-2.5 font-bold text-gray-900 hover:text-[#093a9f]">
                                                    <TeamCrest team={row.team} size="xs" />
                                                    <span className="truncate">{row.team.name}</span>
                                                </Link>
                                            </td>
                                            <td className="py-3 px-2 text-center font-black text-gray-900">{row.points}</td>
                                            <td className="py-3 px-2 text-center text-gray-600">{row.played}</td>
                                            <td className="py-3 px-2 text-center text-gray-600">{row.wins}</td>
                                            <td className="py-3 px-2 text-center text-gray-600">{row.draws}</td>
                                            <td className="py-3 px-2 text-center text-gray-600">{row.losses}</td>
                                            <td className="py-3 px-2 text-center text-gray-600 hidden sm:table-cell">{row.goalsFor}</td>
                                            <td className="py-3 px-2 text-center text-gray-600 hidden sm:table-cell">{row.goalsAgainst}</td>
                                            <td className="py-3 px-2 text-center font-semibold text-gray-700">{row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}</td>
                                            <td className="py-3 px-4 hidden md:table-cell">
                                                <div className="flex gap-1 justify-center">
                                                    {row.form.map((f, k) => (
                                                        <span key={k} className={`w-5 h-5 rounded text-[10px] font-black flex items-center justify-center ${f === 'V' ? 'bg-green-500 text-white' : f === 'E' ? 'bg-gray-300 text-gray-700' : 'bg-[#af1c15] text-white'}`}>{f}</span>
                                                    ))}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                )}

                {/* ===== Jogos ===== */}
                {matchesByStage.length > 0 && (
                    <section>
                        <SectionTitle icon={Swords}>Jogos</SectionTitle>
                        <div className="space-y-8">
                            {matchesByStage.map(group => (
                                <div key={group.stage}>
                                    <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 mb-3">{MATCH_STAGE[group.stage]}</h3>
                                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {group.list.map((m: FestivalMatch) => <MatchCard key={m.id} match={m} teams={teamMap} festivalId={festival.id} />)}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {/* ===== Artilharia / Assistências ===== */}
                {(scorers.length > 0 || assists.length > 0) && (
                    <section className="grid md:grid-cols-2 gap-6">
                        {[{ title: 'Artilharia', icon: Goal, list: scorers, unit: 'gols' }, { title: 'Garçons', icon: Handshake, list: assists, unit: 'assist.' }].map(block => (
                            <div key={block.title} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                                <div className="px-5 py-4 border-b border-gray-100 flex items-center gap-2">
                                    <block.icon size={18} className="text-[#af1c15]" />
                                    <h3 className="font-black text-gray-900">{block.title}</h3>
                                </div>
                                {block.list.length === 0 ? (
                                    <p className="p-5 text-sm text-gray-400">Ninguém ainda.</p>
                                ) : (
                                    <ol>
                                        {block.list.map((row, i) => {
                                            const m = members.get(row.member_id);
                                            const t = teamMap.get(row.team_id);
                                            return (
                                                <li key={row.member_id} className="flex items-center gap-3 px-5 py-3 border-t border-gray-50 first:border-t-0">
                                                    <span className={`w-6 text-center font-black ${i === 0 ? 'text-[#093a9f]' : 'text-gray-300'}`}>{i + 1}</span>
                                                    <MemberAvatar member={m} size="sm" />
                                                    <div className="min-w-0 flex-1">
                                                        <p className="font-bold text-sm text-gray-900 truncate">{m?.name ?? 'Jogador'}</p>
                                                        {t && <p className="text-xs text-gray-400 truncate flex items-center gap-1"><TeamCrest team={t} size="xs" className="!w-4 !h-4 !ring-0 !text-[6px]" /> {t.name}</p>}
                                                    </div>
                                                    <span className="text-lg font-black text-gray-900 tabular-nums">{row.total}<span className="text-[10px] text-gray-400 font-semibold ml-1">{block.unit}</span></span>
                                                </li>
                                            );
                                        })}
                                    </ol>
                                )}
                            </div>
                        ))}
                    </section>
                )}

                {/* ===== Mercado da bola ===== */}
                {festival.status === 'montagem' && freeAgents.length > 0 && teams.length > 0 && (
                    <section>
                        <SectionTitle icon={Users} aside={<span className="text-xs font-semibold text-gray-500">{freeAgents.length} disponíveis</span>}>
                            Mercado da bola
                        </SectionTitle>
                        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                            <p className="text-sm text-gray-500 mb-4">Integrantes que ainda não foram escolhidos por nenhum capitão.</p>
                            <div className="flex flex-wrap gap-2">
                                {freeAgents.map(m => (
                                    <span key={m.id} className="inline-flex items-center gap-2 rounded-full bg-gray-50 ring-1 ring-gray-100 pl-1 pr-3 py-1">
                                        <MemberAvatar member={m} size="xs" className="!ring-0" />
                                        <span className="text-sm font-semibold text-gray-700">{m.name}</span>
                                    </span>
                                ))}
                            </div>
                        </div>
                    </section>
                )}

                {/* ===== Sobre / Regulamento ===== */}
                {(festival.description || festival.rules) && (
                    <section className="grid md:grid-cols-2 gap-6">
                        {festival.description && (
                            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
                                <h3 className="font-black text-gray-900 text-lg flex items-center gap-2 mb-3"><PartyPopper size={18} className="text-[#093a9f]" /> Sobre o festival</h3>
                                <p className="text-gray-600 whitespace-pre-line leading-relaxed">{festival.description}</p>
                            </div>
                        )}
                        {festival.rules && (
                            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
                                <h3 className="font-black text-gray-900 text-lg flex items-center gap-2 mb-3"><ScrollText size={18} className="text-[#af1c15]" /> Regulamento</h3>
                                <p className="text-gray-600 whitespace-pre-line leading-relaxed text-sm">{festival.rules}</p>
                            </div>
                        )}
                    </section>
                )}

                <div className="text-center">
                    <Link href="/festival" className="inline-flex items-center gap-2 text-sm font-bold text-gray-500 hover:text-[#093a9f]">
                        Ver todos os festivais <ArrowRight size={14} />
                    </Link>
                </div>
            </div>
        </main>
    );
}
