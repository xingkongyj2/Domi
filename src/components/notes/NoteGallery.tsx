import { Folder } from "lucide-react";
import { useEffect, useState } from "react";
import { NavigationIcon } from "@/components/NavigationIcon";
import { t } from "@/lib/i18n";
import { NOTE_IMAGE_PATH, type NoteListing, type NoteSummary } from "../../../shared/notes";
import { plainPreviewText } from "../../../shared/plain-preview";
import { previewImage } from "./note-media";
import type { NoteEntry } from "./notes-api";

export function NoteImage({ src, alt }: { src: string; alt: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true;
    setUrl("");
    void previewImage(src).then((value) => { if (active && value !== "data:,") setUrl(value); }, () => {});
    return () => { active = false; };
  }, [src]);
  return url ? <img loading="lazy" draggable={false} src={url} alt={alt} referrerPolicy="no-referrer" /> : <>{alt}</>;
}

function excerpt(block: string, index: number) {
  const body = plainPreviewText(block.replace(/^(?::::\w*|\|[\s|:-]+\|)\s*$/gm, "")
    .replace(/\$([^$\n]+)\$/g, "$1")).replace(/==([^=]+)==/g, "$1");
  if (!body) return null;
  if (/^#{1,6}\s/.test(block)) return <b key={index}>{body}</b>;
  if (/^\*[^*].*\*$/.test(block)) return <em key={index}>{body}</em>;
  return <span key={index} className={block.startsWith(">") ? "notes-card-quote" : undefined}>{body}</span>;
}

function Paper({ note }: { note: NoteSummary }) {
  const text = note.preview ?? "";
  const match = /!\[([^\]]*)\]\(([^ )\n]+)[^)]*\)/.exec(text);
  const image = match?.[2].startsWith(NOTE_IMAGE_PATH) ? match : undefined;
  const blocks = text.slice(0, image?.index).split(/\n\s*\n/, image ? 2 : 6);
  return <span className="notes-paper" dir="auto">
    <strong>{note.title || t("notes.untitled")}</strong>
    <span>{blocks.map(excerpt)}</span>
    {image && <NoteImage src={image[2]} alt={image[1]} />}
  </span>;
}

export function NoteCard({ entry, cover, note }: {
  entry: NoteEntry;
  cover?: NonNullable<NoteListing["covers"]>[number];
  note?: NoteSummary;
}) {
  const directory = entry.kind === "folder";
  const name = entry.name || t("notes.untitled");
  return <span className={directory ? "notes-card notes-folder" : "notes-card"} aria-hidden="true">
    <span className="notes-sheets">
      {note ? <Paper note={note} /> : directory ? <Folder size={24} /> : <NavigationIcon name="note" size={24} />}
    </span>
    {directory && <span className="notes-folder-front">
      <strong dir="auto">{name}</strong>
      {cover && <span>{t("notes.count", { count: cover.count })}</span>}
    </span>}
  </span>;
}
