"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Slider } from "@/components/ui/slider";

const VIEW = 280;

export function AvatarCrop({ name, image, onMessage }: { name: string; image: string | null; onMessage: (value: string) => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState({ width: 1, height: 1 });
  const [zoom, setZoom] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ x: number; y: number; startX: number; startY: number } | null>(null);
  useEffect(() => () => { if (source) URL.revokeObjectURL(source); }, [source]);
  const baseScale = Math.max(VIEW / dimensions.width, VIEW / dimensions.height);
  const scaledWidth = dimensions.width * baseScale * zoom;
  const scaledHeight = dimensions.height * baseScale * zoom;
  const clamp = (x: number, y: number) => ({ x: Math.max((VIEW - scaledWidth) / 2, Math.min((scaledWidth - VIEW) / 2, x)), y: Math.max((VIEW - scaledHeight) / 2, Math.min((scaledHeight - VIEW) / 2, y)) });

  async function upload() {
    if (!source) return;
    setBusy(true);
    try {
      const bitmap = await createImageBitmap(await (await fetch(source)).blob());
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 512;
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Canvas unavailable");
      const scale = baseScale * zoom * (512 / VIEW);
      context.drawImage(bitmap, 256 + (position.x - scaledWidth / 2) * (512 / VIEW), 256 + (position.y - scaledHeight / 2) * (512 / VIEW), bitmap.width * scale, bitmap.height * scale);
      bitmap.close();
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.9));
      if (!blob) throw new Error("Image export failed");
      const result = await fetch("/api/profile/avatar", { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: blob });
      if (!result.ok) throw new Error("Upload failed");
      onMessage("Аватар обновлён");
      setSource(null);
      router.refresh();
    } catch {
      onMessage("Не удалось загрузить аватар");
    } finally { setBusy(false); }
  }

  return <>
    <div className="flex flex-wrap items-center gap-5"><Avatar className="size-16 border"><AvatarImage src={image ?? undefined} alt="Ваш аватар" /><AvatarFallback className="text-xl">{name.slice(0, 1).toUpperCase()}</AvatarFallback></Avatar><Button type="button" variant="outline" onClick={() => inputRef.current?.click()}>Изменить фото</Button><input ref={inputRef} className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" aria-label="Выбрать фотографию" onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (!file) return; if (file.size > 10_000_000) { onMessage("Выберите изображение до 10 МБ"); return; } setZoom(1); setPosition({ x: 0, y: 0 }); setSource(URL.createObjectURL(file)); }} /></div>
    <Dialog open={!!source} onOpenChange={open => { if (!open && !busy) setSource(null); }}><DialogContent className="sm:max-w-md"><DialogHeader><DialogTitle>Кадрировать фото</DialogTitle><DialogDescription>Перетащите изображение и настройте масштаб.</DialogDescription></DialogHeader>
      <div className="mx-auto overflow-hidden rounded-full border-4 border-background bg-muted shadow-sm touch-none" style={{ width: VIEW, height: VIEW }} onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); drag.current = { x: event.clientX, y: event.clientY, startX: position.x, startY: position.y }; }} onPointerMove={event => { if (!drag.current) return; setPosition(clamp(drag.current.startX + event.clientX - drag.current.x, drag.current.startY + event.clientY - drag.current.y)); }} onPointerUp={() => { drag.current = null; }}><div className="relative size-full">{source && <img src={source} alt="Предпросмотр кадра" draggable={false} onLoad={event => setDimensions({ width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} className="pointer-events-none absolute max-w-none select-none" style={{ width: scaledWidth, height: scaledHeight, left: (VIEW - scaledWidth) / 2 + position.x, top: (VIEW - scaledHeight) / 2 + position.y }} />}</div></div>
      <div className="grid gap-2 px-1"><label htmlFor="avatar-zoom" className="text-sm font-medium">Масштаб</label><Slider id="avatar-zoom" min={1} max={3} step={0.01} value={[zoom]} onValueChange={value => { const next = Array.isArray(value) ? value[0] : value; setZoom(next); setPosition({ x: 0, y: 0 }); }} /></div>
      <DialogFooter><Button type="button" variant="outline" onClick={() => setSource(null)} disabled={busy}>Отмена</Button><Button type="button" onClick={upload} disabled={busy}>{busy ? "Сохранение…" : "Сохранить фото"}</Button></DialogFooter>
    </DialogContent></Dialog>
  </>;
}
