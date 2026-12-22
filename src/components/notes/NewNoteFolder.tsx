import { ChevronRight, Folder } from "lucide-react";
import { Fragment, useEffect, useId, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useModalDialog } from "@/hooks/use-modal-dialog";
import { t } from "@/lib/i18n";
import { ApiError } from "@/state/api";
import { validNoteFolderName, type NoteFolderPath } from "../../../shared/notes";

export function NewNoteFolder({ folder, onCreate, onClose }: {
  folder: NoteFolderPath;
  onCreate: (name: string) => Promise<void>;
  onClose: () => void;
}) {
  const modal = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const headingId = useId();
  const pathId = useId();
  const errorId = useId();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"notes.folderNameError" | "notes.folderExists" | "notes.folderCreateError">();
  const close = () => { if (!busy) onClose(); };
  useModalDialog(modal, close);
  useEffect(() => { input.current?.focus(); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const name = value.trim();
    if (!validNoteFolderName(name)) {
      setError("notes.folderNameError");
      input.current?.focus();
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      await onCreate(name);
      onClose();
    } catch (cause) {
      setError(cause instanceof ApiError && cause.status === 409 ? "notes.folderExists" : "notes.folderCreateError");
      input.current?.focus();
    } finally {
      setBusy(false);
    }
  }

  const path = [t("notes.title"), ...folder];
  return createPortal(
    <div className="ui-scrim ui-scrim-light fixed inset-0 z-[70] flex items-center justify-center p-4"
      onMouseDown={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div ref={modal} role="dialog" tabIndex={-1} aria-modal="true" aria-labelledby={headingId}
        aria-describedby={pathId} aria-busy={busy} className="ui-modal max-h-[90dvh] w-full max-w-[384px] overflow-y-auto p-6">
        <h2 id={headingId} className="text-xl font-semibold tracking-[-0.01em] text-ink">{t("notes.newFolder")}</h2>
        <div id={pathId} title={path.join(" / ")} className="mt-1.5 flex items-center gap-1.5 text-[13px] text-ink-secondary">
          <Folder size={14} className="shrink-0" aria-hidden="true" />
          <span className="sr-only">{t("notes.path")} {path.join(" / ")}</span>
          {(path.length > 3 ? [path[0], "…", path.at(-1)] : path).map((part, index) => (
            <Fragment key={index}>
              {index > 0 && <ChevronRight size={12} className="shrink-0 rtl:rotate-180" aria-hidden="true" />}
              <bdi aria-hidden="true" className="truncate">{part}</bdi>
            </Fragment>
          ))}
        </div>
        <form className="mt-5" onSubmit={(event) => void submit(event)}>
          <input ref={input} dir="auto" className="notes-new-folder-input" aria-label={t("notes.folderName")}
            aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined} placeholder={t("notes.folderName")}
            value={value} maxLength={96} readOnly={busy}
            onChange={(event) => { setValue(event.target.value); setError(undefined); }} />
          {error && <p id={errorId} role="alert" className="mt-2 text-[13px] text-danger">{t(error)}</p>}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className="ui-button ui-button-lg" disabled={busy} onClick={close}>{t("common.cancel")}</button>
            <button type="submit" className="ui-button ui-button-lg ui-button-primary" disabled={busy || !value.trim()}>
              {t("notes.createFolder")}
            </button>
          </div>
        </form>
      </div>
    </div>, document.body,
  );
}
