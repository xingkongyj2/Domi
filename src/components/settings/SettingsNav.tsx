import { useRef, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { ArrowUpRight, ChevronRight, Laptop, Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { productName } from "@/lib/brand";
import { setAdvancedMode, useAdvancedMode } from "@/lib/interface-mode";
import { SIMPLE_ONLY } from "@/lib/simple-only";
import { useStoreSelector } from "@/state/store-select";
import { Switch, SettingsTag } from "../SettingsPrimitives";
import type { SettingsPlace } from "./settings-context";
import { OWNERS, pageById, type SearchHit, type SettingsContext, type SettingsOwner, type SettingsPage, type SettingsPageId } from "./settings-index";
import { keySection, type KeyEntry } from "../keys/key-catalog";
import { desktopAppVersion } from "@/lib/app-links";
import { preloadSettingsPage } from "./pages/SettingsPageBody";
import { GlassBar, GlassScrollFrame, GlassScroller } from "../GlassScrollFrame";
import { SIDEBAR_NAV_HOVER, SidebarNavRow } from "../SidebarNavRow";
import { SidebarNavHeader, SidebarSimpleSearchBar } from "../SidebarSimpleTop";

/** A place's badge as its rail circle draws it; with no colour of its own (This computer) it is a
 * quiet filled tile with an edge, so it never vanishes on the sheet. */
export function PlaceBadge({ place, size }: { place: Pick<SettingsPlace, "kind" | "name" | "color"> & { named?: boolean }; size: number }) {
  const glyph = size <= 14 ? 10 : size <= 20 ? 12 : 14;
  return (
    <span aria-hidden="true" data-place-badge={place.kind}
      className="grid shrink-0 place-items-center bg-ink/[0.06] font-semibold leading-none text-ink-secondary shadow-[inset_0_0_0_0.5px_var(--settings-edge)]"
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.3), fontSize: Math.max(7, Math.round(size * 0.4)) }}>
      <Laptop size={glyph} />
    </span>
  );
}

export function AppIcon({ size }: { size: number }) {
  return (
    <span className="relative shrink-0" style={{ width: size, height: size }}>
      <img src="/app-icon.svg" alt="" width={size} height={size} className="rounded-[6px]" style={{ width: size, height: size }} />
      <span aria-hidden="true" className="absolute inset-0 rounded-[6px] shadow-[inset_0_0_0_0.5px_var(--settings-edge)]" />
    </span>
  );
}

/** The place's one status line under its name: bots on This computer, running on a remote server. */
export function usePlaceSubLine(place: SettingsPlace): string {
  const count = useStoreSelector((state) => (place.kind === "computer" ? state.bots.length : 0));
  if (place.kind === "computer") {
    return count === 0 ? t("settings.place.botsNone") : count === 1 ? t("settings.place.botsOne") : t("settings.place.botsMany", { count });
  }
  return t("settings.place.running");
}

export function useAppSubLine(desktop: boolean): string {
  if (!desktop) return t("settings.scope.browser");
  return t("settings.overview.version", { version: desktopAppVersion() });
}

export function ownerLabel(owner: SettingsOwner, place: SettingsPlace, desktop: boolean): string {
  if (owner === "place") return place.name;
  return desktop ? t("settings.page.app") : t("settings.page.browser");
}

export function pageLabel(page: SettingsPage, place: SettingsPlace, desktop: boolean): string {
  if (page.id === "overview") return place.name;
  if (page.id === "app") return ownerLabel(page.owner, place, desktop);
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
  /** the footer's Advanced mode switch */
  onAdvanced?: (on: boolean) => void;
}

export function SettingsSearchField({ query, onQuery, onClose, onFirst }: { query: string; onQuery: (query: string) => void; onClose: () => void; onFirst: () => void }) {
  return <SidebarSimpleSearchBar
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

export function SettingsNav({ ctx, place, pages, current, query, hits, keyHits, onKey, onQuery, onOpen, onHit, onClose, narrow, compact = false, onSearch, searchOnly = false, onAdvanced = setAdvancedMode }: NavProps) {
  const navRef = useRef<HTMLElement>(null);
  const lines: Record<SettingsOwner, { badge: ReactNode; name: string; page: SettingsPageId }> = {
    place: { badge: <PlaceBadge place={place} size={20} />, name: place.name, page: "overview" },
    app: { badge: <AppIcon size={20} />, name: ctx.desktop ? t("settings.page.app") : t("settings.page.browser"), page: "app" },
  };
  const searchField = <SettingsSearchField query={query} onQuery={onQuery} onClose={onClose}
    onFirst={() => navRef.current?.querySelector<HTMLElement>("button[data-settings-hit], button[data-settings-key-result], button[data-settings-page]")?.focus()} />;
  return (
    <nav ref={navRef} aria-label={t("settings.title")} className="flex min-h-0 min-w-0 flex-1 flex-col [--settings-edge:var(--color-hairline)]">
      <GlassScrollFrame className="flex-1" fade>
        <GlassBar edge="top" className="z-20">
          {compact && onSearch ? (
            <SidebarNavRow label={t("settings.searchAria")} iconsOnly icon={() => <Search size={16} aria-hidden="true" />} onClick={onSearch} />
          ) : narrow || searchOnly ? <div className="px-3 py-2">{searchField}</div> : (
            <SidebarNavHeader><div className="flex py-1">{searchField}</div></SidebarNavHeader>
          )}
        </GlassBar>
        <GlassScroller onKeyDown={moveFocus} className={compact ? "px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" : "ps-3 pe-1 [scrollbar-gutter:stable]"}>
          {query.trim() && !compact ? <SearchResults ctx={ctx} place={place} hits={hits} keyHits={keyHits} onKey={onKey} query={query} onHit={onHit} /> : !searchOnly && OWNERS.map((owner, index) => {
            const identity = lines[owner];
            const group = pages.filter((page) => (page.navGroup ?? page.owner) === owner && page.id !== identity.page);
            return (
              <div key={owner} role="group" aria-label={identity.name} data-settings-group={owner} className={cn("flex flex-col gap-0.5", index > 0 && "mt-0.5")}>
                <PageItem page={identity.page} label={identity.name} icon={() => identity.badge} identity current={current === identity.page}
                  narrow={narrow} compact={compact} onOpen={() => onOpen(identity.page)} />
                <div className="mt-0.5 flex flex-col gap-0.5">
                  {group.map(({ id, labelKey, icon: Icon }) => <PageItem key={id} page={id} label={t(labelKey)}
                    icon={(active) => Icon && <Icon size={16} aria-hidden="true" className={active ? "text-ink" : "text-ink-secondary"} />}
                    current={current === id} narrow={narrow} compact={compact} onOpen={() => onOpen(id)} />)}
                </div>
              </div>
            );
          })}
        </GlassScroller>
        {!SIMPLE_ONLY && !searchOnly && (
          <GlassBar edge="bottom"><AdvancedModeFooter compact={compact} onChange={onAdvanced} /></GlassBar>
        )}
      </GlassScrollFrame>
    </nav>
  );
}

function AdvancedModeFooter({ compact, onChange }: { compact: boolean; onChange: (on: boolean) => void }) {
  const advanced = useAdvancedMode();
  return (
    <div data-settings-block="advanced-mode" title={t("settings.advancedMode.tooltip")}
      className={cn("flex min-h-12 items-center gap-3", compact ? "justify-center" : "justify-between px-3")}>
      <span id="settings-advanced-mode" className={compact ? "sr-only" : "text-[13px] leading-5 text-ink"}>{t("settings.advancedMode.title")}</span>
      <Switch checked={advanced} compact={compact} aria-labelledby="settings-advanced-mode" data-settings-advanced-switch="" onClick={() => onChange(!advanced)} />
    </div>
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

export function hitLabel(hit: SearchHit, place: SettingsPlace, desktop: boolean): string {
  if (hit.entry.id === "page:overview") return place.name;
  if (hit.entry.id === "page:app") return desktop ? t("settings.page.app") : t("settings.page.browser");
  return t(hit.entry.labelKey, { app: productName(), helper: "" });
}

function HitRow({ ctx, place, hit, query, onHit }: { ctx: SettingsContext; place: SettingsPlace; hit: SearchHit; query: string; onHit: (hit: SearchHit) => void }) {
  const entry = hit.entry;
  const label = hitLabel(hit, place, ctx.desktop);
  const where = searchWhere(hit, place, ctx);
  const full = searchLocation(hit, place, ctx);
  const Icon = entry.jump ? null : pageById(entry.page).icon;
  const tag = hit.advanced && !ctx.advanced;
  return (
    <button type="button" data-settings-hit={entry.id} onClick={() => onHit(hit)} title={full ? `${label} · ${full}` : label}
      className={cn("flex w-full cursor-pointer items-start gap-2 rounded-xl px-2 py-1.5 text-left focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus", SIDEBAR_NAV_HOVER)}>
      <span className="flex h-5 w-6 shrink-0 items-center justify-center text-ink-secondary">{Icon && <Icon size={16} aria-hidden="true" />}</span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span data-settings-hit-title="" className="line-clamp-2 text-[13px] leading-5 text-ink [overflow-wrap:anywhere]">{highlight(label, query)}</span>
        {(where || tag) && (
          <span data-settings-hit-location="" className="flex min-w-0 items-center gap-1.5 text-[12px] leading-4 text-ink-secondary">
            {where && (
              <span className="flex min-w-0 flex-[0_1_auto] overflow-hidden whitespace-nowrap">
                <span className="min-w-[1.5em] shrink-[100] overflow-hidden text-ellipsis">{where.owner}</span>
                {where.page && <span className="min-w-0 shrink overflow-hidden text-ellipsis">{` › ${where.page}`}</span>}
              </span>
            )}
            {tag && <span className="flex flex-none"><SettingsTag>{t("settings.simple.advanced")}</SettingsTag></span>}
          </span>
        )}
      </span>
      {entry.jump && <ArrowUpRight size={12} aria-hidden="true" className="mt-1 shrink-0 text-ink-tertiary" />}
    </button>
  );
}

const PAGE_OWNER: Record<SettingsPageId, SettingsOwner> = {
  overview: "place", ai: "place", assistants: "place", skillMarket: "place", bots: "place", desktops: "place", transfer: "place",
  data: "place", app: "app", general: "app", appearance: "app", features: "place",
};

const PAGE_KEY: Partial<Record<SettingsPageId, Parameters<typeof t>[0]>> = {
  ai: "settings.group.ai", assistants: "settings.page.assistants", skillMarket: "settings.page.skillMarket", bots: "settings.page.bots", desktops: "settings.page.desktops",
  transfer: "settings.page.importExport", data: "settings.page.data",
  general: "settings.section.general", appearance: "settings.section.appearance", features: "settings.page.features",
};

/** A result's second line: its owner and its page ("This computer › Devices"), or what a jump opens. */
export function searchWhere(hit: SearchHit, place: SettingsPlace, ctx: SettingsContext): { owner: string; page?: string } | null {
  const entry = hit.entry;
  if (entry.jump) return { owner: searchLocation(hit, place, ctx) };
  if (entry.id.startsWith("page:") && (entry.page === "overview" || entry.page === "app")) return null;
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
  const label = hitLabel(hit, place, ctx.desktop);
  if (entry.sectionKey && t(entry.sectionKey) !== label) parts.push(t(entry.sectionKey));
  if (entry.id.startsWith("page:") && (entry.page === "overview" || entry.page === "app")) return "";
  return parts.join(" › ");
}
