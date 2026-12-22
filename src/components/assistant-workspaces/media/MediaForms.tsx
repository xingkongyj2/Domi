import { useState, type FormEvent } from "react";
import { MEDIA_KINDS, type MediaEntry, type MediaKind } from "../../../../shared/media-library";
import { Select } from "@/components/Select";
import { t } from "@/lib/i18n";
import { mediaCommand, mediaError } from "./media-api";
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
        <label className="grid gap-1 text-xs font-medium text-ink-secondary">{t("mediaLibrary.workTitle")}<input autoFocus dir="auto" required value={title} onChange={(event) => setTitle(event.target.value)} maxLength={240} className={mediaField} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="grid gap-1 text-xs font-medium text-ink-secondary">{t("mediaLibrary.kind")}
            <Select value={kind} onChange={(event) => setKind(event.target.value === "movie" ? "movie" : "tv")}>
              {MEDIA_KINDS.map((type) => <option key={type} value={type}>{t(type === "movie" ? "mediaLibrary.movie" : "mediaLibrary.series")}</option>)}
            </Select>
          </label>
          <label className="grid gap-1 text-xs font-medium text-ink-secondary">{t("mediaLibrary.year")}<input type="number" min="1800" max="2200" value={year} onChange={(event) => setYear(event.target.value)} className={mediaField} /></label>
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <button type="submit" className={mediaButton + " ui-button-primary justify-self-end"} disabled={!title.trim() || pending}>{t("mediaLibrary.save")}</button>
      </form>
    </MediaDialog>
  );
}
