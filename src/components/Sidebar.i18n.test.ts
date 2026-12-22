import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { setLocale, t } from "@/lib/i18n";
import { initialState, StoreProvider, type Bot } from "@/state/store";

vi.mock("./DesktopCapabilities", () => ({
  useDesktopCapabilities: () => ({}),
}));

import { ConfirmDialogCard } from "./ConfirmDialog";
import { BotListItem, BotThreadList, botConfirmCopy, botRowProps, roomDeleteCopy } from "./Sidebar";

const bot = (overrides: Partial<Bot> = {}): Bot => ({
  id: "atlas",
  threadId: "thread-atlas",
  name: "Atlas",
  title: "",
  description: "",
  notifications: true,
  color: "green",
  unread: false,
  modelSelection: { instanceId: "claude", model: "test" },
  messages: [],
  ...overrides,
}) as Bot;

const rowProps = (value: Bot) => botRowProps(initialState, () => {}, value, { density: "comfortable", query: "", onMenu: () => {} });

function renderRow(value: Bot): string {
  return renderToStaticMarkup(createElement(StoreProvider, null, createElement(BotListItem, rowProps(value))));
}

afterEach(() => {
  setLocale("en");
});

describe("sidebar rows", () => {
  it("translates a legacy thread's fallback title", () => {
    setLocale("ja");
    const markup = renderToStaticMarkup(createElement(BotThreadList, { ...rowProps(bot()), selected: true }));
    expect(markup).toContain(`title="${t("task.newShort")}"`);
    expect(markup).not.toContain('title="New thread"');
  });

  it("translates the row's own copy and its actions", () => {
    setLocale("pt-br");
    const markup = renderRow(bot({ chiefOfStaff: true, busy: true }));

    expect(markup).toContain("首席助手");
    expect(markup).toContain(`>${t("chat.activity.thinking")}</span>`);
    expect(markup).not.toContain("Chief of Staff");

    setLocale("ja");
    expect(renderRow(bot())).toContain(`aria-label="${t("sidebar.bot.actions", { name: "Atlas" })}"`);
  });
});

describe("archive / delete confirmation copy", () => {
  it("translates and keeps the bot's name out of the catalog", () => {
    setLocale("pt-br");
    const archive = botConfirmCopy("archive", "Juniper");
    expect(archive.title).toBe("归档Juniper？");
    expect(archive.confirmLabel).toBe("归档");

    const remove = botConfirmCopy("delete", "Willow");
    expect(remove.body).toContain("Willow");
    expect(remove.confirmLabel).toBe("删除");
    setLocale("zh");
    expect(botConfirmCopy("delete", "Willow").title).toBe("删除Willow？");
  });
});

describe("room delete confirmation copy", () => {
  it("names the group chat and says what goes and what stays", () => {
    const copy = roomDeleteCopy({ name: "Launch plan" });
    expect(copy.title).toBe("要删除 Launch plan 吗？");
    expect(copy.body).toContain("群聊「Launch plan」");
    expect(copy.body).toMatch(/所有对话和消息/);
    expect(copy.body).toMatch(/例行任务/);
    expect(copy.body).toMatch(/助手会保留/);
    expect(copy.body).toMatch(/无法撤销/);
    expect(copy.confirmLabel).toBe(t("sidebar.room.deleteChannel"));
    expect(copy.tone).toBe("danger");
  });

  it("uses the thread wording for a bot-to-bot room", () => {
    const copy = roomDeleteCopy({ name: "Pen ⇄ Ink", dm: true });
    expect(copy.title).toBe("要删除 Pen ⇄ Ink 吗？");
    expect(copy.body).toContain("对话 Pen ⇄ Ink");
    expect(copy.body).not.toMatch(/群聊/);
    expect(copy.confirmLabel).toBe(t("sidebar.room.deleteChat"));
  });

  it("renders as a danger alert dialog with Cancel before the delete action", () => {
    const markup = renderToStaticMarkup(createElement(ConfirmDialogCard, {
      open: true,
      ...roomDeleteCopy({ name: "Launch plan" }),
      onCancel: vi.fn(),
      onConfirm: vi.fn(),
    }));
    expect(markup).toContain('role="alertdialog"');
    expect(markup).toContain("要删除 Launch plan 吗？");
    expect(markup.indexOf(">取消</button>")).toBeLessThan(markup.indexOf(">删除群聊</button>"));
    expect(markup).toContain("bg-danger");
  });

  it("offers a gentler way beside the destructive one when there is one, after Cancel", () => {
    const markup = renderToStaticMarkup(createElement(ConfirmDialogCard, {
      open: true, title: "Delete Chief?", body: "Its chats hold your setup.", confirmLabel: "Delete", tone: "danger",
      onCancel: vi.fn(), onConfirm: vi.fn(), alternative: { label: "Archive instead", onClick: vi.fn() },
    }));
    expect(markup.indexOf(">取消</button>")).toBeLessThan(markup.indexOf(">Archive instead</button>"));
    expect(markup.indexOf(">Archive instead</button>")).toBeLessThan(markup.indexOf(">Delete</button>"));
  });

  it("keeps the room name intact with a legacy locale preference", () => {
    setLocale("pt-br");
    expect(roomDeleteCopy({ name: "Launch plan" }).title).toContain("Launch plan");
    expect(roomDeleteCopy({ name: "Launch plan" }).confirmLabel).toBe(t("sidebar.room.deleteChannel"));
  });
});
