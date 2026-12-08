'use client';

import { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import {
    ArrowLeft, Check, Crown, ExternalLink, Image as ImageIcon, Loader2, Plus, Save, Shield, Shuffle,
    Swords, Trash2, UserPlus, Pencil, ChevronDown, ChevronUp, Info,
} from 'lucide-react';
import {
    addCaptain, addMatchEvent, createMatch, deleteFestival, deleteMatch, deleteMatchEvent, generateRoundRobin,
    removeTeam, saveFestival, setChampion, updateMatch, uploadFestivalImage,
} from '@/app/festival/actions';
import {
    EVENT_LABEL, FESTIVAL_STATUS, MATCH_STAGE, MATCH_STATUS,
    type EventType, type Festival, type FestivalEvent, type FestivalMatch, type FestivalMember,
    type FestivalPlayer, type FestivalStatus, type FestivalTeam, type MatchStage, type MatchStatus,
} from '@/lib/festival';
import { TeamCrest } from '@/components/festival/team-crest';
import { MemberAvatar } from '@/components/festival/member-avatar';
import { ImageUpload } from '@/components/festival/image-upload';
import { cn } from '@/lib/utils';

interface Props {
    festival: Festival;
    teams: FestivalTeam[];
    players: FestivalPlayer[];
    matches: FestivalMatch[];
    events: FestivalEvent[];
    members: FestivalMember[];
}

type Res = { ok: boolean; error?: string };

/** ISO -> valor de <input type="datetime-local"> no fuso do navegador. */
function toLocalInput(iso: string | null) {
    if (!iso) return '';
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function fromLocalInput(v: string) {
    return v ? new Date(v).toISOString() : '';
}

const inputCls = 'mt-1.5 w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#093a9f]/30 focus:border-[#093a9f]';
const labelCls = 'text-xs font-bold uppercase tracking-wider text-gray-500';

function Card({ title, icon: Icon, children, aside }: { title: string; icon: any; children: React.ReactNode; aside?: React.ReactNode }) {
    return (
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm">
            <div className="px-6 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-black text-lg text-gray-900 flex items-center gap-2"><Icon size={19} className="text-[#093a9f]" /> {title}</h2>
                {aside}
            </div>
            <div className="p-6">{children}</div>
        </section>
    );
}

export default function FestivalAdmin({ festival, teams, players, matches, events, members }: Props) {
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [busy, setBusy] = useState<string | null>(null);

    const memberMap = useMemo(() => new Map(members.map(m => [m.id, m])), [members]);
    const teamMap = useMemo(() => new Map(teams.map(t => [t.id, t])), [teams]);
    const takenIds = useMemo(() => new Set(players.map(p => p.member_id)), [players]);

    async function run(key: string, fn: () => Promise<Res>, success?: string) {
        setBusy(key);
        const res = await fn();
        setBusy(null);
        if (!res.ok) { toast.error(res.error ?? 'Erro'); return false; }
        if (success) toast.success(success);
        router.refresh();
        return true;
    }

    // ---------------- Dados do festival ----------------
    const [form, setForm] = useState({
        name: festival.name,
        edition: festival.edition ?? '',
        description: festival.description ?? '',
        rules: festival.rules ?? '',
        prize: festival.prize ?? '',
        location: festival.location ?? '',
        start_date: toLocalInput(festival.start_date),
        end_date: toLocalInput(festival.end_date),
        draft_deadline: toLocalInput(festival.draft_deadline),
        status: festival.status,
        max_players_per_team: festival.max_players_per_team,
        stream_url: festival.stream_url ?? '',
    });
    const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm(f => ({ ...f, [k]: v }));

    function saveInfo() {
        startTransition(async () => {
            const res = await saveFestival({
                id: festival.id,
                ...form,
                start_date: fromLocalInput(form.start_date),
                end_date: fromLocalInput(form.end_date),
                draft_deadline: fromLocalInput(form.draft_deadline),
            });
            if (!res.ok) toast.error(res.error);
            else { toast.success('Festival salvo!'); router.refresh(); }
        });
    }

    // ---------------- Capitães ----------------
    const [captainId, setCaptainId] = useState('');
    const captainOptions = members.filter(m => !takenIds.has(m.id));

    // ---------------- Jogos ----------------
    const [newMatch, setNewMatch] = useState({ team_a_id: '', team_b_id: '', stage: 'grupos' as MatchStage, scheduled_at: '' });
    const [openMatch, setOpenMatch] = useState<string | null>(null);

    return (
        <div className="space-y-6 pb-16">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <Link href="/admin/festival" className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-gray-400 hover:text-gray-700"><ArrowLeft size={13} /> Festivais</Link>
                    <h1 className="text-3xl font-black text-gray-900 mt-1">{festival.name}</h1>
                </div>
                <Link href={`/festival/${festival.id}`} target="_blank" className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-bold text-gray-700 hover:bg-gray-50">
                    <ExternalLink size={15} /> Ver página pública
                </Link>
            </div>

            {festival.status === 'rascunho' && (
                <div className="rounded-2xl bg-amber-50 border border-amber-100 p-4 flex gap-3 text-amber-800 text-sm">
                    <Info size={18} className="flex-shrink-0 mt-0.5" />
                    <p>Este festival está em <strong>rascunho</strong> e só a diretoria enxerga. Mude o status para <strong>Montagem dos times</strong> quando quiser que os capitães comecem a escolher.</p>
                </div>
            )}

            <div className="grid xl:grid-cols-[1.1fr_1fr] gap-6 items-start">
                {/* ================= Dados ================= */}
                <Card title="Dados do festival" icon={Pencil}>
                    <div className="grid sm:grid-cols-2 gap-4">
                        <label className="sm:col-span-2"><span className={labelCls}>Nome</span>
                            <input className={inputCls} value={form.name} maxLength={120} onChange={e => set('name', e.target.value)} /></label>
                        <label><span className={labelCls}>Edição</span>
                            <input className={inputCls} value={form.edition} maxLength={60} placeholder="1ª edição" onChange={e => set('edition', e.target.value)} /></label>
                        <label><span className={labelCls}>Status</span>
                            <select className={inputCls} value={form.status} onChange={e => set('status', e.target.value as FestivalStatus)}>
                                {Object.entries(FESTIVAL_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                            </select></label>
                        <label><span className={labelCls}>Início</span>
                            <input type="datetime-local" className={inputCls} value={form.start_date} onChange={e => set('start_date', e.target.value)} /></label>
                        <label><span className={labelCls}>Término</span>
                            <input type="datetime-local" className={inputCls} value={form.end_date} onChange={e => set('end_date', e.target.value)} /></label>
                        <label><span className={labelCls}>Prazo para montar elencos</span>
                            <input type="datetime-local" className={inputCls} value={form.draft_deadline} onChange={e => set('draft_deadline', e.target.value)} /></label>
                        <label><span className={labelCls}>Máx. jogadores por time</span>
                            <input type="number" min={1} max={40} className={inputCls} value={form.max_players_per_team} onChange={e => set('max_players_per_team', Number(e.target.value))} /></label>
                        <label><span className={labelCls}>Local</span>
                            <input className={inputCls} value={form.location} maxLength={300} onChange={e => set('location', e.target.value)} /></label>
                        <label><span className={labelCls}>Premiação</span>
                            <input className={inputCls} value={form.prize} maxLength={500} placeholder="Troféu + churrasco pago pelos perdedores" onChange={e => set('prize', e.target.value)} /></label>
                        <label className="sm:col-span-2"><span className={labelCls}>Transmissão ao vivo (link do YouTube)</span>
                            <input className={inputCls} value={form.stream_url} maxLength={500} placeholder="https://youtube.com/live/..." onChange={e => set('stream_url', e.target.value)} />
                            <span className="block mt-1 text-[11px] text-gray-400">Aparece no topo do festival enquanto houver jogo ao vivo. Cada jogo pode ter um link próprio, que tem prioridade.</span></label>
                        <label className="sm:col-span-2"><span className={labelCls}>Sobre o festival</span>
                            <textarea rows={3} className={inputCls} value={form.description} maxLength={5000} onChange={e => set('description', e.target.value)} /></label>
                        <label className="sm:col-span-2"><span className={labelCls}>Regulamento</span>
                            <textarea rows={5} className={inputCls} value={form.rules} maxLength={10000} placeholder={'1. Jogos de 20 minutos\n2. Vitória 3 pts, empate 1 pt\n...'} onChange={e => set('rules', e.target.value)} /></label>
                    </div>
                    <button onClick={saveInfo} disabled={pending || !form.name.trim()} className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#093a9f] hover:bg-[#072d7c] text-white px-6 py-2.5 text-sm font-bold disabled:opacity-40">
                        {pending ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Salvar dados
                    </button>
                </Card>

                <div className="space-y-6">
                    {/* ================= Imagens ================= */}
                    <Card title="Logo e capa" icon={ImageIcon}>
                        <div className="grid sm:grid-cols-2 gap-4">
                            <div className="rounded-2xl bg-gray-50 p-4 flex flex-col items-center gap-3">
                                <div className="w-28 h-28 flex items-center justify-center">
                                    {festival.logo_url
                                        // eslint-disable-next-line @next/next/no-img-element
                                        ? <img src={festival.logo_url} alt="" className="max-w-full max-h-full object-contain" />
                                        : <ImageIcon className="text-gray-300" size={40} />}
                                </div>
                                <ImageUpload label={festival.logo_url ? 'Trocar logo' : 'Subir logo'} upload={fd => uploadFestivalImage(festival.id, 'logo', fd)} onDone={() => router.refresh()} />
                            </div>
                            <div className="rounded-2xl bg-gray-50 p-4 flex flex-col items-center gap-3">
                                <div className="w-full h-28 rounded-xl overflow-hidden bg-[#093a9f] flex items-center justify-center">
                                    {festival.banner_url
                                        // eslint-disable-next-line @next/next/no-img-element
                                        ? <img src={festival.banner_url} alt="" className="w-full h-full object-cover" />
                                        : <ImageIcon className="text-white/30" size={40} />}
                                </div>
                                <ImageUpload label={festival.banner_url ? 'Trocar capa' : 'Subir capa'} maxSide={1920} upload={fd => uploadFestivalImage(festival.id, 'banner', fd)} onDone={() => router.refresh()} />
                            </div>
                        </div>
                    </Card>

                    {/* ================= Campeão ================= */}
                    <Card title="Campeão" icon={Crown}>
                        <div className="flex gap-2">
                            <select
                                className={cn(inputCls, 'mt-0')}
                                value={festival.champion_team_id ?? ''}
                                onChange={e => run('champion', () => setChampion(festival.id, e.target.value || null), 'Campeão atualizado!')}
                            >
                                <option value="">— ainda sem campeão —</option>
                                {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                            </select>
                            {busy === 'champion' && <Loader2 className="animate-spin text-gray-400 self-center" size={18} />}
                        </div>
                        <p className="text-xs text-gray-400 mt-2">Ao definir, a página do festival ganha o banner de campeão. Lembre de mudar o status para Finalizado.</p>
                    </Card>
                </div>
            </div>

            {/* ================= Capitães e times ================= */}
            <Card
                title={`Capitães e times (${teams.length})`}
                icon={Shield}
                aside={
                    <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (captainId) run('captain', () => addCaptain(festival.id, captainId), 'Capitão adicionado!').then(ok => ok && setCaptainId('')); }}>
                        <select className="rounded-full border border-gray-200 px-3 py-2 text-sm bg-white min-w-[220px]" value={captainId} onChange={e => setCaptainId(e.target.value)}>
                            <option value="">Escolher capitão…</option>
                            {captainOptions.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                        </select>
                        <button type="submit" disabled={!captainId || busy === 'captain'} className="inline-flex items-center gap-1.5 rounded-full bg-[#af1c15] hover:bg-[#c62b23] text-white px-4 py-2 text-sm font-bold disabled:opacity-40">
                            {busy === 'captain' ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />} Adicionar
                        </button>
                    </form>
                }
            >
                {teams.length === 0 ? (
                    <p className="text-sm text-gray-500 text-center py-6">Adicione os capitães. Cada um ganha um time e pode editar nome, logo, cores e escolher os jogadores.</p>
                ) : (
                    <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
                        {teams.map(t => {
                            const roster = players.filter(p => p.team_id === t.id);
                            const cap = memberMap.get(t.captain_member_id);
                            return (
                                <div key={t.id} className="rounded-2xl border border-gray-100 p-4 flex items-center gap-3">
                                    <TeamCrest team={t} size="sm" />
                                    <div className="min-w-0 flex-1">
                                        <p className="font-bold text-gray-900 truncate">{t.name}</p>
                                        <p className="text-xs text-gray-500 truncate flex items-center gap-1.5">
                                            <MemberAvatar member={cap} size="xs" className="!w-4 !h-4 !ring-0" /> {cap?.name} · {roster.length}/{festival.max_players_per_team}
                                        </p>
                                    </div>
                                    <Link href={`/festival/${festival.id}/times/${t.id}/editar`} className="p-2 rounded-full text-gray-400 hover:text-[#093a9f] hover:bg-blue-50" title="Editar time">
                                        <Pencil size={15} />
                                    </Link>
                                    <button
                                        onClick={() => { if (confirm(`Remover ${t.name}? O elenco e os jogos dele serão apagados.`)) run(`team-${t.id}`, () => removeTeam(t.id), 'Time removido'); }}
                                        className="p-2 rounded-full text-gray-400 hover:text-[#af1c15] hover:bg-red-50" title="Remover time"
                                    >
                                        {busy === `team-${t.id}` ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </Card>

            {/* ================= Jogos ================= */}
            <Card
                title={`Jogos (${matches.length})`}
                icon={Swords}
                aside={
                    <button
                        onClick={() => run('rr', async () => {
                            const r = await generateRoundRobin(festival.id);
                            if (r.ok) toast.success(r.created ? `${r.created} jogos criados` : 'Todos os confrontos já existem');
                            return r;
                        })}
                        disabled={teams.length < 2 || busy === 'rr'}
                        className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 px-4 py-2 text-sm font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-40"
                    >
                        {busy === 'rr' ? <Loader2 size={14} className="animate-spin" /> : <Shuffle size={14} />} Gerar todos contra todos
                    </button>
                }
            >
                {/* Novo jogo */}
                <form
                    className="grid sm:grid-cols-2 lg:grid-cols-[1fr_1fr_160px_200px_auto] gap-2 items-end mb-6 p-4 rounded-2xl bg-gray-50"
                    onSubmit={e => {
                        e.preventDefault();
                        run('match', () => createMatch({ festival_id: festival.id, ...newMatch, scheduled_at: fromLocalInput(newMatch.scheduled_at) }), 'Jogo criado!')
                            .then(ok => ok && setNewMatch(m => ({ ...m, team_a_id: '', team_b_id: '' })));
                    }}
                >
                    <label><span className={labelCls}>Mandante</span>
                        <select className={inputCls} value={newMatch.team_a_id} onChange={e => setNewMatch(m => ({ ...m, team_a_id: e.target.value }))}>
                            <option value="">—</option>
                            {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select></label>
                    <label><span className={labelCls}>Visitante</span>
                        <select className={inputCls} value={newMatch.team_b_id} onChange={e => setNewMatch(m => ({ ...m, team_b_id: e.target.value }))}>
                            <option value="">—</option>
                            {teams.filter(t => t.id !== newMatch.team_a_id).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select></label>
                    <label><span className={labelCls}>Fase</span>
                        <select className={inputCls} value={newMatch.stage} onChange={e => setNewMatch(m => ({ ...m, stage: e.target.value as MatchStage }))}>
                            {Object.entries(MATCH_STAGE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                        </select></label>
                    <label><span className={labelCls}>Data/hora</span>
                        <input type="datetime-local" className={inputCls} value={newMatch.scheduled_at} onChange={e => setNewMatch(m => ({ ...m, scheduled_at: e.target.value }))} /></label>
                    <button type="submit" disabled={!newMatch.team_a_id || !newMatch.team_b_id || busy === 'match'} className="h-[42px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#093a9f] text-white px-4 text-sm font-bold disabled:opacity-40">
                        {busy === 'match' ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Criar
                    </button>
                </form>

                {matches.length === 0 ? (
                    <p className="text-sm text-gray-500 text-center py-4">Nenhum jogo cadastrado.</p>
                ) : (
                    <div className="space-y-3">
                        {matches.map(m => (
                            <MatchRow
                                key={m.id}
                                match={m}
                                teamMap={teamMap}
                                players={players}
                                memberMap={memberMap}
                                events={events.filter(e => e.match_id === m.id)}
                                open={openMatch === m.id}
                                onToggle={() => setOpenMatch(openMatch === m.id ? null : m.id)}
                                run={run}
                                busy={busy}
                            />
                        ))}
                    </div>
                )}
            </Card>

            {/* ================= Zona de perigo ================= */}
            <div className="rounded-2xl border border-red-100 bg-red-50/50 p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="font-bold text-[#af1c15]">Excluir festival</p>
                    <p className="text-sm text-gray-500">Apaga times, elencos, jogos e lances. Não dá para desfazer.</p>
                </div>
                <button
                    onClick={async () => {
                        if (!confirm(`Excluir "${festival.name}" de vez?`)) return;
                        const res = await deleteFestival(festival.id);
                        if (!res.ok) toast.error(res.error);
                        else { toast.success('Festival excluído'); router.push('/admin/festival'); }
                    }}
                    className="inline-flex items-center gap-2 rounded-full bg-[#af1c15] hover:bg-[#c62b23] text-white px-5 py-2 text-sm font-bold"
                >
                    <Trash2 size={15} /> Excluir
                </button>
            </div>
        </div>
    );
}

// ------------------------------------------------------------------

function MatchRow({ match, teamMap, players, memberMap, events, open, onToggle, run, busy }: {
    match: FestivalMatch;
    teamMap: Map<string, FestivalTeam>;
    players: FestivalPlayer[];
    memberMap: Map<string, FestivalMember>;
    events: FestivalEvent[];
    open: boolean;
    onToggle: () => void;
    run: (key: string, fn: () => Promise<Res>, success?: string) => Promise<boolean>;
    busy: string | null;
}) {
    const a = teamMap.get(match.team_a_id);
    const b = teamMap.get(match.team_b_id);
    const [score, setScore] = useState({
        score_a: match.score_a?.toString() ?? '',
        score_b: match.score_b?.toString() ?? '',
        penalties_a: match.penalties_a?.toString() ?? '',
        penalties_b: match.penalties_b?.toString() ?? '',
        status: match.status,
        scheduled_at: toLocalInput(match.scheduled_at),
        stream_url: match.stream_url ?? '',
    });
    const [ev, setEv] = useState({ member_id: '', type: 'gol' as EventType, minute: '' });
    // Mantém os campos em dia quando um gol atualiza o placar no servidor
    const serverKey = `${match.score_a}-${match.score_b}-${match.status}`;
    const [lastKey, setLastKey] = useState(serverKey);
    if (serverKey !== lastKey) {
        setLastKey(serverKey);
        setScore(s => ({ ...s, score_a: match.score_a?.toString() ?? '', score_b: match.score_b?.toString() ?? '', status: match.status }));
    }

    if (!a || !b) return null;

    const num = (v: string) => (v === '' ? null : Number(v));
    const roster = players.filter(p => p.team_id === a.id || p.team_id === b.id);
    const sc = 'w-14 rounded-lg border border-gray-200 px-2 py-1.5 text-center text-lg font-black focus:outline-none focus:ring-2 focus:ring-[#093a9f]/30';

    return (
        <div className={cn('rounded-2xl border', match.status === 'ao_vivo' ? 'border-[#af1c15]/40' : 'border-gray-100')}>
            <div className="p-4 flex flex-wrap items-center gap-3">
                <span className="text-[10px] font-black uppercase tracking-widest text-gray-400 w-24 flex items-center gap-1">
                    {match.status === 'ao_vivo' && <span className="w-1.5 h-1.5 rounded-full bg-[#af1c15] animate-pulse" />}
                    {MATCH_STAGE[match.stage]}
                </span>
                <div className="flex items-center gap-2 flex-1 min-w-[260px] justify-center">
                    <span className="font-bold text-sm text-right flex-1 truncate">{a.name}</span>
                    <TeamCrest team={a} size="xs" />
                    <input className={sc} inputMode="numeric" value={score.score_a} onChange={e => setScore(s => ({ ...s, score_a: e.target.value.replace(/\D/g, '') }))} />
                    <span className="text-gray-300 font-black">×</span>
                    <input className={sc} inputMode="numeric" value={score.score_b} onChange={e => setScore(s => ({ ...s, score_b: e.target.value.replace(/\D/g, '') }))} />
                    <TeamCrest team={b} size="xs" />
                    <span className="font-bold text-sm flex-1 truncate">{b.name}</span>
                </div>
                <select className="rounded-lg border border-gray-200 px-2 py-1.5 text-sm" value={score.status} onChange={e => setScore(s => ({ ...s, status: e.target.value as MatchStatus }))}>
                    {Object.entries(MATCH_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
                <button
                    onClick={() => run(`save-${match.id}`, () => updateMatch({
                        id: match.id,
                        score_a: num(score.score_a), score_b: num(score.score_b),
                        penalties_a: num(score.penalties_a), penalties_b: num(score.penalties_b),
                        status: score.status, scheduled_at: fromLocalInput(score.scheduled_at) || null,
                        stream_url: score.stream_url,
                    }), 'Jogo salvo')}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#093a9f] text-white px-3 py-1.5 text-sm font-bold"
                >
                    {busy === `save-${match.id}` ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Salvar
                </button>
                <button onClick={onToggle} className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100" title="Detalhes e lances">
                    {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
            </div>

            {open && (
                <div className="border-t border-gray-100 p-4 grid lg:grid-cols-2 gap-6 bg-gray-50/50 rounded-b-2xl">
                    <div className="space-y-3">
                        <label className="block"><span className={labelCls}>Data/hora</span>
                            <input type="datetime-local" className={inputCls} value={score.scheduled_at} onChange={e => setScore(s => ({ ...s, scheduled_at: e.target.value }))} /></label>
                        <label className="block"><span className={labelCls}>Transmissão deste jogo (YouTube)</span>
                            <input className={inputCls} value={score.stream_url} maxLength={500} placeholder="Vazio = usa o link do festival" onChange={e => setScore(s => ({ ...s, stream_url: e.target.value }))} /></label>
                        <div>
                            <span className={labelCls}>Pênaltis (se empatar no mata-mata)</span>
                            <div className="mt-1.5 flex items-center gap-2">
                                <input className={sc} inputMode="numeric" value={score.penalties_a} onChange={e => setScore(s => ({ ...s, penalties_a: e.target.value.replace(/\D/g, '') }))} />
                                <span className="text-gray-300 font-black">×</span>
                                <input className={sc} inputMode="numeric" value={score.penalties_b} onChange={e => setScore(s => ({ ...s, penalties_b: e.target.value.replace(/\D/g, '') }))} />
                            </div>
                        </div>
                        <p className="text-xs text-gray-400">Depois de mexer aqui, clique em Salvar na linha do jogo.</p>
                        <button
                            onClick={() => { if (confirm('Apagar este jogo e seus lances?')) run(`del-${match.id}`, () => deleteMatch(match.id), 'Jogo apagado'); }}
                            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#af1c15] hover:underline"
                        >
                            <Trash2 size={14} /> Apagar jogo
                        </button>
                    </div>

                    <div>
                        <p className={labelCls}>Lances</p>
                        <form
                            className="mt-1.5 flex flex-wrap gap-2"
                            onSubmit={e => {
                                e.preventDefault();
                                if (!ev.member_id) return;
                                run(`ev-${match.id}`, () => addMatchEvent(match.id, ev.member_id, ev.type, ev.minute ? Number(ev.minute) : null), `${EVENT_LABEL[ev.type]} registrado`)
                                    .then(ok => ok && setEv(x => ({ ...x, member_id: '', minute: '' })));
                            }}
                        >
                            <select className="flex-1 min-w-[160px] rounded-lg border border-gray-200 px-2 py-1.5 text-sm" value={ev.member_id} onChange={e => setEv(x => ({ ...x, member_id: e.target.value }))}>
                                <option value="">Jogador…</option>
                                {[a, b].map(t => (
                                    <optgroup key={t.id} label={t.name}>
                                        {roster.filter(p => p.team_id === t.id).map(p => (
                                            <option key={p.member_id} value={p.member_id}>{memberMap.get(p.member_id)?.name ?? 'Jogador'}</option>
                                        ))}
                                    </optgroup>
                                ))}
                            </select>
                            <select className="rounded-lg border border-gray-200 px-2 py-1.5 text-sm" value={ev.type} onChange={e => setEv(x => ({ ...x, type: e.target.value as EventType }))}>
                                {Object.entries(EVENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                            </select>
                            <input className="w-16 rounded-lg border border-gray-200 px-2 py-1.5 text-sm" placeholder="min" inputMode="numeric" value={ev.minute} onChange={e => setEv(x => ({ ...x, minute: e.target.value.replace(/\D/g, '') }))} />
                            <button type="submit" disabled={!ev.member_id} className="inline-flex items-center gap-1 rounded-lg bg-[#af1c15] text-white px-3 py-1.5 text-sm font-bold disabled:opacity-40">
                                {busy === `ev-${match.id}` ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                            </button>
                        </form>
                        <p className="text-[11px] text-gray-400 mt-1.5">Gol soma 1 no placar automaticamente (e apagar o gol desconta).</p>
                        <ul className="mt-3 space-y-1.5">
                            {events.length === 0 && <li className="text-sm text-gray-400">Nenhum lance.</li>}
                            {events.map(e => {
                                const t = teamMap.get(e.team_id);
                                return (
                                    <li key={e.id} className="flex items-center gap-2 text-sm bg-white rounded-lg px-3 py-1.5 border border-gray-100">
                                        <span className="w-8 text-xs font-bold text-gray-400">{e.minute !== null ? `${e.minute}'` : ''}</span>
                                        {e.type === 'amarelo' && <span className="w-2.5 h-3.5 rounded-[2px] bg-yellow-400" />}
                                        {e.type === 'vermelho' && <span className="w-2.5 h-3.5 rounded-[2px] bg-red-600" />}
                                        <span className="font-semibold">{EVENT_LABEL[e.type]}</span>
                                        <span className="text-gray-600 truncate flex-1">· {memberMap.get(e.member_id)?.name} ({t?.short_name || t?.name})</span>
                                        <button onClick={() => run(`del-ev-${e.id}`, () => deleteMatchEvent(e.id))} className="text-gray-300 hover:text-[#af1c15]"><Trash2 size={14} /></button>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                </div>
            )}
        </div>
    );
}
