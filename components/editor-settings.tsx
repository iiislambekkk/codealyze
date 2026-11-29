"use client";

import { useState } from "react";
import { Settings, X } from "lucide-react";

export type EditorPreferences = {
  theme: "vs" | "vs-dark" | "hc-black";
  fontFamily: string;
  fontSize: number;
  tabSize: number;
  fontLigatures: boolean;
  wordWrap: boolean;
  relativeLineNumbers: boolean;
  cursorBlinking: boolean;
  runShortcut: boolean;
  submitShortcut: boolean;
};

export const defaultEditorPreferences: EditorPreferences = {
  theme: "vs", fontFamily: "Consolas, monospace", fontSize: 14, tabSize: 4,
  fontLigatures: false, wordWrap: false,
  relativeLineNumbers: false, cursorBlinking: true, runShortcut: true, submitShortcut: true,
};

export function EditorSettings({ value, onChange }: { value: EditorPreferences; onChange: (next: EditorPreferences) => void }) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"editor" | "shortcuts">("editor");
  function update<K extends keyof EditorPreferences>(key: K, next: EditorPreferences[K]) { onChange({ ...value, [key]: next }); }
  const selectClass = "rounded-md border bg-background px-3 py-1.5 text-sm";
  return <>
    <button type="button" onClick={() => setOpen(true)} className="inline-flex h-10 w-10 items-center justify-center rounded-md border hover:bg-muted" aria-label="Настройки редактора" title="Настройки редактора"><Settings size={18} /></button>
    {open && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onMouseDown={event => { if (event.target === event.currentTarget) setOpen(false); }}>
      <div role="dialog" aria-modal="true" aria-label="Настройки редактора" className="flex h-[min(640px,85dvh)] w-full max-w-3xl overflow-hidden rounded-2xl border bg-card shadow-2xl">
        <aside className="w-40 shrink-0 border-r bg-muted/40 p-4 sm:w-48"><h2 className="mb-5 text-lg font-semibold">Настройки</h2><div className="space-y-1"><button onClick={() => setTab("editor")} className={`w-full rounded-lg px-3 py-2 text-left text-sm ${tab === "editor" ? "border bg-card font-medium shadow-sm" : "hover:bg-muted"}`}>Редактор кода</button><button onClick={() => setTab("shortcuts")} className={`w-full rounded-lg px-3 py-2 text-left text-sm ${tab === "shortcuts" ? "border bg-card font-medium shadow-sm" : "hover:bg-muted"}`}>Сочетания клавиш</button></div></aside>
        <div className="flex min-w-0 flex-1 flex-col"><div className="flex shrink-0 justify-end p-3"><button onClick={() => setOpen(false)} aria-label="Закрыть настройки" className="rounded-md p-2 hover:bg-muted"><X size={18} /></button></div><div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6 sm:px-7">
          {tab === "editor" ? <div className="space-y-4"><pre style={{fontFamily:value.fontFamily,fontSize:value.fontSize}} className={`overflow-auto rounded-lg border p-4 leading-6 ${value.theme === "vs-dark" || value.theme === "hc-black" ? "bg-zinc-900 text-zinc-100" : "bg-muted/30"}`}><code><span className="text-primary">def</span> solution(nums):{"\n"}    <span className="text-muted-foreground"># Настройте редактор под себя</span>{"\n"}    <span className="text-primary">return</span> nums</code></pre>
            <label className="flex items-center justify-between gap-3 text-sm">Тема<select className={selectClass} value={value.theme} onChange={e => update("theme", e.target.value as EditorPreferences["theme"])}><option value="vs">Светлая</option><option value="vs-dark">Тёмная</option><option value="hc-black">Контрастная</option></select></label>
            <label className="flex items-center justify-between gap-3 text-sm">Шрифт<select className={selectClass} value={value.fontFamily} onChange={e => update("fontFamily", e.target.value)}><option value="Consolas, monospace">Consolas</option><option value="Cascadia Code, monospace">Cascadia Code</option><option value="JetBrains Mono, monospace">JetBrains Mono</option><option value="monospace">Системный</option></select></label>
            <label className="flex items-center justify-between gap-3 text-sm">Размер шрифта<select className={selectClass} value={value.fontSize} onChange={e => update("fontSize", Number(e.target.value))}>{[12,13,14,15,16,18,20,22,24].map(size => <option key={size} value={size}>{size} px</option>)}</select></label>
            <label className="flex items-center justify-between gap-3 text-sm">Размер табуляции<select className={selectClass} value={value.tabSize} onChange={e => update("tabSize", Number(e.target.value))}>{[2,4,8].map(size => <option key={size} value={size}>{size} пробела</option>)}</select></label>
            <div className="grid gap-3 pt-1 sm:grid-cols-2">{([["fontLigatures","Лигатуры"],["wordWrap","Перенос строк"],["relativeLineNumbers","Относительные номера строк"],["cursorBlinking","Мигающий курсор"]] as const).map(([key,label]) => <label key={key} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">{label}<input type="checkbox" checked={value[key]} onChange={e => update(key,e.target.checked)} className="accent-primary" /></label>)}</div>
          </div> : <div className="space-y-5 text-sm"><div><h3 className="mb-3 font-semibold">Действия</h3><label className="flex items-center justify-between gap-3 border-b py-3">Запустить код <span className="flex items-center gap-3"><kbd className="rounded border bg-muted px-2 py-1">Ctrl + `</kbd><input type="checkbox" checked={value.runShortcut} onChange={e => update("runShortcut", e.target.checked)} /></span></label><label className="flex items-center justify-between gap-3 border-b py-3">Отправить решение <span className="flex items-center gap-3"><kbd className="rounded border bg-muted px-2 py-1">Ctrl + Enter</kbd><input type="checkbox" checked={value.submitShortcut} onChange={e => update("submitShortcut", e.target.checked)} /></span></label></div><div><h3 className="mb-3 font-semibold">Редактор</h3>{[["Увеличить отступ","Tab"],["Уменьшить отступ","Shift + Tab"],["Закомментировать строку","Ctrl + /"],["Отменить","Ctrl + Z"],["Повторить","Ctrl + Shift + Z"]].map(([label, shortcut]) => <div key={label} className="flex items-center justify-between gap-3 border-b py-3"><span>{label}</span><kbd className="rounded border bg-muted px-2 py-1">{shortcut}</kbd></div>)}</div></div>}
        </div></div>
      </div>
    </div>}
  </>;
}
