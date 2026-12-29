import { isWebsiteBuilder, viewersDefaultBot, type DefaultBotFields } from "../../shared/default-bot.ts";
import { LOCAL_APP_ID } from "../../shared/local-apps.ts";
import { createAgentCard, type AgentCardArgs, type AgentCardResult } from "../chat-widgets.ts";
import { ownerOrAdmin, type RequestAuth } from "../request-auth.ts";
import type { LocalApps } from "./service.ts";
import type { LocalAppRecord } from "./store.ts";

export type WebsiteTurn = { target: string; owner?: string; messageId?: string; writing?: boolean };

export const websiteOwner = (auth: RequestAuth) => auth.kind === "session" ? `session:${auth.session.id}` : undefined;

export function websiteBuilderFor(auth: RequestAuth, bots: readonly (DefaultBotFields & { id: string; hidden?: boolean; marketAssistantId?: string })[]): string | undefined {
  const primary = viewersDefaultBot(bots, auth.kind === "session" ? auth.session.email : null);
  return isWebsiteBuilder(primary) ? primary?.id : undefined;
}

export function canAccessWebsite(auth: RequestAuth, record: LocalAppRecord): boolean {
  return ownerOrAdmin(auth) || (auth.kind === "session" && (record.sample === true || record.owner === websiteOwner(auth)));
}

export function prepareWebsite(target: unknown, auth: RequestAuth, botId: string, threadId: string, apps?: Pick<LocalApps, "get">): WebsiteTurn | null {
  if (target === "new") return { target, owner: websiteOwner(auth) };
  if (typeof target !== "string" || !LOCAL_APP_ID.test(target)) return null;
  const app = apps?.get(target);
  if (!app || app.botId !== botId || app.threadId !== threadId || !canAccessWebsite(auth, app)) return null;
  return { target, owner: app.owner, messageId: app.messageId };
}

export function websitePrompt(site: WebsiteTurn): string {
  const action = site.messageId
    ? `Edit the person's existing website with show_html using app_id "${site.messageId}". Preserve its content and functionality except where requested.`
    : "Build a new website. Call show_html with a short descriptive title and no app_id. Use its returned app_id for any refinements.";
  return [
    "The person selected 制作网站 for this message.", action,
    "Deliver the working site in this chat using show_html. Prefer one self-contained HTML document with inline CSS and JavaScript. Make it responsive on phones and desktops, with readable text, keyboard access and working navigation and controls. Follow the tool's sandbox limits. Never include credentials or pretend that a form sends data.",
    "Domi saves the site in 我的网站. Do not deploy it publicly or start a server. After the tool succeeds, briefly tell the person how to open it and continue editing in chat. If the tool fails, report the problem accurately.",
  ].join(" ") + "\n\n";
}

export async function createWebsiteCard(site: WebsiteTurn | undefined, apps: LocalApps, args: AgentCardArgs & { bot: DefaultBotFields & { toolsOff?: readonly string[] } }): Promise<AgentCardResult> {
  const input = args.input as Record<string, unknown> | null;
  if (input?.tool !== "show_html" && input?.tool !== "update_html") return createAgentCard(args);
  if (!isWebsiteBuilder(args.bot) || args.bot.toolsOff?.includes("pages")) {
    return { ok: false, status: 403, error: "Website creation and editing require the primary assistant with page tools enabled." };
  }
  if (!site) return createAgentCard(args);
  if (site.writing) return { ok: false, status: 409, error: "Wait for the website to finish saving before editing it." };
  if (site.messageId && apps.get(site.target)?.messageId !== site.messageId) {
    return { ok: false, status: 404, error: "This website was removed." };
  }
  if (input.tool === "update_html" && (!site.messageId || site.messageId !== input.app_id)) {
    return { ok: false, status: 409, error: "Only the website selected for this request can be edited." };
  }
  site.writing = true;
  try {
    const page = site.messageId ? { ...input, tool: "update_html", app_id: site.messageId } : input;
    const result = await createAgentCard({ ...args, input: page });
    if (!result.ok || site.messageId) return result;
    const saved = apps.save({ botId: args.bot.id, threadId: args.threadId, messageId: result.messageId, owner: site.owner });
    if (!saved.ok) return { ok: false, status: 409, error: saved.error };
    site.messageId = saved.app.messageId;
    site.target = saved.app.id;
    return result;
  } finally {
    delete site.writing;
  }
}
