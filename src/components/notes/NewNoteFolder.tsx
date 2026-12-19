import { Check, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { t } from "@/lib/i18n";
import { ApiError } from "@/state/api";
import { validNoteFolderName } from "../../../shared/notes";

export function NewNoteFolder({ id, onCreate, onClose }: { id: string; onCreate: (name: string) => Promise<void>; onClose: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"notes.folderNameError" | "notes.folderExists" | "notes.folderCreateError">();
  useEffect(() => { input.current?.focus(); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const name = value.trim();
    if (!validNoteFolderName(name)) { setError("notes.folderNameError"); return; }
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

  return (
    <form id={id} className="notes-folder-form" aria-label={t("notes.newFolder")} onSubmit={(event) => void submit(event)}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.nativeEvent.isComposing && !busy) {
          event.preventDefault();
          event.stopPropagation();
          onClose();
        }
      }}>
      <div className="flex min-w-0 items-center gap-1">
        <input ref={input} aria-label={t("notes.folderName")} aria-invalid={Boolean(error)} className="notes-folder-name" dir="auto"
          placeholder={t("notes.folderName")} value={value} maxLength={96} readOnly={busy}
          onChange={(event) => { setValue(event.target.value); setError(undefined); }} />
        <button type="submit" className="ui-icon-button shrink-0" disabled={busy || !value.trim()}
          aria-label={t("notes.createFolder")} title={t("notes.createFolder")}><Check size={16} aria-hidden="true" /></button>
        <button type="button" className="ui-icon-button shrink-0" disabled={busy} onClick={onClose}
          aria-label={t("notes.link.cancel")} title={t("notes.link.cancel")}><X size={16} aria-hidden="true" /></button>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{t(error)}</p>}
    </form>
  );
}
