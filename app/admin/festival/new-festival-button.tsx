'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Plus, Loader2, X } from 'lucide-react';
import { saveFestival } from '@/app/festival/actions';

export default function NewFestivalButton() {
    const router = useRouter();
    const [open, setOpen] = useState(false);
    const [name, setName] = useState('');
    const [pending, start] = useTransition();

    function create() {
        start(async () => {
            const res = await saveFestival({ name, status: 'rascunho', max_players_per_team: 10 });
            if (!res.ok) { toast.error(res.error); return; }
            toast.success('Festival criado! Agora complete os dados e defina os capitães.');
            router.push(`/admin/festival/${res.id}`);
        });
    }

    if (!open) {
        return (
            <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-full bg-[#af1c15] hover:bg-[#c62b23] text-white px-5 py-2.5 text-sm font-bold shadow-sm">
                <Plus size={16} /> Novo festival
            </button>
        );
    }

    return (
        <form onSubmit={e => { e.preventDefault(); create(); }} className="flex items-center gap-2 bg-white rounded-full border border-gray-200 shadow-sm pl-4 pr-1.5 py-1.5">
            <input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="Nome do festival" maxLength={120} className="w-56 text-sm font-semibold focus:outline-none" />
            <button type="submit" disabled={pending || !name.trim()} className="inline-flex items-center gap-1.5 rounded-full bg-[#093a9f] text-white px-4 py-1.5 text-sm font-bold disabled:opacity-40">
                {pending ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Criar
            </button>
            <button type="button" onClick={() => setOpen(false)} className="p-1.5 text-gray-400 hover:text-gray-700"><X size={16} /></button>
        </form>
    );
}
