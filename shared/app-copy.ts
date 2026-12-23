import zh from "../src/locales/zh.json" with { type: "json" };

type Section<Prefix extends string> = Pick<typeof zh, Extract<keyof typeof zh, `${Prefix}${string}`>>;

export function catalogSection<Prefix extends string>(prefix: Prefix): Section<Prefix> {
  return Object.fromEntries(Object.entries(zh).filter(([key]) => key.startsWith(prefix))) as Section<Prefix>;
}
