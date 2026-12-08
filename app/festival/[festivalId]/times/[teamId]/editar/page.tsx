import { notFound, redirect } from 'next/navigation';
import { getViewer, loadFestivalBundle, loadActiveMembers } from '@/lib/festival-server';
import TeamEditor from './team-editor';

export const dynamic = 'force-dynamic';

export default async function EditTeamPage({ params }: { params: Promise<{ festivalId: string; teamId: string }> }) {
    const { festivalId, teamId } = await params;
    const viewer = await getViewer();
    if (!viewer) redirect('/login');

    const bundle = await loadFestivalBundle(festivalId, viewer);
    if (!bundle) notFound();
    const team = bundle.teams.find(t => t.id === teamId);
    if (!team) notFound();

    const canEdit = viewer.isAdmin || viewer.memberId === team.captain_member_id;
    if (!canEdit) redirect(`/festival/${festivalId}/times/${teamId}`);

    const { festival, players, teams } = bundle;
    const takenBy = new Map(players.map(p => [p.member_id, p.team_id]));
    const allMembers = await loadActiveMembers();
    const memberMap = new Map(allMembers.map(m => [m.id, m]));
    bundle.members.forEach((m, id) => { if (!memberMap.has(id)) memberMap.set(id, m); });

    const rosterLockedReason = viewer.isAdmin
        ? null
        : festival.status === 'finalizado' ? 'O festival já terminou.'
        : festival.status !== 'montagem' ? 'A montagem dos times está fechada. Só a diretoria pode mexer no elenco agora.'
        : festival.draft_deadline && new Date(festival.draft_deadline) < new Date() ? 'O prazo para montar o elenco acabou.'
        : null;

    return (
        <TeamEditor
            festival={{ id: festival.id, name: festival.name, max_players_per_team: festival.max_players_per_team, draft_deadline: festival.draft_deadline, status: festival.status }}
            team={team}
            roster={players.filter(p => p.team_id === team.id).map(p => ({ ...p, member: memberMap.get(p.member_id) ?? null }))}
            available={allMembers
                .filter(m => !takenBy.has(m.id))}
            otherTeams={teams.filter(t => t.id !== team.id).map(t => ({ id: t.id, name: t.name, count: players.filter(p => p.team_id === t.id).length }))}
            rosterLockedReason={rosterLockedReason}
            identityLocked={!viewer.isAdmin && festival.status === 'finalizado'}
            isAdmin={viewer.isAdmin}
        />
    );
}
