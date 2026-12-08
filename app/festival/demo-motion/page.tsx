// TEMPORÁRIO: só para capturar telas do motion do festival com dados de demonstração.
// Renderiza os componentes reais (TeamEditor, MatchCard) sem tocar no banco. Apagar depois da captura.
import TeamEditor from '../[festivalId]/times/[teamId]/editar/team-editor';
import { MatchCard } from '@/components/festival/match-card';
import type { FestivalMember, FestivalTeam, FestivalMatch } from '@/lib/festival';

export const dynamic = 'force-dynamic';

const FID = '00000000-0000-0000-0000-000000000001';
const m = (i: number, name: string, position: string): FestivalMember => ({ id: `00000000-0000-0000-0001-${String(i).padStart(12, '0')}`, name, photo_url: null, position });
const MEMBERS = [
    m(1, 'Zé Carlos', 'Meia'), m(2, 'Tiago Paredão', 'Goleiro'), m(3, 'Biel', 'Atacante'), m(4, 'Dudu', 'Zagueiro'),
    m(5, 'Léo Baixinho', 'Lateral'), m(6, 'Marcão', 'Zagueiro'), m(7, 'Renan', 'Volante'), m(8, 'Juninho', 'Atacante'),
    m(9, 'Caio', 'Meia'), m(10, 'Fabinho', 'Lateral'),
];

const team = (id: number, name: string, short: string | null, p: string, s: string, captain: number, slogan: string | null = null): FestivalTeam => ({
    id: `00000000-0000-0000-0002-${String(id).padStart(12, '0')}`, festival_id: FID, captain_member_id: MEMBERS[captain].id,
    name, short_name: short, slogan, logo_url: null, primary_color: p, secondary_color: s, created_at: '2026-12-01T12:00:00Z',
});

export default async function DemoMotion({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
    const sp = await searchParams;

    if (sp.view === 'jogos') {
        const panela = team(1, 'Os Panelas', 'PNL', '#0f172a', '#facc15', 0, 'Aqui é raça!');
        const dir = team(2, 'Diretoria FC', 'DIR', '#093a9f', '#af1c15', 5);
        const teams = new Map([panela, dir].map(t => [t.id, t]));
        const match: FestivalMatch = {
            id: '00000000-0000-0000-0003-000000000001', festival_id: FID, team_a_id: panela.id, team_b_id: dir.id,
            stage: 'final', scheduled_at: '2026-12-20T13:00:00Z', score_a: null, score_b: null, penalties_a: null, penalties_b: null, status: 'agendado',
        };
        return (
            <main className="min-h-screen bg-gray-50 pt-10 px-4">
                <div id="match" className="max-w-xl mx-auto">
                    <MatchCard match={match} teams={teams} festivalId={FID} />
                </div>
            </main>
        );
    }

    const n = Number(sp.roster ?? '0');
    const t = sp.named
        ? team(1, 'Os Panelas', 'PNL', '#0f172a', '#facc15', 0, 'Aqui é raça!')
        : team(1, '', null, '#093a9f', '#ffffff', 0);
    const roster = [0, ...[1, 2, 3, 4, 5, 6].slice(0, n)].map((i, k) => ({
        team_id: t.id, festival_id: FID, member_id: MEMBERS[i].id, shirt_number: [10, 1, 9, 4, 2, 3, 5][k] ?? null, pick_order: k, joined_at: '2026-12-01T12:00:00Z', member: MEMBERS[i],
    }));
    const taken = new Set(roster.map(r => r.member_id));
    return (
        <TeamEditor
            festival={{ id: FID, name: 'Festival da Diretoria', max_players_per_team: 10, draft_deadline: '2026-12-18T23:00:00Z', status: 'montagem' }}
            team={t}
            roster={roster}
            available={MEMBERS.filter(x => !taken.has(x.id))}
            otherTeams={[{ id: 'x', name: 'Diretoria FC', count: 7 }]}
            rosterLockedReason={null}
            identityLocked={false}
            isAdmin={false}
        />
    );
}
