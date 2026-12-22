import { FileText, Search, X } from "lucide-react";
import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useModalDialog } from "@/hooks/use-modal-dialog";
import { t } from "@/lib/i18n";
import type { NoteFolderPath, NoteMatch } from "../../../shared/notes";
import { plainPreviewText } from "../../../shared/plain-preview";
import { notesApi } from "./notes-api";

export function NoteSearch({ close, select, initial = "", resolveTitle, pickLink }: {
  close: () => void;
  select: (id: string, path: NoteFolderPath, title: string) => void;
  initial?: string;
  resolveTitle?: boolean;
  pickLink?: boolean;
}) {
  const modal = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [value, setValue] = useState(initial);
  const [attempt, retry] = useState(0);
  const [matches, setMatches] = useState<NoteMatch[]>([]);
  const [index, setIndex] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("ready");
  const query = value.trim();
  const resolve = useEffectEvent((items: NoteMatch[]) => {
    const exact = items.filter((item) => item.title === initial);
    if (resolveTitle && query === initial && exact.length === 1) choose(exact[0]);
    else {
      setMatches(pickLink ? items.filter((item) => item.title && !/[[\]<>|]/.test(item.title)) : items);
      setStatus("ready");
    }
  });
  useModalDialog(modal, close);
  useEffect(() => {
    setMatches([]);
    setIndex(0);
    if (!query && !pickLink) return;
    const request = new AbortController();
    setStatus("loading");
    const timer = setTimeout(() => {
      void notesApi.search(query, request.signal, resolveTitle || pickLink).then((items) => {
        if (!request.signal.aborted) resolve(items);
      }, () => { if (!request.signal.aborted) setStatus("error"); });
    }, 180);
    return () => { clearTimeout(timer); request.abort(); };
  }, [query, attempt, resolveTitle, pickLink]);
  function choose(match: NoteMatch) {
    close();
    select(match.id, match.folder, match.title);
  }
  return createPortal(
    <div className="ui-scrim fixed inset-0 z-[75] flex items-start justify-center px-4 pt-[14dvh]"
      onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div role="dialog" tabIndex={-1} aria-modal="true" aria-label={t("notes.search")} ref={modal} className="ui-modal w-full max-w-xl p-2">
        <div className="flex items-center gap-2 px-2">
          <Search size={16} aria-hidden="true" />
          <input autoFocus className="h-10 min-w-0 flex-1 text-sm" dir="auto" value={value} maxLength={200}
            placeholder={t(pickLink || resolveTitle ? "notes.searchTitle" : "notes.searchHint")} aria-label={t("notes.search")} role="combobox" aria-controls={listId}
            aria-expanded={!!query || pickLink} aria-activedescendant={matches[index] ? `${listId}-${index}` : undefined}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing || !matches.length) return;
              if (event.key === "Enter") choose(matches[index]);
              if (!["ArrowUp", "ArrowDown"].includes(event.key)) return;
              event.preventDefault();
              const next = (index + (event.key === "ArrowUp" ? -1 : 1) + matches.length) % matches.length;
              setIndex(next);
              document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: "nearest" });
            }} />
          <button type="button" className="ui-icon-button" onClick={close} aria-label={t("common.close")}><X size={16} aria-hidden="true" /></button>
        </div>
        {(query || pickLink) && !matches.length && <div role="status" className="p-3 text-[13px] text-ink-secondary">
          {t(status === "error" ? "notes.listError" : status === "loading" ? "notes.loading" : "notes.noResults")}
          {status === "error" && <button type="button" className="ui-button" onClick={() => retry(attempt + 1)}>{t("notes.retry")}</button>}
        </div>}
        <div id={listId} role="listbox" aria-label={t("notes.search")} hidden={!query && !pickLink} className="max-h-[56dvh] overflow-y-auto">
          {matches.map((match, i) => <div role="option" key={match.id} aria-selected={i === index} id={`${listId}-${i}`}
            className="flex cursor-pointer gap-2 rounded-lg px-3 py-2 text-sm aria-selected:bg-menu-hover"
            onPointerMove={() => setIndex(i)} onClick={() => choose(match)}>
            <FileText size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="truncate" dir="auto">{match.title || t("notes.untitled")}</div>
              <div className="truncate text-xs text-ink-secondary">{[t("notes.title"), ...match.folder].join(" / ")} · {plainPreviewText(match.excerpt)}</div>
            </div>
          </div>)}
        </div>
      </div>
    </div>, document.body,
  );
}
