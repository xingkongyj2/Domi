import { useState, type FormEvent } from "react";
import { MEDIA_KINDS, type MediaEntry, type MediaKind } from "../../../../shared/media-library";
import { t } from "@/lib/i18n";
import { mediaCommand, mediaConnection, mediaError } from "./media-api";
import { MediaDialog, mediaButton, mediaField } from "./MediaPresentation";

export function MediaRecordForm({ botId, initialTitle, onClose, onRecord }: {
  botId: string; initialTitle: string; onClose: () => void; onRecord: (entry: MediaEntry) => void;
}) {
  const [title, setTitle] = useState(initialTitle);
  const [kind, setKind] = useState<MediaKind>("tv");
  const [year, setYear] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim() || pending) return;
    setPending(true);
    setError("");
    try { onRecord(await mediaCommand<MediaEntry>(botId, { action: "record", title, kind, year: year ? Number(year) : undefined, patch: {} })); }
    catch (cause) { setError(mediaError(cause)); }
    finally { setPending(false); }
  };
  return (
    <MediaDialog title={t("mediaLibrary.manual")} onClose={onClose}>
      <form className="grid gap-3 p-5" onSubmit={(event) => void submit(event)}>
        <label className="grid gap-1 text-xs font-medium text-ink-secondary">{t("mediaLibrary.workTitle")}<input autoFocus required value={title} onChange={(event) => setTitle(event.target.value)} maxLength={240} className={mediaField} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1 text-xs font-medium text-ink-secondary">{t("mediaLibrary.kind")}
            <select value={kind} className={mediaField} onChange={(event) => setKind(event.target.value === "movie" ? "movie" : "tv")}>
              {MEDIA_KINDS.map((type) => <option key={type} value={type}>{t(type === "movie" ? "mediaLibrary.movie" : "mediaLibrary.series")}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-medium text-ink-secondary">{t("mediaLibrary.year")}<input type="number" min="1800" max="2200" value={year} onChange={(event) => setYear(event.target.value)} className={mediaField} /></label>
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <button type="submit" className={mediaButton + " ui-button-primary justify-self-end"} disabled={!title.trim() || pending}>{t("mediaLibrary.save")}</button>
      </form>
    </MediaDialog>
  );
}

export function MediaConnectionForm({ botId, connected, onClose, onChanged }: {
  botId: string; connected: boolean; onClose: () => void; onChanged: () => void;
}) {
  const [token, setToken] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const change = async (value: string | null) => {
    if (pending) return;
    setPending(true);
    setError("");
    try { await mediaConnection(botId, value); setToken(""); onChanged(); }
    catch (cause) { setError(mediaError(cause)); }
    finally { setPending(false); }
  };
  return (
    <MediaDialog title={t("mediaLibrary.connection")} onClose={onClose}>
      <form className="grid gap-3 p-5" onSubmit={(event) => { event.preventDefault(); if (token.trim()) void change(token.trim()); }}>
        <p className="text-sm text-ink-secondary">{t("mediaLibrary.tokenHint")}</p>
        <a className="w-fit text-xs font-medium text-accent underline" href="https://www.themoviedb.org/settings/api" target="_blank" rel="noreferrer">{t("mediaLibrary.tmdbSettings")} ↗</a>
        <label className="grid gap-1 text-xs font-medium text-ink-secondary">{t("mediaLibrary.token")}
          <input autoFocus type="password" autoComplete="off" spellCheck={false} value={token} onChange={(event) => setToken(event.target.value)} maxLength={4096} className={mediaField} />
        </label>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-2">
          {connected && <button type="button" className={mediaButton} disabled={pending} onClick={() => void change(null)}>{t("mediaLibrary.disconnect")}</button>}
          <button type="submit" className={mediaButton + " ui-button-primary"} disabled={!token.trim() || pending}>{t(connected ? "mediaLibrary.replaceToken" : "mediaLibrary.connect")}</button>
        </div>
      </form>
    </MediaDialog>
  );
}
