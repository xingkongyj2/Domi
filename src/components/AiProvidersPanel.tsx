import { useEffect, useId, useState, type KeyboardEvent } from "react";
import { BadgeCheck, KeyRound, RefreshCw, SquareTerminal } from "lucide-react";
import { API_PROVIDER_PRESETS } from "../../shared/api-providers";
import { api, type InstanceInfo } from "@/state/store";
import type { ConfigStatus } from "@/state/config-status";
import { sameFields, useStoreActions, useStoreSelector } from "@/state/store-select";
import {
  forgetAppCopySwitches,
  isEngineJobActive,
  syncEngineInstallJobs,
  useEngineInstallJobs,
  type EngineInstallJob,
} from "@/state/engine-install";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { InstanceProviderMark } from "./ProviderIcons";
import { SettingsEmptyRow, SettingsFoldRow, SettingsRows, SettingsTag, StatusDot } from "./SettingsPrimitives";
import { SettingsDialog } from "./settings/SettingsDialog";
import { FLOAT_SURFACE } from "./elevated";
import { AccountsCard, accountsReady } from "./EngineAccounts";
import { SUBSCRIPTION_DRIVERS } from "./EnginesSettings";
import { CliEnginePanel } from "./CliEnginePanel";
import { ApiProviderSetup, apiProviderStatus } from "./ApiProviderSetup";
import { HiddenProviderRows, useHiddenProviders } from "./HiddenProviders";
import { ClaudeBedrockEndpoints } from "./ClaudeBedrock";
import { AccountUsage, usePlanUsage } from "./PlanUsage";
import { finishKeyFocus, useKeyFocus } from "./keys/key-focus";
import { connectionsByMethod, hiddenMethod, METHODS, signedIn, type Method, type ModelConnection } from "./ai-connections";
import { useSettingsShell } from "./settings/settings-shell";

const TABS = {
  providers: { label: "settings.ai.web", icon: BadgeCheck },
  "cli-providers": { label: "settings.ai.cli", icon: SquareTerminal },
  "api-providers": { label: "settings.ai.api", icon: KeyRound },
} as const;

function ConnectionTabs({ method, onSelect, prefix }: { method: Method; onSelect: (method: Method) => void; prefix: string }) {
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    const direction = getComputedStyle(event.currentTarget).direction === "rtl" ? -1 : 1;
    const next = event.key === "Home" ? METHODS[0] : event.key === "End" ? METHODS.at(-1)
      : step ? METHODS[(METHODS.indexOf(method) + step * direction + METHODS.length) % METHODS.length] : undefined;
    if (!next) return;
    event.preventDefault();
    onSelect(next);
    document.getElementById(`${prefix}-${next}`)?.focus();
  };
  return (
    <div role="tablist" aria-label={t("settings.ai.signInMethod")} onKeyDown={onKeyDown}
      className="inline-flex min-w-0 items-center gap-1 rounded-full bg-ink/[0.05] p-1">
      {METHODS.map((id) => {
        const { label, icon: Icon } = TABS[id];
        const active = id === method;
        return (
          <button key={id} id={`${prefix}-${id}`} type="button" role="tab" aria-selected={active}
            data-settings-block={id} aria-controls={`${prefix}-panel-${id}`} tabIndex={active ? 0 : -1} onClick={() => onSelect(id)}
            className={cn("flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-full px-3 text-[13px] leading-5 whitespace-nowrap transition-colors duration-[120ms] motion-reduce:transition-none touch:h-10 @min-[420px]:min-w-24",
              active ? `${FLOAT_SURFACE} font-medium text-ink` : "text-ink-secondary hover:bg-ink/[0.06] hover:text-ink")}>
            <Icon size={16} aria-hidden="true" className="hidden @min-[340px]:block" />
            {t(label)}
          </button>
        );
      })}
    </div>
  );
}

function connectionStatus(row: ModelConnection, config: ConfigStatus | null) {
  if (row.method === "api-providers") return apiProviderStatus(row.id, config?.[row.id]);
  const signed = row.accounts.filter(signedIn);
  const ready = accountsReady(row.accounts);
  if (row.accounts.length > 1) return {
    ready, tone: signed.length ? "success" as const : null,
    text: t("accounts.count", { count: row.accounts.length, signedIn: signed.length }),
  };
  if (signed.length) return { ready: true, tone: "success" as const, text: t("accounts.signedIn") };
  if (ready) return { ready: true, tone: "success" as const, text: t("settings.ai.ready") };
  if (row.method === "cli-providers" && row.instance.snapshot.state === "unavailable") {
    return { ready: false, tone: null, text: t("cliPanel.notInstalled") };
  }
  return { ready: false, tone: null, text: t("accounts.notSignedIn") };
}

function InstallProgress({ id, job }: { id: string; job: EngineInstallJob }) {
  const percent = Math.max(0, Math.min(100, Math.round(job.percent)));
  const label = job.operation === "uninstall" ? t("cliPanel.rowUninstalling") : t("cliPanel.rowInstalling", { percent });
  return (
    <div data-vendor-progress={id} className="flex min-w-0 flex-col gap-1">
      <span className="truncate text-[12px] leading-4 tabular-nums text-ink-secondary">{label}</span>
      <div className="h-1 w-32 max-w-full overflow-hidden rounded-full bg-ink/[0.08]">
        <div className="h-full rounded-full bg-ink" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function PlanTag({ name }: { name: string }) {
  return <SettingsTag><span title={name} className="max-w-20 truncate">{name}</span></SettingsTag>;
}

function connectionDetail(row: ModelConnection, config: ConfigStatus | null, accounts: InstanceInfo[]) {
  if (row.method === "api-providers") {
    const preset = API_PROVIDER_PRESETS[row.id];
    const model = config?.[row.id]?.model?.trim() || preset.defaultModel;
    return preset.models.find((option) => option.id === model)?.label || model || t("settings.ai.openaiCompatible");
  }
  const email = row.accounts.length === 1 && accounts[0]?.snapshot.account?.email;
  if (email) return email;
  const version = row.method === "cli-providers" && row.instance.snapshot.version?.match(/\d+\.\d+(?:\.\d+)?/)?.[0];
  return version ? `v${version}` : null;
}

function ConnectionCard({ row, config, usage, jobs, onOpen }: {
  row: ModelConnection;
  config: ConfigStatus | null;
  usage: ReturnType<typeof usePlanUsage>;
  jobs: Readonly<Record<string, EngineInstallJob>>;
  onOpen: () => void;
}) {
  const job = row.accounts.map((account) => jobs[account.instanceId]).find(isEngineJobActive);
  const status = connectionStatus(row, config);
  const action = t(status.ready || job ? "settings.simple.ai.manage" : row.method === "providers" ? "accounts.signIn" : "settings.simple.ai.setUp");
  const accounts = row.accounts.filter(signedIn);
  const multiple = row.accounts.length > 1;
  const detail = connectionDetail(row, config, accounts);
  const planFor = (instance: InstanceInfo) => usage.report?.providers.find((provider) => provider.id === instance.instanceId);
  const plan = !multiple && accounts[0] ? planFor(accounts[0])?.plan : null;
  return (
    <SettingsRows>
      <section data-vendor-row={row.id} aria-label={row.title} className="min-w-0 px-4 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center">
            <InstanceProviderMark instance={row.mark} size={24} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex min-w-0 items-center gap-2">
              <h3 className="truncate text-[14px] font-medium leading-5 text-ink" title={row.title}>{row.title}</h3>
              {plan && <PlanTag name={plan} />}
            </div>
            {job ? <InstallProgress id={row.id} job={job} /> : (
              <div className="flex min-w-0 items-center gap-2 text-[12px] leading-4 text-ink-secondary">
                <span className={multiple ? "truncate" : "shrink-0"} title={status.text}><StatusDot tone={status.tone} />{status.text}</span>
                {detail && <span dir="auto" title={detail} className="truncate">{detail}</span>}
              </div>
            )}
          </div>
          <button type="button" aria-haspopup="dialog" aria-label={`${action} ${row.title}`} data-vendor-toggle={row.id}
            className="ui-button ui-button-md shrink-0 touch:min-h-10" onClick={onOpen}>
            {action}
          </button>
        </div>
        {accounts.map((account) => {
          const provider = planFor(account);
          const name = account.snapshot.account?.email || account.displayName;
          return (
            <div key={account.instanceId} data-plan-account={account.instanceId}
              className={cn("mt-3 flex min-w-0 flex-col gap-2 @min-[440px]/rows:ms-11",
                multiple && "border-t border-(--settings-edge) pt-3")}>
              {multiple && <div className="flex min-w-0 items-center gap-2 text-[13px] leading-[18px] text-ink">
                <span title={name} className="truncate" dir="auto">{name}</span>
                {provider?.plan && <PlanTag name={provider.plan} />}
              </div>}
              {provider && <AccountUsage provider={provider} now={usage.now} />}
              {usage.error ? <span role="alert" className="text-[12px] leading-4 text-danger">{usage.error}</span>
                : !provider && <span role="status" className="text-[12px] leading-4 text-ink-secondary">
                  {t(usage.loading ? "planUsage.loading" : "planUsage.notReported")}
                </span>}
            </div>
          );
        })}
      </section>
    </SettingsRows>
  );
}

export function AiProvidersPanel() {
  const { anchor, go } = useSettingsShell();
  const method = METHODS.find((id) => id === anchor) ?? "providers";
  const prefix = useId();
  const { instances, config } = useStoreSelector((s) => ({ instances: s.instances, config: s.config }), sameFields);
  const { refreshInstances } = useStoreActions();
  const jobs = useEngineInstallJobs();
  useEffect(() => {
    void syncEngineInstallJobs(api);
    return forgetAppCopySwitches;
  }, []);
  const [opened, setOpened] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [checking, setChecking] = useState(false);
  const [failed, setFailed] = useState(false);
  const hidden = useHiddenProviders().filter((entry) => hiddenMethod(entry) === method && (!entry.driverKind || SUBSCRIPTION_DRIVERS.has(entry.driverKind)));
  const groups = connectionsByMethod(instances);
  const rows = groups[method];
  const dialog = rows.find((row) => row.id === opened);
  const accountKey = [...groups.providers, ...groups["cli-providers"]].flatMap((row) => row.accounts)
    .filter(signedIn).map((item) => JSON.stringify([item.instanceId, item.snapshot.account?.email])).sort().join();
  const usage = usePlanUsage(accountKey);
  const focus = useKeyFocus();
  useEffect(() => {
    if (method !== "api-providers" || !focus) return;
    setOpened(focus.id ?? null);
    finishKeyFocus(focus);
  }, [focus, method]);

  const refresh = async () => {
    setChecking(true);
    setFailed(false);
    try {
      await Promise.all([refreshInstances({ reportErrors: true }), usage.load(true)]);
    } catch {
      setFailed(true);
    } finally {
      setChecking(false);
    }
  };

  const select = (id: Method) => {
    setOpened(null);
    setMore(false);
    go("ai", id);
  };
  const refreshLabel = t(checking ? "common.checking" : failed ? "common.tryAgain" : "planUsage.refresh");
  return (
    <div className="@container flex min-w-0 flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <ConnectionTabs prefix={prefix} method={method} onSelect={select} />
        <button type="button" disabled={checking} onClick={() => void refresh()} title={refreshLabel} aria-label={refreshLabel}
          className="flex size-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full text-[13px] text-ink-secondary enabled:hover:bg-ink/[0.06] enabled:hover:text-ink disabled:opacity-50 touch:size-10 @min-[420px]:w-auto @min-[420px]:px-3">
          <RefreshCw size={14} aria-hidden="true" className={cn(checking && "animate-spin motion-reduce:animate-none")} />
          <span className="hidden @min-[420px]:inline">{refreshLabel}</span>
        </button>
      </div>
      {failed && <p role="alert" className="text-[13px] text-danger">{t("settings.ai.refreshFailed")}</p>}
      {METHODS.map((id) => (
        <div key={id} role="tabpanel" aria-labelledby={`${prefix}-${id}`} id={`${prefix}-panel-${id}`} hidden={method !== id}>
          {method === id && <div className="flex min-w-0 flex-col gap-3">
            {rows.map((row) => <ConnectionCard key={row.id} row={row} jobs={jobs} config={config} usage={usage} onOpen={() => setOpened(row.id)} />)}
            {!rows.length && !hidden.length && <SettingsRows><SettingsEmptyRow>{t("engines.none")}</SettingsEmptyRow></SettingsRows>}
            {hidden.length > 0 && (
              <SettingsRows>
                <SettingsFoldRow id="ai-more" title={t("settings.ai.moreProviders")} value={String(hidden.length)} open={more} onToggle={() => setMore(!more)}>
                  <HiddenProviderRows hidden={hidden} />
                </SettingsFoldRow>
              </SettingsRows>
            )}
            {id === "cli-providers" && instances.some((item) => item.claudeBedrock) && <ClaudeBedrockEndpoints />}
          </div>}
        </div>
      ))}
      {dialog && (
        <SettingsDialog key={dialog.id} title={dialog.title} onClose={() => setOpened(null)}>
          <div data-vendor-dialog={dialog.id} className="min-w-0">
            {dialog.method === "providers" ? <AccountsCard group={dialog.group} accounts={dialog.accounts} bare simple />
              : dialog.method === "cli-providers" ? <CliEnginePanel instance={dialog.instance} />
              : <ApiProviderSetup id={dialog.id} status={config?.[dialog.id]} instance={dialog.instance} />}
          </div>
        </SettingsDialog>
      )}
    </div>
  );
}
