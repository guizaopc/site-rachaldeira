'use client';

import { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ArrowLeft, Check, Loader2, Lock, Plus, Search, Shirt, Trash2, Users, Palette, Eye } from 'lucide-react';
import { addPlayer, removePlayer, setShirtNumber, updateTeam, uploadTeamLogo } from '@/app/festival/actions';
import { TEAM_COLOR_PRESETS, formatDateTime, readableOn, type FestivalMember, type FestivalPlayer, type FestivalStatus, type FestivalTeam } from '@/lib/festival';
import { TeamCrest } from '@/components/festival/team-crest';
import { MemberAvatar } from '@/components/festival/member-avatar';
import { ImageUpload } from '@/components/festival/image-upload';
import { cn } from '@/lib/utils';

interface Props {
    festival: { id: string; name: string; max_players_per_team: number; draft_deadline: string | null; status: FestivalStatus };
    team: FestivalTeam;
    roster: (FestivalPlayer & { member: FestivalMember | null })[];
    available: FestivalMember[];
    otherTeams: { id: string; name: string; count: number }[];
    rosterLockedReason: string | null;
    identityLocked: boolean;
    isAdmin: boolean;
}

function ColorPicker({ label, value, onChange, disabled }: { label: string; value: string; onChange: (v: string) => void; disabled?: boolean }) {
    return (
        <div>
            <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">{label}</p>
            <div className="flex flex-wrap items-center gap-2">
                {TEAM_COLOR_PRESETS.map(c => (
                    <button
                        key={c}
                        type="button"
                        disabled={disabled}
                        onClick={() => onChange(c)}
                        className={cn('w-8 h-8 rounded-full ring-1 ring-gray-200 flex items-center justify-center transition-transform hover:scale-110 disabled:opacity-50',
                            value.toLowerCase() === c && 'ring-2 ring-offset-2 ring-[#093a9f]')}
                        style={{ background: c }}
                        aria-label={c}
                    >
                        {value.toLowerCase() === c && <Check size={14} style={{ color: readableOn(c) }} />}
                    </button>
                ))}
                <label className="relative w-8 h-8 rounded-full ring-1 ring-gray-200 overflow-hidden cursor-pointer bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)]" title="Outra cor">
                    <input type="color" value={value} disabled={disabled} onChange={e => onChange(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" />
                </label>
                <span className="text-xs font-mono text-gray-400 ml-1">{value}</span>
            </div>
        </div>
    );
}

export default function TeamEditor({ festival, team, roster, available, otherTeams, rosterLockedReason, identityLocked, isAdmin }: Props) {
    const router = useRouter();
    const [pending, startTransition] = useTransition();
    const [busyId, setBusyId] = useState<string | null>(null);

    const [name, setName] = useState(team.name);
    const [shortName, setShortName] = useState(team.short_name ?? '');
    const [slogan, setSlogan] = useState(team.slogan ?? '');
    const [primary, setPrimary] = useState(team.primary_color);
    const [secondary, setSecondary] = useState(team.secondary_color);
    const [logoUrl, setLogoUrl] = useState(team.logo_url);
    const [query, setQuery] = useState('');

    const preview = { ...team, name: name || 'Seu time', short_name: shortName || null, logo_url: logoUrl, primary_color: primary, secondary_color: secondary };
    const fg = readableOn(primary);
    const dirty = name !== team.name || shortName !== (team.short_name ?? '') || slogan !== (team.slogan ?? '') || primary !== team.primary_color || secondary !== team.secondary_color;
    const full = roster.length >= festival.max_players_per_team;

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        return q ? available.filter(m => m.name.toLowerCase().includes(q) || m.position?.toLowerCase().includes(q)) : available;
    }, [available, query]);

    function saveIdentity() {
        startTransition(async () => {
            const res = await updateTeam(team.id, { name, short_name: shortName, slogan, primary_color: primary, secondary_color: secondary });
            if (!res.ok) toast.error(res.error);
            else { toast.success('Time salvo!'); router.refresh(); }
        });
    }

    async function run(id: string, fn: () => Promise<{ ok: boolean; error?: string }>, success: string) {
        setBusyId(id);
        const res = await fn();
        setBusyId(null);
        if (!res.ok) toast.error(res.error ?? 'Erro');
        else { toast.success(success); router.refresh(); }
    }

    return (
        <main className="min-h-screen bg-gray-50 pb-24">
            {/* ===== Prévia ao vivo ===== */}
            <section className="relative -mt-24 overflow-hidden transition-colors duration-300" style={{ background: primary, color: fg }}>
                <div className="absolute inset-0 transition-all duration-300" style={{ background: `linear-gradient(115deg, transparent 0%, transparent 62%, ${secondary} 62%, ${secondary} 70%, transparent 70%)` }} />
                <div className="absolute inset-0 bg-gradient-to-t from-black/35 to-transparent" />
                <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-36 md:pt-40 pb-10">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <Link href={`/festival/${festival.id}`} className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest opacity-80 hover:opacity-100">
                            <ArrowLeft size={14} /> {festival.name}
                        </Link>
                        <Link href={`/festival/${festival.id}/times/${team.id}`} className="inline-flex items-center gap-1.5 rounded-full bg-black/20 hover:bg-black/30 px-4 py-1.5 text-xs font-bold">
                            <Eye size={14} /> Ver página do time
                        </Link>
                    </div>
                    <div className="mt-6 flex flex-col sm:flex-row sm:items-center gap-6">
                        <TeamCrest team={preview} size="xl" />
                        <div>
                            <p className="text-[11px] font-black uppercase tracking-widest opacity-70">{isAdmin ? 'Editando como diretoria' : 'Painel do capitão'}</p>
                            <h1 className="text-4xl sm:text-6xl font-black tracking-tight leading-[0.95]">{name || 'Seu time'}</h1>
                            {slogan && <p className="mt-2 italic opacity-85">&ldquo;{slogan}&rdquo;</p>}
                        </div>
                    </div>
                </div>
                <div className="h-[6px] transition-colors" style={{ background: secondary }} />
            </section>

            <div className="max-w-6xl mx-auto px-4 sm:px-6 mt-8 grid lg:grid-cols-[1fr_1.15fr] gap-6 items-start">
                {/* ===== Identidade ===== */}
                <section className="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 space-y-6 lg:sticky lg:top-28">
                    <h2 className="text-xl font-black text-gray-900 flex items-center gap-2"><Palette size={20} className="text-[#093a9f]" /> Identidade do time</h2>

                    <div className="flex items-center gap-4 p-4 rounded-2xl bg-gray-50">
                        <TeamCrest team={preview} size="md" />
                        <div className="flex-1">
                            <p className="font-bold text-sm text-gray-900">Escudo</p>
                            <p className="text-xs text-gray-500">PNG com fundo transparente fica melhor. Até 5 MB.</p>
                            {!identityLocked && (
                                <div className="mt-2 flex flex-wrap gap-2">
                                    <ImageUpload label={logoUrl ? 'Trocar logo' : 'Subir logo'} upload={fd => uploadTeamLogo(team.id, fd)} onDone={url => { setLogoUrl(url); router.refresh(); }} />
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="grid grid-cols-[1fr_96px] gap-3">
                        <label className="block">
                            <span className="text-xs font-bold uppercase tracking-wider text-gray-500">Nome do time</span>
                            <input value={name} maxLength={60} disabled={identityLocked} onChange={e => setName(e.target.value)}
                                className="mt-1.5 w-full rounded-xl border border-gray-200 px-3.5 py-2.5 font-semibold focus:outline-none focus:ring-2 focus:ring-[#093a9f]/30 focus:border-[#093a9f]" />
                        </label>
                        <label className="block">
                            <span className="text-xs font-bold uppercase tracking-wider text-gray-500">Sigla</span>
                            <input value={shortName} maxLength={4} disabled={identityLocked} onChange={e => setShortName(e.target.value.toUpperCase())} placeholder="RCH"
                                className="mt-1.5 w-full rounded-xl border border-gray-200 px-3.5 py-2.5 font-black uppercase tracking-widest focus:outline-none focus:ring-2 focus:ring-[#093a9f]/30 focus:border-[#093a9f]" />
                        </label>
                    </div>

                    <label className="block">
                        <span className="text-xs font-bold uppercase tracking-wider text-gray-500">Grito de guerra</span>
                        <input value={slogan} maxLength={140} disabled={identityLocked} onChange={e => setSlogan(e.target.value)} placeholder="Ex.: Aqui é raça!"
                            className="mt-1.5 w-full rounded-xl border border-gray-200 px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#093a9f]/30 focus:border-[#093a9f]" />
                    </label>

                    <ColorPicker label="Cor principal" value={primary} onChange={setPrimary} disabled={identityLocked} />
                    <ColorPicker label="Cor secundária" value={secondary} onChange={setSecondary} disabled={identityLocked} />

                    <button
                        type="button"
                        onClick={saveIdentity}
                        disabled={pending || !dirty || identityLocked || !name.trim()}
                        className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#093a9f] hover:bg-[#072d7c] text-white py-3 font-bold shadow-sm transition-colors disabled:opacity-40"
                    >
                        {pending ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                        {dirty ? 'Salvar identidade' : 'Tudo salvo'}
                    </button>
                </section>

                {/* ===== Elenco ===== */}
                <section className="space-y-6">
                    <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
                        <div className="px-6 py-5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
                            <h2 className="text-xl font-black text-gray-900 flex items-center gap-2"><Users size={20} className="text-[#093a9f]" /> Meu elenco</h2>
                            <span className={cn('text-xs font-black px-3 py-1 rounded-full', full ? 'bg-red-50 text-[#af1c15]' : 'bg-blue-50 text-[#093a9f]')}>
                                {roster.length}/{festival.max_players_per_team}
                            </span>
                        </div>
                        <div className="h-1.5 bg-gray-100">
                            <div className="h-full bg-[#093a9f] transition-all" style={{ width: `${Math.min(100, (roster.length / festival.max_players_per_team) * 100)}%` }} />
                        </div>
                        <ul>
                            {roster.map(p => {
                                const isCap = p.member_id === team.captain_member_id;
                                return (
                                    <li key={p.member_id} className="flex items-center gap-3 px-6 py-3 border-t border-gray-50 first:border-t-0">
                                        <MemberAvatar member={p.member} size="sm" />
                                        <div className="min-w-0 flex-1">
                                            <p className="font-bold text-sm text-gray-900 truncate">{p.member?.name ?? 'Jogador'}</p>
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">{isCap ? <span className="text-[#af1c15]">Capitão</span> : p.member?.position || 'Jogador'}</p>
                                        </div>
                                        <label className="flex items-center gap-1 rounded-lg bg-gray-50 px-2 py-1" title="Número da camisa">
                                            <Shirt size={13} className="text-gray-400" />
                                            <input
                                                type="number" min={0} max={99}
                                                defaultValue={p.shirt_number ?? ''}
                                                disabled={identityLocked}
                                                placeholder="nº"
                                                onBlur={e => {
                                                    const v = e.target.value === '' ? null : Number(e.target.value);
                                                    if (v === p.shirt_number) return;
                                                    run(`shirt-${p.member_id}`, () => setShirtNumber(team.id, p.member_id, v), 'Camisa atualizada');
                                                }}
                                                className="w-10 bg-transparent text-sm font-black text-center focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                                            />
                                        </label>
                                        {!isCap && !rosterLockedReason && (
                                            <button
                                                type="button"
                                                onClick={() => run(p.member_id, () => removePlayer(team.id, p.member_id), 'Jogador liberado')}
                                                disabled={busyId === p.member_id}
                                                className="p-2 rounded-full text-gray-400 hover:text-[#af1c15] hover:bg-red-50 transition-colors"
                                                title="Tirar do time"
                                            >
                                                {busyId === p.member_id ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
                                            </button>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    </div>

                    {rosterLockedReason ? (
                        <div className="rounded-2xl bg-amber-50 border border-amber-100 p-5 flex items-start gap-3 text-amber-800">
                            <Lock size={18} className="mt-0.5 flex-shrink-0" />
                            <p className="text-sm font-medium">{rosterLockedReason}</p>
                        </div>
                    ) : (
                        <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
                            <div className="px-6 py-5 border-b border-gray-100">
                                <h2 className="text-xl font-black text-gray-900">Mercado da bola</h2>
                                <p className="text-sm text-gray-500 mt-0.5">
                                    {available.length} disponíveis. Quem você escolher sai do mercado na hora.
                                    {festival.draft_deadline && <> Prazo: <strong>{formatDateTime(festival.draft_deadline)}</strong>.</>}
                                </p>
                                <div className="relative mt-4">
                                    <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
                                    <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Buscar jogador ou posição"
                                        className="w-full rounded-full border border-gray-200 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#093a9f]/30 focus:border-[#093a9f]" />
                                </div>
                            </div>
                            <ul className="max-h-[480px] overflow-y-auto">
                                {filtered.length === 0 && <li className="px-6 py-8 text-center text-sm text-gray-400">Ninguém encontrado.</li>}
                                {filtered.map(m => (
                                    <li key={m.id} className="flex items-center gap-3 px-6 py-3 border-t border-gray-50 first:border-t-0 hover:bg-gray-50/60">
                                        <MemberAvatar member={m} size="sm" />
                                        <div className="min-w-0 flex-1">
                                            <p className="font-bold text-sm text-gray-900 truncate">{m.name}</p>
                                            {m.position && <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">{m.position}</p>}
                                        </div>
                                        <button
                                            type="button"
                                            disabled={full || busyId === m.id}
                                            onClick={() => run(m.id, () => addPlayer(team.id, m.id), `${m.name.split(' ')[0]} contratado!`)}
                                            className="inline-flex items-center gap-1.5 rounded-full bg-[#af1c15] hover:bg-[#c62b23] text-white px-4 py-1.5 text-xs font-bold transition-colors disabled:opacity-30"
                                        >
                                            {busyId === m.id ? <Loader2 size={13} className="animate-spin" /> : <Plus size={13} />}
                                            Escolher
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}

                    {otherTeams.length > 0 && (
                        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                            <p className="text-xs font-black uppercase tracking-widest text-gray-400 mb-3">Rivais</p>
                            <div className="space-y-2">
                                {otherTeams.map(t => (
                                    <Link key={t.id} href={`/festival/${festival.id}/times/${t.id}`} className="flex items-center justify-between text-sm hover:text-[#093a9f]">
                                        <span className="font-semibold">{t.name}</span>
                                        <span className="text-gray-400 font-bold">{t.count}/{festival.max_players_per_team}</span>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    )}
                </section>
            </div>
        </main>
    );
}
