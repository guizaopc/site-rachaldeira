// Tipos, rótulos e cálculos do Festival da diretoria.
// Sem imports de servidor: usado também em componentes cliente.

export type FestivalStatus = 'rascunho' | 'montagem' | 'em_andamento' | 'finalizado';
export type MatchStage = 'grupos' | 'quartas' | 'semi' | 'terceiro' | 'final' | 'amistoso';
export type MatchStatus = 'agendado' | 'ao_vivo' | 'finalizado';
export type EventType = 'gol' | 'assistencia' | 'amarelo' | 'vermelho';

export interface Festival {
    id: string;
    name: string;
    edition: string | null;
    description: string | null;
    rules: string | null;
    prize: string | null;
    location: string | null;
    start_date: string | null;
    end_date: string | null;
    draft_deadline: string | null;
    logo_url: string | null;
    banner_url: string | null;
    status: FestivalStatus;
    max_players_per_team: number;
    champion_team_id: string | null;
    stream_url?: string | null;
    created_at: string;
}

export interface FestivalMember {
    id: string;
    name: string;
    photo_url: string | null;
    position: string | null;
}

export interface FestivalTeam {
    id: string;
    festival_id: string;
    captain_member_id: string;
    name: string;
    short_name: string | null;
    slogan: string | null;
    logo_url: string | null;
    primary_color: string;
    secondary_color: string;
    created_at: string;
}

export interface FestivalPlayer {
    team_id: string;
    festival_id: string;
    member_id: string;
    shirt_number: number | null;
    pick_order: number | null;
    joined_at: string;
}

export interface FestivalMatch {
    id: string;
    festival_id: string;
    team_a_id: string;
    team_b_id: string;
    stage: MatchStage;
    scheduled_at: string | null;
    score_a: number | null;
    score_b: number | null;
    penalties_a: number | null;
    penalties_b: number | null;
    status: MatchStatus;
    stream_url?: string | null;
}

export interface FestivalEvent {
    id: string;
    match_id: string;
    festival_id: string;
    team_id: string;
    member_id: string;
    type: EventType;
    minute: number | null;
}

export const FESTIVAL_STATUS: Record<FestivalStatus, { label: string; chip: string }> = {
    rascunho: { label: 'Rascunho', chip: 'bg-gray-100 text-gray-600' },
    montagem: { label: 'Montagem dos times', chip: 'bg-amber-100 text-amber-700' },
    em_andamento: { label: 'Rolando', chip: 'bg-green-100 text-green-700' },
    finalizado: { label: 'Finalizado', chip: 'bg-blue-100 text-[#093a9f]' },
};

export const MATCH_STAGE: Record<MatchStage, string> = {
    grupos: 'Fase de grupos',
    quartas: 'Quartas de final',
    semi: 'Semifinal',
    terceiro: 'Disputa de 3º',
    final: 'Final',
    amistoso: 'Amistoso',
};

export const MATCH_STATUS: Record<MatchStatus, { label: string; chip: string }> = {
    agendado: { label: 'Agendado', chip: 'bg-gray-100 text-gray-600' },
    ao_vivo: { label: 'Ao vivo', chip: 'bg-red-100 text-[#af1c15]' },
    finalizado: { label: 'Encerrado', chip: 'bg-blue-50 text-[#093a9f]' },
};

export const EVENT_LABEL: Record<EventType, string> = {
    gol: 'Gol',
    assistencia: 'Assistência',
    amarelo: 'Cartão amarelo',
    vermelho: 'Cartão vermelho',
};

export const TEAM_COLOR_PRESETS = [
    '#093a9f', '#af1c15', '#0f172a', '#15803d', '#ca8a04', '#7c3aed',
    '#ea580c', '#0891b2', '#db2777', '#4b5563', '#ffffff', '#facc15',
];

export function formatDate(value: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: '2-digit', month: 'short', year: 'numeric' }) {
    if (!value) return null;
    return new Date(value).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', ...opts });
}

export function formatDateTime(value: string | null | undefined) {
    if (!value) return null;
    return new Date(value).toLocaleString('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
    });
}

/** Texto legível (preto ou branco) sobre uma cor de fundo hex. */
export function readableOn(hex: string) {
    const h = hex.replace('#', '');
    const r = parseInt(h.slice(0, 2), 16);
    const g = parseInt(h.slice(2, 4), 16);
    const b = parseInt(h.slice(4, 6), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.6 ? '#0f172a' : '#ffffff';
}

export function teamInitials(team: Pick<FestivalTeam, 'name' | 'short_name'>) {
    if (team.short_name) return team.short_name.toUpperCase();
    return team.name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 3)
        .map(w => w[0])
        .join('')
        .toUpperCase();
}

export interface StandingRow {
    team: FestivalTeam;
    played: number;
    wins: number;
    draws: number;
    losses: number;
    goalsFor: number;
    goalsAgainst: number;
    goalDiff: number;
    points: number;
    form: ('V' | 'E' | 'D')[];
}

/** Classificação por pontos corridos (só jogos encerrados que não são mata-mata/amistoso). */
export function computeStandings(teams: FestivalTeam[], matches: FestivalMatch[]): StandingRow[] {
    const rows = new Map<string, StandingRow>();
    teams.forEach(team => rows.set(team.id, {
        team, played: 0, wins: 0, draws: 0, losses: 0,
        goalsFor: 0, goalsAgainst: 0, goalDiff: 0, points: 0, form: [],
    }));

    const counted = matches
        .filter(m => m.status === 'finalizado' && m.stage === 'grupos' && m.score_a !== null && m.score_b !== null)
        .sort((a, b) => (a.scheduled_at ?? '').localeCompare(b.scheduled_at ?? ''));

    for (const m of counted) {
        const a = rows.get(m.team_a_id);
        const b = rows.get(m.team_b_id);
        if (!a || !b) continue;
        const sa = m.score_a!, sb = m.score_b!;
        a.played++; b.played++;
        a.goalsFor += sa; a.goalsAgainst += sb;
        b.goalsFor += sb; b.goalsAgainst += sa;
        if (sa > sb) { a.wins++; a.points += 3; b.losses++; a.form.push('V'); b.form.push('D'); }
        else if (sa < sb) { b.wins++; b.points += 3; a.losses++; a.form.push('D'); b.form.push('V'); }
        else { a.draws++; b.draws++; a.points++; b.points++; a.form.push('E'); b.form.push('E'); }
    }

    return [...rows.values()]
        .map(r => ({ ...r, goalDiff: r.goalsFor - r.goalsAgainst, form: r.form.slice(-5) }))
        .sort((x, y) =>
            y.points - x.points ||
            y.wins - x.wins ||
            y.goalDiff - x.goalDiff ||
            y.goalsFor - x.goalsFor ||
            x.team.name.localeCompare(y.team.name));
}

export interface LeaderRow {
    member_id: string;
    team_id: string;
    total: number;
}

/** Ranking de um tipo de lance (artilharia, assistências...). */
export function computeLeaders(events: FestivalEvent[], type: EventType, limit = 10): LeaderRow[] {
    const map = new Map<string, LeaderRow>();
    for (const e of events) {
        if (e.type !== type) continue;
        const row = map.get(e.member_id) ?? { member_id: e.member_id, team_id: e.team_id, total: 0 };
        row.total++;
        map.set(e.member_id, row);
    }
    return [...map.values()].sort((a, b) => b.total - a.total).slice(0, limit);
}

/** Vencedor de um jogo encerrado (considera pênaltis); null se empate sem pênaltis. */
export function matchWinner(m: FestivalMatch): string | null {
    if (m.status !== 'finalizado' || m.score_a === null || m.score_b === null) return null;
    if (m.score_a > m.score_b) return m.team_a_id;
    if (m.score_b > m.score_a) return m.team_b_id;
    if (m.penalties_a !== null && m.penalties_b !== null && m.penalties_a !== m.penalties_b) {
        return m.penalties_a > m.penalties_b ? m.team_a_id : m.team_b_id;
    }
    return null;
}

/**
 * ID do vídeo/live do YouTube a partir de qualquer formato de link
 * (watch?v=, youtu.be/, /live/, /embed/, /shorts/). null se não for YouTube.
 */
export function youtubeId(url: string | null | undefined): string | null {
    if (!url) return null;
    let u: URL;
    try { u = new URL(url.trim()); } catch { return null; }
    const host = u.hostname.replace(/^www\.|^m\./, '');
    const ok = (id: string | null | undefined) => (id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null);
    if (host === 'youtu.be') return ok(u.pathname.slice(1).split('/')[0]);
    if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
        if (u.pathname === '/watch') return ok(u.searchParams.get('v'));
        const m = u.pathname.match(/^\/(live|embed|shorts)\/([^/?#]+)/);
        if (m) return ok(m[2]);
    }
    return null;
}

/** Link que vale para um jogo: o do próprio jogo ou, se não tiver, o do festival. */
export function streamFor(match: Pick<FestivalMatch, 'stream_url'> | null | undefined, festival: Pick<Festival, 'stream_url'>) {
    return youtubeId(match?.stream_url) ?? youtubeId(festival.stream_url);
}
