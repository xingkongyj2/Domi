import { API_PROVIDER_ORDER, type ApiProviderId } from "../../shared/api-providers";
import { t } from "@/lib/i18n";
import type { InstanceInfo } from "@/state/store";
import { accountGroupOf, accountGroupTitle, isChatgptPlan, type AccountGroup } from "./EngineAccounts";
import { isSubscriptionInstance } from "./EnginesSettings";
import type { HiddenProvider } from "./HiddenProviders";

export const METHODS = ["providers", "cli-providers", "api-providers"] as const;
export type Method = typeof METHODS[number];

interface Connection {
  id: string;
  title: string;
  mark: Pick<InstanceInfo, "driverKind" | "icon">;
  accounts: InstanceInfo[];
}

export type ModelConnection = Connection & (
  | { method: "providers"; group: AccountGroup }
  | { method: "cli-providers"; instance: InstanceInfo }
  | { method: "api-providers"; id: ApiProviderId; instance?: InstanceInfo }
);

export function connectionsByMethod(instances: InstanceInfo[]): Record<Method, ModelConnection[]> {
  const subscriptions = new Map<AccountGroup, ModelConnection>();
  const cli: ModelConnection[] = [];
  for (const instance of instances) {
    const group = accountGroupOf(instance);
    if (!group && !isSubscriptionInstance(instance) && !instance.claudeEndpoint && !instance.claudeBedrock) continue;
    const codex = instance.driverKind === "codex" && !instance.readOnly && !instance.codexEndpoint
      && instance.access !== "custom" && instance.access !== "api";
    const subscription = group === "chatgpt" || codex ? "chatgpt"
      : group === "claude" && instance.snapshot.account?.method === "api-key" ? null : group;
    if (subscription) {
      let row = subscriptions.get(subscription);
      if (!row) {
        row = { id: subscription, method: "providers", group: subscription, title: accountGroupTitle(subscription), mark: instance, accounts: [] };
        subscriptions.set(subscription, row);
      }
      if (subscription !== "chatgpt" || isChatgptPlan(instance)) {
        if (!row.accounts.length) row.mark = instance;
        row.accounts.push(instance);
        continue;
      }
    }
    cli.push({ id: instance.instanceId, method: "cli-providers", instance, title: instance.displayName, mark: instance, accounts: [instance] });
  }
  return {
    providers: [...subscriptions.values()],
    "cli-providers": cli,
    "api-providers": API_PROVIDER_ORDER.map((id) => ({
      id, method: "api-providers", title: t(`apiProviders.tab.${id}`), mark: { driverKind: id }, accounts: [],
      instance: instances.find((instance) => instance.instanceId === id),
    })),
  };
}

export function hiddenMethod(entry: HiddenProvider): Method {
  if (entry.driverKind === "antigravityAgent" || entry.driverKind === "claudeAgent"
    || entry.instanceId === "chatgpt" || entry.instanceId.startsWith("chatgpt-")) return "providers";
  return "cli-providers";
}

export function signedIn(instance: InstanceInfo): boolean {
  return instance.snapshot.authenticated === true && !instance.snapshot.unverified
    && (instance.snapshot.state === "available" || isChatgptPlan(instance))
    && instance.access !== "api" && instance.access !== "custom" && instance.snapshot.account?.method !== "api-key"
    && !instance.claudeEndpoint && !instance.claudeBedrock && !instance.codexEndpoint;
}
