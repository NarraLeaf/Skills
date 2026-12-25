/**
 * Reference panel: a project notes list that follows Studio's design rules
 * (references/plugin-ui-design.md). Copy its structure, not its feature.
 *
 * What it demonstrates:
 *  - ui.Panel.* skeleton; the panel never scrolls, its list does
 *  - sm controls throughout, one size per row
 *  - rows: hover:bg-fill, selection bg-primary/15, hover-revealed actions
 *  - toolbar icon buttons with data-tip + aria-label (no title=)
 *  - empty state as a state, not an explanation
 *  - every write through the freeze guard
 *  - en / zh / ja messages, zh without sentence-final 。
 *  - storage with a version field and a reloader (see main.tsx at the bottom of this file)
 *
 * Every class used here exists in Studio 2.0.0's workspace stylesheet.
 */

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { NotebookPen, Plus, Trash2 } from "lucide-react";
import { ui, type PluginApp, type PluginTranslator } from "narraleaf-studio/plugin";

// ---- messages -------------------------------------------------------------------------------------

export const NOTES_MESSAGES = {
    messages: {
        en: {
            title: "Notes",
            add: "Add note",
            search: "Search notes",
            empty: "No notes",
            noMatch: "No matching notes",
            untitled: "Untitled note",
            remove: "Delete note",
            removeConfirm: "Delete “{name}”?",
            count: "{count}",
        },
        zh: {
            title: "笔记",
            add: "添加笔记",
            search: "搜索笔记",
            empty: "暂无笔记",
            noMatch: "没有匹配的笔记",
            untitled: "未命名笔记",
            remove: "删除笔记",
            removeConfirm: "删除“{name}”？",
            count: "{count}",
        },
        ja: {
            title: "メモ",
            add: "メモを追加",
            search: "メモを検索",
            empty: "メモはない",
            noMatch: "一致するメモはない",
            untitled: "無題のメモ",
            remove: "メモを削除",
            removeConfirm: "「{name}」を削除する？",
            count: "{count}",
        },
    },
    fallbackLocale: "en",
};

export function useTranslator(app: PluginApp): PluginTranslator {
    const tr = useMemo(() => app.services.i18n.createTranslator(NOTES_MESSAGES), [app]);
    const [, setLocale] = useState(app.services.i18n.locale);
    useEffect(() => {
        const cleanup = app.services.i18n.onLocaleChange(setLocale);
        return () => {
            void cleanup();
        };
    }, [app]);
    return tr;
}

// ---- store ----------------------------------------------------------------------------------------

type Note = { id: string; name: string; body: string };
type NotesData = { version: 1; notes: Note[] };

export function createNotesStore(app: PluginApp) {
    const namespace = `${app.plugin.id}.notes`;
    let data: NotesData = { version: 1, notes: [] };
    const listeners = new Set<() => void>();
    const emit = () => listeners.forEach(listener => listener());

    return {
        async load() {
            data = (await app.services.storage.readJson<NotesData>(namespace)) ?? { version: 1, notes: [] };
            emit();
        },
        async reload() {
            await this.load();
        },
        getData: () => data,
        subscribe(listener: () => void) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        async write(next: NotesData) {
            data = next;
            emit();
            await app.services.storage.writeJson(namespace, next);
        },
    };
}
export type NotesStore = ReturnType<typeof createNotesStore>;

// ---- panel ----------------------------------------------------------------------------------------

function cn(...parts: Array<string | false | null | undefined>): string {
    return parts.filter(Boolean).join(" ");
}

export function NotesPanel({ app, store }: { app: PluginApp; store: NotesStore }) {
    const tr = useTranslator(app);
    const guard = ui.useFreezeGuard();
    const data = useSyncExternalStore(store.subscribe, store.getData);
    const [query, setQuery] = useState("");
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [pendingDelete, setPendingDelete] = useState<Note | null>(null);

    const visible = data.notes.filter(note => note.name.toLowerCase().includes(query.trim().toLowerCase()));
    const selected = data.notes.find(note => note.id === selectedId) ?? null;

    const addNote = () => {
        const note: Note = { id: crypto.randomUUID(), name: "", body: "" };
        void store.write({ ...data, notes: [...data.notes, note] });
        setSelectedId(note.id);
    };
    const updateNote = (id: string, patch: Partial<Note>) => {
        void store.write({ ...data, notes: data.notes.map(note => (note.id === id ? { ...note, ...patch } : note)) });
    };
    const removeNote = (id: string) => {
        void store.write({ ...data, notes: data.notes.filter(note => note.id !== id) });
        if (selectedId === id) setSelectedId(null);
    };

    return (
        <ui.Panel.Root padded={false}>
            <ui.Panel.Header
                className="px-3 pt-3"
                title={tr.t("title")}
                actions={
                    <button
                        type="button"
                        aria-label={tr.t("add")}
                        {...guard.writes(false, tr.t("add"))}
                        onClick={guard.run(addNote)}
                        className="grid h-7 w-7 place-items-center rounded-md text-fg-muted transition-colors cursor-default hover:bg-fill hover:text-fg disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <Plus size={14} />
                    </button>
                }
            />
            <ui.Panel.Toolbar className="px-3">
                <ui.SearchInput size="sm" fullWidth placeholder={tr.t("search")} value={query} onChange={event => setQuery(event.target.value)} />
            </ui.Panel.Toolbar>

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
                {data.notes.length === 0 ? (
                    <ui.Panel.EmptyState
                        icon={<NotebookPen size={16} />}
                        title={tr.t("empty")}
                        actions={
                            <ui.Button size="sm" {...guard.writes()} onClick={guard.run(addNote)}>
                                <Plus size={13} />
                                {tr.t("add")}
                            </ui.Button>
                        }
                    />
                ) : visible.length === 0 ? (
                    <div className="py-6 text-center text-2xs text-fg-subtle">{tr.t("noMatch")}</div>
                ) : (
                    <div className="space-y-1">
                        {visible.map(note => (
                            <div
                                key={note.id}
                                role="button"
                                tabIndex={0}
                                onClick={() => setSelectedId(note.id)}
                                onKeyDown={event => event.key === "Enter" && setSelectedId(note.id)}
                                className={cn(
                                    "group flex min-w-0 items-center gap-2 rounded-md px-2 py-1.5 text-xs cursor-default",
                                    "focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary/50",
                                    note.id === selectedId ? "bg-primary/15 text-fg" : "text-fg hover:bg-fill",
                                )}
                            >
                                <span className="min-w-0 flex-1 truncate">{note.name || tr.t("untitled")}</span>
                                <button
                                    type="button"
                                    aria-label={tr.t("remove")}
                                    {...guard.writes(false, tr.t("remove"))}
                                    onClick={event => {
                                        event.stopPropagation();
                                        setPendingDelete(note);
                                    }}
                                    className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-fg-muted opacity-0 transition-colors cursor-default group-hover:opacity-100 hover:bg-fill hover:text-fg disabled:cursor-not-allowed"
                                >
                                    <Trash2 size={12} />
                                </button>
                            </div>
                        ))}
                    </div>
                )}

                {selected && (
                    <ui.Panel.Section className="mt-3 border-t border-edge pt-3" title={selected.name || tr.t("untitled")}>
                        <div className="space-y-2">
                            <ui.Input
                                size="sm"
                                fullWidth
                                value={selected.name}
                                placeholder={tr.t("untitled")}
                                disabled={guard.frozen}
                                onChange={event => updateNote(selected.id, { name: event.target.value })}
                            />
                            <ui.TextArea
                                size="sm"
                                fullWidth
                                rows={6}
                                value={selected.body}
                                disabled={guard.frozen}
                                onChange={event => updateNote(selected.id, { body: event.target.value })}
                            />
                        </div>
                    </ui.Panel.Section>
                )}
            </div>

            <ui.ConfirmModal
                isOpen={pendingDelete !== null}
                onClose={() => setPendingDelete(null)}
                onConfirm={guard.run(() => {
                    if (pendingDelete) removeNote(pendingDelete.id);
                    setPendingDelete(null);
                })}
                title={tr.t("remove")}
                message={tr.t("removeConfirm", { name: pendingDelete?.name || tr.t("untitled") })}
                variant="danger"
            />
        </ui.Panel.Root>
    );
}

/*
 * main.tsx, wiring the panel:
 *
 * import { NotebookPen } from "lucide-react";
 * import { PanelPosition, definePlugin } from "narraleaf-studio/plugin";
 * import { NOTES_MESSAGES, NotesPanel, createNotesStore } from "./NotesPanel";
 *
 * export default definePlugin({
 *     async setup(app) {
 *         const store = createNotesStore(app);
 *         await store.load();
 *         app.services.workspace.registerReloader(() => store.reload());
 *         const tr = app.services.i18n.createTranslator(NOTES_MESSAGES);
 *         app.services.ui.panels.register({
 *             id: `${app.plugin.id}.panel`,
 *             get title() { return tr.t("title"); },
 *             icon: <NotebookPen size={16} />,
 *             position: PanelPosition.Left,
 *             component: () => <NotesPanel app={app} store={store} />,
 *             defaultVisible: false,
 *         });
 *     },
 * });
 */
