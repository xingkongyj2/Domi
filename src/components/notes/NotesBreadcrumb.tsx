import { ChevronRight } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { t } from "@/lib/i18n";
import type { NoteFolderPath } from "../../../shared/notes";

export function NotesBreadcrumb({ folder, title, onOpen }: {
  folder: NoteFolderPath;
  title?: string;
  onOpen: (folder: NoteFolderPath) => void;
}) {
  const names = [t("notes.title"), ...folder, ...(title === undefined ? [] : [title])];
  const path = useRef<HTMLOListElement>(null);
  useLayoutEffect(() => {
    const list = path.current;
    if (!list || list.scrollWidth <= list.clientWidth) return;
    list.scrollLeft = getComputedStyle(list).direction === "rtl" ? -list.scrollWidth : list.scrollWidth;
  }, [folder, title]);
  return (
    <nav aria-label={t("notes.path")} className="notes-breadcrumb">
      <ol ref={path}>
        {names.map((name, index) => (
          <li key={index}>
            {index > 0 && <ChevronRight size={14} className="shrink-0 rtl:rotate-180" aria-hidden="true" />}
            {index === names.length - 1 ? (
              <span aria-current="page" className="notes-breadcrumb-current" title={name} dir="auto">{name}</span>
            ) : (
              <button type="button" title={name} dir="auto" onClick={() => onOpen(folder.slice(0, index))}>{name}</button>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
