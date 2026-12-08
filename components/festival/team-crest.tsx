import { readableOn, teamInitials, type FestivalTeam } from '@/lib/festival';
import { cn } from '@/lib/utils';

type CrestTeam = Pick<FestivalTeam, 'name' | 'short_name' | 'logo_url' | 'primary_color' | 'secondary_color'>;

const SIZES = {
    xs: 'w-7 h-7 text-[9px]',
    sm: 'w-10 h-10 text-xs',
    md: 'w-16 h-16 text-base',
    lg: 'w-24 h-24 text-2xl',
    xl: 'w-36 h-36 md:w-44 md:h-44 text-4xl',
};

/** Escudo do time: a logo enviada pelo capitão ou as iniciais nas cores do time. */
export function TeamCrest({ team, size = 'md', className }: { team: CrestTeam; size?: keyof typeof SIZES; className?: string }) {
    if (team.logo_url) {
        return (
            <div className={cn('relative flex-shrink-0', SIZES[size], className)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={team.logo_url} alt={team.name} className="w-full h-full object-contain drop-shadow-md" />
            </div>
        );
    }
    // Fundo na cor principal, aro na secundária: as iniciais ficam sempre legíveis
    return (
        <div
            className={cn('flex-shrink-0 rounded-full flex items-center justify-center font-black tracking-tight shadow-md', SIZES[size], className)}
            style={{
                background: `radial-gradient(circle at 30% 25%, rgba(255,255,255,0.22), transparent 60%), ${team.primary_color}`,
                color: readableOn(team.primary_color),
                boxShadow: `inset 0 0 0 ${size === 'xs' ? 2 : size === 'sm' ? 3 : 5}px ${team.secondary_color}, 0 4px 10px rgba(0,0,0,0.15)`,
            }}
            aria-label={team.name}
        >
            <span className="drop-shadow">{teamInitials(team)}</span>
        </div>
    );
}
