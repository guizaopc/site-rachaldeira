import { cn } from '@/lib/utils';
import type { FestivalMember } from '@/lib/festival';

const SIZES = { xs: 'w-7 h-7 text-[10px]', sm: 'w-9 h-9 text-xs', md: 'w-12 h-12 text-sm', lg: 'w-20 h-20 text-xl' };

export function MemberAvatar({ member, size = 'sm', className }: { member?: FestivalMember | null; size?: keyof typeof SIZES; className?: string }) {
    return (
        <div className={cn('rounded-full overflow-hidden bg-gray-100 flex-shrink-0 ring-2 ring-white', SIZES[size], className)}>
            {member?.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={member.photo_url} alt={member.name} className="w-full h-full object-cover object-top" />
            ) : (
                <div className="w-full h-full flex items-center justify-center font-bold text-gray-400">
                    {member?.name?.charAt(0) ?? '?'}
                </div>
            )}
        </div>
    );
}
