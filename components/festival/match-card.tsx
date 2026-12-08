import Link from 'next/link';
import { Clock } from 'lucide-react';
import { TeamCrest } from './team-crest';
import { MATCH_STAGE, MATCH_STATUS, formatDateTime, matchWinner, type FestivalMatch, type FestivalTeam } from '@/lib/festival';
import { cn } from '@/lib/utils';

export function MatchCard({ match, teams, festivalId }: { match: FestivalMatch; teams: Map<string, FestivalTeam>; festivalId: string }) {
    const a = teams.get(match.team_a_id);
    const b = teams.get(match.team_b_id);
    if (!a || !b) return null;
    const winner = matchWinner(match);
    const hasScore = match.score_a !== null && match.score_b !== null;
    const status = MATCH_STATUS[match.status];

    const side = (team: FestivalTeam, score: number | null, pens: number | null, align: 'left' | 'right') => (
        <Link
            href={`/festival/${festivalId}/times/${team.id}`}
            className={cn('flex items-center gap-3 min-w-0 flex-1 group', align === 'right' && 'flex-row-reverse text-right')}
        >
            <TeamCrest team={team} size="sm" />
            <div className="min-w-0">
                <p className={cn('font-bold text-sm leading-tight truncate group-hover:text-[#093a9f] transition-colors',
                    winner && winner !== team.id ? 'text-gray-400' : 'text-gray-900')}>{team.name}</p>
                {pens !== null && <p className="text-[10px] text-gray-400 font-semibold">pên. {pens}</p>}
            </div>
            <span className="sr-only">{score ?? ''}</span>
        </Link>
    );

    return (
        <div className={cn('bg-white rounded-2xl border shadow-sm p-4', match.status === 'ao_vivo' ? 'border-[#af1c15]/40 ring-2 ring-[#af1c15]/10' : 'border-gray-100')}>
            <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">{MATCH_STAGE[match.stage]}</span>
                <span className={cn('text-[10px] font-black uppercase px-2 py-0.5 rounded-full flex items-center gap-1', status.chip)}>
                    {match.status === 'ao_vivo' && <span className="w-1.5 h-1.5 rounded-full bg-[#af1c15] animate-pulse" />}
                    {status.label}
                </span>
            </div>
            <div className="flex items-center gap-3">
                {side(a, match.score_a, match.penalties_a, 'left')}
                <div className="flex-shrink-0 text-center px-1">
                    {hasScore ? (
                        <div className="text-2xl font-black text-gray-900 tabular-nums tracking-tight">
                            {match.score_a}<span className="text-gray-300 mx-1.5">×</span>{match.score_b}
                        </div>
                    ) : (
                        <div className="text-sm font-black text-gray-300">VS</div>
                    )}
                </div>
                {side(b, match.score_b, match.penalties_b, 'right')}
            </div>
            {match.scheduled_at && (
                <p className="mt-3 pt-3 border-t border-gray-50 text-xs text-gray-500 flex items-center gap-1.5">
                    <Clock size={12} /> {formatDateTime(match.scheduled_at)}
                </p>
            )}
        </div>
    );
}
