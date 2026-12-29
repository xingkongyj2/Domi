import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { t } from "@/lib/i18n";
import type { SidebarDensity, SidebarToolsLayout } from "@/lib/sidebar-preferences";
import { closeInbox, openInbox } from "@/state/inbox";
import { SidebarAutomationsRow } from "./SidebarAutomationsRow";
import { SidebarFooterNav } from "./SidebarFooterNav";

const fixture = vi.hoisted(() => ({
  dispatch: vi.fn(),
  state: {} as Record<string, unknown>,
  toolsLayout: "rows" as SidebarToolsLayout,
  panels: [] as { id: string; name: string; url: string }[],
}));
vi.mock("@/state/store", () => ({ useStore: () => ({ state: fixture.state, dispatch: fixture.dispatch }) }));
vi.mock("@/lib/sidebar-preferences", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/sidebar-preferences")>(),
  useSidebarToolsLayout: () => fixture.toolsLayout,
}));
vi.mock("@/lib/web-panel-preferences", () => ({ useWebPanels: () => fixture.panels }));

function renderFooter(density: SidebarDensity = "comfortable", collapsed = false) {
  return renderToStaticMarkup(createElement(SidebarFooterNav, { density, collapsed, onToggleCollapsed: () => {} }));
}

function renderAutomations(iconsOnly = false) {
  return renderToStaticMarkup(createElement(SidebarAutomationsRow, { iconsOnly }));
}

beforeEach(() => {
  fixture.dispatch.mockReset();
  fixture.state = {
    activeView: "chat",
    routines: [{ id: "daily", name: "Daily", botId: "scout", enabled: true }],
    bots: [{ id: "scout" }],
    routineRuns: [],
  };
  fixture.toolsLayout = "rows";
  fixture.panels = [];
});
afterEach(closeInbox);

describe("the Automations row", () => {
  it("opens the list, dismisses Home and keeps its tour anchor", () => {
    let row!: ReactElement<{ onClick: () => void }>;
    function Capture() {
      row = SidebarAutomationsRow({});
      return row;
    }
    expect(renderToStaticMarkup(createElement(Capture))).toContain('data-tour="nav-automations"');
    openInbox();
    row.props.onClick();
    expect(fixture.dispatch).toHaveBeenCalledExactlyOnceWith({ type: "showRoutines", view: "list" });
    fixture.state.activeView = "routines";
    expect(renderAutomations()).toContain('aria-current="page"');
    openInbox();
    expect(renderAutomations()).not.toContain("aria-current");
  });

  it("keeps the same label in the compact sidebar", () => {
    const label = t("sidebar.nav.automations");
    expect(renderAutomations(true)).toContain(`aria-label="${label}" title="${label}"`);
  });

  it("marks a failed run until it has been seen or its bot is gone", () => {
    const failed = { id: "run", routineId: "daily", status: "failed", scheduledFor: 1 };
    fixture.state.routineRuns = [failed];
    expect(renderAutomations()).toContain('data-testid="routines-attention"');
    fixture.state.routineRuns = [{ ...failed, seenAt: 1 }];
    expect(renderAutomations()).not.toContain('data-testid="routines-attention"');
    fixture.state.routineRuns = [failed];
    fixture.state.bots = [];
    expect(renderAutomations()).not.toContain('data-testid="routines-attention"');
  });
});

describe("pinned tools in the footer", () => {
  const panel = { id: "panel-1", name: "Fleet board", url: "http://127.0.0.1:7841/" };

  it("hides the group when there are no pinned pages", () => {
    expect(renderFooter()).toBe("");
    expect(renderFooter("icons")).toBe("");
  });

  it("shows pinned pages and keeps them in the collapsible footer", () => {
    fixture.panels = [panel];
    const html = renderFooter();
    expect(html).toContain('data-sidebar-nav="web-panel-panel-1"');
    expect(html).toContain(">Fleet board</span>");
    expect(html).not.toContain('data-sidebar-nav="automations"');
    expect(html).not.toContain('data-sidebar-nav="published-apps"');
    expect(renderFooter("comfortable", true)).not.toContain("web-panel-panel-1");
  });

  it("honors the toolbar layout and labels the icons", () => {
    fixture.panels = [panel];
    fixture.toolsLayout = "toolbar";
    fixture.state = { ...fixture.state, activeView: "web-panel", webPanelId: panel.id };
    const html = renderFooter();
    expect(html).toContain('class="flex flex-row gap-1 pt-0.5"');
    expect(html).toContain('aria-label="Fleet board"');
    expect(html).toContain('aria-current="page"');
    expect(renderFooter("icons")).toContain('aria-label="Fleet board"');
    openInbox({ tab: "activity" });
    expect(renderFooter("icons")).not.toContain('aria-current="page"');
  });
});
