import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { api } from "@/state/store";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { SIMPLE_CARD } from "./SettingsPrimitives";
import { formatPlanSpend, type PlanSpend } from "@/lib/plan-spend";

function UsageSummaryCard({ kind, title, percent, label, note }: { kind: string; title: string; percent: number; label: string; note: string | null }) {
  const clamped = Math.round(Math.min(100, Math.max(0, percent)));
  return (
    <section data-usage-summary={kind} className={cn(SIMPLE_CARD, "flex flex-col gap-2 px-4 py-4")}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[14px] font-medium leading-5 text-ink">{title}</span>
        <span className="text-[13px] tabular-nums text-ink-secondary">{label}</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-ink/[0.08]" role="meter" aria-label={title} aria-valuemin={0} aria-valuemax={100} aria-valuenow={clamped}>
        <div className={cn("h-full rounded-full", usageTone(clamped))} style={{ width: `${clamped}%` }} />
      </div>
      {note && <div className="text-[12px] leading-4 text-ink-secondary">{note}</div>}
    </section>
  );
}

interface PlanWindow {
  available: boolean;
  remainingPercent: number | null;
  usedPercent: number | null;
  resetsAt: string | null;
}

interface PlanExtra {
  label: string;
  remainingPercent: number;
  usedPercent: number;
  resetsAt: string | null;
  spend?: PlanSpend;
}

interface PlanModelUsage {
  name: string;
  windows: PlanExtra[];
}

export interface PlanProvider {
  id: string;
  name: string;
  driver: string;
  plan: string | null;
  ok: boolean;
  error: string | null;
  fiveHour: PlanWindow;
  weekly: PlanWindow;
  extra: PlanExtra[];
  models?: PlanModelUsage[];
}

interface PlanUsageReport {
  fetchedAt: string;
  providers: PlanProvider[];
}

function formatResetDistance(resetsAt: string | null, now: number): string | null {
  if (!resetsAt) return null;
  const at = Date.parse(resetsAt);
  if (!Number.isFinite(at) || at <= now) return null;
  const minutes = Math.floor((at - now) / 60_000);
  if (minutes < 1) return t("planUsage.reset.lessThanMinute");
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  if (days > 0) return hours > 0 ? t("planUsage.reset.daysHours", { days, hours }) : t("planUsage.reset.days", { days });
  if (hours > 0) return mins > 0 ? t("planUsage.reset.hoursMinutes", { hours, minutes: mins }) : t("planUsage.reset.hours", { hours });
  return t("planUsage.reset.minutes", { minutes: mins });
}

function dueResetDeadlines(report: PlanUsageReport, now: number, seen: Set<string>): string[] {
  const due: string[] = [];
  for (const provider of report.providers) {
    if (!provider.ok) continue;
    const stamps = [
      provider.fiveHour.available ? provider.fiveHour.resetsAt : null,
      provider.weekly.available ? provider.weekly.resetsAt : null,
      ...provider.extra.map((extra) => extra.resetsAt),
      ...(provider.models ?? []).flatMap((model) => model.windows.map((entry) => entry.resetsAt)),
    ];
    for (const resetsAt of stamps) {
      if (!resetsAt || seen.has(resetsAt) || due.includes(resetsAt)) continue;
      const at = Date.parse(resetsAt);
      if (Number.isFinite(at) && at <= now) due.push(resetsAt);
    }
  }
  return due;
}

function usageTone(used: number): string {
  if (used >= 90) return "bg-danger";
  if (used >= 70) return "bg-warning";
  return "bg-success";
}

function windowLabel(label: string): string {
  if (label === "5-hour") return t("planUsage.fiveHour");
  if (label === "Weekly") return t("planUsage.weekly");
  if (label === "Monthly spend") return t("planUsage.monthlySpend");
  if (label === "Extra Usage") return t("planUsage.extraUsage");
  return label;
}

function providerLabel(provider: Pick<PlanProvider, "name">): string {
  const normalized = provider.name.trim().toLowerCase();
  if (normalized === "chatgpt plan") return t("planUsage.provider.chatgptPlan");
  if (normalized === "claude (api key)") return t("planUsage.provider.claudeApiKey");
  return provider.name;
}

function providerError(provider: Pick<PlanProvider, "error">): string | null {
  const message = provider.error?.trim();
  if (!message) return null;
  const signIn = /^Sign in again in (.+)$/i.exec(message);
  if (signIn) return t("planUsage.signInAgain", { provider: providerLabel({ name: signIn[1]! }) });
  const offline = /^Could not reach (.+)$/i.exec(message);
  return offline ? t("planUsage.offline", { provider: providerLabel({ name: offline[1]! }) }) : null;
}

function UsageMeter({ label, window, now }: { label: string; window: PlanWindow | PlanExtra; now: number }) {
  const when = formatResetDistance(window.resetsAt, now);
  const used = window.usedPercent;
  if (used == null) return null;
  const percent = Math.round(Math.min(100, Math.max(0, used)));
  const headline = t("planUsage.used", { used: percent });
  return (
    <div className="col-span-full grid min-w-0 grid-cols-[minmax(0,auto)_auto_1fr] items-center gap-x-2 gap-y-1.5 text-[12px] leading-4 tabular-nums @min-[360px]/usage:grid-cols-subgrid @min-[360px]/usage:gap-x-3">
      <span className="truncate text-ink-secondary @min-[360px]/usage:min-w-9" title={label}>{label}</span>
      <div className="col-span-full row-start-2 h-1 overflow-hidden rounded-full bg-ink/[0.08] @min-[360px]/usage:col-span-1 @min-[360px]/usage:row-auto" role="meter"
        aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-valuetext={headline}>
        <div className={cn("h-full rounded-full", usageTone(percent))} style={{ width: `${percent}%` }} />
      </div>
      <span className="whitespace-nowrap text-end font-medium text-ink @min-[360px]/usage:min-w-14">{headline}</span>
      {when && <span className="text-end text-ink-tertiary @min-[360px]/usage:min-w-32">{t("planUsage.resetsIn", { when })}</span>}
      {"spend" in window && window.spend && <span data-plan-spend="" className="col-span-full text-ink-secondary">{formatPlanSpend(window.spend)}</span>}
    </div>
  );
}

export function AccountUsage({ provider, now }: { provider: PlanProvider; now: number }) {
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  if (!provider.ok) return <p role="alert" className="text-[12px] leading-4 text-danger">{providerError(provider) || t("planUsage.fetchError")}</p>;
  const windows = [
    ...(provider.fiveHour.available ? [{ label: "5-hour", ...provider.fiveHour }] : []),
    ...(provider.weekly.available ? [{ label: "Weekly", ...provider.weekly }] : []),
    ...provider.extra,
  ].filter((entry) => entry.usedPercent != null);
  const models = provider.models?.filter((model) => model.windows.length) ?? [];
  if (!windows.length && !models.length) return <p className="text-[12px] text-ink-secondary">{t("planUsage.notReported")}</p>;
  const meters = (entries: typeof windows) => (
    <div className="grid min-w-0 grid-cols-1 gap-y-3 @min-[360px]/usage:grid-cols-[fit-content(28%)_minmax(0,1fr)_auto_auto] @min-[360px]/usage:gap-x-3">
      {entries.map((entry, index) => <UsageMeter key={`${entry.label}-${index}`} label={windowLabel(entry.label)} window={entry} now={now} />)}
    </div>
  );
  return (
    <div className="@container/usage flex min-w-0 flex-col gap-3">
      {windows.length > 0 && meters(windows)}
      {models.length > 0 && <>
        <button type="button" aria-controls={detailsId} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
          className="flex min-h-6 cursor-pointer items-center gap-1 self-start rounded-md text-[12px] font-medium text-ink-secondary hover:text-ink touch:min-h-10">
          {t("planUsage.byModel")}<ChevronDown size={12} aria-hidden="true" className={cn(expanded && "rotate-180")} />
        </button>
        <div id={detailsId} hidden={!expanded} className="space-y-3">
          {models.map((model) => (
            <div key={model.name} className="space-y-2">
              <div className="truncate text-[13px] font-medium text-ink" title={model.name}>{model.name}</div>
              {meters(model.windows)}
            </div>
          ))}
        </div>
      </>}
    </div>
  );
}

export function usePlanUsage(accountKey = "all") {
  const [result, setResult] = useState<{ key: string; report: PlanUsageReport } | null>(null);
  const report = result?.key === accountKey ? result.report : null;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const refreshedDeadlines = useRef(new Set<string>());
  const sequence = useRef(0);
  const previousKey = useRef(accountKey);

  const load = useCallback(async (refresh = false) => {
    if (!accountKey) return;
    const request = ++sequence.current;
    setLoading(true);
    setError("");
    try {
      const data = await api<PlanUsageReport>(refresh ? "/api/plan-usage?refresh=1" : "/api/plan-usage");
      if (request !== sequence.current) return;
      if (!Array.isArray(data?.providers)) throw new Error();
      setResult({ key: accountKey, report: data });
      setNow(Date.now());
    } catch {
      if (request === sequence.current) setError(t("planUsage.fetchError"));
    } finally {
      if (request === sequence.current) setLoading(false);
    }
  }, [accountKey]);

  useEffect(() => {
    refreshedDeadlines.current.clear();
    const changed = previousKey.current !== accountKey;
    previousKey.current = accountKey;
    if (accountKey) void load(changed);
    else {
      setResult(null);
      setLoading(false);
      setError("");
    }
    return () => { sequence.current++; };
  }, [accountKey, load]);

  useEffect(() => {
    if (!report) return;
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, [report]);

  useEffect(() => {
    if (!report) return;
    const due = dueResetDeadlines(report, now, refreshedDeadlines.current);
    if (due.length === 0) return;
    for (const deadline of due) refreshedDeadlines.current.add(deadline);
    void load(true);
  }, [report, now, load]);

  return { report, loading, error, now, load };
}

/** The budget of a plan with no weekly window, to stand in for the weekly figure. */
export function monthlySpend(report: Pick<PlanUsageReport, "providers"> | null): { provider: PlanProvider; budget: PlanExtra } | null {
  for (const provider of report?.providers ?? []) {
    const budget = provider.ok && !provider.weekly.available ? provider.extra.find((extra) => extra.label === "Monthly spend") : undefined;
    if (budget) return { provider, budget };
  }
  return null;
}

export function busiestWeekly(report: Pick<PlanUsageReport, "providers"> | null): { provider: PlanProvider; used: number } | null {
  let busiest: { provider: PlanProvider; used: number } | null = null;
  for (const provider of report?.providers ?? []) {
    const used = provider.ok && provider.weekly.available ? provider.weekly.usedPercent : null;
    if (used !== null && (!busiest || used > busiest.used)) busiest = { provider, used };
  }
  return busiest;
}

export function PlanUsageSummary() {
  const { report, now } = usePlanUsage();
  if (!report) return null;
  const busiest = busiestWeekly(report);
  const spending = busiest ? null : monthlySpend(report);
  if (spending) {
    const name = providerLabel(spending.provider);
    const used = Math.round(Math.min(100, Math.max(0, spending.budget.usedPercent)));
    return <UsageSummaryCard kind="plan" title={t("settings.simple.billing.monthlySpend", { provider: name })} percent={used} label={`${name}: ${t("planUsage.used", { used })}`}
      note={spending.budget.spend ? formatPlanSpend(spending.budget.spend) : null} />;
  }
  if (!busiest) {
    return <section data-usage-summary="own-ai" className={cn(SIMPLE_CARD, "px-4 py-4 text-[14px] leading-5 text-ink-secondary")}>{t("settings.simple.billing.ownAi")}</section>;
  }
  const percent = Math.round(Math.min(100, Math.max(0, busiest.used)));
  const when = formatResetDistance(busiest.provider.weekly.resetsAt, now);
  const name = providerLabel(busiest.provider);
  return (
    <UsageSummaryCard kind="plan" title={t("settings.simple.billing.weekly", { provider: name })} percent={percent} label={`${name}: ${t("planUsage.used", { used: percent })}`}
      note={when ? t("planUsage.resetsIn", { when }) : null} />
  );
}
