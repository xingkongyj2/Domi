export const REQUEST_EGO_BROWSER_TOOL = "request_ego_browser";
export const EGO_BROWSER_REQUEST_PATH = "/api/internal/ego-browser-request";

export const BROWSER_DEFAULT_MEMORY = [
  "需要浏览器时，默认使用本机 Ego Lite。Domi 没有内置浏览器。",
  `根据用户的目的和对话上下文确定目标页面。用户想亲自查看或继续使用页面时，直接调用 ${REQUEST_EGO_BROWSER_TOOL}，将实际网址传给 url，并用 reason 简述目的。该工具在本机打开页面并为用户保留标签页，无需对话终端或桌面环境。按需加载的工具可按名称查找。`,
  "只需查资料或核验内容时，可以在 Ego 的临时页面完成。交互操作按 ego-browser 技能执行，并遵守用户对当前任务的授权范围。",
  "以工具的实际结果答复。opened 为 true 表示页面已打开并保留。失败时说明实际原因。单纯检查到已安装或拿到一个链接，都不足以声称页面已打开。",
  `已安装的 Ego 直接使用。需要安装或首次设置时，由 ${REQUEST_EGO_BROWSER_TOOL} 发出授权询问卡，用户明确同意后按技能设置并继续原任务。需要用户登录或验证时，再说明具体步骤。`,
  "Ego 不可用时，可通过终端网络请求读取公开网页和接口，并说明实际查到的信息。只有实际完成浏览器操作后才报告操作成功。",
].join("\n");

export function publicBrowserUrl(value: unknown): URL | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/\.$/, "");
    return url.protocol === "https:" && !url.username && !url.password && !url.port &&
      host.includes(".") && !/(?:^|\.)(?:localhost|local|internal)$/.test(host) ? url : null;
  } catch {
    return null;
  }
}
