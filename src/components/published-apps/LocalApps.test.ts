// @vitest-environment happy-dom
// Saved apps on the apps page: the section, its cards and their actions, and one app open in its own view.
import { act, createElement, useSyncExternalStore } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { LocalApp } from "../../../shared/local-apps";
import { botHtmlDocument } from "../../../shared/app-frame/document";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const fixture = vi.hoisted(() => ({
  state: {
    selectedId: "specialist",
    bots: [{ id: "specialist", name: "比价选品助手", threadId: "pricing", chiefOfStaff: true, modelSelection: { instanceId: "test" } },
      { defaultBot: {}, id: "mira", name: "Mira", color: "blue", modelSelection: { instanceId: "test" }, threadId: "main", tasks: [{ threadId: "main" }, { threadId: "sales" }] }],
    groups: [],
    instances: [{ instanceId: "test", capabilities: { agentsMcp: true } }],
    config: {},
  },
  dispatch: vi.fn(),
  api: vi.fn(),
}));
class FakeApiError extends Error {
  status: number; body?: Record<string, unknown>;
  constructor(message: string, status: number, body?: Record<string, unknown>) { super(message); this.status = status; this.body = body; }
}
vi.mock("@/state/store", () => ({ useStore: () => ({ state: fixture.state, dispatch: fixture.dispatch, flushBotPatches: async () => null }), api: fixture.api, ApiError: FakeApiError }));
vi.mock("@/state/api", () => ({ api: fixture.api, ApiError: FakeApiError }));

const { PublishedAppsPage, WebsitesPage } = await import("./PublishedAppsPage");
const { REMOVE_UNDO_MS } = await import("./LocalAppsSection");
const { refreshWebsites, resetLocalApps } = await import("@/lib/local-apps");
const { resetAppInstall } = await import("@/lib/local-app-install");

const NOW = Date.parse("2026-11-26T12:00:00Z");
const app = (id: string, name: string, more: Partial<LocalApp> = {}): LocalApp => ({
  id, name, botId: "mira", bot: { name: "Mira", color: "blue" }, threadId: "sales", messageId: `m-${id}`, versions: [{ rev: 0, at: NOW }], rev: 0,
  createdAt: NOW - 86_400_000, updatedAt: NOW - 2 * 3_600_000, manifest: { name }, chat: true, ...more,
});
const BOARD = app("la_board00000000000", "Sales board", { versions: [{ rev: 0, at: NOW }, { rev: 1, at: NOW }, { rev: 2, at: NOW }], rev: 2 });
const ROTA = app("la_rota000000000000", "Staff rota", { chat: false, botId: "gone", bot: null });
const SAMPLE = app("la_starter_ledger__", "Ledger", { chat: false, botId: "", threadId: "", messageId: "la_starter_ledger__", bot: null, sample: true });

let root: Root;
let host: HTMLElement;
let saved: LocalApp[];
const calls: Array<{ method: string; path: string; body?: unknown }> = [];

let open: string | null = null;
const openListeners = new Set<() => void>();
const subscribeToApp = (listener: () => void) => {
  openListeners.add(listener);
  return () => { openListeners.delete(listener); };
};
const openLocalApp = (id: string | null) => {
  open = id;
  for (const listener of openListeners) listener();
};

function AppsFixture() {
  const id = useSyncExternalStore(subscribeToApp, () => open);
  return createElement(PublishedAppsPage, { open: id, onOpen: openLocalApp });
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW, toFake: ["Date"] });
  saved = [BOARD, ROTA];
  calls.length = 0;
  fixture.dispatch.mockReset();
  fixture.state.config = {};
  fixture.api.mockReset();
  fixture.api.mockImplementation(async (path: string, init?: { method?: string; body?: string }) => {
    const method = init?.method ?? "GET";
    calls.push({ method, path, ...(init?.body ? { body: JSON.parse(init.body) } : {}) });
    if (path === "/api/local-apps") return { apps: saved };
    if (path.endsWith("/rpc")) return { columns: [{ name: "region", type: "VARCHAR" }], rows: [{ region: "north" }], truncated: false };
    const one = /^\/api\/local-apps\/(la_\w+)(\/app)?/.exec(path);
    const found = saved.find((candidate) => candidate.id === one?.[1]);
    if (!one || !found) throw new FakeApiError("No such app.", 404);
    if (one[2]) {
      const rev = new URL(path, "http://omb.test").searchParams.get("rev");
      return botHtmlDocument({ messageId: found.messageId, rev: Number(rev), html: `<p>${found.name} version ${Number(rev) + 1}</p>`,
        ...(found.manifest.uses ? { uses: found.manifest.uses as Array<"data" | "state"> } : {}) });
    }
    if (method === "DELETE") { saved = saved.filter((candidate) => candidate.id !== found.id); return { ok: true }; }
    if (method === "PATCH") {
      const change = JSON.parse(init!.body!) as { name?: string; pinnedRev?: number | null };
      const next = { ...found, ...(change.name ? { name: change.name } : {}),
        ...(change.pinnedRev !== undefined ? { pinnedRev: change.pinnedRev ?? undefined, rev: change.pinnedRev ?? found.versions.at(-1)!.rev } : {}) };
      saved = saved.map((candidate) => (candidate.id === found.id ? next : candidate));
      return { app: next };
    }
    return { app: found };
  });
  open = null;
  resetLocalApps();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); vi.unstubAllGlobals(); });

const settle = () => act(async () => { for (let i = 0; i < 6; i += 1) await new Promise((resolve) => setTimeout(resolve, 0)); });
const show = async () => { await act(async () => root.render(createElement(AppsFixture))); await settle(); };
const card = (id: string) => host.querySelector<HTMLElement>(`[data-local-app="${id}"]`)!;
const button = (within: ParentNode, name: string) => [...within.querySelectorAll("button")].find((one) => (one.getAttribute("aria-label") ?? one.textContent?.trim()) === name)!;
const menuItem = (name: string) => [...([...document.querySelectorAll("[role=menu]")].at(-1)?.querySelectorAll<HTMLElement>("[role=menuitem], [role=menuitemradio], [role=menuitemcheckbox]") ?? [])]
  .find((one) => one.textContent?.includes(name))!;

describe("saved apps on the apps page", () => {
  it("starts a website with the primary bot even when a specialist is selected", async () => {
    const { getDraftChannelMode } = await import("@/lib/drafts");
    saved = [];
    await act(async () => root.render(createElement(WebsitesPage)));
    await settle();
    expect(host.querySelector("main")?.getAttribute("aria-label")).toBe("我的网站");
    expect(host.querySelector("header h1")).toBeNull();
    expect(host.querySelector("header [data-new-website]")?.textContent).toBe("新建网站");
    expect(host.querySelector("[data-apps-empty]")?.textContent).toBe("还没有网站");
    expect(host.querySelector("select, [role=combobox]")).toBeNull();
    act(() => button(host, "新建网站").click());
    expect(fixture.dispatch).toHaveBeenCalledExactlyOnceWith({ type: "newTask", botId: "mira" });
    expect(getDraftChannelMode(localStorage, "bot:mira:new-chat-mira")).toEqual({ website: "new" });
  });

  it("starts with the example list when there are no saved sites", async () => {
    saved = [SAMPLE];
    await show();
    expect(host.querySelector("[data-published-apps]")?.firstElementChild).toBe(host.querySelector("[data-local-apps]"));
    expect(host.querySelector("h2")?.textContent).toBe("示例网站");
  });

  it("keeps examples separate and filters both lists by site or assistant", async () => {
    saved = [SAMPLE, BOARD, ROTA];
    await show();
    expect([...host.querySelectorAll("ul")].map((list) => list.getAttribute("aria-label"))).toEqual(["最近更新", "示例网站"]);
    const search = host.querySelector<HTMLInputElement>('input[type="search"]')!;
    const query = (value: string) => act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(search, value);
      search.dispatchEvent(new Event("input", { bubbles: true }));
    });
    query("mira");
    expect(card(BOARD.id)).not.toBeNull();
    expect(card(SAMPLE.id)).toBeNull();
    query("ledger");
    expect(card(BOARD.id)).toBeNull();
    expect(card(SAMPLE.id)).not.toBeNull();
    query("nothing");
    expect(host.textContent).toContain("没有找到匹配的网站");
  });

  it("opens the site in a separate browser tab without desktop integration", async () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    await show();
    act(() => button(card(BOARD.id), "在独立窗口中打开").click());
    expect(open).toHaveBeenCalledWith(`${window.location.origin}/local-app?id=${BOARD.id}`, "_blank", "noopener,noreferrer");
    open.mockRestore();
  });

  it("shows a card for each app with its name, its bot and when it changed", async () => {
    await show();
    expect([...host.querySelectorAll("[data-local-app-name]")].map((title) => title.textContent)).toEqual(["Sales board", "Staff rota"]);
    expect(card(BOARD.id).textContent).toContain("Mira · 2 小时前");
    expect(card(ROTA.id).textContent).toContain("助手已移除");
    expect(button(card(BOARD.id), "继续修改")).toBeDefined();
  });

  it("labels a starter app Sample, with no chat to go to, in its card and its view", async () => {
    saved = [BOARD, SAMPLE];
    await show();
    expect(card(SAMPLE.id).textContent).toContain("示例 · 2 小时前");
    expect(card(SAMPLE.id).textContent).not.toContain("助手已移除");
    act(() => button(card(SAMPLE.id), "Ledger 的更多操作").click());
    expect(menuItem("继续修改")).toBeUndefined();
    expect(menuItem("移除")).toBeDefined();
    act(() => button(card(SAMPLE.id), "打开 Ledger").click());
    await settle();
    const header = host.querySelector("header")!.textContent;
    expect(header).toContain("示例");
    expect(header).not.toContain("By ");
    expect(button(host, "继续修改")).toBeUndefined();
    expect(host.textContent).not.toContain("chat it came from");
    expect(host.querySelector(`[data-local-app-view="${SAMPLE.id}"]`)?.getAttribute("data-local-app-state")).toBe("live");
  });

  it("opens an app in its own window on the desktop", async () => {
    const openWindow = vi.fn(async () => true);
    vi.stubGlobal("ogb", { localApps: { openWindow, openChat: vi.fn() } });
    await show();
    act(() => button(card(BOARD.id), "在独立窗口中打开").click());
    expect(openWindow).toHaveBeenCalledWith(BOARD.id);
  });

  it("renames in place, Esc keeping the old name", async () => {
    await show();
    act(() => button(card(BOARD.id), "Sales board 的更多操作").click());
    await act(async () => menuItem("重命名").click());
    const field = card(BOARD.id).querySelector<HTMLInputElement>("[data-local-app-name-field]")!;
    expect(document.activeElement).toBe(field);
    act(() => field.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(calls.some((call) => call.method === "PATCH")).toBe(false);
    act(() => button(card(BOARD.id), "Sales board 的更多操作").click());
    await act(async () => menuItem("重命名").click());
    const again = card(BOARD.id).querySelector<HTMLInputElement>("[data-local-app-name-field]")!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(again, "Team board");
      again.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => again.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    await settle();
    expect(calls.find((call) => call.method === "PATCH")).toEqual({ method: "PATCH", path: `/api/local-apps/${BOARD.id}`, body: { name: "Team board" } });
    expect(card(BOARD.id).querySelector("[data-local-app-name]")?.textContent).toBe("Team board");
  });

  it("removes at once with Undo, and tells the server only once Undo has passed", async () => {
    await show();
    vi.useFakeTimers({ now: NOW, toFake: ["Date", "setTimeout", "clearTimeout"] });
    act(() => button(card(ROTA.id), "Staff rota 的更多操作").click());
    await act(async () => menuItem("移除").click());
    expect(card(ROTA.id)).toBeNull();
    expect(host.textContent).toContain("已移除「Staff rota」。");
    saved = [...saved, SAMPLE];
    refreshWebsites();
    await act(async () => { await vi.advanceTimersByTimeAsync(300); });
    expect(card(SAMPLE.id)).not.toBeNull();
    expect(card(ROTA.id)).toBeNull();
    act(() => button(host, "撤销").click());
    expect(card(ROTA.id)).not.toBeNull();
    act(() => button(card(ROTA.id), "Staff rota 的更多操作").click());
    await act(async () => menuItem("移除").click());
    expect(calls.some((call) => call.method === "DELETE")).toBe(false);
    await act(async () => { await vi.advanceTimersByTimeAsync(REMOVE_UNDO_MS + 10); });
    expect(calls.filter((call) => call.method === "DELETE").map((call) => call.path)).toEqual([`/api/local-apps/${ROTA.id}`]);
    expect(host.textContent).not.toContain("已移除「Staff rota」。");
  });

  it("goes to the chat it came from, and offers no chat once it is gone", async () => {
    await show();
    act(() => button(card(BOARD.id), "Sales board 的更多操作").click());
    await act(async () => menuItem("继续修改").click());
    expect(fixture.dispatch).toHaveBeenCalledWith({ type: "switchTask", botId: "mira", threadId: "sales" });
    const { getDraftChannelMode } = await import("@/lib/drafts");
    expect(getDraftChannelMode(localStorage, "bot:mira:sales")).toMatchObject({ website: BOARD.id });
    act(() => button(card(ROTA.id), "Staff rota 的更多操作").click());
    expect(menuItem("继续修改")).toBeUndefined();
  });
});

describe("a saved app open in its own view", () => {
  it("fills the page with the app's frame, sandboxed as in the chat, under its name", async () => {
    await show();
    act(() => button(card(BOARD.id), "打开 Sales board").click());
    await settle();
    const view = host.querySelector<HTMLElement>(`[data-local-app-view="${BOARD.id}"]`)!;
    expect(view.dataset.localAppState).toBe("live");
    expect(host.querySelector("main")?.getAttribute("aria-label")).toBe("Sales board");
    expect(host.querySelector("header h1")).toBeNull();
    const frame = view.querySelector("iframe")!;
    expect(frame.getAttribute("sandbox")).toBe("allow-scripts allow-forms");
    expect(frame.srcdoc).toContain("Sales board version 3");
    expect(calls.find((call) => call.path.startsWith(`/api/local-apps/${BOARD.id}/app`))!.path).toContain("rev=2");
    act(() => button(host, "返回我的网站").click());
    expect(host.querySelector("[data-local-app-view]")).toBeNull();
  });

  it("copies a private launch link on desktop and the current workspace URL in the browser", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(navigator.clipboard, "writeText").mockImplementation(writeText);
    openLocalApp(BOARD.id);
    await show();
    await act(async () => button(host, "复制访问链接").click());
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/local-app?id=${BOARD.id}`);
    act(() => button(host, "返回我的网站").click());
    vi.stubGlobal("ogb", { localApps: { openWindow: vi.fn(), openChat: vi.fn() } });
    act(() => button(card(BOARD.id), "打开 Sales board").click());
    await settle();
    await act(async () => button(host, "复制访问链接").click());
    expect(writeText).toHaveBeenLastCalledWith(`domi://app/${BOARD.id}?window=1`);
    vi.restoreAllMocks();
  });

  it("keeps an earlier version from the version menu, and follows the newest again", async () => {
    openLocalApp(BOARD.id);
    await show();
    expect(host.querySelector("[data-local-app-version]")?.textContent).toBe("版本 3");
    act(() => button(host, "版本").click());
    await act(async () => menuItem("版本 1").click());
    await settle();
    expect(calls.find((call) => call.method === "PATCH")?.body).toEqual({ pinnedRev: 0 });
    expect(host.querySelector("[data-local-app-version]")?.textContent).toBe("版本 1 · 已固定");
    expect(host.querySelector("iframe")!.srcdoc).toContain("Sales board version 1");
    act(() => button(host, "版本").click());
    await act(async () => menuItem("最新版本").click());
    await settle();
    expect(calls.filter((call) => call.method === "PATCH").at(-1)?.body).toEqual({ pinnedRev: null });
    expect(host.querySelector("iframe")!.srcdoc).toContain("Sales board version 3");
  });

  it("goes to the chat from the header, and has none for an app whose chat is gone", async () => {
    openLocalApp(BOARD.id);
    await show();
    act(() => button(host, "继续修改").click());
    expect(fixture.dispatch).toHaveBeenCalledWith({ type: "switchTask", botId: "mira", threadId: "sales" });
    act(() => openLocalApp(ROTA.id));
    await settle();
    expect(button(host, "继续修改")).toBeUndefined();
  });

  it("says so when the app is gone", async () => {
    openLocalApp("la_missing0000000000");
    await show();
    expect(host.textContent).toContain("找不到这个网站。");
  });
});

describe("installing a saved app on this computer", () => {
  let bridge: { list: ReturnType<typeof vi.fn>; install: ReturnType<typeof vi.fn>; uninstall: ReturnType<typeof vi.fn>; cleanup: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    resetAppInstall();
    let installed = [BOARD.id];
    bridge = {
      list: vi.fn(async () => ({ available: true, apps: installed.map((id) => ({ id, name: "x", path: "/p" })) })),
      install: vi.fn(async (input: { id: string; name: string }) => { installed = [...installed, input.id]; return { ok: true, app: { id: input.id, name: input.name, path: "/p" } }; }),
      uninstall: vi.fn(async (id: string) => { installed = installed.filter((one) => one !== id); return { ok: true, removed: true }; }),
      cleanup: vi.fn(async () => []),
    };
    vi.stubGlobal("ogb", { appInstall: bridge });
  });

  it("tidies launchers against the whole list, marks an installed app, and offers Install or Uninstall in its menu", async () => {
    await show();
    expect(bridge.cleanup).toHaveBeenCalledWith([BOARD.id, ROTA.id]);
    expect(card(BOARD.id).querySelector("[data-local-app-installed]")?.textContent).toBe("已安装");
    expect(card(ROTA.id).querySelector("[data-local-app-installed]")).toBeNull();
    act(() => button(card(BOARD.id), "Sales board 的更多操作").click());
    expect(menuItem("卸载")).toBeDefined();
    expect(menuItem("安装到这台电脑")).toBeUndefined();
    act(() => button(card(ROTA.id), "Staff rota 的更多操作").click());
    await act(async () => menuItem("安装到这台电脑").click());
    await settle();
    expect(bridge.install).toHaveBeenCalledWith({ id: ROTA.id, name: "Staff rota" });
    expect(card(ROTA.id).querySelector("[data-local-app-installed]")).not.toBeNull();
    expect(document.querySelector("[role=dialog], [role=alertdialog]")).toBeNull();
  });

  it("installs a starter app like any saved one", async () => {
    saved = [BOARD, SAMPLE];
    await show();
    act(() => button(card(SAMPLE.id), "Ledger 的更多操作").click());
    await act(async () => menuItem("安装到这台电脑").click());
    await settle();
    expect(bridge.install).toHaveBeenCalledWith({ id: SAMPLE.id, name: "Ledger" });
    expect(card(SAMPLE.id).querySelector("[data-local-app-installed]")).not.toBeNull();
  });

  it("says so in one line when a launcher couldn't be written", async () => {
    bridge.install.mockResolvedValueOnce({ ok: false, reason: "failed" });
    await show();
    act(() => button(card(ROTA.id), "Staff rota 的更多操作").click());
    await act(async () => menuItem("安装到这台电脑").click());
    await settle();
    expect(host.querySelector("[role=alert]")?.textContent).toBe("无法将「Staff rota」安装到这台电脑，请重试。");
  });

  it("offers nothing where launchers can't be installed", async () => {
    bridge.list.mockResolvedValue({ available: false, apps: [] });
    await show();
    act(() => button(card(ROTA.id), "Staff rota 的更多操作").click());
    expect(menuItem("安装到这台电脑")).toBeUndefined();
    expect(host.querySelector("[data-local-app-installed]")).toBeNull();
  });

  it("uninstalls once a removal is past its Undo, and reinstalls under a new name", async () => {
    await show();
    act(() => button(card(BOARD.id), "Sales board 的更多操作").click());
    await act(async () => menuItem("重命名").click());
    const field = card(BOARD.id).querySelector<HTMLInputElement>("[data-local-app-name-field]")!;
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, "Team board");
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    act(() => field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
    await settle();
    expect(bridge.install).toHaveBeenCalledWith({ id: BOARD.id, name: "Team board" });
    vi.useFakeTimers({ now: NOW, toFake: ["Date", "setTimeout", "clearTimeout"] });
    act(() => button(card(BOARD.id), "Team board 的更多操作").click());
    await act(async () => menuItem("移除").click());
    expect(bridge.uninstall).not.toHaveBeenCalled();
    await act(async () => { await vi.advanceTimersByTimeAsync(REMOVE_UNDO_MS + 10); });
    expect(bridge.uninstall).toHaveBeenCalledWith(BOARD.id);
  });

  it("offers Uninstall from the app view's header, and marks it installed there", async () => {
    openLocalApp(BOARD.id);
    await show();
    expect(host.querySelector("header [data-local-app-installed]")).not.toBeNull();
    act(() => button(host, "Sales board 的更多操作").click());
    await act(async () => menuItem("卸载").click());
    await settle();
    expect(bridge.uninstall).toHaveBeenCalledWith(BOARD.id);
    expect(host.querySelector("header [data-local-app-installed]")).toBeNull();
  });
});

describe("an installed app's icon on the Desktop", () => {
  type Bridge = Record<"list" | "install" | "uninstall" | "cleanup" | "addToDesktop" | "removeFromDesktop", ReturnType<typeof vi.fn>>;
  let bridge: Bridge;
  let installed: string[];
  let onDesktop: string[];
  const order: string[] = [];
  beforeEach(() => {
    resetAppInstall();
    installed = [BOARD.id];
    onDesktop = [];
    order.length = 0;
    bridge = {
      list: vi.fn(async () => ({ available: true, apps: installed.map((id) => ({ id, name: "x", path: "/p", desktop: onDesktop.includes(id) })) })),
      install: vi.fn(async (input: { id: string; name: string }) => { order.push(`install ${input.id}`); installed = [...installed, input.id]; return { ok: true, app: { id: input.id, name: input.name, path: "/p" } }; }),
      uninstall: vi.fn(async (id: string) => { installed = installed.filter((one) => one !== id); onDesktop = onDesktop.filter((one) => one !== id); return { ok: true, removed: true }; }),
      cleanup: vi.fn(async () => []),
      addToDesktop: vi.fn(async (id: string) => { order.push(`desktop ${id}`); onDesktop = [...onDesktop, id]; return { ok: true, app: { id, name: "x", path: "/p", desktop: true } }; }),
      removeFromDesktop: vi.fn(async (id: string) => { onDesktop = onDesktop.filter((one) => one !== id); return { ok: true, removed: true }; }),
    };
    vi.stubGlobal("ogb", { appInstall: bridge });
  });

  it("offers Add to Desktop on the card, and Remove from Desktop once it is there", async () => {
    await show();
    act(() => button(card(BOARD.id), "Sales board 的更多操作").click());
    expect(menuItem("从桌面移除")).toBeUndefined();
    await act(async () => menuItem("添加到桌面").click());
    await settle();
    expect(bridge.addToDesktop).toHaveBeenCalledWith(BOARD.id);
    expect(bridge.install).not.toHaveBeenCalled();
    act(() => button(card(BOARD.id), "Sales board 的更多操作").click());
    expect(menuItem("添加到桌面")).toBeUndefined();
    expect(menuItem("卸载")).toBeDefined();
    await act(async () => menuItem("从桌面移除").click());
    await settle();
    expect(bridge.removeFromDesktop).toHaveBeenCalledWith(BOARD.id);
    act(() => button(card(BOARD.id), "Sales board 的更多操作").click());
    expect(menuItem("添加到桌面")).toBeDefined();
    expect(document.querySelector("[role=dialog], [role=alertdialog]")).toBeNull();
  });

  it("installs an app that is not installed yet, then adds it to the Desktop", async () => {
    await show();
    act(() => button(card(ROTA.id), "Staff rota 的更多操作").click());
    expect(menuItem("安装到这台电脑")).toBeDefined();
    await act(async () => menuItem("添加到桌面").click());
    await settle();
    expect(order).toEqual([`install ${ROTA.id}`, `desktop ${ROTA.id}`]);
    expect(card(ROTA.id).querySelector("[data-local-app-installed]")).not.toBeNull();
    act(() => button(card(ROTA.id), "Staff rota 的更多操作").click());
    expect(menuItem("卸载")).toBeDefined();
    expect(menuItem("从桌面移除")).toBeDefined();
  });

  it("says so in one line when the install or the Desktop icon failed, and never adds one after a failed install", async () => {
    bridge.addToDesktop.mockResolvedValueOnce({ ok: false, reason: "no-desktop" });
    await show();
    act(() => button(card(BOARD.id), "Sales board 的更多操作").click());
    await act(async () => menuItem("添加到桌面").click());
    await settle();
    expect([...host.querySelectorAll("[role=alert]")].map((line) => line.textContent)).toEqual(["无法将「Sales board」添加到桌面，请重试。"]);
    bridge.install.mockResolvedValueOnce({ ok: false, reason: "failed" });
    bridge.addToDesktop.mockClear();
    act(() => button(card(ROTA.id), "Staff rota 的更多操作").click());
    await act(async () => menuItem("添加到桌面").click());
    await settle();
    expect(bridge.addToDesktop).not.toHaveBeenCalled();
    expect([...host.querySelectorAll("[role=alert]")].map((line) => line.textContent)).toEqual(["无法将「Staff rota」安装到这台电脑，请重试。"]);
  });

  it("offers no Desktop item in a desktop build without it", async () => {
    vi.stubGlobal("ogb", { appInstall: { list: bridge.list, install: bridge.install, uninstall: bridge.uninstall, cleanup: bridge.cleanup } });
    await show();
    act(() => button(card(BOARD.id), "Sales board 的更多操作").click());
    expect(menuItem("卸载")).toBeDefined();
    expect(menuItem("添加到桌面")).toBeUndefined();
  });

  it("offers both from the app view's header, and Uninstall clears the Desktop item", async () => {
    onDesktop = [BOARD.id];
    openLocalApp(BOARD.id);
    await show();
    act(() => button(host, "Sales board 的更多操作").click());
    expect(menuItem("卸载")).toBeDefined();
    await act(async () => menuItem("从桌面移除").click());
    await settle();
    expect(bridge.removeFromDesktop).toHaveBeenCalledWith(BOARD.id);
    act(() => button(host, "Sales board 的更多操作").click());
    await act(async () => menuItem("添加到桌面").click());
    await settle();
    expect(bridge.addToDesktop).toHaveBeenCalledWith(BOARD.id);
    act(() => button(host, "Sales board 的更多操作").click());
    await act(async () => menuItem("卸载").click());
    await settle();
    act(() => button(host, "Sales board 的更多操作").click());
    expect(menuItem("安装到这台电脑")).toBeDefined();
    expect(menuItem("添加到桌面")).toBeDefined();
  });

  it("shows a failed Desktop change in the app view's one line", async () => {
    bridge.removeFromDesktop.mockResolvedValueOnce({ ok: false, reason: "invalid-id" });
    onDesktop = [BOARD.id];
    openLocalApp(BOARD.id);
    await show();
    act(() => button(host, "Sales board 的更多操作").click());
    await act(async () => menuItem("从桌面移除").click());
    await settle();
    expect(host.querySelector("[role=alert]")?.textContent).toBe("无法将「Sales board」从桌面移除，请重试。");
  });
});

describe("a saved app's live data and state", () => {
  const frame = () => host.querySelector<HTMLIFrameElement>("[data-local-app-view] iframe")!;
  const fromPage = (data: unknown) => act(async () => {
    window.dispatchEvent(new MessageEvent("message", { data, source: frame().contentWindow as unknown as MessageEventSource }));
    for (let i = 0; i < 4; i += 1) await new Promise((resolve) => setTimeout(resolve, 0));
  });
  let toPage: Array<{ id?: unknown; result?: unknown; error?: { message?: string } }>;
  const handshake = async () => {
    toPage = [];
    vi.spyOn(frame().contentWindow!, "postMessage").mockImplementation((message: unknown) => { toPage.push(message as never); });
    await fromPage({ jsonrpc: "2.0", id: "init", method: "ui/initialize", params: {} });
    await fromPage({ jsonrpc: "2.0", method: "ui/notifications/initialized", params: {} });
  };
  const QUERY = { jsonrpc: "2.0", id: "q1", method: "mausbot/data/query", params: { sql: "SELECT region FROM sales" } };

  it("queries its bot's data through the page route, with its source conversation and message", async () => {
    saved = [{ ...BOARD, manifest: { name: "Sales board", uses: ["data", "state"] } }];
    openLocalApp(BOARD.id);
    await show();
    await handshake();
    await fromPage(QUERY);
    const call = calls.find((one) => one.path.endsWith("/rpc"))!;
    expect(call).toEqual({ method: "POST", path: `/api/bots/mira/apps/m-${BOARD.id}/rpc`,
      body: { threadId: "sales", method: "mausbot/data/query", params: { sql: "SELECT region FROM sales" } } });
    expect(toPage.find((message) => message.id === "q1")?.result).toEqual({ columns: [{ name: "region", type: "VARCHAR" }], rows: [{ region: "north" }], truncated: false });
    expect(host.querySelector("[data-local-app-chat-gone]")).toBeNull();
  });

  it("says once that its chat was deleted, and answers the page's calls with why, asking no server", async () => {
    saved = [{ ...ROTA, manifest: { name: "Staff rota", uses: ["data"] } }];
    openLocalApp(ROTA.id);
    await show();
    expect(host.querySelector("[data-local-app-chat-gone]")?.textContent).toBe("网站的来源对话已删除，无法访问实时数据和已保存的状态。");
    await handshake();
    await fromPage(QUERY);
    expect(calls.some((one) => one.path.endsWith("/rpc"))).toBe(false);
    expect(toPage.find((message) => message.id === "q1")?.error?.message).toBe("网站的来源对话已删除，无法访问实时数据和已保存的状态。");
  });
});

