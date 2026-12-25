import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { Action, AppState, Bot, Group } from "@/state/store";
import { initialState, StoreContext, StoreProvider } from "@/state/store";
import zh from "@/locales/zh.json";
import { loadLocale, setLocale } from "@/lib/i18n";
import { DEFAULT_BOT_NAME } from "../../shared/default-bot";
import { pickBotName } from "../../server/names";
import { ChatHomeStage, botHomeSummary } from "./ChatHomeStage";
import { GroupEmptyStage } from "./GroupEmptyStage";
import { GroupView } from "./GroupView";
import { AppTopBar } from "./AppTopBar";
import { emptyRoomThread } from "@/lib/room-threads";
import { feedThreadAction, roomFeedShows } from "@/lib/room-feed";
import { RoomFeedView } from "./room-feed/RoomFeedView";
import * as roomThreads from "./room-feed/use-room-threads";
import { SidebarModeIcon } from "./SidePanelIcon";
import { SidebarStudioRail } from "./SidebarSimpleRail";
import { DomiMark, SidebarBrandHeader, SidebarSimpleNavTop } from "./SidebarSimpleTop";
import { botChatGroups, groupChatGroups, openBotChatCount, selectBotChat } from "./sidebar-bot-chats";

const sampleBot = (patch: Partial<Bot> = {}): Bot => ({
  id: "yunqi",
  threadId: "t1",
  mainThreadId: "t1",
  name: "云旗",
  title: "方案与策略",
  description: "负责增长策略、竞品拆解与方案评审",
  color: "orange",
  notifications: true,
  unread: false,
  busy: false,
  messages: [],
  modelSelection: { instanceId: "test", model: "m" },
  tasks: [
    { threadId: "t1", title: "Q4 增长策略", createdAt: 100, updatedAt: 400, busy: false, activity: "idle", pinned: true },
    { threadId: "t2", title: "竞品矩阵", createdAt: 200, updatedAt: 300, busy: false, activity: "idle" },
    { threadId: "t3", title: "已归档旧稿", createdAt: 50, updatedAt: 50, busy: false, activity: "idle", archivedAt: 60 },
    { threadId: "r1", title: "定时任务执行", createdAt: 350, updatedAt: 350, busy: false, activity: "idle", routineRunId: "run-1" },
  ],
  ...patch,
});

const sampleGroup = (): Group => ({
  id: "ws-1",
  threadId: "gt-1",
  name: "产品发布群聊",
  description: "跨助手协同推进 Q4 版本上线",
  bulletin: "",
  memberIds: ["maus", "yunqi", "nanshan"],
  messages: [],
  unread: false,
  defaultResponder: { kind: "auto" },
  createdAt: 100,
  tasks: [{ threadId: "gt-1", title: "上线节奏对齐", createdAt: 100, updatedAt: 200 }],
});

describe("Sidebar A+C merged, animated Bot Home, and group chat empty stage", () => {
  it("lists all chats flat without an archived fold while omitting routine runs", () => {
    const groups = botChatGroups(sampleBot(), {});
    expect(groups.open.map((task) => task.threadId)).toEqual(["t1", "t2", "t3"]);
    expect(groups.archived).toEqual([]);
    expect(groups.totalOpen).toBe(3);
    expect(openBotChatCount(sampleBot())).toBe(3);
  });

  it("includes ended (closedBy) threads in bot and group menus while hiding empty untitled conversations until content arrives", () => {
    const emptyMainBot = sampleBot({
      threadId: "t-empty",
      mainThreadId: "t-empty",
      messages: [],
      tasks: [
        { threadId: "t-empty", title: "New thread", createdAt: 500, updatedAt: 500, busy: false, activity: "idle" },
        { threadId: "t-ended", title: "Phase 5 Handoff", createdAt: 100, updatedAt: 400, lastThreadOrderAt: 400, busy: false, activity: "idle", closedBy: { botId: "pm", name: "需求经理", at: 400 } },
        { threadId: "t-active", title: "Ongoing API task", createdAt: 200, updatedAt: 350, lastThreadOrderAt: 350, busy: false, activity: "idle" },
      ],
    });
    const botGroups = botChatGroups(emptyMainBot, {});
    expect(botGroups.open.map((task) => task.threadId)).toEqual(["t-active", "t-ended"]);
    expect(botGroups.ended).toEqual([]);
    expect(openBotChatCount(emptyMainBot)).toBe(2);

    const withMessage = {
      ...emptyMainBot,
      messages: [{ id: "m1", role: "user" as const, kind: "text" as const, text: "hi", at: 600 }],
    };
    expect(botChatGroups(withMessage, {}).open.map((task) => task.threadId)).toEqual([
      "t-empty",
      "t-active",
      "t-ended",
    ]);
    expect(openBotChatCount(withMessage)).toBe(3);

    const room: Group = {
      ...sampleGroup(),
      threadId: "gt-new",
      messages: [],
      tasks: [
        { threadId: "gt-new", title: "New task", createdAt: 900, updatedAt: 900 },
        { threadId: "gt-ended", title: "Retrospective", createdAt: 100, updatedAt: 450, lastThreadOrderAt: 450, closedBy: { kind: "bot", id: "pm", name: "需求经理" } },
        { threadId: "gt-live", title: "Bug triage", createdAt: 200, updatedAt: 420, lastThreadOrderAt: 420 },
      ],
    };
    expect(groupChatGroups(room, []).open.map((task) => task.threadId)).toEqual(["gt-ended", "gt-live"]);
    expect(
      groupChatGroups(
        { ...room, messages: [{ id: "gm1", role: "user", kind: "text", text: "@多米 check", at: 950 }] },
        [],
      ).open.map((task) => task.threadId),
    ).toEqual(["gt-new", "gt-ended", "gt-live"]);
  });

  it("orders conversations by when they were created, whatever was written in them last", () => {
    const bot = sampleBot({
      threadId: "t-old-main",
      mainThreadId: "t-old-main",
      tasks: [
        { threadId: "t-old-main", title: "Old main thread", createdAt: 100, updatedAt: 900, lastThreadOrderAt: 900, busy: false, activity: "idle" },
        { threadId: "t-mid", title: "Mid update", createdAt: 200, updatedAt: 500, busy: false, activity: "idle" },
        { threadId: "t-newest", title: "Newest chat", createdAt: 300, updatedAt: 450, busy: false, activity: "idle" },
      ],
    });
    expect(botChatGroups(bot, {}).open.map((task) => task.threadId)).toEqual(["t-newest", "t-mid", "t-old-main"]);
  });

  it("uses 我的助手, 群聊, 多米 default name, and 2-4 char random bot names", () => {
    expect(zh["sidebar.section.myBots"]).toBe("我的助手");
    expect(zh["sidebar.section.channels"]).toBe("群聊");
    expect(zh["composer.placeholder.bot"]).toBe("有什么想法，告诉{name}…");
    expect(zh["composer.placeholder.homeGroup"]).toContain("@");
    expect(DEFAULT_BOT_NAME).toBe("多米");
    const picked = new Set<string>();
    const lengths = new Set<number>();
    for (let i = 0; i < 96; i++) {
      const name = pickBotName(picked);
      picked.add(name);
      lengths.add([...name].length);
    }
    expect(picked.has(DEFAULT_BOT_NAME)).toBe(false);
    expect([...lengths].sort()).toEqual([2, 3, 4]);
  });

  it("renders SidebarModeIcon for single and split studio modes only", () => {
    const single = renderToStaticMarkup(createElement(SidebarModeIcon, { split: false }));
    expect(single).toContain('data-sidebar-mode-icon="single"');
    expect(single).not.toContain('d="M11.75 9.25 14.5 12l-2.75 2.75"');
    const split = renderToStaticMarkup(createElement(SidebarModeIcon, { split: true }));
    expect(split).toContain('data-sidebar-mode-icon="split"');
    expect(split).toContain('d="M12.25 7.25v9.5"');
    expect(split).not.toContain('d="M11.75 9.25 14.5 12l-2.75 2.75"');
  });

  it("pairs the default mochi and star, gives assistants their own plush theme and respects backdrop overrides", async () => {
    const {
      OTHER_ASSISTANT_DEFAULT_BACKDROP,
      TIANSHU_DEFAULT_BACKDROP,
      setOtherAssistantBackdrop,
      setTianshuBackdrop,
    } = await import("@/lib/assistant-backdrop");
    setTianshuBackdrop(TIANSHU_DEFAULT_BACKDROP);
    setOtherAssistantBackdrop(OTHER_ASSISTANT_DEFAULT_BACKDROP);

    const manager = sampleBot({ id: "maus", name: DEFAULT_BOT_NAME, color: "chrome", chiefOfStaff: true });
    const tianshuHtml = renderToStaticMarkup(
      createElement(ChatHomeStage, {
        bot: manager,
        composer: createElement("div", { "data-test-composer": "" }, "composer"),
        onOpenProfile: () => {},
      }),
    );
    expect(tianshuHtml).toContain('data-home-stage="tianshu"');
    expect(tianshuHtml).toContain('data-plush="mochi"');
    expect(tianshuHtml).toContain('data-home-wallpaper="horizon"');
    expect(tianshuHtml).toContain('data-home-backdrop="horizon"');
    expect(tianshuHtml).toContain("max-w-[580px]");
    expect(tianshuHtml).not.toContain('data-tianshu-orbit="outer"');
    expect(tianshuHtml).toContain("data-home-avatar");
    expect(tianshuHtml).toContain("conversation-heading");
    expect(tianshuHtml).toContain('data-scene-bot="maus"');
    expect(tianshuHtml).toContain("first-meet-star");
    expect(tianshuHtml).not.toContain("first-meet-fog");
    expect(tianshuHtml).not.toContain("data-profile-onboarding-backdrop");
    expect(tianshuHtml).toContain("你好，我是多米");
    expect(tianshuHtml).toContain('data-home-subtitle="" dir="auto">首席助手</span>');
    expect(tianshuHtml).toContain('data-home-composer="tianshu"');
    expect(tianshuHtml).not.toContain("data-home-hints");
    expect(tianshuHtml).not.toContain(">/<");
    expect(tianshuHtml).not.toContain(">@<");
    expect(tianshuHtml).not.toContain("Quick search");
    expect(tianshuHtml).not.toContain("快速检索");
    expect(tianshuHtml).toContain("data-test-composer");

    const assistant = sampleBot({
      id: "yunqi",
      name: "云旗",
      mascotBody: "tuanzi-mix-pink-bloom-plain",
      section: "增长团队",
      title: "产品策略",
      description: "负责增长方案与竞品分析",
      chiefOfStaff: false,
    });
    const otherHtml = renderToStaticMarkup(
      createElement(ChatHomeStage, {
        bot: assistant,
        composer: createElement("div", { "data-test-composer": "" }, "composer"),
        onOpenProfile: () => {},
      }),
    );
    expect(otherHtml).toContain('data-home-stage=""');
    expect(otherHtml).toContain('data-home-wallpaper="contours"');
    expect(otherHtml).toContain('data-home-backdrop="contours"');
    expect(otherHtml).toContain("max-w-[580px]");
    expect(otherHtml).not.toContain("home-caustics-backdrop");
    expect(otherHtml).not.toContain("tianshu-ring-backdrop");
    expect(otherHtml).toContain("conversation-cast");
    expect(otherHtml).toContain('data-plush="assistant"');
    expect(otherHtml).toContain('data-tuanzi-variant="mix-pink-bloom-plain"');
    expect(otherHtml).not.toContain("first-meet-star");
    expect(otherHtml).toContain("data-home-avatar");
    expect(otherHtml).toContain("云旗");
    expect(otherHtml).toContain('data-home-subtitle="" dir="auto">增长团队</span>');
    expect(otherHtml).toContain("增长团队 · 产品策略");
    expect(otherHtml).not.toContain("scene-reflection");
    expect(otherHtml).toContain("负责增长方案与竞品分析");
    expect(otherHtml).toContain("data-home-composer");
    expect(otherHtml).not.toContain("data-home-hints");
    expect(otherHtml).not.toContain(">/<");
    expect(otherHtml).not.toContain(">@<");
    expect(otherHtml).toContain("data-test-composer");
    expect(otherHtml).not.toContain('data-home-stage="tianshu"');
    expect(otherHtml).not.toContain('data-sidebar-brand-title=""');
    expect(otherHtml).not.toContain("data-home-clock");
    expect(otherHtml).not.toContain("data-home-prompt");

    setTianshuBackdrop("dotwave");
    setOtherAssistantBackdrop("inkwash");
    const overriddenTianshu = renderToStaticMarkup(
      createElement(ChatHomeStage, {
        bot: manager,
        composer: createElement("div", { "data-test-composer": "" }, "composer"),
        onOpenProfile: () => {},
      }),
    );
    const overriddenOther = renderToStaticMarkup(
      createElement(ChatHomeStage, {
        bot: assistant,
        composer: createElement("div", { "data-test-composer": "" }, "composer"),
        onOpenProfile: () => {},
      }),
    );
    expect(overriddenTianshu).toContain('data-home-wallpaper="dotwave"');
    expect(overriddenOther).toContain('data-home-wallpaper="inkwash"');
    expect(overriddenTianshu).not.toContain("data-plush=");
    expect(overriddenOther).not.toContain("data-plush=");
    setTianshuBackdrop(TIANSHU_DEFAULT_BACKDROP);
    setOtherAssistantBackdrop(OTHER_ASSISTANT_DEFAULT_BACKDROP);

    expect(
      botHomeSummary({
        name: "月白风清",
        title: "",
        description: "",
        soul: "# 角色定位\n- 负责梳理文档、追踪信息流与日常协作。\n- 其他细节",
      }),
    ).toBe("负责梳理文档、追踪信息流与日常协作。");
    expect(botHomeSummary({ name: "云深", title: "研究助手", description: "研究助手", soul: "" })).toBeNull();
  });

  it.each([
    [sampleBot({ name: "PPT 演示助手", section: "办公助手" }), "效率文档"],
    [sampleBot({ name: "影片库", marketAssistantId: "movie-finder" }), "找资源"],
    [sampleBot({ title: "产品策略" }), "产品策略"],
    [sampleBot({ title: "" }), "个人助手"],
  ] as const)("shows the category for $0.name between the name and composer", (bot, category) => {
    const html = renderToStaticMarkup(createElement(ChatHomeStage, {
      bot, composer: createElement("textarea"), onOpenProfile: () => {},
    }));
    expect(html).toContain(`data-home-subtitle="" dir="auto">${category}</span>`);
    expect(html.indexOf("data-scene-bot")).toBeLessThan(html.indexOf("<h1"));
    expect(html.indexOf("</h1>")).toBeLessThan(html.indexOf("data-home-subtitle"));
    expect(html.indexOf("data-home-subtitle")).toBeLessThan(html.indexOf("data-home-composer"));
    expect(html).toContain("tuanzi-blink");
  });

  it.each(["purple-peak-shades", "purple-pebble-specs", "pink-cat-plain", "cyan-drop-buds-fur"] as const)(
    "uses the selected assistant's full %s appearance in the scene",
    (variant) => {
      const bot = sampleBot({ mascotBody: `tuanzi-mix-${variant}` });
      const html = renderToStaticMarkup(createElement(ChatHomeStage, {
        bot, composer: createElement("textarea"), onOpenProfile: () => {},
      }));
      expect(html).toContain(`data-scene-bot="${bot.id}"`);
      expect(html).toContain(`data-tuanzi-variant="mix-${variant}"`);
      expect(html).toContain('data-tuanzi-material="fur"');
      expect(html).toContain(`${variant.split("-")[1]}-fur.webp`);
    },
  );

  it("changes the bouncing star's companion when Domi gets a new icon", () => {
    const bot = sampleBot({ chiefOfStaff: true, mascotBody: "tuanzi-mix-cyan-drop-buds-fur" });
    const html = renderToStaticMarkup(createElement(ChatHomeStage, {
      bot, composer: createElement("textarea"), onOpenProfile: () => {},
    }));
    expect(html).toContain("first-meet-star");
    expect(html).toContain(`data-scene-bot="${bot.id}"`);
    expect(html).toContain('data-tuanzi-variant="mix-cyan-drop-buds-fur"');
    expect(html).not.toContain("mochi.webp");
  });

  it("keeps a custom profile photo and crop in the conversation background", () => {
    const bot = sampleBot({ avatarUrl: "/api/attachments/photo.png", avatarCrop: "circle" });
    const html = renderToStaticMarkup(createElement(ChatHomeStage, {
      bot, composer: createElement("textarea"), onOpenProfile: () => {},
    }));
    expect(html).toContain('data-avatar="picture"');
    expect(html).toContain('src="/api/attachments/photo.png"');
    expect(html).toContain("border-radius:50%");
    expect(html).not.toContain("data-tuanzi-variant");
  });

  it("keeps recent conversation cards exclusive to groups", () => {
    for (const chiefOfStaff of [false, true]) {
      const html = renderToStaticMarkup(createElement(StoreProvider, null, createElement(ChatHomeStage, {
        bot: sampleBot({ chiefOfStaff }), composer: createElement("textarea"), onOpenProfile: vi.fn(),
      })));
      expect(html).not.toContain("data-recent-conversations");
      expect(html).not.toContain("竞品矩阵");
    }
    const group = sampleGroup();
    group.tasks!.push(
      { threadId: "older", title: "早期项目", createdAt: 100 },
      { threadId: "second", title: "竞品矩阵", createdAt: 200 },
      { threadId: "recent", title: "最近项目", createdAt: 250, updatedAt: 310 },
      { threadId: "archived", title: "已归档旧稿", createdAt: 350, archivedAt: 360 },
    );
    const html = renderToStaticMarkup(createElement(StoreProvider, null, createElement(GroupEmptyStage, {
      group, members: [sampleBot()], remoteClient: false, composer: createElement("textarea"),
      onOpenMembers: vi.fn(), onOpenSettings: vi.fn(), onMentionBot: vi.fn(),
    })));
    expect(html).toContain("data-recent-conversations");
    expect(html).toContain("最近项目");
    expect(html.indexOf("竞品矩阵")).toBeGreaterThan(html.indexOf("最近项目"));
    for (const title of ["早期项目", "已归档旧稿", "上线节奏对齐"]) expect(html).not.toContain(title);
  });

  it("keeps the price comparison assistant’s new chat free of sample prompts", () => {
    const html = renderToStaticMarkup(createElement(ChatHomeStage, {
      bot: sampleBot({ name: zh["assistantMarket.items.priceCompare.name"] }),
      composer: createElement("textarea"),
      onOpenProfile: vi.fn(),
    }));
    expect(html).toContain(zh["assistantMarket.items.priceCompare.name"]);
    expect(html).toContain("<textarea");
    expect(html).not.toContain(zh["assistantMarket.detail.tryAsking"]);
    expect(html).not.toContain(zh["assistantMarket.items.priceCompare.sample1"]);
    expect(html).not.toContain(zh["assistantMarket.items.priceCompare.sample2"]);
    expect(html).not.toContain("conversation-list");
  });

  it("keeps group chats in a single conversation even on wide screens with the feed available", () => {
    const group = sampleGroup();
    const state = {
      ...initialState,
      config: { features: { roomFeed: true } } as AppState["config"],
      groups: [group],
      bots: group.memberIds.map(id => sampleBot({ id })),
    };
    expect(roomFeedShows(state.config, group, true)).toBe(false);
    const fresh = { type: "newGroupTask", groupId: group.id } as const;
    expect(feedThreadAction(fresh, state)).toBe(fresh);
    const change = { type: "switchGroupTask", groupId: group.id, threadId: "another" } as const;
    expect(feedThreadAction(change, state)).toBe(change);

    vi.stubGlobal("window", { location: { protocol: "http:", search: "" } });
    try {
      const value = { state, dispatch: vi.fn(), flushBotPatches: vi.fn(), refreshInstances: vi.fn(), refreshModels: vi.fn() };
      const html = renderToStaticMarkup(createElement(StoreContext.Provider, { value },
        createElement(AppTopBar, { group, activeView: "chat", roomPanelOpen: false, sidebarOnly: emptyRoomThread(group) }),
        createElement(GroupView, { group, topBar: true }),
      ));
      expect(html).not.toContain("data-top-bar-title");
      expect(html.match(/data-top-bar-panel=/g)).toHaveLength(1);
      expect(html).toContain("data-group-empty-title");
      expect(html).toContain("conversation-heading");
      expect(html).toContain("data-group-member-roster");
      expect(html).not.toContain("data-roomhead-row");
      expect(html).not.toContain("data-room-feed-composer");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("shows the compact group heading only after the room feed loads empty", () => {
    const group = sampleGroup();
    const render = () => renderToStaticMarkup(createElement(StoreProvider, null, createElement(RoomFeedView, { group })));
    vi.stubGlobal("window", { location: { protocol: "http:", search: "" } });
    const threads = vi.spyOn(roomThreads, "useRoomThreads");
    try {
      threads.mockReturnValue({ threads: null, failed: false, retry: vi.fn() });
      expect(render()).not.toContain("conversation-heading");
      threads.mockReturnValue({ threads: [], failed: false, retry: vi.fn() });
      const html = render();
      expect(html).toContain("conversation-heading");
      expect(html).toContain("data-group-empty-composer");
      expect(html.match(/data-room-feed-composer/g)).toHaveLength(1);
    } finally {
      threads.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it("renders dedicated GroupEmptyStage showing group chat member count and each bot's role", () => {
    const members: Bot[] = [
      sampleBot({ id: "maus", name: "MausBot", title: "总控管家", description: "统筹安排与任务拆解", chiefOfStaff: true }),
      sampleBot({ id: "yunqi", name: "云旗", title: "产品策略", description: "负责增长方案与竞品分析" }),
      sampleBot({ id: "nanshan", name: "南山", title: "深度研究", description: "资料检索与趋势研判" }),
    ];
    const html = renderToStaticMarkup(
      createElement(GroupEmptyStage, {
        group: sampleGroup(),
        members,
        remoteClient: false,
        composer: createElement("div", { "data-test-group-composer": "" }, "composer"),
        onOpenMembers: () => {},
        onOpenSettings: () => {},
        onMentionBot: () => {},
      }),
    );
    expect(html).toContain("data-group-empty-stage");
    expect(html).not.toContain("data-group-empty-wallpaper");
    expect(html).toContain('data-plush="group"');
    expect(html).toContain("conversation-heading");
    expect(html.match(/data-scene-bot=/g)).toHaveLength(members.length);
    expect(html).not.toContain("data-profile-onboarding-backdrop");
    expect(html).toContain('data-scene-bot="yunqi"');
    expect(html).toContain('data-scene-bot="nanshan"');
    expect(html).toContain('data-group-member-count="3"');
    expect(html).toContain("产品发布群聊");
    expect(html).toContain("统筹安排与任务拆解");
    expect(html).toContain("负责增长方案与竞品分析");
    expect(html).toContain("资料检索与趋势研判");
    expect(html).toContain("data-test-group-composer");
  });

  it("keeps large rosters compact and offers membership management only for editable groups", () => {
    const group = sampleGroup();
    const members = Array.from({ length: 8 }, (_, i) => sampleBot({ id: String(i), name: `Bot-${i}` }));
    const render = (remoteClient: boolean) => renderToStaticMarkup(createElement(GroupEmptyStage, {
      group: { ...group, memberIds: members.map((member) => member.id) },
      members, remoteClient, composer: createElement("textarea"),
      onOpenMembers: vi.fn(), onOpenSettings: vi.fn(), onMentionBot: vi.fn(),
    }));
    const html = render(false);
    expect(html.match(/data-group-member-card=/g)).toHaveLength(4);
    expect(html).toContain(">+4<");
    expect(html).toContain("data-group-manage-members");
    expect(render(true)).not.toContain("data-group-manage-members");
  });

  it("centers the underlined Domi wordmark between the actions and in the rail", async () => {
    try {
      for (const locale of ["zh", "en"] as const) {
        await loadLocale(locale);
        for (const compact of [false, true]) {
          const html = renderToStaticMarkup(createElement(SidebarBrandHeader, { compact }));
          expect(html).toContain('data-sidebar-brand=""');
          expect(html).toContain("justify-center");
          expect(html).toContain("w-full");
          expect(html).not.toContain('data-sidebar-brand-icon=""');
          expect(html).toContain('data-sidebar-brand-title=""');
          expect(html).toContain('data-sidebar-brand-smile=""');
          expect(html).toContain('aria-label="Domi"');
          expect(html).toContain("<svg");
          expect(html).toContain(compact ? "w-14" : "w-16");
          expect(html).not.toContain("多米");
          expect(html).not.toContain("<img");
          expect(html).not.toContain("app-icon.svg");
        }
      }
      await loadLocale("zh");
      const navTop = renderToStaticMarkup(
        createElement(SidebarSimpleNavTop, { onSearch: () => {}, onCreate: () => {} }),
      );
      expect(navTop).toContain('data-sidebar-brand=""');
      expect(navTop).not.toContain('data-sidebar-brand-icon=""');
      expect(navTop).toContain('data-sidebar-brand-smile=""');
      expect(navTop).toContain('aria-label="Domi"');
      expect(navTop).toContain("grid-cols-[auto_minmax(0,1fr)_auto]");
      expect(navTop.indexOf("data-sidebar-search-item")).toBeLessThan(navTop.indexOf("data-sidebar-brand="));
      expect(navTop.indexOf("data-sidebar-brand=")).toBeLessThan(navTop.indexOf("data-sidebar-new-item"));
      expect(navTop).toContain("px-3 py-1");
      expect(navTop).toMatch(/<button[^>]*data-sidebar-search-item=""[^>]*title="搜索 \((?:⌘|Ctrl\+)K\)"[^>]*><svg/);
      expect(navTop).toMatch(/<button[^>]*data-sidebar-new-item=""[^>]*title="新建 \((?:⌘|Ctrl\+)N\)"[^>]*><svg/);
      expect(navTop).not.toContain("<kbd");
      expect(navTop).not.toContain("多米");
      expect(navTop).not.toContain("<img");
      const mark = renderToStaticMarkup(createElement(DomiMark, { className: "size-[22px]" }));
      expect(mark).toContain('data-sidebar-brand-icon=""');
      expect(mark).toContain('aria-hidden="true"');
      expect(mark).toContain('size-[22px]');
      vi.stubGlobal("window", { location: { protocol: "http:", search: "" } });
      const rail = renderToStaticMarkup(
        createElement(
          StoreProvider,
          null,
          createElement(SidebarStudioRail, {
            lights: false,
            phone: false,
            framed: false,
            topBar: true,
            inboxRunning: false,
            bots: [],
            groups: [],
            selectedId: null,
            activeView: "chat",
            botRow: () => {
              throw new Error("unused");
            },
            onToggleMode: () => {},
            onSearch: () => {},
            onSelectGroup: () => {},
            onRoomMenu: () => {},
            plusControl: null,
          }),
        ),
      );
      expect(rail).toContain('data-sidebar-brand-mark=""');
      expect(rail).not.toContain('data-sidebar-brand-icon=""');
      expect(rail).toContain("w-[56px]");
      expect(rail).toContain('data-sidebar-brand-title=""');
      expect(rail).toContain('data-sidebar-brand-smile=""');
      expect(rail).not.toContain("app-icon.svg");

      const tianshu = sampleBot({ id: "maus", name: "多米", mascotBody: "tuanzi-indigo-chill" });
      const yunqi = sampleBot({ id: "yunqi", name: "云旗", mascotBody: "tuanzi-peach-spook" });
      const withGroups = renderToStaticMarkup(
        createElement(
          StoreProvider,
          null,
          createElement(SidebarStudioRail, {
            lights: false,
            phone: false,
            framed: false,
            topBar: true,
            inboxRunning: false,
            bots: [],
            memberLookupBots: [tianshu, yunqi],
            groups: [
              { ...sampleGroup(), id: "ws-members", name: "协作群", memberIds: ["maus", "yunqi"] },
              { ...sampleGroup(), id: "ws-empty", name: "空群", memberIds: [] },
            ],
            selectedId: null,
            activeView: "chat",
            botRow: () => {
              throw new Error("unused");
            },
            onToggleMode: () => {},
            onSearch: () => {},
            onSelectGroup: () => {},
            onRoomMenu: () => {},
            plusControl: null,
          }),
        ),
      );
      expect(withGroups).toContain('data-sidebar-group-row="ws-members"');
      expect(withGroups).toContain('data-sidebar-group-row="ws-empty"');
      expect(withGroups).not.toContain("bg-inset/70");
      expect((withGroups.match(/lucide-users/g) ?? []).length).toBe(1);
    } finally {
      vi.unstubAllGlobals();
      setLocale("en");
    }
  });

  it("hides unstarted default-bot helperIntro threads until real user/assistant messages arrive", () => {
    const introMessages = [
      { id: "m-intro", role: "bot" as const, kind: "options" as const, at: 1025, text: "intro", helperIntro: true as const },
      {
        id: "m-follow",
        role: "bot" as const,
        kind: "text" as const,
        at: 1030,
        text: "",
        helperFollowup: { ai: "none" as const, apps: [], bots: 0, routines: 0 },
      },
    ];
    const starter = sampleBot({
      id: "tianshu",
      name: "多米",
      threadId: "t-intro",
      tasks: [{ threadId: "t-intro", title: "New thread", createdAt: 1000, updatedAt: 1025, lastThreadOrderAt: 1030, busy: false, activity: "idle" }],
      messages: introMessages,
    });
    expect(openBotChatCount(starter)).toBe(0);
    expect(botChatGroups(starter, {}).open).toEqual([]);

    const dispatched: Action[] = [];
    selectBotChat((action) => dispatched.push(action), starter, {});
    expect(dispatched).toEqual([{ type: "newTask", botId: "tianshu" }]);

    const switchedAfterSend = sampleBot({
      id: "tianshu",
      name: "多米",
      threadId: "t-real",
      tasks: [
        { threadId: "t-intro", title: "New thread", createdAt: 1000, updatedAt: 1025, busy: false, activity: "idle" },
        { threadId: "t-real", title: "今日待办", createdAt: 2000, updatedAt: 2050, lastThreadOrderAt: 2050, busy: false, activity: "idle" },
      ],
      messages: [{ id: "u1", role: "user", kind: "text", at: 2010, text: "今日待办" }],
    });
    expect(openBotChatCount(switchedAfterSend)).toBe(1);
    expect(botChatGroups(switchedAfterSend, {}).open.map((task) => task.threadId)).toEqual(["t-real"]);

    const starterWithReply = {
      ...starter,
      messages: [...introMessages, { id: "u0", role: "user" as const, kind: "text" as const, at: 1500, text: "你好" }],
    };
    expect(openBotChatCount(starterWithReply)).toBe(1);
    expect(botChatGroups(starterWithReply, {}).open.map((task) => task.threadId)).toEqual(["t-intro"]);
  });

  it("opens the conversation the bot was left on, never the one written in last", () => {
    const leftOnOlder = sampleBot({ threadId: "t2" });
    const dispatched: Action[] = [];
    selectBotChat((action) => dispatched.push(action), leftOnOlder, {});
    expect(dispatched).toEqual([{ type: "select", id: "yunqi" }]);
  });

  it("opens the room thread the bot is working in when it has no chat of its own to show", () => {
    const idle = sampleBot({ tasks: [{ threadId: "t1", title: "New thread", createdAt: 1000, busy: false, activity: "idle" }] });
    expect(botChatGroups(idle, {}).open).toEqual([]);
    const room = { ...sampleGroup(), busyBotId: "yunqi", tasks: [{ threadId: "gt-2", title: "写一个最简单的计算器", createdAt: 200, updatedAt: 300, busyBotId: "yunqi" }] };
    const dispatched: Action[] = [];
    selectBotChat((action) => dispatched.push(action), idle, {}, [room]);
    expect(dispatched).toEqual([
      { type: "select", id: "ws-1" },
      { type: "switchGroupTask", groupId: "ws-1", threadId: "gt-2" },
    ]);
  });

  it("keeps the bot's own chat ahead of the room thread it is working in", () => {
    const busyInRoom = sampleBot({
      threadId: "t1",
      tasks: [{ threadId: "t1", title: "hello", createdAt: 1000, updatedAt: 1100, busy: false, activity: "idle" }],
    });
    expect(botChatGroups(busyInRoom, {}).open.map((task) => task.threadId)).toEqual(["t1"]);
    const room = { ...sampleGroup(), busyBotId: "yunqi", tasks: [{ threadId: "gt-2", title: "写一个最简单的计算器", createdAt: 200, updatedAt: 300, busyBotId: "yunqi" }] };
    const dispatched: Action[] = [];
    selectBotChat((action) => dispatched.push(action), busyInRoom, {}, [room]);
    expect(dispatched).toEqual([{ type: "select", id: "yunqi" }]);
  });

  it("hides a newly created bot's unstarted initial greeting thread until a real message is sent", () => {
    const freshBot = sampleBot({
      id: "xuenihongzhao",
      name: "雪泥鸿爪",
      threadId: "t-greet",
      mainThreadId: "t-greet",
      tasks: [
        { threadId: "t-greet", title: "New thread", createdAt: 2000, updatedAt: 2000, lastThreadOrderAt: 2000, busy: false, activity: "idle" },
      ],
      messages: [
        { id: "m-greet", role: "bot", kind: "text", at: 2000, text: "你好，我是 雪泥鸿爪。你希望我帮你做什么？" },
      ],
    });
    expect(openBotChatCount(freshBot)).toBe(0);
    expect(botChatGroups(freshBot, {}).open).toEqual([]);

    const afterUserSent: Bot = {
      ...freshBot,
      tasks: [
        { threadId: "t-greet", title: "New thread", createdAt: 2000, updatedAt: 2500, lastThreadOrderAt: 2500, busy: false, activity: "idle" },
      ],
      messages: [
        ...freshBot.messages,
        { id: "m-u1", role: "user" as const, kind: "text" as const, at: 2500, text: "帮我查车票" },
      ],
    };
    expect(openBotChatCount(afterUserSent)).toBe(1);
    expect(botChatGroups(afterUserSent, {}).open.map((task) => task.threadId)).toEqual(["t-greet"]);
  });
});
