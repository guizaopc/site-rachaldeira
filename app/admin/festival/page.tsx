import Link from 'next/link';
import { PartyPopper, ArrowRight, Users, CalendarDays } from 'lucide-react';
import { createAdminClient } from '@/lib/supabase/admin';
import { FESTIVAL_STATUS, formatDate, type Festival } from '@/lib/festival';
import NewFestivalButton from './new-festival-button';

export const dynamic = 'force-dynamic';

export default async function AdminFestivalPage() {
    const db = createAdminClient();
    const { data } = await db.from('festivals').select('*').order('created_at', { ascending: false });
    const festivals = (data ?? []) as Festival[];
    const { data: teams } = await db.from('festival_teams').select('festival_id');
    const count = (id: string) => (teams ?? []).filter(t => t.festival_id === id).length;

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-black text-gray-900 flex items-center gap-3"><PartyPopper className="text-[#af1c15]" /> Festival</h1>
                    <p className="text-gray-500 mt-1">Crie o festival, defina os capitães e acompanhe os jogos.</p>
                </div>
                <NewFestivalButton />
            </div>

            {festivals.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-12 text-center text-gray-500">
                    Nenhum festival ainda. Clique em <strong>Novo festival</strong> para começar.
                </div>
            ) : (
                <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {festivals.map(f => (
                        <Link key={f.id} href={`/admin/festival/${f.id}`} className="group bg-white rounded-2xl border border-gray-100 shadow-sm p-5 hover:shadow-lg transition-all">
                            <div className="flex items-start gap-4">
                                {f.logo_url ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={f.logo_url} alt="" className="w-14 h-14 object-contain" />
                                ) : (
                                    <div className="w-14 h-14 rounded-xl bg-blue-50 flex items-center justify-center"><PartyPopper className="text-[#093a9f]" /></div>
                                )}
                                <div className="min-w-0 flex-1">
                                    <span className={`px-2 py-0.5 text-[10px] font-black uppercase rounded-full ${FESTIVAL_STATUS[f.status].chip}`}>{FESTIVAL_STATUS[f.status].label}</span>
                                    <h2 className="mt-1.5 font-black text-lg text-gray-900 truncate group-hover:text-[#093a9f]">{f.name}</h2>
                                    <div className="mt-1 flex gap-4 text-xs text-gray-500">
                                        <span className="flex items-center gap-1"><Users size={12} /> {count(f.id)} times</span>
                                        {f.start_date && <span className="flex items-center gap-1"><CalendarDays size={12} /> {formatDate(f.start_date)}</span>}
                                    </div>
                                </div>
                                <ArrowRight size={18} className="text-gray-300 group-hover:text-[#093a9f]" />
                            </div>
                        </Link>
                    ))}
                </div>
            )}
        </div>
    );
}
