import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { t } from "@/lib/i18n";
import { StoreProvider, type Bot } from "@/state/store";
import { BotProfileAvatarCard } from "./BotProfileAvatarCard";

function makeBot(overrides: Partial<Bot> = {}): Bot {
  return {
    id: "bot-1",
    threadId: "thread-1",
    name: "Maus",
    title: "Maus",
    description: "",
    notifications: false,
    color: "green",
    unread: false,
    modelSelection: { instanceId: "local", model: "test-model" },
    messages: [],
    ...overrides,
  };
}

function renderCard(bot: Bot) {
  return renderToStaticMarkup(
    createElement(
      StoreProvider,
      null,
      createElement(BotProfileAvatarCard, {
        bot,
        activeState: "idle",
        mascotMotion: null,
        onPatch: vi.fn(),
      }),
    ),
  );
}

describe("BotProfileAvatarCard framing", () => {
  it("offers zoom and drag framing for a custom image", () => {
    const markup = renderCard(makeBot({
      avatarUrl: "/api/attachments/cat.webp",
      avatarCrop: "circle",
      avatarZoom: 1.5,
    }));
    expect(markup).toContain(`aria-label="${t("botIdentity.framing.zoom")}"`);
    expect(markup).toContain(t("botIdentity.framing.hint"));
    expect(markup).toContain("150%");
    expect(markup).toContain(t("botIdentity.framing.reset"));
  });

  it("hides zoom controls for the mascot", () => {
    const markup = renderCard(makeBot());
    expect(markup).not.toContain(`aria-label="${t("botIdentity.framing.zoom")}"`);
  });

  it("hides the body picker for flat crops that have no mascot to wear one", () => {
    const markup = renderCard(makeBot({ avatarCrop: "circle" }));

    expect(markup).not.toContain(">Body<");
  });

  it("hides the body picker for every flat crop, not just circle", () => {
    for (const crop of ["rounded", "square"] as const) {
      const markup = renderCard(makeBot({ avatarCrop: crop }));

      expect(markup).not.toContain(">Body<");
    }
  });
});

describe("BotProfileAvatarCard mascot editor", () => {
  it("keeps uploaded photos separate from the mascot editor", () => {
    for (const crop of ["circle", "rounded", "square"] as const) {
      const markup = renderCard(makeBot({ avatarUrl: "/api/attachments/cat.webp", avatarCrop: crop, color: "blue" }));
      expect(markup).toContain('src="/api/attachments/cat.webp"');
      expect(markup).not.toContain("data-tuanzi-picker");
      expect(markup).not.toContain("data-tuanzi-option");
    }
  });

  it.each(["tuanzi-mix-green-square-specs", "tuanzi-mix-green-square-specs-fur"] as const)(
    "selects the fur preset for %s without a material selector",
    (mascotBody) => {
      const markup = renderCard(makeBot({ mascotBody }));
      expect(markup.match(/data-tuanzi-tab="[^"]+"/g)).toEqual([
        'data-tuanzi-tab="presets"', 'data-tuanzi-tab="color"', 'data-tuanzi-tab="shape"', 'data-tuanzi-tab="charm"',
      ]);
      expect(markup).toContain("data-tuanzi-shuffle");
      expect(markup).toContain('data-tuanzi-material="fur"');
      expect(markup).toContain("square-fur.webp");
      expect(markup).toMatch(/<button[^>]*aria-pressed="true"[^>]*data-tuanzi-option="mix-green-square-specs-fur"/);
    },
  );
});
