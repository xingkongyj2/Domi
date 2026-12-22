import { greetingName } from "../shared/greeting-name.ts";

export function setupChoices(_language?: string): string[] {
  return ["研究和深入探讨主题", "帮我留意各种事情", "电子邮件、日历和消息", "预订、购物和跑腿", "数据、电子表格和报告"];
}

export function initialGreeting(name: string, _language?: string, person?: string): string {
  const who = greetingName(person);
  return `你好${who ? ` ${who}` : ""}，我是 ${name}。你希望我帮你做什么？`;
}

export function setupRequestLine(_language?: string): string {
  return "好的。用你自己的话告诉我需要帮忙的事，我会照此设置好自己。例如：“每天早上整理我的收件箱”或“每周调研我们的竞争对手”。";
}

export function initialGreetingMessage(name: string, offerSetup = false, person?: string) {
  const text = initialGreeting(name, undefined, person);
  return { role: "bot", kind: "text", text, ...(offerSetup ? { setupOffer: true as const, setupChoices: setupChoices() } : {}) } as const;
}
