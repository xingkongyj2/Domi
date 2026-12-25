import { useSyncExternalStore } from "react";
import type { Bot, Task } from "@/state/store";
import { isNewChatThread } from "@/state/new-chat";
import { hasConversationContent, realChatMessageCount } from "./sidebar-bot-chats";
import { isArchived, isSnoozed, isWorking } from "./SidebarThreadRow";

const CLOSED_TABS_KEY = "domi:closed-thread-tabs";
const MAX_CLOSED_TABS_PER_BOT = 200;
const EMPTY_CLOSED_SET: ReadonlySet<string> = new Set();

const closedListeners = new Set<() => void>();
let closedStore: Record<string, string[]> | null = null;
const closedSetCache = new Map<string, ReadonlySet<string>>();

function readClosedStore(): Record<string, string[]> {
  if (closedStore !== null) return closedStore;
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(CLOSED_TABS_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const clean: Record<string, string[]> = {};
        for (const [botId, ids] of Object.entries(parsed as Record<string, unknown>)) {
          if (Array.isArray(ids)) {
            const list = ids.filter((id): id is string => typeof id === "string" && id.length > 0);
            if (list.length > 0) clean[botId] = list.slice(-MAX_CLOSED_TABS_PER_BOT);
          }
        }
        closedStore = clean;
        return closedStore;
      }
    }
  } catch {
    // Ignore unreadable storage in restricted contexts.
  }
  closedStore = {};
  return closedStore;
}

function writeClosedStore(next: Record<string, string[]>): void {
  closedStore = next;
  closedSetCache.clear();
  try {
    if (typeof localStorage !== "undefined") {
      if (Object.keys(next).length === 0) localStorage.removeItem(CLOSED_TABS_KEY);
      else localStorage.setItem(CLOSED_TABS_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore quota or restricted storage failures.
  }
  for (const listener of closedListeners) listener();
}

export function closedThreadTabsFor(botId: string): ReadonlySet<string> {
  const cached = closedSetCache.get(botId);
  if (cached) return cached;
  const list = readClosedStore()[botId];
  if (!list || list.length === 0) return EMPTY_CLOSED_SET;
  const set: ReadonlySet<string> = new Set(list);
  closedSetCache.set(botId, set);
  return set;
}

export function closeThreadTab(botId: string, threadId: string): void {
  const current = readClosedStore();
  const existing = current[botId] ?? [];
  if (existing.includes(threadId)) return;
  const updated = [...existing, threadId].slice(-MAX_CLOSED_TABS_PER_BOT);
  writeClosedStore({ ...current, [botId]: updated });
}

export function reopenThreadTab(botId: string, threadId: string): void {
  const current = readClosedStore();
  const existing = current[botId];
  if (!existing || !existing.includes(threadId)) return;
  const remaining = existing.filter((id) => id !== threadId);
  const next = { ...current };
  if (remaining.length > 0) next[botId] = remaining;
  else delete next[botId];
  writeClosedStore(next);
}

export function clearClosedThreadTabs(): void {
  writeClosedStore({});
}

function subscribeClosedTabs(listener: () => void): () => void {
  closedListeners.add(listener);
  return () => { closedListeners.delete(listener); };
}

export function useClosedThreadTabs(botId: string): ReadonlySet<string> {
  return useSyncExternalStore(
    subscribeClosedTabs,
    () => closedThreadTabsFor(botId),
    () => EMPTY_CLOSED_SET,
  );
}

/** The factory title a thread starts with, shown localized. */
const UNTITLED = "New thread";

export interface ThreadTab {
  threadId: string;
  title: string;
  pinned: boolean;
  working: boolean;
  /** The blank New thread chat, which has no thread yet. */
  draft: boolean;
  closable: boolean;
  renamable: boolean;
}

export type TabsBot = Pick<Bot, "id" | "threadId"> & Partial<Pick<Bot, "mainThreadId" | "tasks" | "busy" | "switchingTo">>;

/** The open thread: where a switch is going, or the blank New thread chat. */
export const openTabId = (bot: Pick<Bot, "threadId" | "switchingTo">): string => bot.switchingTo ?? bot.threadId;

/** A thread someone is still talking in, whoever opened it: not a routine's run or a burst's, and not ended, archived or snoozed. */
const stillOpen = (task: Task) => !task.routineRunId && !task.openedBy?.burstId && !isArchived(task) && !isSnoozed(task) && !task.closedBy;

const tabbed = (task: Task, open: string, main: string | undefined) =>
  task.threadId === open || task.threadId === main || task.pinned === true || stillOpen(task);

function tabOrder(a: Task, b: Task): number {
  const pinned = Number(b.pinned === true) - Number(a.pinned === true);
  if (pinned) return pinned;
  return a.pinned ? b.createdAt - a.createdAt : a.createdAt - b.createdAt;
}

function savedTabs(bot: TabsBot, open: string, tasks: Task[], closedThreadIds?: ReadonlySet<string>): ThreadTab[] {
  const ordered = tasks
    .filter((task) => tabbed(task, open, bot.mainThreadId) && (task.threadId === open || !closedThreadIds?.has(task.threadId)))
    .sort(tabOrder);
  return ordered.map((task) => {
    const working = isWorking(task) || (task.threadId === bot.threadId && Boolean(bot.busy));
    return {
      threadId: task.threadId, title: task.title, pinned: task.pinned === true, working, draft: false,
      closable: !task.sharedChat && !working,
      renamable: !task.sharedChat,
    };
  });
}

export function threadTabs(bot: TabsBot, closedThreadIds?: ReadonlySet<string>): ThreadTab[] {
  const open = openTabId(bot);
  const tabs = savedTabs(bot, open, bot.tasks ?? [], closedThreadIds);
  if (isNewChatThread(open)) {
    tabs.push({ threadId: open, title: "", pinned: false, working: false, draft: true, closable: tabs.length > 0, renamable: false });
  }
  return tabs;
}

const sameTab = (a: ThreadTab, b: ThreadTab) => a.threadId === b.threadId && a.title === b.title && a.pinned === b.pinned
  && a.working === b.working && a.draft === b.draft && a.closable === b.closable && a.renamable === b.renamable;

/** Whether two strips draw the same tabs in the same order. */
export function sameTabs(a: readonly ThreadTab[], b: readonly ThreadTab[]): boolean {
  return a === b || (a.length === b.length && a.every((tab, i) => sameTab(tab, b[i]!)));
}

export const showsTabs = (tabs: readonly ThreadTab[]): boolean => tabs.length > 1;

export function stripTabs(bot: TabsBot & Pick<Bot, "messages">, closedThreadIds?: ReadonlySet<string>): ThreadTab[] {
  const open = openTabId(bot);
  const started = (task?: Task) => bot.busy || realChatMessageCount(bot.messages, task?.createdAt) > 0;
  const tasks = (bot.tasks ?? []).filter(task => hasConversationContent(task) || (task.threadId === bot.threadId && started(task)));
  const tabs = savedTabs(bot, open, tasks, closedThreadIds);
  if (!open || isNewChatThread(open) || bot.tasks?.some(task => task.threadId === open)) return tabs;
  if (open === bot.threadId && !started()) return tabs;
  tabs.push({
    threadId: open, title: UNTITLED, pinned: false, working: open === bot.threadId && Boolean(bot.busy), draft: false, closable: false, renamable: false,
  });
  return tabs;
}

/** Where closing a tab goes when it was the open one: the tab after it, else the one before. */
export function neighbourOf(tabs: readonly ThreadTab[], threadId: string): string | undefined {
  const at = tabs.findIndex((tab) => tab.threadId === threadId);
  if (at < 0) return undefined;
  return (tabs[at + 1] ?? tabs[at - 1])?.threadId;
}
