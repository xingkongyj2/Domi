import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import { pathToFileURL } from "node:url";

import { buildErrorPage, showBootFailure } from "./error-pages.mjs";
import nativeText from "./native-text.cjs";

const page = (url) => decodeURIComponent(url.slice("data:text/html;charset=utf-8,".length));
const logDir = path.resolve("/logs");
const logPath = path.join(logDir, "server.log");
const logLink = `<a target="_blank" rel="noopener" href="${pathToFileURL(logPath).href}" style="color:#fcfcfc">${logPath}</a>`;

test("the page speaks the app's language, with the log's link where the sentence puts it", () => {
  const html = page(buildErrorPage({ allPortsOccupied: true, logDir }));
  assert.match(html, /<html lang="zh-CN">/);
  assert.ok(html.includes(">无法启动机器人服务</h2>"));
  assert.equal(html.slice(html.indexOf("<p "), html.indexOf("</p>") + 4),
    '<p style="color:#fcfcfc99;line-height:1.5">所有Domi端口的健康检查都由另一个进程应答了——很可能是应用的第二个副本，或者 8899–28899 端口上的其他程序。请退出那个程序，然后退出并重新打开Domi。 '
    + `如果反复出现，请查看 ${logLink}。</p>`);
});

test("on an always-on home the page says, in one more line, that it keeps trying; without it the page is as before", () => {
  const plainPage = page(buildErrorPage({ allPortsOccupied: true, logDir }));
  const home = page(buildErrorPage({ allPortsOccupied: true, logDir, keepTrying: true }));
  assert.equal(page(buildErrorPage({ allPortsOccupied: true, logDir, keepTrying: false })), plainPage);
  assert.equal(home, plainPage.replace("</p></div>", "</p><p style=\"color:#fcfcfc99;line-height:1.5\">这台电脑已设为常开的家，因此会每 5 分钟持续尝试启动服务器。</p></div>"));
  assert.ok(page(buildErrorPage({ allPortsOccupied: false, logDir, keepTrying: true })).includes("每 5 分钟持续尝试启动服务器"));
});

test("the launch failure box: a server that stopped answering keeps the app open, one that never started quits it", () => {
  const shown = [];
  const dialog = { showErrorBox: (title, body) => shown.push([title, body]) };
  const t = nativeText.t;
  assert.equal(showBootFailure(dialog, t, { retried: true, folder: "/data" }), false);
  assert.equal(showBootFailure(dialog, t, { retried: false, folder: "/data" }), true);
  assert.deepEqual(shown, [
    [t("native.boot.unhealthy.title"), t("native.boot.unhealthy.body", { folder: "/data" })],
    [t("native.boot.failed.title"), t("native.boot.failed.body", { folder: "/data" })],
  ]);
  assert.notEqual(shown[0][0], shown[1][0]);
  assert.ok(shown[1][1].includes("/data"));
});
