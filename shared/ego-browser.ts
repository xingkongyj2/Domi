export const REQUEST_EGO_BROWSER_TOOL = "request_ego_browser";
export const EGO_BROWSER_REQUEST_PATH = "/api/internal/ego-browser-request";

export const BROWSER_DEFAULT_MEMORY = [
  "Domi 没有内置浏览器。网页点击、表单、网页截图和播放验证等浏览器自动化只通过本机 Ego Lite 的 ego-browser 技能完成。",
  "影视助手的 resources 能通过 Ego 打开两个公开搜索页，check_pages 会直接用已安装的 Ego 打开受支持的播放页或分享页。用户说打开上一个候选时再次调用 check_pages 并传入该地址。这两项能力独立于电脑工具，在当前对话没有桌面环境时也照常调用，以返回的 via 和实际页面内容说明结果。",
  "需要浏览器时调用 request_ego_browser，说明当前任务。未安装或尚未设置时 Domi 会发出询问卡，等用户明确授权后再按技能安装或设置。已经安装时，在用户要求的公开网页任务范围内，直接通过本机命令行调用 ego-browser 并完成操作。安装卡和重复的浏览器使用授权问题都不需要。只有需要未获授权的账户或其他必须由用户完成的步骤时，再提出具体问题。",
  "如果本轮无法运行本机安装器，告诉用户可以在「设置 → 技能市场 → Ego Lite 浏览器」确认安装。没有发卡工具时，用已挂载的本机终端检查 ego-browser 是否存在；只有确认需要安装或设置时，才在会话提问并等待回复。安装同意仅覆盖本次任务，收到答复后按答复处理。",
  "可以用终端 HTTP 请求或已提供的网络查询工具读取公开网址和接口。Ego 未安装、用户拒绝或本轮无法使用它时，网页访问限于这类网络请求，不能执行浏览器点击、表单等交互。没有相应工具时如实说明。避免让用户为网页任务选择电脑环境。",
].join("\n");
