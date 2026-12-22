import { X } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { t } from "@/lib/i18n";
import type { NoteTab, useNotes } from "./use-notes";

export function NoteTabs({ tabs, active, select, close }: {
  tabs: NoteTab[];
  active: string;
  select: ReturnType<typeof useNotes>["select"];
  close: (id: string) => void;
}) {
  const strip = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    strip.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active, tabs.length]);
  if (tabs.length < 2) return null;
  return <nav className="notes-tabs" ref={strip} aria-label={t("notes.openTabs")}>
    {tabs.map(({ id, folder, title }) => {
      const name = title || t("notes.untitled");
      const label = t("notes.closeTab", { name });
      return <div key={id} onAuxClick={(event) => { if (event.button === 1) close(id); }}>
        <button type="button" aria-current={id === active ? "page" : undefined}
          title={[...folder, name].join(" / ")} onClick={() => select(id, folder)}>
          <bdi>{name}</bdi>
        </button>
        <button type="button" title={label} aria-label={label} onClick={() => close(id)}>
          <X size={12} aria-hidden="true" />
        </button>
      </div>;
    })}
  </nav>;
}
