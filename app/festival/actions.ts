'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { getViewer, type Viewer } from '@/lib/festival-server';
import { youtubeId, type FestivalStatus, type MatchStage, type MatchStatus, type EventType } from '@/lib/festival';

type Result<T = {}> = ({ ok: true } & T) | { ok: false; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX = /^#[0-9a-fA-F]{6}$/;
const BUCKET = 'Fotos camp-times';
const IMAGE_TYPES: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp',
    'image/gif': 'gif',
};
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const FESTIVAL_STATUSES: FestivalStatus[] = ['rascunho', 'montagem', 'em_andamento', 'finalizado'];
const STAGES: MatchStage[] = ['grupos', 'quartas', 'semi', 'terceiro', 'final', 'amistoso'];
const MATCH_STATUSES: MatchStatus[] = ['agendado', 'ao_vivo', 'finalizado'];
const EVENT_TYPES: EventType[] = ['gol', 'assistencia', 'amarelo', 'vermelho'];

// ------------------------------------------------------------------
// Helpers
// ------------------------------------------------------------------

function text(value: unknown, max: number): string | null {
    if (typeof value !== 'string') return null;
    const v = value.trim();
    return v ? v.slice(0, max) : null;
}

function dateOrNull(value: unknown): string | null {
    if (typeof value !== 'string' || !value.trim()) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function intOrNull(value: unknown, min: number, max: number): number | null {
    if (value === null || value === undefined || value === '') return null;
    const n = Number(value);
    if (!Number.isInteger(n) || n < min || n > max) return null;
    return n;
}

/** Valida o link da transmissão: vazio vira null; precisa ser do YouTube. */
function streamUrl(value: unknown): { ok: true; value: string | null } | { ok: false; error: string } {
    const v = text(value, 500);
    if (!v) return { ok: true, value: null };
    if (!youtubeId(v)) return { ok: false, error: 'Use um link de vídeo ou live do YouTube (ex.: youtube.com/live/...).' };
    return { ok: true, value: v };
}

function refresh(festivalId: string, teamId?: string) {
    revalidatePath('/festival');
    revalidatePath(`/festival/${festivalId}`);
    if (teamId) revalidatePath(`/festival/${festivalId}/times/${teamId}`);
    revalidatePath('/admin/festival');
    revalidatePath(`/admin/festival/${festivalId}`);
}

async function requireAdmin(): Promise<{ viewer: Viewer } | { error: string }> {
    const viewer = await getViewer();
    if (!viewer) return { error: 'Faça login para continuar.' };
    if (!viewer.isAdmin) return { error: 'Apenas a diretoria pode fazer isso.' };
    return { viewer };
}

/** Admin/diretor ou o capitão do time. */
async function requireTeamManager(teamId: string, scope: 'identity' | 'roster') {
    if (!UUID.test(teamId)) return { error: 'Time inválido.' } as const;
    const viewer = await getViewer();
    if (!viewer) return { error: 'Faça login para continuar.' } as const;

    const db = createAdminClient();
    const { data: team } = await db.from('festival_teams').select('*').eq('id', teamId).maybeSingle();
    if (!team) return { error: 'Time não encontrado.' } as const;
    const { data: festival } = await db.from('festivals').select('*').eq('id', team.festival_id).maybeSingle();
    if (!festival) return { error: 'Festival não encontrado.' } as const;

    const isCaptain = !!viewer.memberId && viewer.memberId === team.captain_member_id;
    if (!viewer.isAdmin && !isCaptain) return { error: 'Só o capitão deste time pode editá-lo.' } as const;

    if (!viewer.isAdmin) {
        if (festival.status === 'finalizado') return { error: 'O festival já terminou.' } as const;
        if (scope === 'roster') {
            if (festival.status !== 'montagem') return { error: 'A montagem dos times está fechada.' } as const;
            if (festival.draft_deadline && new Date(festival.draft_deadline) < new Date()) {
                return { error: 'O prazo para montar o elenco acabou.' } as const;
            }
        }
    }
    return { viewer, team, festival, db } as const;
}

async function uploadImage(file: unknown, folder: string): Promise<Result<{ url: string }>> {
    if (!(file instanceof File) || file.size === 0) return { ok: false, error: 'Selecione uma imagem.' };
    const ext = IMAGE_TYPES[file.type];
    if (!ext) return { ok: false, error: 'Use PNG, JPG, WEBP ou GIF.' };
    if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: 'A imagem precisa ter até 5 MB.' };

    const db = createAdminClient();
    const path = `festival/${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await db.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
    if (error) return { ok: false, error: 'Falha ao enviar a imagem: ' + error.message };
    const { data } = db.storage.from(BUCKET).getPublicUrl(path);
    return { ok: true, url: data.publicUrl };
}

// ------------------------------------------------------------------
// Festival (diretoria)
// ------------------------------------------------------------------

export interface FestivalInput {
    id?: string;
    name: string;
    edition?: string;
    description?: string;
    rules?: string;
    prize?: string;
    location?: string;
    start_date?: string;
    end_date?: string;
    draft_deadline?: string;
    status: FestivalStatus;
    max_players_per_team: number;
    stream_url?: string;
}

export async function saveFestival(input: FestivalInput): Promise<Result<{ id: string }>> {
    const auth = await requireAdmin();
    if ('error' in auth) return { ok: false, error: auth.error };

    const name = text(input.name, 120);
    if (!name) return { ok: false, error: 'Dê um nome ao festival.' };
    if (!FESTIVAL_STATUSES.includes(input.status)) return { ok: false, error: 'Status inválido.' };
    const maxPlayers = intOrNull(input.max_players_per_team, 1, 40);
    if (maxPlayers === null) return { ok: false, error: 'Máximo de jogadores deve ser entre 1 e 40.' };
    const stream = streamUrl(input.stream_url);
    if (!stream.ok) return stream;

    const row = {
        name,
        edition: text(input.edition, 60),
        description: text(input.description, 5000),
        rules: text(input.rules, 10000),
        prize: text(input.prize, 500),
        location: text(input.location, 300),
        start_date: dateOrNull(input.start_date),
        end_date: dateOrNull(input.end_date),
        draft_deadline: dateOrNull(input.draft_deadline),
        status: input.status,
        max_players_per_team: maxPlayers,
        ...(input.stream_url !== undefined ? { stream_url: stream.value } : {}),
    };

    const db = createAdminClient();
    if (input.id) {
        if (!UUID.test(input.id)) return { ok: false, error: 'Festival inválido.' };
        const { error } = await db.from('festivals').update(row).eq('id', input.id);
        if (error) return { ok: false, error: error.message };
        refresh(input.id);
        return { ok: true, id: input.id };
    }

    const { data, error } = await db
        .from('festivals')
        .insert({ ...row, created_by: auth.viewer.userId })
        .select('id')
        .single();
    if (error || !data) return { ok: false, error: error?.message ?? 'Erro ao criar festival.' };
    refresh(data.id);
    return { ok: true, id: data.id };
}

export async function deleteFestival(festivalId: string): Promise<Result> {
    const auth = await requireAdmin();
    if ('error' in auth) return { ok: false, error: auth.error };
    if (!UUID.test(festivalId)) return { ok: false, error: 'Festival inválido.' };
    const { error } = await createAdminClient().from('festivals').delete().eq('id', festivalId);
    if (error) return { ok: false, error: error.message };
    revalidatePath('/festival');
    revalidatePath('/admin/festival');
    return { ok: true };
}

export async function uploadFestivalImage(festivalId: string, kind: 'logo' | 'banner', formData: FormData): Promise<Result<{ url: string }>> {
    const auth = await requireAdmin();
    if ('error' in auth) return { ok: false, error: auth.error };
    if (!UUID.test(festivalId) || (kind !== 'logo' && kind !== 'banner')) return { ok: false, error: 'Pedido inválido.' };

    const up = await uploadImage(formData.get('file'), festivalId);
    if (!up.ok) return up;
    const { error } = await createAdminClient()
        .from('festivals')
        .update(kind === 'logo' ? { logo_url: up.url } : { banner_url: up.url })
        .eq('id', festivalId);
    if (error) return { ok: false, error: error.message };
    refresh(festivalId);
    return up;
}

export async function setChampion(festivalId: string, teamId: string | null): Promise<Result> {
    const auth = await requireAdmin();
    if ('error' in auth) return { ok: false, error: auth.error };
    if (!UUID.test(festivalId) || (teamId && !UUID.test(teamId))) return { ok: false, error: 'Pedido inválido.' };

    const db = createAdminClient();
    if (teamId) {
        const { data: team } = await db.from('festival_teams').select('id').eq('id', teamId).eq('festival_id', festivalId).maybeSingle();
        if (!team) return { ok: false, error: 'Time não pertence a este festival.' };
    }
    const { error } = await db.from('festivals').update({ champion_team_id: teamId }).eq('id', festivalId);
    if (error) return { ok: false, error: error.message };
    refresh(festivalId);
    return { ok: true };
}

// ------------------------------------------------------------------
// Capitães / times (diretoria)
// ------------------------------------------------------------------

export async function addCaptain(festivalId: string, memberId: string): Promise<Result<{ teamId: string }>> {
    const auth = await requireAdmin();
    if ('error' in auth) return { ok: false, error: auth.error };
    if (!UUID.test(festivalId) || !UUID.test(memberId)) return { ok: false, error: 'Pedido inválido.' };

    const db = createAdminClient();
    const { data: member } = await db.from('members').select('id, name').eq('id', memberId).maybeSingle();
    if (!member) return { ok: false, error: 'Integrante não encontrado.' };

    const { data: taken } = await db
        .from('festival_team_players')
        .select('team_id')
        .eq('festival_id', festivalId)
        .eq('member_id', memberId)
        .maybeSingle();
    if (taken) return { ok: false, error: `${member.name} já está em um time deste festival.` };

    const firstName = String(member.name).split(' ')[0];
    const { data: team, error } = await db
        .from('festival_teams')
        .insert({ festival_id: festivalId, captain_member_id: memberId, name: `Time do ${firstName}`.slice(0, 60) })
        .select('id')
        .single();
    if (error || !team) return { ok: false, error: error?.message ?? 'Erro ao criar time.' };

    // O capitão já entra no próprio elenco
    await db.from('festival_team_players').insert({
        team_id: team.id, festival_id: festivalId, member_id: memberId, pick_order: 0,
    });

    refresh(festivalId, team.id);
    return { ok: true, teamId: team.id };
}

export async function removeTeam(teamId: string): Promise<Result> {
    const auth = await requireAdmin();
    if ('error' in auth) return { ok: false, error: auth.error };
    if (!UUID.test(teamId)) return { ok: false, error: 'Time inválido.' };
    const db = createAdminClient();
    const { data: team } = await db.from('festival_teams').select('festival_id').eq('id', teamId).maybeSingle();
    if (!team) return { ok: false, error: 'Time não encontrado.' };
    const { error } = await db.from('festival_teams').delete().eq('id', teamId);
    if (error) return { ok: false, error: error.message };
    refresh(team.festival_id);
    return { ok: true };
}

// ------------------------------------------------------------------
// Time (capitão ou diretoria)
// ------------------------------------------------------------------

export interface TeamInput {
    name: string;
    short_name?: string;
    slogan?: string;
    primary_color: string;
    secondary_color: string;
}

export async function updateTeam(teamId: string, input: TeamInput): Promise<Result> {
    const ctx = await requireTeamManager(teamId, 'identity');
    if ('error' in ctx) return { ok: false, error: ctx.error! };

    const name = text(input.name, 60);
    if (!name) return { ok: false, error: 'O time precisa de um nome.' };
    if (!HEX.test(input.primary_color) || !HEX.test(input.secondary_color)) return { ok: false, error: 'Cor inválida.' };
    const shortName = text(input.short_name, 4)?.toUpperCase() ?? null;

    const { data: clash } = await ctx.db
        .from('festival_teams')
        .select('id')
        .eq('festival_id', ctx.team.festival_id)
        .ilike('name', name.replace(/[%_\\]/g, '\\$&'))
        .neq('id', teamId)
        .maybeSingle();
    if (clash) return { ok: false, error: 'Já existe um time com esse nome no festival.' };

    const { error } = await ctx.db.from('festival_teams').update({
        name,
        short_name: shortName,
        slogan: text(input.slogan, 140),
        primary_color: input.primary_color.toLowerCase(),
        secondary_color: input.secondary_color.toLowerCase(),
    }).eq('id', teamId);
    if (error) return { ok: false, error: error.message };
    refresh(ctx.team.festival_id, teamId);
    return { ok: true };
}

export async function uploadTeamLogo(teamId: string, formData: FormData): Promise<Result<{ url: string }>> {
    const ctx = await requireTeamManager(teamId, 'identity');
    if ('error' in ctx) return { ok: false, error: ctx.error! };

    const up = await uploadImage(formData.get('file'), `${ctx.team.festival_id}/times/${teamId}`);
    if (!up.ok) return up;
    const { error } = await ctx.db.from('festival_teams').update({ logo_url: up.url }).eq('id', teamId);
    if (error) return { ok: false, error: error.message };
    refresh(ctx.team.festival_id, teamId);
    return up;
}

export async function addPlayer(teamId: string, memberId: string): Promise<Result> {
    const ctx = await requireTeamManager(teamId, 'roster');
    if ('error' in ctx) return { ok: false, error: ctx.error! };
    if (!UUID.test(memberId)) return { ok: false, error: 'Integrante inválido.' };

    const { data: member } = await ctx.db.from('members').select('id, name, is_active').eq('id', memberId).maybeSingle();
    if (!member || member.is_active === false) return { ok: false, error: 'Integrante não disponível.' };

    const { data: roster } = await ctx.db
        .from('festival_team_players')
        .select('member_id, pick_order')
        .eq('team_id', teamId);
    const current = roster ?? [];
    if (current.length >= ctx.festival.max_players_per_team) {
        return { ok: false, error: `Elenco cheio (máximo de ${ctx.festival.max_players_per_team}).` };
    }

    const { data: taken } = await ctx.db
        .from('festival_team_players')
        .select('team_id')
        .eq('festival_id', ctx.team.festival_id)
        .eq('member_id', memberId)
        .maybeSingle();
    if (taken) return { ok: false, error: `${member.name} já foi escolhido por outro time.` };

    const nextPick = Math.max(0, ...current.map(p => p.pick_order ?? 0)) + 1;
    const { error } = await ctx.db.from('festival_team_players').insert({
        team_id: teamId, festival_id: ctx.team.festival_id, member_id: memberId, pick_order: nextPick,
    });
    if (error) {
        if (error.code === '23505') return { ok: false, error: `${member.name} acabou de ser escolhido por outro time.` };
        return { ok: false, error: error.message };
    }
    refresh(ctx.team.festival_id, teamId);
    return { ok: true };
}

export async function removePlayer(teamId: string, memberId: string): Promise<Result> {
    const ctx = await requireTeamManager(teamId, 'roster');
    if ('error' in ctx) return { ok: false, error: ctx.error! };
    if (!UUID.test(memberId)) return { ok: false, error: 'Integrante inválido.' };
    if (memberId === ctx.team.captain_member_id) return { ok: false, error: 'O capitão não pode sair do próprio time.' };

    const { error } = await ctx.db.from('festival_team_players').delete().eq('team_id', teamId).eq('member_id', memberId);
    if (error) return { ok: false, error: error.message };
    refresh(ctx.team.festival_id, teamId);
    return { ok: true };
}

export async function setShirtNumber(teamId: string, memberId: string, number: number | null): Promise<Result> {
    const ctx = await requireTeamManager(teamId, 'identity');
    if ('error' in ctx) return { ok: false, error: ctx.error! };
    if (!UUID.test(memberId)) return { ok: false, error: 'Integrante inválido.' };
    const shirt = number === null ? null : intOrNull(number, 0, 99);
    if (number !== null && shirt === null) return { ok: false, error: 'Número entre 0 e 99.' };

    if (shirt !== null) {
        const { data: clash } = await ctx.db
            .from('festival_team_players')
            .select('member_id')
            .eq('team_id', teamId)
            .eq('shirt_number', shirt)
            .neq('member_id', memberId)
            .maybeSingle();
        if (clash) return { ok: false, error: `A camisa ${shirt} já tem dono.` };
    }

    const { error } = await ctx.db
        .from('festival_team_players')
        .update({ shirt_number: shirt })
        .eq('team_id', teamId)
        .eq('member_id', memberId);
    if (error) return { ok: false, error: error.message };
    refresh(ctx.team.festival_id, teamId);
    return { ok: true };
}

// ------------------------------------------------------------------
// Jogos (diretoria)
// ------------------------------------------------------------------

export interface MatchInput {
    festival_id: string;
    team_a_id: string;
    team_b_id: string;
    stage: MatchStage;
    scheduled_at?: string;
}

export async function createMatch(input: MatchInput): Promise<Result> {
    const auth = await requireAdmin();
    if ('error' in auth) return { ok: false, error: auth.error };
    if (![input.festival_id, input.team_a_id, input.team_b_id].every(id => UUID.test(id))) return { ok: false, error: 'Pedido inválido.' };
    if (input.team_a_id === input.team_b_id) return { ok: false, error: 'Escolha dois times diferentes.' };
    if (!STAGES.includes(input.stage)) return { ok: false, error: 'Fase inválida.' };

    const db = createAdminClient();
    const { count } = await db
        .from('festival_teams')
        .select('id', { count: 'exact', head: true })
        .eq('festival_id', input.festival_id)
        .in('id', [input.team_a_id, input.team_b_id]);
    if (count !== 2) return { ok: false, error: 'Os times precisam ser deste festival.' };

    const { error } = await db.from('festival_matches').insert({
        festival_id: input.festival_id,
        team_a_id: input.team_a_id,
        team_b_id: input.team_b_id,
        stage: input.stage,
        scheduled_at: dateOrNull(input.scheduled_at),
    });
    if (error) return { ok: false, error: error.message };
    refresh(input.festival_id);
    return { ok: true };
}

/** Cria todos-contra-todos na fase de grupos (pula confrontos que já existem). */
export async function generateRoundRobin(festivalId: string): Promise<Result<{ created: number }>> {
    const auth = await requireAdmin();
    if ('error' in auth) return { ok: false, error: auth.error };
    if (!UUID.test(festivalId)) return { ok: false, error: 'Festival inválido.' };

    const db = createAdminClient();
    const [{ data: teams }, { data: existing }] = await Promise.all([
        db.from('festival_teams').select('id').eq('festival_id', festivalId).order('created_at'),
        db.from('festival_matches').select('team_a_id, team_b_id').eq('festival_id', festivalId).eq('stage', 'grupos'),
    ]);
    const ids = (teams ?? []).map(t => t.id as string);
    if (ids.length < 2) return { ok: false, error: 'Cadastre pelo menos dois times.' };

    const seen = new Set((existing ?? []).map(m => [m.team_a_id, m.team_b_id].sort().join(':')));
    const rows: { festival_id: string; team_a_id: string; team_b_id: string; stage: MatchStage }[] = [];
    for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
            const key = [ids[i], ids[j]].sort().join(':');
            if (seen.has(key)) continue;
            rows.push({ festival_id: festivalId, team_a_id: ids[i], team_b_id: ids[j], stage: 'grupos' });
        }
    }
    if (rows.length === 0) return { ok: true, created: 0 };
    const { error } = await db.from('festival_matches').insert(rows);
    if (error) return { ok: false, error: error.message };
    refresh(festivalId);
    return { ok: true, created: rows.length };
}

export interface MatchUpdate {
    id: string;
    scheduled_at?: string | null;
    stage?: MatchStage;
    score_a?: number | null;
    score_b?: number | null;
    penalties_a?: number | null;
    penalties_b?: number | null;
    status?: MatchStatus;
    stream_url?: string | null;
}

export async function updateMatch(input: MatchUpdate): Promise<Result> {
    const auth = await requireAdmin();
    if ('error' in auth) return { ok: false, error: auth.error };
    if (!UUID.test(input.id)) return { ok: false, error: 'Jogo inválido.' };

    const patch: Record<string, unknown> = {};
    if (input.scheduled_at !== undefined) patch.scheduled_at = dateOrNull(input.scheduled_at);
    if (input.stage !== undefined) {
        if (!STAGES.includes(input.stage)) return { ok: false, error: 'Fase inválida.' };
        patch.stage = input.stage;
    }
    if (input.status !== undefined) {
        if (!MATCH_STATUSES.includes(input.status)) return { ok: false, error: 'Status inválido.' };
        patch.status = input.status;
    }
    if (input.stream_url !== undefined) {
        const stream = streamUrl(input.stream_url);
        if (!stream.ok) return stream;
        patch.stream_url = stream.value;
    }
    for (const key of ['score_a', 'score_b', 'penalties_a', 'penalties_b'] as const) {
        if (input[key] === undefined) continue;
        const v = input[key] === null ? null : intOrNull(input[key], 0, 99);
        if (input[key] !== null && v === null) return { ok: false, error: 'Placar inválido.' };
        patch[key] = v;
    }

    const db = createAdminClient();
    const { data, error } = await db.from('festival_matches').update(patch).eq('id', input.id).select('festival_id').single();
    if (error || !data) return { ok: false, error: error?.message ?? 'Jogo não encontrado.' };
    refresh(data.festival_id);
    return { ok: true };
}

export async function deleteMatch(matchId: string): Promise<Result> {
    const auth = await requireAdmin();
    if ('error' in auth) return { ok: false, error: auth.error };
    if (!UUID.test(matchId)) return { ok: false, error: 'Jogo inválido.' };
    const db = createAdminClient();
    const { data } = await db.from('festival_matches').delete().eq('id', matchId).select('festival_id').maybeSingle();
    if (data) refresh(data.festival_id);
    return { ok: true };
}

/** Registra um lance. Gol soma 1 no placar do time automaticamente. */
export async function addMatchEvent(matchId: string, memberId: string, type: EventType, minute: number | null): Promise<Result> {
    const auth = await requireAdmin();
    if ('error' in auth) return { ok: false, error: auth.error };
    if (!UUID.test(matchId) || !UUID.test(memberId) || !EVENT_TYPES.includes(type)) return { ok: false, error: 'Pedido inválido.' };

    const db = createAdminClient();
    const { data: match } = await db.from('festival_matches').select('*').eq('id', matchId).maybeSingle();
    if (!match) return { ok: false, error: 'Jogo não encontrado.' };

    const { data: player } = await db
        .from('festival_team_players')
        .select('team_id')
        .eq('festival_id', match.festival_id)
        .eq('member_id', memberId)
        .in('team_id', [match.team_a_id, match.team_b_id])
        .maybeSingle();
    if (!player) return { ok: false, error: 'Esse jogador não está em nenhum dos dois times.' };

    const { error } = await db.from('festival_match_events').insert({
        match_id: matchId,
        festival_id: match.festival_id,
        team_id: player.team_id,
        member_id: memberId,
        type,
        minute: intOrNull(minute, 0, 200),
    });
    if (error) return { ok: false, error: error.message };

    if (type === 'gol') {
        const key = player.team_id === match.team_a_id ? 'score_a' : 'score_b';
        await db.from('festival_matches').update({ [key]: (match[key] ?? 0) + 1 }).eq('id', matchId);
    }
    refresh(match.festival_id);
    return { ok: true };
}

export async function deleteMatchEvent(eventId: string): Promise<Result> {
    const auth = await requireAdmin();
    if ('error' in auth) return { ok: false, error: auth.error };
    if (!UUID.test(eventId)) return { ok: false, error: 'Lance inválido.' };

    const db = createAdminClient();
    const { data: ev } = await db.from('festival_match_events').delete().eq('id', eventId).select('*').maybeSingle();
    if (!ev) return { ok: true };

    if (ev.type === 'gol') {
        const { data: match } = await db.from('festival_matches').select('*').eq('id', ev.match_id).maybeSingle();
        if (match) {
            const key = ev.team_id === match.team_a_id ? 'score_a' : 'score_b';
            await db.from('festival_matches').update({ [key]: Math.max(0, (match[key] ?? 0) - 1) }).eq('id', match.id);
        }
    }
    refresh(ev.festival_id);
    return { ok: true };
}
