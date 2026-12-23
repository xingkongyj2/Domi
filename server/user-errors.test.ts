import { describe, expect, it } from "vitest";

import zhCatalog from "../src/locales/zh.json" with { type: "json" };
import { redactSecretsInText } from "../shared/redact.ts";
import { USER_ERROR, refusalBody, refusalText, userError, userErrorFields, userErrorThrown } from "./user-errors.ts";

describe("user errors", () => {
  it("the catalog's server errors are exactly the ones the server sends", () => {
    const catalog = Object.fromEntries(Object.entries(zhCatalog).filter(([key]) => key.startsWith("serverError.")));
    expect(catalog).toEqual(USER_ERROR);
  });

  it("fills in Chinese text and keeps the key and params beside it", () => {
    expect(userError("serverError.pair.tooMany", { time: "11:19 UTC" })).toEqual({
      error: "错误的代码太多。请在 11:19 UTC 再试一次。",
      errorKey: "serverError.pair.tooMany",
      errorParams: { time: "11:19 UTC" },
    });
    expect(userError("serverError.pair.codeWrong")).toEqual({
      error: "配对码错误或已过期；请在服务器上重新创建一个",
      errorKey: "serverError.pair.codeWrong",
    });
  });

  it("keeps Chinese text the department and page refusals had", () => {
    expect(userError("serverError.department.shareSkillLimit", { count: 64 }).error).toBe("一个部门最多能分享 64 个技能。请减少技能后重试。");
    expect(userError("serverError.department.shareSkillClash", { skill: "pricing" }).error)
      .toBe('这个部门里有两个机器人的技能同名“pricing”。请去掉该项技能后重试。');
    expect(userError("serverError.page.versionGone")).toEqual({ error: "那个版本的页面已不再保留。", errorKey: "serverError.page.versionGone" });
    expect(refusalBody(userError("serverError.team.noSuchPhone"))).toEqual({ error: "没有这部手机", errorKey: "serverError.team.noSuchPhone" });
  });

  it("scrubs a secret in a param from both Chinese text and the params, and leaves secret-free words alone", () => {
    const secret = `sk-${"a1B2c3D4".repeat(3)}`;
    const masked = redactSecretsInText(secret);
    expect(masked).not.toContain(secret);
    const said = userError("serverError.chat.busyInRoom", { room: `Launch ${secret}` });
    expect(said).toEqual({ error: `这个助手正在群聊「Launch ${masked}」中工作`, errorKey: "serverError.chat.busyInRoom", errorParams: { room: `Launch ${masked}` } });
    const thrown = userErrorThrown("serverError.email.unavailable", { detail: secret });
    expect(JSON.stringify([thrown.message, { ...thrown }])).not.toContain(secret);
    expect(refusalBody({ error: "x", errorKey: "serverError.team.signInFirst", errorParams: { team: secret } }).errorParams).toEqual({ team: masked });
    expect(userError("serverError.chat.busyInRoom", { room: "Launch" })).toEqual({
      error: "这个助手正在群聊「Launch」中工作", errorKey: "serverError.chat.busyInRoom", errorParams: { room: "Launch" },
    });
    expect(userError("serverError.pair.tooMany", { seconds: 42 }).errorParams).toEqual({ seconds: 42 });
  });

  it("forwards only a key it knows", () => {
    expect(refusalBody({ error: "boom", errorKey: "chat.notice.resumingAfterRestart" })).toEqual({ error: "boom" });
    expect(userErrorFields(new Error("plain"))).toEqual({});
    const thrown = Object.assign(new Error("x"), { errorKey: "serverError.chat.busyInRoom", errorParams: { room: "Launch" } });
    expect(userErrorFields(thrown)).toEqual({ errorKey: "serverError.chat.busyInRoom", errorParams: { room: "Launch" } });
  });

  it("a guest pressing a card on someone's My Cloud is told in their own language why only the owner answers it", () => {
    expect(refusalText(USER_ERROR["serverError.card.cloudOwnerOnly"])).toEqual({
      error: "只有这个 Cloud 的所有者可以回应这张卡片。由其他人发起的对话总是会先请求所有者批准，无论机器人的访问级别如何。",
      errorKey: "serverError.card.cloudOwnerOnly",
    });
    expect(refusalText("Only a workspace admin can review shared team memory.")).toEqual({ error: "Only a workspace admin can review shared team memory." });
  });
});
