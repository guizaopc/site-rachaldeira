'use client';

import { useEffect, useState } from 'react';

function diff(target: string) {
    const ms = new Date(target).getTime() - Date.now();
    if (ms <= 0) return null;
    return {
        dias: Math.floor(ms / 86_400_000),
        horas: Math.floor((ms / 3_600_000) % 24),
        min: Math.floor((ms / 60_000) % 60),
        seg: Math.floor((ms / 1000) % 60),
    };
}

export function FestivalCountdown({ target }: { target: string }) {
    const [left, setLeft] = useState<ReturnType<typeof diff> | undefined>(undefined);

    useEffect(() => {
        setLeft(diff(target));
        const t = setInterval(() => setLeft(diff(target)), 1000);
        return () => clearInterval(t);
    }, [target]);

    if (left === undefined || left === null) return null;

    return (
        <div className="flex gap-2 sm:gap-3">
            {Object.entries(left).map(([label, value]) => (
                <div key={label} className="w-16 sm:w-20 rounded-2xl bg-white/10 backdrop-blur-md ring-1 ring-white/20 py-2.5 text-center">
                    <div className="text-2xl sm:text-3xl font-black text-white tabular-nums leading-none">{String(value).padStart(2, '0')}</div>
                    <div className="text-[10px] uppercase tracking-widest text-blue-100/80 font-semibold mt-1">{label}</div>
                </div>
            ))}
        </div>
    );
}
