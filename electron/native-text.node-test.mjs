import assert from "node:assert/strict";
import test from "node:test";
import nativeText from "./native-text.cjs";
import nativeCatalog from "./native-locales.json" with { type: "json" };

test("the desktop ships Simplified Chinese and accepts only fixed legacy error text", () => {
  assert.equal(nativeText.intlTag(), "zh-CN");
  assert.equal(nativeText.t("native.menu.server"), "服务器");
  assert.equal(nativeText.t("native.switcher.forgetNamed", { name: "Office" }), "忘记“Office”…");
  assert.equal(nativeText.t("constructor"), "constructor");
  assert.equal(Object.hasOwn(nativeCatalog, "en"), false);

  assert.equal(nativeText.matchesLegacyError("native.decider.accountRequired", "Add your Cloudflare account ID with the token."), true);
  assert.equal(nativeText.matchesLegacyError("native.decider.accountRequired", "Provider error"), false);
  assert.equal(nativeText.matchesLegacyError("native.menu.server", "Server"), false);
});
