import { useRef, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { ArrowUpRight, ChevronRight, Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { productName } from "@/lib/brand";
import type { SettingsPlace } from "./settings-context";
import { OWNERS, pageById, type SearchHit, type SettingsContext, type SettingsOwner, type SettingsPage, type SettingsPageId } from "./settings-index";
import { keySection, type KeyEntry } from "../keys/key-catalog";
import { preloadSettingsPage } from "./pages/SettingsPageBody";
import { GlassBar, GlassScrollFrame, GlassScroller } from "../GlassScrollFrame";
import { SIDEBAR_NAV_HOVER, SIDEBAR_NAV_SHAPE, SidebarNavRow } from "../SidebarNavRow";
import { SidebarNavHeader, SidebarSimpleSearchBar } from "../SidebarSimpleTop";

export function AppIcon({ size }: { size: number }) {
  return (
    <span className="relative shrink-0" style={{ width: size, height: size }}>
      <img src="/app-icon.svg" alt="" width={size} height={size} className="rounded-[6px]" style={{ width: size, height: size }} />
      <span aria-hidden="true" className="absolute inset-0 rounded-[6px] shadow-[inset_0_0_0_0.5px_var(--settings-edge)]" />
    </span>
  );
}

export function ownerLabel(owner: SettingsOwner, place: SettingsPlace, desktop: boolean): string {
  if (owner === "place") return place.name;
  return desktop ? t("settings.page.app") : t("settings.page.browser");
}

export function pageLabel(page: SettingsPage, desktop: boolean): string {
  if (page.id === "app") return t(desktop ? "settings.page.app" : "settings.page.browser");
  return t(page.labelKey);
}

function PageItem({ page, icon, label, current, onOpen, narrow, compact, identity = false }: {
  page: SettingsPageId; icon: (active: boolean) => ReactNode; label: string; current: boolean;
  onOpen: () => void; narrow: boolean; compact: boolean; identity?: boolean;
}) {
  const warm = () => { void preloadSettingsPage(page).catch(() => {}); };
  return <SidebarNavRow
    data-settings-page={page}
    data-settings-section={page}
    data-settings-identity={identity ? "" : undefined}
    label={label}
    icon={icon}
    active={current}
    iconsOnly={compact}
    trailing={narrow && <ChevronRight size={14} aria-hidden="true" className="shrink-0 text-ink-tertiary rtl:-scale-x-100" />}
    onPointerEnter={warm}
    onFocus={warm}
    onClick={onOpen}
  />;
}

export interface NavProps {
  ctx: SettingsContext;
  place: SettingsPlace;
  pages: SettingsPage[];
  current: SettingsPageId | null;
  query: string;
  hits: SearchHit[];
  onQuery: (query: string) => void;
  onOpen: (page: SettingsPageId) => void;
  onHit: (hit: SearchHit) => void;
  /** keys from the key catalog, opened at their own field */
  keyHits: KeyEntry[];
  onKey: (entry: KeyEntry) => void;
  onClose: () => void;
  narrow: boolean;
  compact?: boolean;
  onSearch?: () => void;
  searchOnly?: boolean;
  searchOpen?: boolean;
}

export function SettingsSearchField({ query, onQuery, onClose, onFirst }: { query: string; onQuery: (query: string) => void; onClose: () => void; onFirst: () => void }) {
  return <SidebarSimpleSearchBar
    className={cn(SIDEBAR_NAV_SHAPE, "gap-2.5 [&>svg]:mx-0.5 [&>svg]:size-4")}
    inputData={{ "data-settings-search": "" }}
    query={query}
    onQuery={onQuery}
    placeholder={t("settings.searchAria")}
    label={t("settings.searchAria")}
    clearLabel={t("settings.search.clear")}
    onKeyDown={(event) => {
      if (event.key === "ArrowDown") { event.preventDefault(); onFirst(); }
      if (event.key !== "Escape") return;
      event.stopPropagation();
      if (query) onQuery("");
      else onClose();
    }}
  />;
}

function moveFocus(event: ReactKeyboardEvent<HTMLElement>) {
  if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
  const items = [...event.currentTarget.querySelectorAll<HTMLElement>("button[data-settings-page], button[data-settings-hit], button[data-settings-key-result]")];
  const at = items.indexOf(document.activeElement as HTMLElement);
  if (at < 0 && event.key !== "Home" && event.key !== "End") return;
  event.preventDefault();
  const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : event.key === "ArrowDown" ? Math.min(items.length - 1, at + 1) : Math.max(0, at - 1);
  items[next]?.focus();
}

export function SettingsNav({ ctx, place, pages, current, query, hits, keyHits, onKey, onQuery, onOpen, onHit, onClose, narrow, compact = false, onSearch, searchOnly = false, searchOpen = false }: NavProps) {
  const navRef = useRef<HTMLElement>(null);
  const currentPage = searchOpen ? null : current;
  const searchField = <SettingsSearchField query={query} onQuery={onQuery} onClose={onClose}
    onFirst={() => navRef.current?.querySelector<HTMLElement>("button[data-settings-hit], button[data-settings-key-result], button[data-settings-page]")?.focus()} />;
  return (
    <nav ref={navRef} data-settings-nav="" aria-label={t("settings.title")} className="flex min-h-0 min-w-0 flex-1 flex-col [--settings-edge:var(--color-hairline)]">
      <GlassScrollFrame className="flex-1" fade>
        <GlassBar edge="top" className="z-20">
          {compact && onSearch ? (
            <SidebarNavRow label={t("settings.searchAria")} iconsOnly icon={() => <Search size={16} aria-hidden="true" />}
              active={searchOpen} aria-current={undefined} aria-expanded={searchOpen} onClick={onSearch} />
          ) : narrow || searchOnly ? <div className="px-3 py-2">{searchField}</div> : (
            <SidebarNavHeader><div className="flex py-1">{searchField}</div></SidebarNavHeader>
          )}
        </GlassBar>
        <GlassScroller onKeyDown={moveFocus} className={compact ? "px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" : "ps-3 pe-1 [scrollbar-gutter:stable]"}>
          {query.trim() && !compact ? <SearchResults ctx={ctx} place={place} hits={hits} keyHits={keyHits} onKey={onKey} query={query} onHit={onHit} /> : !searchOnly && OWNERS.map((owner, index) => {
            const group = pages.filter((page) => (page.navGroup ?? page.owner) === owner);
            if (!group.length) return null;
            return (
              <div key={owner} role="group" aria-label={ownerLabel(owner, place, ctx.desktop)} data-settings-group={owner} className={cn("flex flex-col gap-0.5", index > 0 && "mt-0.5")}>
                {group.map((page) => {
                  const { id, icon: Icon } = page;
                  return <PageItem key={id} page={id} label={pageLabel(page, ctx.desktop)}
                    icon={(active) => id === "app" ? <AppIcon size={20} /> : Icon && <Icon size={16} aria-hidden="true" className={active ? "text-ink" : "text-ink-secondary"} />}
                    current={currentPage === id} narrow={narrow} compact={compact} identity={id === "app"} onOpen={() => onOpen(id)} />;
                })}
              </div>
            );
          })}
        </GlassScroller>
      </GlassScrollFrame>
    </nav>
  );
}

function SearchResults({ ctx, place, hits, keyHits, onKey, query, onHit }: {
  ctx: SettingsContext; place: SettingsPlace; hits: SearchHit[]; keyHits: KeyEntry[]; onKey: (entry: KeyEntry) => void; query: string; onHit: (hit: SearchHit) => void;
}) {
  const here = hits.filter((hit) => !hit.elsewhere).slice(0, 8);
  const elsewhere = hits.filter((hit) => hit.elsewhere).slice(0, 8);
  if (here.length === 0 && elsewhere.length === 0 && keyHits.length === 0) {
    return (
      <div data-settings-no-match="" className="flex flex-col items-center gap-1 px-2 py-6 text-center">
        <p className="text-[13px] leading-[18px] text-ink-secondary">{t("settings.noMatch", { query: query.trim() })}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-0.5" data-settings-results="">
      {here.map((hit) => <HitRow key={`h:${hit.entry.id}`} ctx={ctx} place={place} hit={hit} query={query} onHit={onHit} />)}
      {keyHits.map((entry) => (
        <button key={`k:${entry.id}`} type="button" data-settings-key-result={entry.id} onClick={() => onKey(entry)}
          className={cn("flex w-full cursor-pointer flex-col rounded-xl px-2 py-1.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus", SIDEBAR_NAV_HOVER)}>
          <span className="truncate text-[13px] leading-5 text-ink">{highlight(t(entry.labelKey), query)}</span>
          <span className="truncate text-[12px] leading-4 text-ink-secondary">{[place.name, t("settings.group.ai"), t(keySection(entry).titleKey)].join(" › ")}</span>
        </button>
      ))}
      {elsewhere.length > 0 && (
        <>
          <div className="px-2 pb-1 pt-3 text-[12px] leading-4 text-ink-secondary">{t("settings.search.otherPlaces")}</div>
          {elsewhere.map((hit) => <HitRow key={`e:${hit.entry.id}`} ctx={ctx} place={place} hit={hit} query={query} onHit={onHit} />)}
        </>
      )}
    </div>
  );
}

function highlight(label: string, query: string): ReactNode {
  const at = label.toLocaleLowerCase().indexOf(query.trim().toLocaleLowerCase());
  if (at < 0 || !query.trim()) return label;
  const end = at + query.trim().length;
  return <>{label.slice(0, at)}<span className="font-medium">{label.slice(at, end)}</span>{label.slice(end)}</>;
}

export function hitLabel(hit: SearchHit, desktop: boolean): string {
  if (hit.entry.id === "page:app") return desktop ? t("settings.page.app") : t("settings.page.browser");
  return t(hit.entry.labelKey, { app: productName(), helper: "" });
}

function HitRow({ ctx, place, hit, query, onHit }: { ctx: SettingsContext; place: SettingsPlace; hit: SearchHit; query: string; onHit: (hit: SearchHit) => void }) {
  const entry = hit.entry;
  const label = hitLabel(hit, ctx.desktop);
  const where = searchWhere(hit, place, ctx);
  const full = searchLocation(hit, place, ctx);
  const Icon = entry.jump ? null : pageById(entry.page).icon;
  return (
    <button type="button" data-settings-hit={entry.id} onClick={() => onHit(hit)} title={full ? `${label} · ${full}` : label}
      className={cn("flex w-full cursor-pointer items-start gap-2 rounded-xl px-2 py-1.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus", SIDEBAR_NAV_HOVER)}>
      <span className="flex h-5 w-6 shrink-0 items-center justify-center text-ink-secondary">{Icon && <Icon size={16} aria-hidden="true" />}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span data-settings-hit-title="" className="line-clamp-2 text-[13px] leading-5 text-ink [overflow-wrap:anywhere]">{highlight(label, query)}</span>
        {where && (
          <span data-settings-hit-location="" className="flex min-w-0 items-center gap-1.5 text-[12px] leading-4 text-ink-secondary">
            <span className="flex min-w-0 flex-[0_1_auto] overflow-hidden whitespace-nowrap">
              <span className="min-w-[1.5em] shrink-[100] overflow-hidden text-ellipsis">{where.owner}</span>
              {where.page && <span className="min-w-0 shrink overflow-hidden text-ellipsis">{` › ${where.page}`}</span>}
            </span>
          </span>
        )}
      </span>
      {entry.jump && <ArrowUpRight size={12} aria-hidden="true" className="mt-1 shrink-0 text-ink-tertiary" />}
    </button>
  );
}

const PAGE_OWNER: Record<SettingsPageId, SettingsOwner> = {
  ai: "place", assistants: "place", skillMarket: "place", publishedApps: "place", bots: "place", desktops: "place", transfer: "place",
  data: "place", app: "app", general: "app", appearance: "app", features: "place",
};

const PAGE_KEY: Partial<Record<SettingsPageId, Parameters<typeof t>[0]>> = {
  ai: "settings.group.ai", assistants: "settings.page.assistants", skillMarket: "settings.page.skillMarket", publishedApps: "publishedApps.title", bots: "settings.page.bots", desktops: "settings.page.desktops",
  transfer: "settings.page.importExport", data: "settings.page.data",
  general: "settings.section.general", appearance: "settings.section.appearance", features: "settings.page.features",
};

/** A result's second line: its owner and its page ("This computer › Devices"), or what a jump opens. */
export function searchWhere(hit: SearchHit, place: SettingsPlace, ctx: SettingsContext): { owner: string; page?: string } | null {
  const entry = hit.entry;
  if (entry.jump) return { owner: searchLocation(hit, place, ctx) };
  if (entry.id.startsWith("page:") && entry.page === "app") return null;
  const owner = PAGE_OWNER[entry.page];
  const ownerName = hit.elsewhere ? t("rail.thisComputer") : owner === "place" ? place.name : ownerLabel(owner, place, ctx.desktop);
  const pageKey = PAGE_KEY[entry.page];
  return { owner: ownerName, ...(pageKey && !entry.id.startsWith("page:") ? { page: t(pageKey) } : {}) };
}

/** The full path, owner first ("This computer › Devices › How your phone reaches this computer"): the tooltip. */
export function searchLocation(hit: SearchHit, place: SettingsPlace, ctx: SettingsContext): string {
  const entry = hit.entry;
  if (entry.jump === "bot") return t("settings.search.onEachBot");
  if (entry.jump === "automations") return t("settings.search.opensAutomations");
  if (entry.jump === "shortcuts") return t("settings.search.opensShortcuts");
  const owner = PAGE_OWNER[entry.page];
  const ownerName = hit.elsewhere ? t("rail.thisComputer") : owner === "place" ? place.name : ownerLabel(owner, place, ctx.desktop);
  const pageKey = PAGE_KEY[entry.page];
  const parts: string[] = [ownerName];
  if (pageKey && !entry.id.startsWith("page:")) parts.push(t(pageKey));
  const label = hitLabel(hit, ctx.desktop);
  if (entry.sectionKey && t(entry.sectionKey) !== label) parts.push(t(entry.sectionKey));
  if (entry.id.startsWith("page:") && entry.page === "app") return "";
  return parts.join(" › ");
}
