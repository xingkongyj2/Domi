import { useEffect, useRef, useState } from "react";
import { formatBytes } from "@/lib/format-bytes";
import { intlLocale, t } from "@/lib/i18n";
import type { NoteFolderPath, NoteListing, NoteSummary } from "../../../shared/notes";
import { notesApi } from "./notes-api";

const date = new Intl.DateTimeFormat(intlLocale(), {
  year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const timestamp = new Intl.DateTimeFormat(intlLocale(), { dateStyle: "long", timeStyle: "medium" });

type Details = Pick<NoteSummary, "sizeBytes" | "createdAt">;

export function NoteMetadata({ id, note, cover, folder }: {
  id: string;
  note?: NoteSummary;
  cover?: NonNullable<NoteListing["covers"]>[number];
  folder: NoteFolderPath;
}) {
  const row = useRef<HTMLSpanElement>(null);
  const [details, setDetails] = useState<Details>();
  useEffect(() => {
    if (!note || note.sizeBytes != null || !row.current) return;
    const request = new AbortController();
    const read = () => {
      void notesApi.read(note.id, folder, request.signal).then((doc) => {
        if (!request.signal.aborted) {
          setDetails({ createdAt: doc.createdAt, sizeBytes: doc.sizeBytes ?? new Blob([doc.markdown]).size });
        }
      }, () => { if (!request.signal.aborted) setDetails({}); });
    };
    if (typeof IntersectionObserver === "undefined") {
      read();
      return () => request.abort();
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      read();
    }, { rootMargin: "120px" });
    observer.observe(row.current);
    return () => { observer.disconnect(); request.abort(); };
  }, [note, folder]);

  const bytes = note?.sizeBytes ?? details?.sizeBytes;
  const size = cover ? t("notes.count", { count: cover.count })
    : bytes != null ? formatBytes(bytes) : details ? t("notes.sizeUnavailable") : "…";
  const created = cover?.createdAt ?? note?.createdAt ?? details?.createdAt;
  const time = created ?? note?.updatedAt;
  const label = t(created != null ? "notes.columnCreated" : "notes.columnModified");
  return <span ref={row} id={id} className="notes-metadata">
    <span dir="auto">{size}</span>
    {time != null && <time dateTime={new Date(time).toISOString()} title={label + " · " + timestamp.format(time)}>
      <span className="sr-only">{label} </span>{date.format(time)}
    </time>}
  </span>;
}
