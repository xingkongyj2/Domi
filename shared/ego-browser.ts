export const REQUEST_EGO_BROWSER_TOOL = "request_ego_browser";
export const EGO_BROWSER_REQUEST_PATH = "/api/internal/ego-browser-request";

export const BROWSER_DEFAULT_MEMORY = [
  "所有助手（包括多米）默认用本机 Ego Lite 完成浏览器任务。Domi 没有内置浏览器。",
  "用户说「帮我打开」「用浏览器打开」「打开第一个」时，取当前或上文所指的网址，直接调用 request_ego_browser，传 reason 和 url。工具会在本机 Ego 打开页面并把标签页留给用户。此操作无需对话终端或桌面环境。根据 opened 的实际结果答复。",
  "查资料和核验可在 Ego 临时页面完成。影视助手用 resources 搜索，用 check_pages 核验；用户要打开观看时，调用 request_ego_browser 并传入单集或作品网址。",
  "需要安装或首次设置时，request_ego_browser 会发询问卡，等用户明确同意后按 ego-browser 技能安装或设置，再继续原任务。已安装可直接使用。需要用户登录或验证码时，说明具体页面步骤。",
  "交互操作遵循 ego-browser 技能及用户对该任务的授权。未安装时仍可用终端 HTTP 请求读取公开网页或 API。无法运行安装器时，可在「设置 → 技能市场 → Ego Lite 浏览器」完成安装。",
].join("\n");

export function publicBrowserUrl(value: unknown): URL | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/\.$/, "");
    return url.protocol === "https:" && !url.username && !url.password && !url.port &&
      host.includes(".") && !/(?:^|\.)(?:localhost|local|internal)$/.test(host) && !/^[\d.]+$/.test(host) ? url : null;
  } catch {
    return null;
  }
}

