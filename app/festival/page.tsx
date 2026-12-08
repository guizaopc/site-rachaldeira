import Link from 'next/link';
import { CalendarDays, MapPin, ArrowRight, PartyPopper, Users, Crown } from 'lucide-react';
import { createAdminClient } from '@/lib/supabase/admin';
import { getViewer } from '@/lib/festival-server';
import { FESTIVAL_STATUS, formatDate, type Festival, type FestivalTeam } from '@/lib/festival';
import { TeamCrest } from '@/components/festival/team-crest';

export const dynamic = 'force-dynamic';

export default async function FestivaisPage() {
    const viewer = await getViewer();
    const db = createAdminClient();

    let query = db.from('festivals').select('*').order('start_date', { ascending: false, nullsFirst: true });
    if (!viewer?.isAdmin) query = query.neq('status', 'rascunho');
    const { data } = await query;
    const festivals = (data ?? []) as Festival[];

    const { data: teamsData } = festivals.length
        ? await db.from('festival_teams').select('*').in('festival_id', festivals.map(f => f.id))
        : { data: [] };
    const teams = (teamsData ?? []) as FestivalTeam[];
    const teamsOf = (id: string) => teams.filter(t => t.festival_id === id);

    const active = festivals.filter(f => f.status !== 'finalizado');
    const past = festivals.filter(f => f.status === 'finalizado');

    return (
        <main className="min-h-screen bg-gray-50 pb-20">
            {/* Hero */}
            <section className="relative -mt-24 bg-[#093a9f] overflow-hidden">
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(224,36,24,0.35),transparent_45%),radial-gradient(circle_at_10%_90%,rgba(255,255,255,0.12),transparent_40%)]" />
                <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-36 md:pt-40 pb-14">
                    <span className="inline-flex items-center gap-2 rounded-full bg-white/10 ring-1 ring-white/20 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-blue-100">
                        <PartyPopper size={13} /> Festival da Diretoria
                    </span>
                    <h1 className="mt-4 text-5xl md:text-7xl font-black text-white tracking-tight leading-none">
                        Festival<span className="text-[#e02418]">.</span>
                    </h1>
                    <p className="mt-4 text-lg text-blue-100/90 max-w-2xl">
                        Cada capitão monta o seu time, cria o escudo e vai pra dentro. Aqui fica tudo: elencos, jogos, artilharia e o campeão.
                    </p>
                </div>
                <div className="h-[6px] bg-[#af1c15]" />
            </section>

            <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-14">
                {festivals.length === 0 && (
                    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-12 text-center">
                        <PartyPopper className="mx-auto text-gray-200" size={48} />
                        <p className="mt-4 text-gray-500 font-medium">Nenhum festival marcado ainda.</p>
                        {viewer?.isAdmin && (
                            <Link href="/admin/festival" className="inline-flex mt-5 items-center gap-2 rounded-full bg-[#093a9f] text-white px-5 py-2.5 text-sm font-bold hover:bg-[#072d7c]">
                                Criar festival <ArrowRight size={15} />
                            </Link>
                        )}
                    </div>
                )}

                {active.length > 0 && (
                    <section className="space-y-6">
                        {active.map(f => {
                            const fTeams = teamsOf(f.id);
                            const status = FESTIVAL_STATUS[f.status];
                            return (
                                <Link key={f.id} href={`/festival/${f.id}`} className="group block">
                                    <article className="relative overflow-hidden rounded-3xl bg-white border border-gray-100 shadow-sm hover:shadow-xl transition-all duration-300 hover:-translate-y-0.5">
                                        <div className="grid md:grid-cols-[1.1fr_1fr]">
                                            <div className="relative min-h-[220px] bg-gradient-to-br from-[#093a9f] to-[#061f57] flex items-center justify-center p-8">
                                                {f.banner_url && (
                                                    // eslint-disable-next-line @next/next/no-img-element
                                                    <img src={f.banner_url} alt="" className="absolute inset-0 w-full h-full object-cover opacity-50 group-hover:scale-105 transition-transform duration-700" />
                                                )}
                                                <div className="absolute inset-0 bg-gradient-to-t from-[#061f57]/80 to-transparent" />
                                                {f.logo_url ? (
                                                    // eslint-disable-next-line @next/next/no-img-element
                                                    <img src={f.logo_url} alt={f.name} className="relative w-40 h-40 object-contain drop-shadow-2xl" />
                                                ) : (
                                                    <PartyPopper className="relative text-white/30" size={80} />
                                                )}
                                                <div className="absolute bottom-0 inset-x-0 h-1.5 bg-[#af1c15]" />
                                            </div>
                                            <div className="p-6 md:p-8 flex flex-col">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className={`px-3 py-1 text-[10px] font-black uppercase rounded-full tracking-wide ${status.chip}`}>{status.label}</span>
                                                    {f.edition && <span className="text-[11px] font-bold uppercase tracking-widest text-gray-400">{f.edition}</span>}
                                                </div>
                                                <h2 className="mt-3 text-3xl md:text-4xl font-black text-gray-900 tracking-tight group-hover:text-[#093a9f] transition-colors">{f.name}</h2>
                                                {f.description && <p className="mt-2 text-gray-500 line-clamp-2">{f.description}</p>}
                                                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-gray-600">
                                                    {f.start_date && <span className="flex items-center gap-1.5"><CalendarDays size={15} className="text-[#093a9f]" /> {formatDate(f.start_date)}</span>}
                                                    {f.location && <span className="flex items-center gap-1.5"><MapPin size={15} className="text-[#af1c15]" /> {f.location}</span>}
                                                    <span className="flex items-center gap-1.5"><Users size={15} className="text-gray-400" /> {fTeams.length} times</span>
                                                </div>
                                                {fTeams.length > 0 && (
                                                    <div className="mt-5 flex -space-x-2">
                                                        {fTeams.slice(0, 8).map(t => <TeamCrest key={t.id} team={t} size="sm" />)}
                                                    </div>
                                                )}
                                                <span className="mt-auto pt-6 inline-flex items-center gap-2 text-sm font-bold text-[#093a9f]">
                                                    Ver festival <ArrowRight size={15} className="group-hover:translate-x-1 transition-transform" />
                                                </span>
                                            </div>
                                        </div>
                                    </article>
                                </Link>
                            );
                        })}
                    </section>
                )}

                {past.length > 0 && (
                    <section>
                        <h2 className="text-2xl font-black text-gray-900 mb-6">Edições anteriores</h2>
                        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                            {past.map(f => {
                                const champion = teams.find(t => t.id === f.champion_team_id);
                                return (
                                    <Link key={f.id} href={`/festival/${f.id}`} className="group bg-white rounded-2xl border border-gray-100 shadow-sm p-5 hover:shadow-lg transition-all">
                                        <div className="flex items-center gap-4">
                                            {f.logo_url ? (
                                                // eslint-disable-next-line @next/next/no-img-element
                                                <img src={f.logo_url} alt="" className="w-16 h-16 object-contain" />
                                            ) : (
                                                <div className="w-16 h-16 rounded-2xl bg-blue-50 flex items-center justify-center"><PartyPopper className="text-[#093a9f]" /></div>
                                            )}
                                            <div className="min-w-0">
                                                <p className="text-[11px] font-bold text-gray-400 uppercase tracking-widest">{formatDate(f.start_date, { year: 'numeric' }) ?? f.edition}</p>
                                                <h3 className="font-black text-gray-900 truncate group-hover:text-[#093a9f]">{f.name}</h3>
                                            </div>
                                        </div>
                                        {champion && (
                                            <div className="mt-4 flex items-center gap-2.5 rounded-xl bg-amber-50 px-3 py-2">
                                                <Crown size={16} className="text-amber-500" />
                                                <TeamCrest team={champion} size="xs" />
                                                <span className="text-sm font-bold text-amber-800 truncate">{champion.name}</span>
                                            </div>
                                        )}
                                    </Link>
                                );
                            })}
                        </div>
                    </section>
                )}
            </div>
        </main>
    );
}
