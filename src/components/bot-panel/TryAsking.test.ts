// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "@/lib/i18n";
import type { Bot } from "@/state/store";

const f = vi.hoisted(() => ({ dispatch: vi.fn() }));
vi.mock("@/state/store", () => ({ useStore: () => ({ state: {}, dispatch: f.dispatch }) }));
vi.mock("../HelperIntro", () => ({ HELPER_ASK_KEYS: ["helperIntro.ask.overview", "helperIntro.ask.inbox", "helperIntro.ask.routine", "helperIntro.ask.howto"] }));
const { TryAsking } = await import("./TryAsking");

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const bot = (extra: Partial<Bot> = {}) => ({ id: "maus", threadId: "t", name: "MausBot", defaultBot: {}, ...extra }) as Bot;
let host: HTMLDivElement, root: Root;
const show = async (target: Bot) => { await act(async () => { root.render(createElement(TryAsking, { bot: target })); }); };

beforeEach(() => {
  f.dispatch.mockReset();
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

describe("Try asking", () => {
  it("lists MausBot's four asks, and a tap sends one in the open conversation", async () => {
    await show(bot());
    const asks = [...host.querySelectorAll<HTMLButtonElement>("[data-panel-ask]")];
    expect(host.textContent).toContain(t("botPanel.tryAsking"));
    expect(asks.map((ask) => ask.textContent)).toEqual([t("helperIntro.ask.overview"), t("helperIntro.ask.inbox"), t("helperIntro.ask.routine"), t("helperIntro.ask.howto")]);
    await act(async () => { asks[1]!.click(); });
    expect(f.dispatch).toHaveBeenCalledWith({ type: "send", botId: "maus", text: t("helperIntro.ask.inbox"), threadId: "t" });
  });

  it("is only shown for the default assistant", async () => {
    await show(bot({ defaultBot: undefined }));
    expect(host.textContent).toBe("");
  });
});
