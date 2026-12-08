import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { resolveMemberId } from '@/lib/resolve-member';
import type {
    Festival, FestivalTeam, FestivalPlayer, FestivalMatch, FestivalEvent, FestivalMember,
} from '@/lib/festival';

export interface Viewer {
    userId: string;
    memberId: string | null;
    isAdmin: boolean;
}

/** Quem está vendo a página (null se não logado). Admin = admin ou diretor. */
export async function getViewer(): Promise<Viewer | null> {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    const { memberId, role } = await resolveMemberId(user);
    return { userId: user.id, memberId, isAdmin: role === 'admin' || role === 'director' };
}

export interface FestivalBundle {
    festival: Festival;
    teams: FestivalTeam[];
    players: FestivalPlayer[];
    matches: FestivalMatch[];
    events: FestivalEvent[];
    members: Map<string, FestivalMember>;
}

/**
 * Carrega tudo de um festival. Usa a service role porque a página decide o que
 * mostrar (rascunho só para admin) e precisa dos dados de integrantes.
 */
export async function loadFestivalBundle(festivalId: string, viewer: Viewer | null): Promise<FestivalBundle | null> {
    if (!/^[0-9a-f-]{36}$/i.test(festivalId)) return null;
    const db = createAdminClient();

    const { data: festival } = await db.from('festivals').select('*').eq('id', festivalId).maybeSingle();
    if (!festival) return null;
    if (festival.status === 'rascunho' && !viewer?.isAdmin) return null;

    const [teamsRes, playersRes, matchesRes, eventsRes] = await Promise.all([
        db.from('festival_teams').select('*').eq('festival_id', festivalId).order('created_at'),
        db.from('festival_team_players').select('*').eq('festival_id', festivalId).order('pick_order', { nullsFirst: false }),
        db.from('festival_matches').select('*').eq('festival_id', festivalId).order('scheduled_at', { nullsFirst: false }),
        db.from('festival_match_events').select('*').eq('festival_id', festivalId).order('minute', { nullsFirst: false }),
    ]);

    const teams = (teamsRes.data ?? []) as FestivalTeam[];
    const players = (playersRes.data ?? []) as FestivalPlayer[];

    const memberIds = new Set<string>([
        ...teams.map(t => t.captain_member_id),
        ...players.map(p => p.member_id),
    ]);
    const members = new Map<string, FestivalMember>();
    if (memberIds.size > 0) {
        const { data } = await db
            .from('members')
            .select('id, name, photo_url, position')
            .in('id', [...memberIds]);
        (data ?? []).forEach(m => members.set(m.id, m as FestivalMember));
    }

    return {
        festival: festival as Festival,
        teams,
        players,
        matches: (matchesRes.data ?? []) as FestivalMatch[],
        events: (eventsRes.data ?? []) as FestivalEvent[],
        members,
    };
}

/** Integrantes ativos, para escolher capitães e jogadores. */
export async function loadActiveMembers(): Promise<FestivalMember[]> {
    const { data } = await createAdminClient()
        .from('members')
        .select('id, name, photo_url, position, is_active')
        .order('name');
    return ((data ?? []) as (FestivalMember & { is_active: boolean | null })[])
        .filter(m => m.is_active !== false)
        .map(({ id, name, photo_url, position }) => ({ id, name, photo_url, position }));
}

export interface LiveNow {
    festivalId: string;
    festivalName: string;
    hasStream: boolean;
    match: { team_a: FestivalTeam; team_b: FestivalTeam; score_a: number | null; score_b: number | null } | null;
}

/**
 * Festival com jogo ao vivo agora (ou em andamento com transmissão no ar).
 * Usado pelo selo do menu e pelo aviso da home. Nunca lança erro.
 */
export async function getLiveNow(): Promise<LiveNow | null> {
    try {
        const db = createAdminClient();
        const { data: liveMatch } = await db
            .from('festival_matches')
            .select('*, festival:festival_id (id, name, status, stream_url)')
            .eq('status', 'ao_vivo')
            .order('updated_at', { ascending: false })
            .limit(1)
            .maybeSingle();

        const fest = (liveMatch as any)?.festival;
        if (liveMatch && fest && fest.status !== 'rascunho') {
            const { data: teams } = await db.from('festival_teams').select('*').in('id', [liveMatch.team_a_id, liveMatch.team_b_id]);
            const a = teams?.find(t => t.id === liveMatch.team_a_id);
            const b = teams?.find(t => t.id === liveMatch.team_b_id);
            return {
                festivalId: fest.id,
                festivalName: fest.name,
                hasStream: !!(liveMatch.stream_url || fest.stream_url),
                match: a && b ? { team_a: a, team_b: b, score_a: liveMatch.score_a, score_b: liveMatch.score_b } : null,
            };
        }

        const { data: streaming } = await db
            .from('festivals')
            .select('id, name')
            .eq('status', 'em_andamento')
            .not('stream_url', 'is', null)
            .limit(1)
            .maybeSingle();
        if (streaming) return { festivalId: streaming.id, festivalName: streaming.name, hasStream: true, match: null };
        return null;
    } catch {
        return null;
    }
}
