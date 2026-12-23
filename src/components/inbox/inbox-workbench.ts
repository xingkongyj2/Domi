import type { InboxRow } from "../../../shared/inbox";
import { localizedTaskTitle } from "@/lib/task-title";
import { attentionOwnerName, type AttentionThread } from "../SidebarBotActivity";
import { threadRecency } from "../SidebarThreadRow";
import { matchesSearch } from "./inbox-answer";
import { threadOwnerKey, threadStatus } from "./thread-filter";

export type ActivitySection = "waiting" | "working" | "recent";
export type WorkbenchScope = "all" | ActivitySection | "finished";
export type WorkbenchReadFilter = "all" | "unread" | "read";
export interface ActivityFilter {
  scope: WorkbenchScope;
  read: WorkbenchReadFilter;
  owner: string;
  pinned: boolean;
}
export const allActivity: ActivityFilter = { scope: "all", read: "all", owner: "", pinned: false };

export interface ActivitySource {
  key: string;
  name: string;
  botId?: string;
  memberIds?: readonly string[];
}

export interface ActivityItem {
  key: string;
  section: ActivitySection;
  at: number;
  unread: boolean;
  source?: ActivitySource;
  pin?: AttentionThread;
  content: { row: InboxRow } | { entry: AttentionThread };
}

export function rowSection(row: InboxRow): ActivitySection {
  return row.tab === "needs-you" || (row.tab === "info" && row.reason === "asked" && row.replies) ? "waiting" : "recent";
}

function threadSection(entry: AttentionThread): ActivitySection {
  if (entry.task.activity === "waiting-on-you") return "waiting";
  return threadStatus(entry.task) === "finished" ? "recent" : "working";
}

function threadSource(entry: AttentionThread): ActivitySource {
  return {
    key: threadOwnerKey(entry), name: attentionOwnerName(entry),
    ...(entry.kind === "bot" ? { botId: entry.botId } : { memberIds: entry.memberIds }),
  };
}

function rowSource(row: InboxRow): ActivitySource | undefined {
  if (row.origin?.groupId) return { key: "group:" + row.origin.groupId, name: row.origin.title };
  const botId = row.origin?.botId ?? row.from.botId;
  if (botId) return { key: "bot:" + botId, name: row.from.name, botId };
  if (row.from.email) return { key: "person:" + row.from.email, name: row.from.name };
}

export function activityItems(
  rows: InboxRow[], done: InboxRow[], pinned: AttentionThread[], active: AttentionThread[], finished: AttentionThread[],
): ActivityItem[] {
  const pins = new Map(pinned.map(entry => [entry.task.threadId, entry]));
  const threads = new Map([...active, ...finished, ...pinned].map(entry => [entry.task.threadId, entry]));
  const represented = new Set<string>();
  const requests = new Set<string>();
  const items: ActivityItem[] = [];
  for (const row of [...rows, ...done]) {
    const threadId = row.origin?.threadId;
    const thread = threadId ? threads.get(threadId) : undefined;
    const pin = threadId && row.tab !== "done" && thread && threadSection(thread) !== "working" ? pins.get(threadId) : undefined;
    if (threadId && row.tab !== "done") represented.add(threadId);
    if (threadId && rowSection(row) === "waiting") requests.add(threadId);
    items.push({
      key: "row:" + row.id, section: rowSection(row), at: row.at, unread: row.unread,
      source: thread ? threadSource(thread) : rowSource(row), pin, content: { row },
    });
  }
  const settled = new Set(finished.map(entry => entry.task.threadId));
  for (const [threadId, entry] of threads) {
    const section = threadSection(entry);
    if (section === "waiting" && requests.has(threadId)) continue;
    if (section === "recent" && represented.has(threadId)) continue;
    items.push({
      key: "thread:" + threadId, section, at: threadRecency(entry.task), unread: !settled.has(threadId) && Boolean(entry.task.unread),
      source: threadSource(entry), pin: pins.get(threadId), content: { entry },
    });
  }
  return items.sort((a, b) => Number(!!b.pin) - Number(!!a.pin) || b.at - a.at);
}

export function isSettled(item: ActivityItem): boolean {
  return "row" in item.content && item.content.row.tab === "done";
}

export function inScope(item: ActivityItem, scope: WorkbenchScope): boolean {
  if (scope === "finished") return item.section === "recent" && (
    "entry" in item.content || item.content.row.kind === "result" || isSettled(item)
  );
  return scope === "all" || item.section === scope;
}

export function matchesActivity(item: ActivityItem, filter: ActivityFilter, query: string): boolean {
  if (!inScope(item, filter.scope) || (filter.pinned && !item.pin)) return false;
  if (filter.owner && filter.owner !== item.source?.key) return false;
  if (filter.read !== "all" && item.unread !== (filter.read === "unread")) return false;
  if (!query.trim()) return true;
  const { content } = item;
  if ("row" in content && matchesSearch(content.row, query)) return true;
  const entry = "entry" in content ? content.entry : item.pin;
  if (!entry) return false;
  const text = [localizedTaskTitle(entry.task.title), attentionOwnerName(entry)].join(" ").toLowerCase();
  return query.trim().toLowerCase().split(/\s+/).every(word => text.includes(word));
}
