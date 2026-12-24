import { tuanziBodyId } from "../../../../shared/tuanzi-bodies";
import { closeInbox } from "@/state/inbox";
import { marketWorkspaceAssistantId, workspaceAssistantFor } from "../../../../shared/assistant-workspaces";
import { useMemo, useRef, useState } from "react";
import { ArrowUpRight, Check, Plus, Search, Server, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import {
  ASSISTANT_CATEGORIES,
  MARKET_ASSISTANTS,
  marketAssistantMatches,
  type AssistantCategory,
  type MarketAssistant,
} from "@/lib/assistant-market";
import { api, type Bot } from "@/state/store";
import { useStoreDispatch, useStoreSelector } from "@/state/store-select";
import { useModalDialog } from "@/hooks/use-modal-dialog";
import { Layer } from "../../Layer";
import { SIMPLE_CARD } from "../../SettingsPrimitives";
import { BotAvatar } from "../../Avatar";

function MarketAvatar({ item, installedBot, size }: { item: MarketAssistant; installedBot?: Bot; size: number }) {
  const bot = installedBot ?? { name: t(item.nameKey), color: item.botColor, mascotBody: tuanziBodyId(item.tuanziVariant) };
  return <BotAvatar bot={bot} size={size} trackPointer={false} animated={false} />;
}

function AssistantDetailModal({
  item,
  installedBot,
  adding,
  onClose,
  onAdd,
  onOpenChat,
}: {
  item: MarketAssistant;
  installedBot?: Bot;
  adding: boolean;
  onClose: () => void;
  onAdd: (item: MarketAssistant) => void;
  onOpenChat: (bot: Bot) => void;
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
          aria-labelledby="assistant-detail-title"
          tabIndex={-1}
          className="ui-modal animate-pop-in flex max-h-[82vh] w-full max-w-[520px] flex-col overflow-hidden bg-menu text-ink outline-none"
        >
          <div className="flex items-start gap-3.5 px-5 pb-4 pt-5">
            <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-inset">
              <MarketAvatar item={item} installedBot={installedBot} size={48} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h3 id="assistant-detail-title" className="truncate text-[17px] font-semibold leading-6 tracking-[-0.01em] text-ink">
                  {t(item.nameKey)}
                </h3>
                {installedBot && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-ink/[0.06] px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                    <Check size={11} aria-hidden="true" />
                    {t("assistantMarket.added")}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[13px] leading-[18px] text-ink-secondary">{t(item.taglineKey)}</p>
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

          <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-5 pb-5">
            <p className="text-[13px] leading-5 text-ink">{t(item.descriptionKey)}</p>

            <div className="flex flex-wrap gap-1.5">
              {item.capabilityKeys.map((key) => (
                <span
                  key={key}
                  className="rounded-full bg-ink/[0.06] px-2.5 py-1 text-[12px] leading-4 text-ink-secondary"
                >
                  {t(key)}
                </span>
              ))}
            </div>

            {!marketWorkspaceAssistantId(item.id) && <div className="flex flex-col gap-2.5 rounded-xl bg-inset p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-[12px] font-medium text-ink">
                  <Server size={14} aria-hidden="true" className="text-ink-secondary" />
                  {t("assistantMarket.detail.backendTitle")}
                </span>
                <span className="rounded-full bg-ink/[0.06] px-2 py-0.5 text-[11px] text-ink-secondary">
                  {t("assistantMarket.detail.backendReady")}
                </span>
              </div>
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-[12px] leading-4">
                <dt className="text-ink-tertiary">{t("assistantMarket.detail.moduleName")}</dt>
                <dd className="truncate font-medium text-ink">{t(item.backendModule.nameKey)}</dd>
                <dt className="text-ink-tertiary">{t("assistantMarket.detail.moduleId")}</dt>
                <dd className="truncate font-mono text-[11px] text-ink-secondary">{item.backendModule.moduleId}</dd>
                <dt className="text-ink-tertiary">{t("assistantMarket.detail.endpoint")}</dt>
                <dd className="truncate font-mono text-[11px] text-ink-secondary" title={item.backendModule.endpoint}>
                  {item.backendModule.endpoint}
                </dd>
                <dt className="text-ink-tertiary">{t("assistantMarket.detail.dataSource")}</dt>
                <dd className="text-ink-secondary">{t(item.backendModule.dataSourceKey)}</dd>
              </dl>
            </div>}

            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-1.5 text-[12px] font-medium text-ink-secondary">
                <Sparkles size={13} aria-hidden="true" />
                {t("assistantMarket.detail.tryAsking")}
              </div>
              <div className="flex flex-col gap-1.5">
                {item.samplePromptKeys.map((key) => (
                  <div
                    key={key}
                    className="rounded-lg bg-ink/[0.04] px-3 py-2 text-[12px] leading-[18px] text-ink"
                  >
                    “{t(key)}”
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 border-t-[0.5px] border-(--settings-edge) px-5 py-3.5">
            <button type="button" onClick={onClose} className="ui-button ui-button-sm ui-button-pill">
              {t("common.close")}
            </button>
            {installedBot ? (
              <button
                type="button"
                onClick={() => onOpenChat(installedBot)}
                className="ui-button ui-button-sm ui-button-pill ui-button-primary"
              >
                {t("assistantMarket.openChat")}
                <ArrowUpRight size={14} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                disabled={adding}
                onClick={() => onAdd(item)}
                className="ui-button ui-button-sm ui-button-pill ui-button-primary"
              >
                <Plus size={14} aria-hidden="true" />
                {adding ? t("assistantMarket.adding") : t("assistantMarket.addAction")}
              </button>
            )}
          </div>
        </div>
      </div>
    </Layer>
  );
}

export function AssistantMarketPage() {
  const bots = useStoreSelector((state) => state.bots);
  const dispatch = useStoreDispatch();
  const [category, setCategory] = useState<AssistantCategory>("all");
  const [query, setQuery] = useState("");
  const [addingId, setAddingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [detail, setDetail] = useState<MarketAssistant | null>(null);

  const installedById = useMemo(() => {
    const map = new Map<string, Bot>();
    for (const item of MARKET_ASSISTANTS) {
      const bot = bots.find((candidate) => marketAssistantMatches(candidate, item));
      if (bot) map.set(item.id, bot);
    }
    return map;
  }, [bots]);

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MARKET_ASSISTANTS.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      return [
        t(item.nameKey),
        t(item.taglineKey),
        t(item.descriptionKey),
        t(item.backendModule.nameKey),
        item.backendModule.moduleId,
        ...item.capabilityKeys.map((key) => t(key)),
      ].some((part) => part.toLowerCase().includes(q));
    });
  }, [category, query]);

  const handleAdd = async (item: MarketAssistant) => {
    if (addingId) return;
    setAddingId(item.id);
    setError("");
    try {
      const name = t(item.nameKey);
      const description = t(item.taglineKey);
      const section = t(item.sectionKey);
      const created = await api<{ bot: Bot }>("/api/bots", {
        method: "POST",
        body: JSON.stringify({
          name,
          description,
          section,
          useDefaults: false,
          initialGreeting: "defer",
          marketAssistantId: marketWorkspaceAssistantId(item.id),
          settings: { soul: item.soul, mascotBody: tuanziBodyId(item.tuanziVariant), color: item.botColor },
        }),
      });
      dispatch({ type: "botAdded", bot: created.bot, preserveSelection: true });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("assistantMarket.addFailed"));
    } finally {
      setAddingId(null);
    }
  };

  const handleOpenChat = (bot: Bot) => {
    setDetail(null);
    dispatch({ type: "select", id: bot.id });
    dispatch({ type: "toggleAppSettings", open: false });
  };

  const handleOpenWorkspace = (bot: Bot) => {
    setDetail(null);
    closeInbox();
    dispatch({ type: "showAssistantWorkspace", botId: bot.id });
  };

  return (
    <div className="flex flex-col gap-5" data-assistant-market="">
      <div className="flex flex-col gap-3">
        <p className="text-[13px] leading-[19px] text-ink-secondary">
          {t("assistantMarket.subtitle")}
        </p>

        <div className="flex flex-col gap-2.5">
          <div className="flex h-9 items-center gap-2 settings-field-surface rounded-lg px-3 focus-within:outline-2 focus-within:outline-focus">
            <Search size={14} aria-hidden="true" className="shrink-0 text-ink-tertiary" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("assistantMarket.searchPlaceholder")}
              aria-label={t("assistantMarket.searchPlaceholder")}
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

          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label={t("assistantMarket.categoriesAria")}>
            {ASSISTANT_CATEGORIES.map((cat) => {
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
      </div>

      {error && (
        <div role="alert" className="rounded-xl bg-danger/10 px-3.5 py-2.5 text-[12px] leading-[18px] text-danger">
          {error}
        </div>
      )}

      {visibleItems.length === 0 ? (
        <div className={cn(SIMPLE_CARD, "flex flex-col items-center gap-2 px-6 py-10 text-center")}>
          <p className="text-[13px] text-ink-secondary">{t("assistantMarket.empty")}</p>
          <button
            type="button"
            onClick={() => { setQuery(""); setCategory("all"); }}
            className="ui-button ui-button-sm ui-button-pill"
          >
            {t("assistantMarket.resetFilter")}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {visibleItems.map((item) => {
            const installedBot = installedById.get(item.id);
            const isAdding = addingId === item.id;
            return (
              <article
                key={item.id}
                data-market-assistant={item.id}
                className={cn(
                  SIMPLE_CARD,
                  "group flex flex-col gap-3 p-4 transition-colors motion-reduce:transition-none hover:bg-menu-hover/60",
                )}
              >
                <button
                  type="button"
                  onClick={() => setDetail(item)}
                  className="flex cursor-pointer flex-col gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-inset">
                      <MarketAvatar item={item} installedBot={installedBot} size={38} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h3 className="truncate text-[14px] font-medium leading-5 text-ink">
                          {t(item.nameKey)}
                        </h3>
                      </div>
                      <p className="mt-0.5 truncate text-[12px] leading-4 text-ink-secondary">
                        {t(item.taglineKey)}
                      </p>
                    </div>
                  </div>

                  <p className="line-clamp-2 text-[12px] leading-[18px] text-ink-secondary">
                    {t(item.descriptionKey)}
                  </p>

                  <div className="flex flex-wrap gap-1">
                    {item.capabilityKeys.map((key) => (
                      <span
                        key={key}
                        className="rounded-full bg-ink/[0.05] px-2 py-0.5 text-[11px] leading-4 text-ink-secondary"
                      >
                        {t(key)}
                      </span>
                    ))}
                  </div>
                </button>

                <div className="mt-auto flex items-center justify-between gap-2 border-t-[0.5px] border-(--settings-edge) pt-3">
                  {installedBot && workspaceAssistantFor(installedBot) ? (
                    <button type="button" onClick={() => handleOpenWorkspace(installedBot)} className="ui-button ui-button-sm ui-button-pill">{t("mediaLibrary.nav")}</button>
                  ) : <span
                    className="flex min-w-0 items-center gap-1.5 text-[11px] text-ink-tertiary"
                    title={item.backendModule.endpoint}
                  >
                    <Server size={12} aria-hidden="true" className="shrink-0" />
                    <span className="truncate">{t(item.backendModule.nameKey)}</span>
                  </span>}

                  {installedBot ? (
                    <button
                      type="button"
                      onClick={() => handleOpenChat(installedBot)}
                      className="ui-button ui-button-sm ui-button-pill shrink-0"
                    >
                      <Check size={13} aria-hidden="true" className="text-success" />
                      {t("assistantMarket.openChat")}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={Boolean(addingId)}
                      onClick={() => void handleAdd(item)}
                      className="ui-button ui-button-sm ui-button-pill ui-button-primary shrink-0"
                    >
                      <Plus size={13} aria-hidden="true" />
                      {isAdding ? t("assistantMarket.adding") : t("assistantMarket.add")}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {detail && (
        <AssistantDetailModal
          item={detail}
          installedBot={installedById.get(detail.id)}
          adding={addingId === detail.id}
          onClose={() => setDetail(null)}
          onAdd={(item) => void handleAdd(item)}
          onOpenChat={handleOpenChat}
        />
      )}
    </div>
  );
}
