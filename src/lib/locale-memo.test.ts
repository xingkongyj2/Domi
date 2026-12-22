// @vitest-environment happy-dom
import { createElement, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import { setLocale, t } from "@/lib/i18n";
import { memoInLocale } from "./locale-memo";

describe("memoInLocale", () => {
  it("only draws again for new props", () => {
    let drawn = 0;
    const Label = memoInLocale(function Label({ id }: { id: string }) {
      drawn += 1;
      return createElement("span", null, `${t("trace.view")} ${id}`);
    });
    let redraw!: (id: string) => void;
    function Parent() {
      const [id, setId] = useState("a");
      const [, setTick] = useState(0);
      redraw = (next) => { setId(next); setTick((tick) => tick + 1); };
      return createElement(Label, { id });
    }
    const host = document.createElement("div");
    const root = createRoot(host);
    flushSync(() => root.render(createElement(Parent)));
    expect([drawn, host.textContent]).toEqual([1, "查看执行过程 a"]);
    flushSync(() => redraw("a"));
    expect(drawn, "same props, same language").toBe(1);
    flushSync(() => redraw("b"));
    expect([drawn, host.textContent]).toEqual([2, "查看执行过程 b"]);
    setLocale("en");
    flushSync(() => redraw("b"));
    expect(drawn).toBe(2);
    expect(host.textContent).toBe(`${t("trace.view")} b`);
    flushSync(() => root.unmount());
  });
});
