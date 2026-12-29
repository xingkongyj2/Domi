import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TUANZI_PRESETS, TUANZI_SHAPES, tuanziBodyId } from "../../shared/tuanzi-bodies";

import {
  BotAvatar,
  InitialsAvatar,
  MausAvatar,
  resolveBotAvatarOutcome,
  type BotAvatarProps,
  type MausAvatarProps,
} from "./Avatar";

const render = (props: Partial<MausAvatarProps>) =>
  renderToStaticMarkup(createElement(MausAvatar, { color: "green", animated: false, ...props }));

const renderBot = (bot: Partial<BotAvatarProps["bot"]>) =>
  renderToStaticMarkup(
    createElement(BotAvatar, { bot: { color: "green", ...bot }, animated: false }),
  );

describe("MausAvatar body", () => {
  it("wears the personal 小团子 mascot by default when no body is given", () => {
    expect(render({})).toContain('data-tuanzi-variant="color:green"');
    expect(render({ color: "chrome" })).toContain('data-tuanzi-variant="color:chrome"');
  });

  it("maps saved 小团子 presets to the new designs", () => {
    expect(render({ bodyId: "tuanzi-blob" })).toContain('data-tuanzi-variant="blob"');
    expect(render({ bodyId: "tuanzi-indigo-nerd" })).toContain('data-tuanzi-variant="indigo-nerd"');
    expect(render({ bodyId: "tuanzi-party-cool" })).toContain('data-tuanzi-variant="party-cool"');
  });

  it.each(["tuanzi-mix-pink-cat-plain-fur", "tuanzi-mix-pink-cat-plain"] as const)(
    "renders %s with the same tinted fur texture",
    (mascotBody) => {
      const markup = renderBot({ mascotBody });
      expect(markup).toContain('data-tuanzi-color="pink"');
      expect(markup).toContain('data-tuanzi-material="fur"');
      expect(markup).toContain("cat-fur.webp");
      expect(markup).toContain("<feComponentTransfer");
      expect(markup).not.toContain("cat.webp");
    },
  );

  it.each([
    [TUANZI_PRESETS.sun, "mochi"],
    [TUANZI_PRESETS.travel, "star"],
    [TUANZI_PRESETS.writing, "bloom"],
    [TUANZI_PRESETS.sheets, "square"],
  ] as const)("uses the first-meet artwork for %s at scene size", (preset, file) => {
    const markup = render({ bodyId: tuanziBodyId(preset), size: 80 });
    expect(markup).toContain(`/onboarding/art/${file}.webp`);
    expect(markup).toContain("tuanzi-expression");
  });

  it.each(TUANZI_SHAPES)("uses fur on %s in the picker and in custom colours", (shape) => {
    const bodyId = tuanziBodyId(`mix-purple-${shape}-plain-fur`);
    expect(render({ bodyId, size: 32 })).toContain(`${shape}-fur.webp`);
    expect(render({ bodyId, size: 160 })).toContain(`${shape}-scene.webp`);
  });

  it("keeps a custom tint when enlarging an onboarding shape", () => {
    const custom = render({ color: "yellow", bodyColor: "#34126a", size: 160 });
    expect(custom).toContain("mochi-scene.webp");
    expect(custom).toContain("<feComponentTransfer");
  });

  it("keeps legacy shape IDs and uses matching Domi silhouettes", () => {
    expect(render({ bodyId: "star" })).toContain('data-object-body="star"');
    expect(render({ bodyId: "circle" })).toContain('data-object-body="circle"');
    expect(render({ bodyId: "star" })).toContain('data-tuanzi-shape="spark"');
    expect(render({ bodyId: "circle" })).toContain('data-tuanzi-shape="mochi"');
    expect(render({})).not.toContain("data-object-body");
  });

  it("paints the default 小团子 body in its custom colour", () => {
    const tinted = render({ bodyColor: "#123456" });
    expect(tinted).toContain("square-fur.webp");
    for (const channel of [0x12, 0x34, 0x56]) expect(tinted).toContain(` ${channel / 255} `);
    expect(render({ bodyColor: "not a colour" })).toBe(render({}));
  });

  it("falls back to 小团子 for an unknown body", () => {
    expect(render({ bodyId: "hexagram" as MausAvatarProps["bodyId"] })).toContain('data-tuanzi-variant="color:green"');
  });
});

describe("mascot facial feature colors", () => {
  it("applies explicit face colour overrides across carved bodies and 小团子", () => {
    expect(renderBot({ color: "green", mascotBody: "pumpkin", mascotFaceColor: "white" })).toContain('fill="#ffffff"');
    expect(renderBot({ color: "green", mascotBody: "tuanzi-sprout-laugh", mascotFaceColor: "white" })).toContain('stroke="#ffffff"');
    expect(renderBot({ color: "green", mascotBody: "tuanzi-sprout-laugh", mascotFaceColor: "black" })).toContain('stroke="#111113"');
  });

  it("does not paint features over an uploaded image", () => {
    const markup = renderBot({ mascotFaceColor: "black", avatarUrl: "/api/attachments/photo.png", avatarCrop: "circle" });
    expect(markup).toContain("<img");
    expect(markup).not.toContain("<svg");
  });
});

describe("BotAvatar's two avatar outcomes", () => {
  it("zooms and positions a custom image inside its crop", () => {
    const markup = renderBot({
      avatarUrl: "/api/attachments/cat.webp",
      avatarCrop: "circle",
      avatarZoom: 2,
      avatarFocusX: 0.25,
      avatarFocusY: 0.75,
    });
    expect(markup).toContain("scale(2)");
    expect(markup).toContain("25% 75%");
    expect(markup).toContain("border-radius:50%");
  });

  it("renders a flat cropped image for circle/rounded/square, with no mascot at all", () => {
    const markup = renderBot({ avatarUrl: "/api/attachments/cat.webp", avatarCrop: "circle" });
    expect(markup).toContain("<img");
    expect(markup).not.toContain("<svg");
  });

  it("renders the mascot when the crop is mascot, image or not", () => {
    const markup = renderBot({ avatarUrl: "/api/attachments/cat.webp", avatarCrop: "mascot" });
    expect(markup).not.toContain("<img");
    expect(markup).toContain("<svg");
  });

  it("falls back to the mascot when a flat crop has no valid image", () => {
    const markup = renderBot({ avatarUrl: undefined, avatarCrop: "circle" });
    expect(markup).not.toContain("<img");
    expect(markup).toContain("<svg");
  });
});

describe("theme hooks on faces", () => {
  it("marks a bot's picture, its 小团子, carved and object mascots, and leaves a decorative mascot unmarked", () => {
    expect(renderBot({ avatarUrl: "/api/attachments/a.png", avatarCrop: "circle" })).toMatch(/<span data-avatar="picture" data-avatar-kind="bot"/);
    expect(renderBot({})).toMatch(/<span data-avatar="mascot" data-avatar-kind="bot"/);
    expect(renderBot({ mascotBody: "tuanzi-blob" })).toMatch(/<span data-avatar="mascot" data-avatar-kind="bot"/);
    expect(renderBot({ mascotBody: "ghost" })).toMatch(/<span data-avatar="mascot" data-avatar-kind="bot"/);
    expect(renderBot({ mascotBody: "obj-ghost" })).toMatch(/<span data-avatar="mascot" data-avatar-kind="bot"/);
    expect(render({})).not.toContain("data-avatar");
  });

  it("marks the person's picture and their initials", () => {
    expect(renderToStaticMarkup(createElement(InitialsAvatar, { initials: "AL", avatarUrl: "/api/attachments/me.png" }))).toMatch(/<img data-avatar="picture" data-avatar-kind="person"/);
    expect(renderToStaticMarkup(createElement(InitialsAvatar, { initials: "AL" }))).toMatch(/<div data-avatar="initials" data-avatar-kind="person"/);
  });
});

describe("resolveBotAvatarOutcome", () => {
  it("falls back to the mascot for an image that failed to load", () => {
    expect(
      resolveBotAvatarOutcome({ avatarCrop: "circle", hasUrl: true, imageFailed: true }),
    ).toBe("gradientMascot");
  });

  it("renders a good flat image flat", () => {
    expect(
      resolveBotAvatarOutcome({ avatarCrop: "rounded", hasUrl: true, imageFailed: false }),
    ).toBe("flatImage");
  });

  it("keeps the mascot crop on the mascot even with a loaded image", () => {
    expect(
      resolveBotAvatarOutcome({ avatarCrop: "mascot", hasUrl: true, imageFailed: false }),
    ).toBe("gradientMascot");
  });

  it("falls back to the mascot when there is no image at all", () => {
    expect(
      resolveBotAvatarOutcome({ avatarCrop: "square", hasUrl: false, imageFailed: false }),
    ).toBe("gradientMascot");
  });
});
