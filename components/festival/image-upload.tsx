'use client';

import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Upload } from 'lucide-react';
import { cn } from '@/lib/utils';

type UploadResult = { ok: true; url: string } | { ok: false; error: string };

/** Reduz a imagem no navegador (mantém transparência de PNG/WEBP) antes de enviar. */
async function shrink(file: File, maxSide: number): Promise<File> {
    if (file.type === 'image/gif') return file;
    const bitmap = await createImageBitmap(file).catch(() => null);
    if (!bitmap) return file;
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 1_500_000) return file;

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const keepAlpha = file.type === 'image/png' || file.type === 'image/webp';
    const type = keepAlpha ? 'image/webp' : 'image/jpeg';
    const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, type, 0.9));
    if (!blob) return file;
    return new File([blob], `imagem.${keepAlpha ? 'webp' : 'jpg'}`, { type });
}

export function ImageUpload({
    upload, label = 'Enviar imagem', maxSide = 1024, className, onDone,
}: {
    upload: (fd: FormData) => Promise<UploadResult>;
    label?: string;
    maxSide?: number;
    className?: string;
    onDone?: (url: string) => void;
}) {
    const input = useRef<HTMLInputElement>(null);
    const [busy, setBusy] = useState(false);

    async function handle(file: File | undefined) {
        if (!file) return;
        setBusy(true);
        try {
            const small = await shrink(file, maxSide);
            const fd = new FormData();
            fd.append('file', small);
            const res = await upload(fd);
            if (!res.ok) toast.error(res.error);
            else { toast.success('Imagem atualizada!'); onDone?.(res.url); }
        } catch {
            toast.error('Não foi possível enviar a imagem.');
        } finally {
            setBusy(false);
            if (input.current) input.current.value = '';
        }
    }

    return (
        <>
            <button
                type="button"
                disabled={busy}
                onClick={() => input.current?.click()}
                className={cn(
                    'inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-bold bg-white text-[#093a9f] ring-1 ring-gray-200 shadow-sm hover:bg-blue-50 transition-colors disabled:opacity-60',
                    className,
                )}
            >
                {busy ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
                {busy ? 'Enviando...' : label}
            </button>
            <input
                ref={input}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={e => handle(e.target.files?.[0])}
            />
        </>
    );
}
