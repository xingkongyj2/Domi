import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, Eye, FileText, Globe, Plus, Search, Upload, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import {
  EGO_BROWSER_SKILL,
  MARKET_SKILLS,
  SKILL_MARKET_CATEGORIES,
  type MarketSkill,
  type SkillMarketCategory,
} from "@/lib/skill-market";
import { api, type Bot } from "@/state/store";
import { useStoreSelector } from "@/state/store-select";
import { useModalDialog } from "@/hooks/use-modal-dialog";
import { Layer } from "../../Layer";
import { Select } from "../../Select";
import { SIMPLE_CARD } from "../../SettingsPrimitives";
import { EgoBrowserAction } from "./EgoBrowserAction";
import { useSettingsShell } from "../settings-shell";

interface BotSkillItem {
  name: string;
  description: string;
  enabled: boolean;
  source: string;
  origin?: string;
}

function parseSkillNameFromFrontmatter(text: string): string | null {
  const match = text.match(/^---\s*\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return null;
  const nameLine = match[1]!.match(/^\s*name\s*:\s*["']?([a-z0-9-]+)["']?\s*$/m);
  return nameLine?.[1] ?? null;
}

function ImportSkillModal({
  bots,
  selectedBotId,
  onSelectBot,
  onClose,
  onImported,
}: {
  bots: readonly Bot[];
  selectedBotId: string;
  onSelectBot: (botId: string) => void;
  onClose: () => void;
  onImported: (message: string) => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  useModalDialog(dialogRef, onClose);

  const [mode, setMode] = useState<"url" | "markdown">("url");
  const [sourceUrl, setSourceUrl] = useState("");
  const [markdown, setMarkdown] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleFilePick = async (file: File | null) => {
    if (!file) return;
    try {
      const content = await file.text();
      setMarkdown(content);
      setError("");
    } catch {
      setError(t("skillMarket.import.fileReadError"));
    }
  };

  const handleSubmit = async () => {
    if (!selectedBotId) {
      setError(t("skillMarket.noBotSelected"));
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      if (mode === "url") {
        const trimmed = sourceUrl.trim();
        if (!trimmed) {
          setError(t("skillMarket.import.urlRequired"));
          setSubmitting(false);
          return;
        }
        const res = await api<{ installed?: Array<{ name: string }>; errors?: string[] }>(
          `/api/bots/${encodeURIComponent(selectedBotId)}/skills`,
          {
            method: "POST",
            body: JSON.stringify({ source: trimmed }),
          },
        );
        const count = res.installed?.length ?? 1;
        onImported(t("skillMarket.import.urlSuccess", { count }));
        onClose();
      } else {
        const text = markdown.trim();
        if (!text) {
          setError(t("skillMarket.import.markdownRequired"));
          setSubmitting(false);
          return;
        }
        const name = parseSkillNameFromFrontmatter(text);
        if (!name) {
          setError(t("skillMarket.import.frontmatterMissing"));
          setSubmitting(false);
          return;
        }
        await api(`/api/bots/${encodeURIComponent(selectedBotId)}/skill-template`, {
          method: "POST",
          body: JSON.stringify({
            name,
            source: "external-import",
            text,
            enabled: true,
          }),
        });
        onImported(t("skillMarket.import.markdownSuccess", { name }));
        onClose();
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("skillMarket.import.failed"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layer>
      <div
        className="ui-scrim fixed inset-0 z-50 flex items-center justify-center p-4"
        onMouseDown={(event) => event.target === event.currentTarget && onClose()}
      >
        <div
          ref={dialogRef}
          role="dialog"
          data-settings-look="simple"
          aria-modal="true"
          aria-labelledby="import-skill-title"
          tabIndex={-1}
          className="ui-modal animate-pop-in flex max-h-[85vh] w-full max-w-[520px] flex-col overflow-hidden bg-menu text-ink outline-none"
        >
          <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-5">
            <div>
              <h3 id="import-skill-title" className="text-[17px] font-semibold leading-6 tracking-[-0.01em] text-ink">
                {t("skillMarket.import.title")}
              </h3>
              <p className="mt-0.5 text-[12px] leading-4 text-ink-secondary">
                {t("skillMarket.import.subtitle")}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("common.close")}
              className="ui-icon-button size-8 shrink-0 cursor-pointer rounded-full text-ink-secondary hover:bg-ink/[0.06] hover:text-ink"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 pb-5 pt-2">
            <div className="flex items-center gap-1.5 rounded-xl bg-inset p-1" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "url"}
                onClick={() => { setMode("url"); setError(""); }}
                className={cn(
                  "flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-[12px] font-medium transition-colors motion-reduce:transition-none",
                  mode === "url" ? "bg-menu text-ink shadow-(--shadow-float)" : "text-ink-secondary hover:text-ink",
                )}
              >
                <Globe size={14} aria-hidden="true" />
                {t("skillMarket.import.tabUrl")}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "markdown"}
                onClick={() => { setMode("markdown"); setError(""); }}
                className={cn(
                  "flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg text-[12px] font-medium transition-colors motion-reduce:transition-none",
                  mode === "markdown" ? "bg-menu text-ink shadow-(--shadow-float)" : "text-ink-secondary hover:text-ink",
                )}
              >
                <FileText size={14} aria-hidden="true" />
                {t("skillMarket.import.tabMarkdown")}
              </button>
            </div>

            {bots.length > 0 && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13px] font-medium text-ink">{t("skillMarket.targetBot")}</span>
                <div className="w-[200px]">
                  <Select
                    aria-label={t("skillMarket.targetBot")}
                    value={selectedBotId}
                    onChange={(event) => onSelectBot(event.currentTarget.value)}
                    >
                      {bots.map((bot) => <option key={bot.id} value={bot.id}>{bot.name}</option>)}
                    </Select>
                </div>
              </div>
            )}

            {mode === "url" ? (
              <div className="flex flex-col gap-2">
                <label htmlFor="skill-import-url" className="text-[12px] font-medium text-ink-secondary">
                  {t("skillMarket.import.urlLabel")}
                </label>
                <input
                  id="skill-import-url"
                  value={sourceUrl}
                  onChange={(event) => setSourceUrl(event.target.value)}
                  placeholder={t("skillMarket.import.urlPlaceholder")}
                  className="h-9 w-full settings-field-surface rounded-lg px-3 text-[13px] text-ink outline-none placeholder:text-ink-tertiary focus-visible:outline-2 focus-visible:outline-focus"
                />
                <p className="text-[12px] leading-[17px] text-ink-tertiary">
                  {t("skillMarket.import.urlHint")}
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="skill-import-md" className="text-[12px] font-medium text-ink-secondary">
                    {t("skillMarket.import.markdownLabel")}
                  </label>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-ink/[0.06] px-2.5 py-1 text-[11px] font-medium text-ink hover:bg-ink/[0.1]"
                  >
                    <Upload size={12} aria-hidden="true" />
                    {t("skillMarket.import.pickFile")}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".md,.markdown,text/markdown,text/plain"
                    className="hidden"
                    onChange={(event) => {
                      void handleFilePick(event.target.files?.[0] ?? null);
                      event.target.value = "";
                    }}
                  />
                </div>
                <textarea
                  id="skill-import-md"
                  rows={8}
                  value={markdown}
                  onChange={(event) => setMarkdown(event.target.value)}
                  placeholder={t("skillMarket.import.markdownPlaceholder")}
                  className="w-full resize-y settings-field-surface rounded-lg p-3 font-mono text-[12px] leading-[18px] text-ink outline-none placeholder:text-ink-tertiary focus-visible:outline-2 focus-visible:outline-focus"
                />
              </div>
            )}

            {error && (
              <div role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-[12px] leading-[18px] text-danger">
                {error}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 border-t-[0.5px] border-(--settings-edge) px-5 py-3.5">
            <button type="button" onClick={onClose} className="ui-button ui-button-sm ui-button-pill">
              {t("common.cancel")}
            </button>
            <button
              type="button"
              disabled={submitting || !selectedBotId}
              onClick={() => void handleSubmit()}
              className="ui-button ui-button-sm ui-button-pill ui-button-primary"
            >
              {submitting ? t("skillMarket.import.importing") : t("skillMarket.import.submit")}
            </button>
          </div>
        </div>
      </div>
    </Layer>
  );
}

function SkillPreviewModal({
  skill,
  installed,
  installing,
  onClose,
  onInstall,
}: {
  skill: MarketSkill;
  installed: boolean;
  installing: boolean;
  onClose: () => void;
  onInstall: (skill: MarketSkill) => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalDialog(dialogRef, onClose);

  return (
    <Layer>
      <div
        className="ui-scrim fixed inset-0 z-50 flex items-center justify-center p-4"
        onMouseDown={(event) => event.target === event.currentTarget && onClose()}
      >
        <div
          ref={dialogRef}
          role="dialog"
          data-settings-look="simple"
          aria-modal="true"
          aria-labelledby="skill-preview-title"
          tabIndex={-1}
          className="ui-modal animate-pop-in flex max-h-[82vh] w-full max-w-[560px] flex-col overflow-hidden bg-menu text-ink outline-none"
        >
          <div className="flex items-start justify-between gap-3 px-5 pb-3 pt-5">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 id="skill-preview-title" className="truncate text-[17px] font-semibold leading-6 tracking-[-0.01em] text-ink">
                  {t(skill.nameKey)}
                </h3>
                <span className="rounded-full bg-ink/[0.06] px-2 py-0.5 font-mono text-[11px] text-ink-secondary">
                  v{skill.version}
                </span>
              </div>
              <p className="mt-0.5 font-mono text-[11px] text-ink-tertiary">{skill.slug}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("common.close")}
              className="ui-icon-button size-8 shrink-0 cursor-pointer rounded-full text-ink-secondary hover:bg-ink/[0.06] hover:text-ink"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 pb-5">
            <pre className="whitespace-pre-wrap rounded-xl bg-inset p-3.5 font-mono text-[12px] leading-[19px] text-ink-secondary">
              {skill.skillMd.trim()}
            </pre>
          </div>

          <div className="flex items-center justify-end gap-2 border-t-[0.5px] border-(--settings-edge) px-5 py-3.5">
            <button type="button" onClick={onClose} className="ui-button ui-button-sm ui-button-pill">
              {t("common.close")}
            </button>
            {installed ? (
              <span className="inline-flex h-7 items-center gap-1 rounded-full bg-ink/[0.06] px-3 text-[12px] font-medium text-ink-secondary">
                <Check size={13} aria-hidden="true" className="text-success" />
                {t("skillMarket.installed")}
              </span>
            ) : (
              <button
                type="button"
                disabled={installing}
                onClick={() => onInstall(skill)}
                className="ui-button ui-button-sm ui-button-pill ui-button-primary"
              >
                <Plus size={14} aria-hidden="true" />
                {installing ? t("skillMarket.adding") : t("skillMarket.add")}
              </button>
            )}
          </div>
        </div>
      </div>
    </Layer>
  );
}

function MarketSkillCard({ skill, onPreview, action, disabled = false }: { skill: MarketSkill; onPreview: () => void; action: ReactNode; disabled?: boolean }) {
  return (
    <article
      data-market-skill={skill.slug}
      className={cn(
        SIMPLE_CARD,
        "flex flex-col gap-3 p-4 transition-colors motion-reduce:transition-none hover:bg-menu-hover/60",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-[14px] font-medium leading-5 text-ink">
            {t(skill.nameKey)}
          </h3>
          <p className="mt-0.5 truncate font-mono text-[11px] text-ink-tertiary">
            {skill.slug} · v{skill.version}{disabled && ` · ${t("skillMarket.disabled")}`}
          </p>
        </div>
        <button
          type="button"
          onClick={onPreview}
          aria-label={t("skillMarket.previewAria", { name: t(skill.nameKey) })}
          title={t("skillMarket.preview")}
          className="ui-icon-button size-7 shrink-0 cursor-pointer rounded-full text-ink-secondary hover:bg-ink/[0.06] hover:text-ink"
        >
          <Eye size={14} aria-hidden="true" />
        </button>
      </div>

      <p className="line-clamp-2 text-[12px] leading-[18px] text-ink-secondary">
        {t(skill.summaryKey)}
      </p>

      <div className="flex flex-wrap gap-1">
        {skill.tagKeys.map((key) => (
          <span
            key={key}
            className="rounded-full bg-ink/[0.05] px-2 py-0.5 text-[11px] leading-4 text-ink-secondary"
          >
            {t(key)}
          </span>
        ))}
      </div>

      <div className="mt-auto flex items-center justify-between gap-2 border-t-[0.5px] border-(--settings-edge) pt-3">
        <span className="truncate text-[11px] text-ink-tertiary">
          {t("skillMarket.byAuthor", { author: skill.author })}
        </span>
        {action}
      </div>
    </article>
  );
}

export function SkillMarketPage() {
  const { setHeaderAction } = useSettingsShell();
  const bots = useStoreSelector((state) => state.bots);
  const activeBotId = useStoreSelector((state) => state.selectedId);
  const visibleBots = useMemo(() => bots.filter((bot) => !bot.hidden), [bots]);

  const [targetBotId, setTargetBotId] = useState<string>(() => {
    if (activeBotId && visibleBots.some((bot) => bot.id === activeBotId)) return activeBotId;
    return visibleBots[0]?.id ?? "";
  });
  const [category, setCategory] = useState<SkillMarketCategory>("all");
  const [query, setQuery] = useState("");
  const [installedSkills, setInstalledSkills] = useState<BotSkillItem[]>([]);
  const [installingSlug, setInstallingSlug] = useState<string | null>(null);
  const [preview, setPreview] = useState<MarketSkill | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (targetBotId && visibleBots.some((bot) => bot.id === targetBotId)) return;
    setTargetBotId(visibleBots[0]?.id ?? "");
  }, [targetBotId, visibleBots]);

  useEffect(() => {
    setHeaderAction?.(
      <button
        type="button"
        onClick={() => setImportOpen(true)}
        className="ui-button ui-button-sm ui-button-pill ui-button-primary"
      >
        <Upload size={13} aria-hidden="true" />
        {t("skillMarket.importButton")}
      </button>,
    );
    return () => setHeaderAction?.(null);
  }, [setHeaderAction]);

  const loadBotSkills = useCallback(async (botId: string) => {
    if (!botId) {
      setInstalledSkills([]);
      return;
    }
    try {
      const result = await api<{ skills?: BotSkillItem[] }>(`/api/bots/${encodeURIComponent(botId)}/skills`);
      setInstalledSkills(result.skills ?? []);
    } catch {
      setInstalledSkills([]);
    }
  }, []);

  useEffect(() => {
    void loadBotSkills(targetBotId);
  }, [loadBotSkills, targetBotId]);

  const installedNames = useMemo(() => new Set(installedSkills.map((skill) => skill.name)), [installedSkills]);

  const ego = installedSkills.find((skill) => skill.name === EGO_BROWSER_SKILL.slug && skill.source === "bundled");
  const otherInstalled = installedSkills.filter((skill) => skill !== ego);

  const visibleMarketSkills = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MARKET_SKILLS.filter((skill) => {
      if (category !== "all" && skill.category !== category) return false;
      if (!q) return true;
      return [
        skill.slug,
        t(skill.nameKey),
        t(skill.summaryKey),
        ...skill.tagKeys.map((key) => t(key)),
      ].some((part) => part.toLowerCase().includes(q));
    });
  }, [category, query]);

  const handleInstall = async (skill: MarketSkill) => {
    if (!targetBotId || installingSlug) return;
    setInstallingSlug(skill.slug);
    setError("");
    setStatusMessage("");
    try {
      await api(`/api/bots/${encodeURIComponent(targetBotId)}/skill-template`, {
        method: "POST",
        body: JSON.stringify({
          name: skill.slug,
          source: "domi-skill-market",
          text: skill.skillMd,
          enabled: true,
        }),
      });
      await loadBotSkills(targetBotId);
      setStatusMessage(t("skillMarket.installSuccess", { name: t(skill.nameKey) }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("skillMarket.installFailed"));
    } finally {
      setInstallingSlug(null);
    }
  };

  return (
    <div className="flex flex-col gap-5" data-skill-market="">
      <div className="flex flex-col gap-3">
        <p className="text-[13px] leading-[19px] text-ink-secondary">
          {t("skillMarket.subtitle")}
        </p>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="flex h-9 min-w-0 flex-1 items-center gap-2 settings-field-surface rounded-lg px-3 focus-within:outline-2 focus-within:outline-focus">
            <Search size={14} aria-hidden="true" className="shrink-0 text-ink-tertiary" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("skillMarket.searchPlaceholder")}
              aria-label={t("skillMarket.searchPlaceholder")}
              className="h-full w-full min-w-0 bg-transparent text-[13px] leading-5 text-ink outline-none placeholder:text-ink-tertiary"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label={t("settings.search.clear")}
                className="flex size-4 shrink-0 cursor-pointer items-center justify-center text-ink-tertiary hover:text-ink"
              >
                <X size={12} aria-hidden="true" />
              </button>
            )}
          </div>

          {visibleBots.length > 0 && (
            <div className="flex shrink-0 items-center gap-2">
              <span className="text-[12px] text-ink-secondary">{t("skillMarket.installTo")}</span>
              <div className="w-[164px]">
                <Select
                  aria-label={t("skillMarket.targetBot")}
                  value={targetBotId}
                  onChange={(event) => setTargetBotId(event.currentTarget.value)}
                  >
                    {visibleBots.map((bot) => <option key={bot.id} value={bot.id}>{bot.name}</option>)}
                  </Select>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label={t("skillMarket.categoriesAria")}>
          {SKILL_MARKET_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setCategory(cat.id)}
                className={cn(
                  "h-7 cursor-pointer rounded-full px-3 text-[12px] font-medium leading-4 transition-colors motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                  active
                    ? "bg-ink text-app"
                    : "bg-ink/[0.05] text-ink-secondary hover:bg-ink/[0.09] hover:text-ink",
                )}
              >
                {t(cat.labelKey)}
              </button>
            );
          })}
        </div>
      </div>

      {statusMessage && (
        <div role="status" className="flex items-center justify-between gap-2 rounded-xl bg-ink/[0.05] px-3.5 py-2.5 text-[12px] leading-[18px] text-ink">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage("")}
            aria-label={t("common.close")}
            className="cursor-pointer text-ink-tertiary hover:text-ink"
          >
            <X size={13} aria-hidden="true" />
          </button>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl bg-danger/10 px-3.5 py-2.5 text-[12px] leading-[18px] text-danger">
          {error}
        </div>
      )}

      {visibleMarketSkills.length === 0 ? (
        <div className={cn(SIMPLE_CARD, "flex flex-col items-center gap-2 px-6 py-10 text-center")}>
          <p className="text-[13px] text-ink-secondary">{t("skillMarket.empty")}</p>
          <button
            type="button"
            onClick={() => { setQuery(""); setCategory("all"); }}
            className="ui-button ui-button-sm ui-button-pill"
          >
            {t("skillMarket.resetFilter")}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {visibleMarketSkills.map((skill) => {
            const installed = installedNames.has(skill.slug);
            const installing = installingSlug === skill.slug;
            return (
              <MarketSkillCard key={skill.slug} skill={skill} onPreview={() => setPreview(skill)} action={
                  installed ? (
                    <span className="inline-flex h-7 items-center gap-1 rounded-full bg-ink/[0.06] px-2.5 text-[12px] font-medium text-ink-secondary">
                      <Check size={13} aria-hidden="true" className="text-success" />
                      {t("skillMarket.installed")}
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!targetBotId || Boolean(installingSlug)}
                      onClick={() => void handleInstall(skill)}
                      className="ui-button ui-button-sm ui-button-pill ui-button-primary shrink-0"
                    >
                      <Plus size={13} aria-hidden="true" />
                      {installing ? t("skillMarket.adding") : t("skillMarket.add")}
                    </button>
                  )
              } />
            );
          })}
        </div>
      )}

      {installedSkills.length > 0 && (
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between px-1">
            <h3 className="text-[13px] font-medium leading-[18px] text-ink">
              {t("skillMarket.installedSection")}
            </h3>
            <span className="text-[12px] tabular-nums text-ink-tertiary">
              {installedSkills.length}
            </span>
          </div>
          {ego && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <MarketSkillCard skill={EGO_BROWSER_SKILL} disabled={!ego.enabled} onPreview={() => setPreview(EGO_BROWSER_SKILL)} action={<EgoBrowserAction />} />
            </div>
          )}
          {otherInstalled.length > 0 && <div className={cn(SIMPLE_CARD, "divide-y divide-(--settings-edge)")}>
            {otherInstalled.map((skill) => (
              <div key={skill.name} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-mono text-[12px] font-medium text-ink">{skill.name}</span>
                    {!skill.enabled && (
                      <span className="rounded-full bg-ink/[0.06] px-2 py-0.5 text-[11px] text-ink-tertiary">
                        {t("skillMarket.disabled")}
                      </span>
                    )}
                  </div>
                  {skill.description && (
                    <p className="mt-0.5 truncate text-[12px] text-ink-secondary">{skill.description}</p>
                  )}
                </div>
                <span className="shrink-0 truncate text-[11px] text-ink-tertiary">{skill.source}</span>
              </div>
            ))}
          </div>}
        </section>
      )}

      {preview && (
        <SkillPreviewModal
          skill={preview}
          installed={preview === EGO_BROWSER_SKILL || installedNames.has(preview.slug)}
          installing={installingSlug === preview.slug}
          onClose={() => setPreview(null)}
          onInstall={(skill) => void handleInstall(skill)}
        />
      )}

      {importOpen && (
        <ImportSkillModal
          bots={visibleBots}
          selectedBotId={targetBotId}
          onSelectBot={setTargetBotId}
          onClose={() => setImportOpen(false)}
          onImported={(message) => {
            setStatusMessage(message);
            void loadBotSkills(targetBotId);
          }}
        />
      )}
    </div>
  );
}
