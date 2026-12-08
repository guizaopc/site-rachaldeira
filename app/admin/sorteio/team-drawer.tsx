'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Users, Shuffle, AlertCircle, UserPlus, X, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';

interface Member {
    id: string;
    name: string;
    photo_url: string | null;
    position: string | null;
    level?: number;
}

interface TeamDrawerProps {
    confirmedMembers: Member[];
    nonConfirmedMembers: Member[];
    rachaLocation: string;
    rachaDate: string;
}

const TEAM_SIZE = 5;

function buildSnakeSlots(numTeams: number, teamCapacities: number[]): number[] {
    const slots: number[] = [];
    const fills = new Array(numTeams).fill(0);
    const total = teamCapacities.reduce((a, b) => a + b, 0);
    let round = 0;
    while (slots.length < total) {
        const isForward = round % 2 === 0;
        for (let i = 0; i < numTeams; i++) {
            const t = isForward ? i : numTeams - 1 - i;
            if (fills[t] < teamCapacities[t] && slots.length < total) {
                slots.push(t);
                fills[t]++;
            }
        }
        round++;
    }
    return slots;
}

const lvl = (m: Member) => m.level || 1;

// Fisher-Yates: embaralhamento uniforme de verdade
function shuffle<T>(arr: T[]): T[] {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
}

// Ordena por nível com um "ruído" aleatório, para jogadores de níveis
// próximos trocarem de posição entre um sorteio e outro
const LEVEL_NOISE = 1.2;
function noisySortByLevel(arr: Member[]): Member[] {
    return shuffle(arr)
        .map(m => ({ m, k: lvl(m) + (Math.random() - 0.5) * LEVEL_NOISE }))
        .sort((a, b) => b.k - a.k)
        .map(x => x.m);
}

function isGK(pos: string | null) {
    if (!pos) return false;
    const p = pos.toLowerCase();
    return p.includes('gol') || p.includes('gk');
}

function isDEF(pos: string | null) {
    if (!pos) return false;
    const p = pos.toLowerCase();
    return p.includes('zag') || p.includes('bec');
}

// Gera uma divisão candidata: snake draft com ruído de nível e ordem de escolha aleatória
function buildCandidate(players: Member[], teamCapacities: number[]): Member[][] {
    const numTeams = teamCapacities.length;
    const newTeams: Member[][] = Array.from({ length: numTeams }, () => []);

    // Ordem aleatória de quem "escolhe" primeiro no snake
    const order = shuffle(Array.from({ length: numTeams }, (_, i) => i));
    const slots = buildSnakeSlots(numTeams, order.map(t => teamCapacities[t])).map(i => order[i]);

    const defs = noisySortByLevel(players.filter(m => isDEF(m.position)));
    const others = players.filter(m => !isDEF(m.position));

    let idx = 0;
    const assign = (list: Member[]) => {
        for (const p of list) {
            if (idx < slots.length) {
                newTeams[slots[idx]].push(p);
                idx++;
            }
        }
    };

    // 2 zagueiros por time
    assign(defs.slice(0, numTeams * 2));
    // Restante (zagueiros excedentes + meias/atacantes) equilibrado por nível
    assign(noisySortByLevel([...defs.slice(numTeams * 2), ...others]));

    return newTeams;
}

// Quanto menor, mais equilibrado (diferença de média de nível + diferença de zagueiros)
function balanceScore(teams: Member[][]): number {
    const filled = teams.filter(t => t.length > 0);
    if (filled.length < 2) return 0;
    const avgs = filled.map(t => t.reduce((s, m) => s + lvl(m), 0) / t.length);
    const defCounts = filled.map(t => t.filter(m => isDEF(m.position)).length);
    return (Math.max(...avgs) - Math.min(...avgs)) + 0.3 * (Math.max(...defCounts) - Math.min(...defCounts));
}

// Fração de duplas de companheiros do sorteio anterior que continuam juntas (0 a 1)
function similarity(teams: Member[][], previous: Member[][]): number {
    if (previous.length === 0) return 0;
    const prevTeamOf = new Map<string, number>();
    previous.forEach((t, i) => t.forEach(m => prevTeamOf.set(m.id, i)));
    let prevPairs = 0;
    let keptPairs = 0;
    for (const team of teams) {
        for (let i = 0; i < team.length; i++) {
            for (let j = i + 1; j < team.length; j++) {
                const a = prevTeamOf.get(team[i].id);
                const b = prevTeamOf.get(team[j].id);
                if (a !== undefined && a === b) keptPairs++;
            }
        }
    }
    for (const t of previous) prevPairs += (t.length * (t.length - 1)) / 2;
    return prevPairs === 0 ? 0 : keptPairs / prevPairs;
}

const CANDIDATES = 400;
const BALANCE_TOLERANCE = 0.3; // aceita times até 0,3 de média de nível acima do melhor equilíbrio encontrado

function drawTeams(members: Member[], previous: Member[][] = []): Member[][] {
    const selectedMembers = members.filter(m => !isGK(m.position));
    const totalPlayers = selectedMembers.length;
    if (totalPlayers === 0) return [];

    const numTeams = Math.max(2, Math.ceil(totalPlayers / TEAM_SIZE));
    const remainder = totalPlayers % TEAM_SIZE;

    // Primeiros (numTeams-1) times com 5, o último com o resto (se não for divisível por 5)
    const teamCapacities = Array.from({ length: numTeams }, (_, i) =>
        remainder === 0 || i < numTeams - 1 ? TEAM_SIZE : remainder
    );

    // Gera vários sorteios possíveis e avalia cada um
    const candidates = Array.from({ length: CANDIDATES }, () => {
        const teams = buildCandidate(selectedMembers, teamCapacities);
        return { teams, balance: balanceScore(teams), sim: similarity(teams, previous) };
    });

    // Mantém só os bem equilibrados
    const best = Math.min(...candidates.map(c => c.balance));
    const balanced = candidates.filter(c => c.balance <= best + BALANCE_TOLERANCE);

    // Num re-sorteio, prioriza os que mais mudam em relação ao anterior
    // (escolhe aleatoriamente entre os 5 mais diferentes, para não ficar previsível)
    const pool = previous.length > 0
        ? [...balanced].sort((a, b) => a.sim - b.sim).slice(0, 5)
        : balanced;

    return pool[Math.floor(Math.random() * pool.length)].teams;
}

const TEAM_COLORS = [
    'border-t-blue-600',
    'border-t-red-500',
    'border-t-green-500',
    'border-t-yellow-500',
    'border-t-purple-500',
];

const TEAM_LABELS = ['Time 1', 'Time 2', 'Time 3', 'Time 4', 'Time 5'];

export function TeamDrawer({ confirmedMembers, nonConfirmedMembers, rachaLocation, rachaDate }: TeamDrawerProps) {
    const [extraMembers, setExtraMembers] = useState<Member[]>([]);
    const [teams, setTeams] = useState<Member[][]>([]);
    const [isShuffling, setIsShuffling] = useState(false);
    const [addDialogOpen, setAddDialogOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchDialogQuery, setSearchDialogQuery] = useState('');

    const allMembers = [...confirmedMembers, ...extraMembers];

    const [selectedMemberIds, setSelectedMemberIds] = useState<Set<string>>(
        new Set(confirmedMembers.map(m => m.id))
    );

    const handleToggleMember = (memberId: string) => {
        setSelectedMemberIds(prev => {
            const newSet = new Set(prev);
            if (newSet.has(memberId)) newSet.delete(memberId);
            else newSet.add(memberId);
            return newSet;
        });
    };

    const handleAddExtra = (member: Member) => {
        setExtraMembers(prev => [...prev, member]);
        setSelectedMemberIds(prev => new Set([...prev, member.id]));
    };

    const handleRemoveExtra = (memberId: string) => {
        setExtraMembers(prev => prev.filter(m => m.id !== memberId));
        setSelectedMemberIds(prev => {
            const newSet = new Set(prev);
            newSet.delete(memberId);
            return newSet;
        });
    };

    const availableToAdd = nonConfirmedMembers.filter(
        m => !extraMembers.some(e => e.id === m.id)
    );

    const sortedMembers = [...allMembers].sort((a, b) =>
        a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' })
    );

    const filteredMembers = searchQuery.trim()
        ? sortedMembers.filter(m => m.name.toLowerCase().includes(searchQuery.toLowerCase()))
        : sortedMembers;

    const filteredAvailableToAdd = searchDialogQuery.trim()
        ? availableToAdd.filter(m => m.name.toLowerCase().includes(searchDialogQuery.toLowerCase()))
        : availableToAdd;

    const handleDrawTeams = () => {
        const selected = allMembers.filter(m => selectedMemberIds.has(m.id));
        if (selected.length === 0) return;
        setIsShuffling(true);
        setTimeout(() => {
            setTeams(prev => drawTeams(selected, prev));
            setIsShuffling(false);
        }, 800);
    };

    return (
        <div className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-bold text-gray-900">Sorteio de Times</h2>
                    <p className="text-gray-500">
                        Racha: {rachaDate} • {rachaLocation}
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-700 bg-white px-3 py-1 rounded-full border">
                        {selectedMemberIds.size} / {allMembers.length} Selecionados
                    </span>
                    <Button onClick={handleDrawTeams} disabled={isShuffling || selectedMemberIds.size === 0}>
                        <Shuffle className={`mr-2 h-4 w-4 ${isShuffling ? 'animate-spin' : ''}`} />
                        {isShuffling ? 'Sorteando...' : teams.length > 0 ? 'Sortear Novamente' : 'Sortear Times'}
                    </Button>
                </div>
            </div>

            {allMembers.length === 0 && (
                <Alert>
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Nenhum confirmado</AlertTitle>
                    <AlertDescription>
                        Ninguém confirmou presença neste racha ainda.
                    </AlertDescription>
                </Alert>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Lista de Confirmados */}
                <div className="lg:col-span-1">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-sm font-medium flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <Users className="h-4 w-4" />
                                    <span>Lista de Jogadores</span>
                                </div>
                            </CardTitle>
                            <div className="flex gap-2 mt-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setSelectedMemberIds(new Set(allMembers.map(m => m.id)))}
                                    className="flex-1 text-xs"
                                >
                                    Todos
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setSelectedMemberIds(new Set())}
                                    className="flex-1 text-xs"
                                >
                                    Nenhum
                                </Button>
                                <Dialog open={addDialogOpen} onOpenChange={v => { setAddDialogOpen(v); if (!v) setSearchDialogQuery(''); }}>
                                    <DialogTrigger asChild>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="text-xs"
                                            disabled={availableToAdd.length === 0}
                                        >
                                            <UserPlus className="h-3 w-3 mr-1" />
                                            Adicionar
                                        </Button>
                                    </DialogTrigger>
                                    <DialogContent className="max-w-sm">
                                        <DialogHeader>
                                            <DialogTitle>Adicionar Jogador</DialogTitle>
                                        </DialogHeader>
                                        <div className="relative mb-3">
                                            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-gray-400" />
                                            <Input
                                                placeholder="Pesquisar..."
                                                value={searchDialogQuery}
                                                onChange={e => setSearchDialogQuery(e.target.value)}
                                                className="pl-8 h-8 text-sm"
                                            />
                                        </div>
                                        <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                                            {availableToAdd.length === 0 ? (
                                                <p className="text-sm text-gray-400 text-center py-4">
                                                    Todos os membros ativos já estão na lista.
                                                </p>
                                            ) : filteredAvailableToAdd.length === 0 ? (
                                                <p className="text-sm text-gray-400 text-center py-4">Nenhum jogador encontrado.</p>
                                            ) : (
                                                filteredAvailableToAdd.map(member => (
                                                    <div
                                                        key={member.id}
                                                        className="flex items-center gap-3 p-2 rounded-lg border bg-gray-50 hover:bg-gray-100 cursor-pointer"
                                                        onClick={() => {
                                                            handleAddExtra(member);
                                                            setAddDialogOpen(false);
                                                        }}
                                                    >
                                                        <Avatar className="h-8 w-8">
                                                            <AvatarImage src={member.photo_url || ''} />
                                                            <AvatarFallback>{member.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                                                        </Avatar>
                                                        <div className="flex-1 min-w-0">
                                                            <p className="text-sm font-medium text-gray-900 truncate">{member.name}</p>
                                                            <p className="text-xs text-gray-500">{member.position || 'Sem posição'}</p>
                                                        </div>
                                                        <UserPlus className="h-4 w-4 text-blue-500 flex-shrink-0" />
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </DialogContent>
                                </Dialog>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <div className="relative mb-3">
                                <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-gray-400" />
                                <Input
                                    placeholder="Pesquisar jogador..."
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                    className="pl-8 h-8 text-sm"
                                />
                            </div>
                            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-2">
                                {filteredMembers.length === 0 && searchQuery && (
                                    <p className="text-sm text-gray-400 text-center py-4">Nenhum jogador encontrado.</p>
                                )}
                                {filteredMembers.map((member) => {
                                    const isExtra = extraMembers.some(e => e.id === member.id);

                                    return (
                                        <div
                                            key={member.id}
                                            onClick={() => handleToggleMember(member.id)}
                                            className={`flex items-center gap-3 p-2 rounded-lg cursor-pointer transition-all border ${selectedMemberIds.has(member.id)
                                                ? 'bg-blue-50 border-blue-200 hover:bg-blue-100'
                                                : 'bg-gray-50 border-gray-100 hover:bg-gray-100'
                                                }`}
                                        >
                                            <input
                                                type="checkbox"
                                                checked={selectedMemberIds.has(member.id)}
                                                onChange={() => { }}
                                                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                            />
                                            <Avatar className="h-8 w-8">
                                                <AvatarImage src={member.photo_url || ''} />
                                                <AvatarFallback>{member.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                                            </Avatar>
                                            <div className="flex-1 min-w-0">
                                                <p className="text-sm font-medium text-gray-900 truncate">{member.name}</p>
                                                <p className="text-xs text-gray-500 truncate">{member.position || 'Sem posição'}</p>
                                            </div>
                                            {isExtra && (
                                                <button
                                                    onClick={e => { e.stopPropagation(); handleRemoveExtra(member.id); }}
                                                    className="text-gray-400 hover:text-red-500 flex-shrink-0"
                                                    title="Remover"
                                                >
                                                    <X className="h-3 w-3" />
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Times Gerados */}
                <div className="lg:col-span-2">
                    {teams.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {teams.map((team, index) => (
                                <Card key={index} className={`border-t-4 ${TEAM_COLORS[index] || 'border-t-gray-400'} shadow-sm hover:shadow-md transition-shadow`}>
                                    <CardHeader className="pb-3 border-b bg-gray-50/50">
                                        <div className="flex justify-between items-center">
                                            <CardTitle className="text-lg">{TEAM_LABELS[index] || `Time ${index + 1}`}</CardTitle>
                                            <span className="text-xs font-semibold text-gray-500 bg-gray-100 px-2 py-1 rounded-full">
                                                {team.length} Jogadores
                                            </span>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="pt-4">
                                        <div className="space-y-3">
                                            {team.map((member) => (
                                                <div key={member.id} className="flex items-center gap-3">
                                                    <Avatar className="h-8 w-8 border border-gray-200">
                                                        <AvatarImage src={member.photo_url || ''} />
                                                        <AvatarFallback>{member.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                                                    </Avatar>
                                                    <div>
                                                        <p className="text-sm font-medium text-gray-900">{member.name}</p>
                                                        <p className="text-xs text-gray-500">{member.position || 'Sem posição'}</p>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center p-12 text-center text-gray-400 border-2 border-dashed rounded-lg bg-gray-50">
                            <Shuffle className="h-12 w-12 mb-4 opacity-20" />
                            <h3 className="text-lg font-medium text-gray-900 mb-1">Pronto para sortear</h3>
                            <p className="text-sm max-w-sm">
                                Clique em "Sortear Times" para gerar as equipes com base nos jogadores selecionados.
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
