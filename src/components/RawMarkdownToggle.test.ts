import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { setLocale } from "@/lib/i18n";

import { RawMarkdownView, RawToggleAction } from "./RawMarkdownToggle";

describe("RawToggleAction", () => {
  it("renders with inactive label and styling when raw mode is off", () => {
    const markup = renderToStaticMarkup(
      createElement(RawToggleAction, {
        active: false,
        onToggle: () => undefined,
      }),
    );

    expect(markup).toContain('aria-label="显示原始 Markdown"');
    expect(markup).toContain('title="显示原始 Markdown"');
    expect(markup).not.toContain("text-accent");
    expect(markup).toContain('type="button"');
    expect(markup).toContain('aria-pressed="false"');
  });

  it("renders with active label, highlight styling, and Eye icon when raw mode is on", () => {
    const markup = renderToStaticMarkup(
      createElement(RawToggleAction, {
        active: true,
        onToggle: () => undefined,
      }),
    );

    expect(markup).toContain('aria-label="显示渲染后的 Markdown"');
    expect(markup).toContain('title="显示渲染后的 Markdown"');
    expect(markup).toContain("text-accent");
    expect(markup).toContain("bg-raised");
    expect(markup).toContain("opacity-100");
    expect(markup).toContain('aria-pressed="true"');
  });

  it("keeps both toggle states Chinese for an old English preference", () => {
    setLocale("en");
    for (const [active, label] of [[false, "显示原始 Markdown"], [true, "显示渲染后的 Markdown"]] as const) {
      const markup = renderToStaticMarkup(createElement(RawToggleAction, { active, onToggle: () => undefined }));
      expect(markup).toContain(`aria-label="${label}"`);
      expect(markup).toContain(`title="${label}"`);
    }
  });
});

describe("RawMarkdownView", () => {
  it("renders raw markdown text in preformatted container without executing or dropping tags", () => {
    const sampleMarkdown = "# Title\n\n```ts\nconst x = 42;\n```\n\n* bullet point\n<script>alert(1)</script>";
    const markup = renderToStaticMarkup(
      createElement(RawMarkdownView, {
        text: sampleMarkdown,
      }),
    );

    expect(markup).toContain('<pre dir="auto"');
    expect(markup).toContain("font-mono");
    expect(markup).toContain("whitespace-pre-wrap");
    expect(markup).toContain('tabindex="0"');
    expect(markup).toContain(sampleMarkdown.replaceAll("<", "&lt;").replaceAll(">", "&gt;"));
    expect(markup).not.toContain("<script>");
  });

  it("remounts the message boundary when toggling away from a failed renderer", () => {
    const source = readFileSync(new URL("./ChatView.tsx", import.meta.url), "utf8");
    expect(source).toContain('<MessageBoundary key={viewRaw ? "raw" : "rendered"}');
    expect(source).toContain("<RawMarkdownView text={text} />");
  });
});
