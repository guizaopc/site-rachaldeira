import { notFound } from 'next/navigation';
import { getViewer, loadFestivalBundle, loadActiveMembers } from '@/lib/festival-server';
import FestivalAdmin from './festival-admin';

export const dynamic = 'force-dynamic';

export default async function AdminFestivalDetail({ params }: { params: Promise<{ festivalId: string }> }) {
    const { festivalId } = await params;
    const viewer = await getViewer();
    const bundle = await loadFestivalBundle(festivalId, viewer);
    if (!bundle) notFound();

    const allMembers = await loadActiveMembers();
    const memberMap = new Map(allMembers.map(m => [m.id, m]));
    bundle.members.forEach((m, id) => { if (!memberMap.has(id)) memberMap.set(id, m); });

    return (
        <FestivalAdmin
            festival={bundle.festival}
            teams={bundle.teams}
            players={bundle.players}
            matches={bundle.matches}
            events={bundle.events}
            members={[...memberMap.values()]}
        />
    );
}
