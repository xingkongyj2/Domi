/** A visible path in Settings. `only` limits the place to an app or environment.
 * `note` adds context to the path. */
export interface SettingsPlace {
  id: string;
  path: string;
  words: string[];
  only?: string;
  note?: string;
}

export const SETTINGS_HOW_TO_OPEN = "点击侧边栏底部的「设置」打开设置。也可以按 ⌘,（Mac）或 Ctrl,（其他系统）。";

export const SETTINGS_PLACES = [
  {"id":"page:ai","path":"设置 → 大模型","words":["ai","大模型","llm","subscription","cli","api","models","model providers","providers","api keys","keys","key","claude","anthropic","kimi","codex","qwen","gemini","google gemini","deepseek","usage","plan"]},
  {"id":"page:assistants","path":"设置 → 助手市场","words":["assistant","assistants","market","store","助手","助手市场","内置助手","影视","网盘","菜单","打卡","ppt","文档"]},
  {"id":"page:skillMarket","path":"设置 → 技能市场","words":["skill","skills","skill market","import skill","技能","技能市场","导入技能","github","skills.sh"]},
  {"id":"page:publishedApps","path":"设置 → 我的网站","words":["website","website builder","网站","做网站","建站","网页","published apps","saved apps","local apps","applications","已发布的应用","应用"]},
  {"id":"page:bots","path":"设置 → 你和你的机器人","words":["all bots","bots","about you","about me","profile","new bots","defaults","effort","limits","rules"]},
  {"id":"page:data","path":"设置 → 数据","words":["data","storage","attachments","cleanup","retention","import","export","backup","backups","restore","bring"]},
  {"id":"page:app","path":"设置 → 这个应用","words":["this app","version","help","about","logs","tour"]},
  {"id":"page:general","path":"设置 → 通用","words":["general","typing","send","enter","notifications","sounds","startup","login"]},
  {"id":"page:appearance","path":"设置 → 外观","words":["appearance","theme","skin","looks","dark mode","light mode","font","chat width","layout","threads","pins"]},
  {"id":"providers","path":"设置 → 大模型 → 订阅","words":["subscription","chatgpt","claude","antigravity","订阅","订阅登录","用量","models","model providers","providers","engines","anthropic","gemini","google gemini","sign in","hidden providers","unhide","登录","账号","额度","订阅用量","usage","plan"]},
  {"id":"cli-providers","path":"设置 → 大模型 → CLI","words":["cli","codex","kimi","qwen","命令行","terminal","claude code","install","终端","安装","千问","用量","usage"]},
  {"id":"api-providers","path":"设置 → 大模型 → API","words":["api","deepseek","qwen api","api keys","api key","密钥","千问","qwen","custom api","openai-compatible","base url","thinking","keys","key","自定义","接口","阿里云百炼","dashscope"]},
  {"id":"about-you","path":"设置 → 你和你的机器人 → 关于你","words":["name","my name","photo","avatar","picture","profile","profile picture","about me","rules","rules for every bot"]},
  {"id":"new-bots","path":"设置 → 你和你的机器人 → 新机器人","words":["defaults","effort","reasoning","preset","share as preset"]},
  {"id":"limits","path":"设置 → 你和你的机器人 → 限额","words":["group turns","timeout","tool time limit","parallel threads","concurrency","keep warm"]},
  {"id":"parallel","path":"设置 → 你和你的机器人 → 限额 → 平行对话","words":["parallel","threads","concurrency"]},
  {"id":"group-turns","path":"设置 → 你和你的机器人 → 限额 → 群聊轮次","words":["group","turns"]},
  {"id":"skills","path":"设置 → 你和你的机器人 → 技能","words":["skills","library"],"only":"已开启技能库"},
  {"id":"early","path":"设置 → 你和你的机器人 → 抢先体验功能","words":["experimental","early","preview","write their own skills"]},
  {"id":"all-bots","path":"设置 → 你和你的机器人","words":["all bots"]},
  {"id":"ai-apps","path":"设置 → 数据 → 导入内容 → 从你的 AI 应用导入","words":["import","bring","skills","claude code","codex","cursor","gemini","hermes","openclaw"]},
  {"id":"backup-import","path":"设置 → 数据 → 导入内容 → 导入备份","words":["restore","import","bring","backup","backups","bring back"]},
  {"id":"bring-in","path":"设置 → 数据 → 导入内容","words":["import","move from","bring","导入导出"]},
  {"id":"backup-export","path":"设置 → 数据 → 导出内容 → 导出完整备份","words":["backup","backups","export","full backup","download"]},
  {"id":"take-out","path":"设置 → 数据 → 导出内容","words":["export","backup","导入导出"]},
  {"id":"clear-data","path":"设置 → 数据 → 数据清空 → 清空全部数据","words":["clear","clear data","reset","erase","wipe","start over","清空","清空数据","数据清空","清除数据","重置","抹掉"]},
  {"id":"storage","path":"设置 → 数据 → 存储","words":["attachments","clear attachments","event log","cleanup","retention"]},
  {"id":"help","path":"设置 → 这个应用 → 帮助","words":["help center","logs","tour","welcome tour"]},
  {"id":"send-key","path":"设置 → 通用 → 发送消息的按键","words":["enter","return","shift+enter","new line","keyboard"]},
  {"id":"notifications","path":"设置 → 通用 → 通知","words":["notifications","notify","alerts","sounds","mute","silent","chime"]},
  {"id":"features","path":"设置 → 通用 → 功能","words":["features","turn off","turn on","hide"]},
  {"id":"skill-burger-switch","path":"设置 → 通用 → 功能 → 技能录制","words":["skill burger","skill burgers","burger","saved runs","workflows"]},
  {"id":"suggested-replies","path":"设置 → 通用 → 功能 → 团子追问","words":["建议回复","追问","suggestions","follow-up questions"]},
  {"id":"saved-steps","path":"设置 → 通用 → 功能 → 无需 AI 重复电脑操作","words":["repeat","saved steps","without ai"]},
  {"id":"keep-awake","path":"设置 → 通用 → 功能 → 让这台电脑保持唤醒","words":["sleep","overnight","scheduled","awake","keep awake","唤醒","保持唤醒"],"only":"桌面应用的本机页面"},
  {"id":"always-on","path":"设置 → 通用 → 功能 → 自启动","words":["always on","always-on","home server","spare computer","mac mini","mini","server at home","run all day","24/7","open at login","awake","自启动"],"only":"桌面应用的本机页面"},
  {"id":"startup","path":"设置 → 通用 → 启动","words":["open at login","startup","launch"],"only":"桌面应用"},
  {"id":"light-dark","path":"设置 → 外观 → 浅色或深色","words":["dark mode","night mode","light mode","dark","light","system"]},
  {"id":"theme","path":"设置 → 外观 → 主题","words":["skin","looks","themes"]},
  {"id":"bubbles","path":"设置 → 外观 → 用机器人的颜色显示我的消息","words":["message color","my messages","bubbles"]},
  {"id":"tool-calls","path":"设置 → 外观 → 聊天","words":["tool calls","this run","chat width","font","typeface"]},
  {"id":"layout","path":"设置 → 外观 → 布局","words":["window frame","title bar","threads","tools layout","pinned","circles","universal pins","pinned panels"]},
  {"id":"bot-settings","path":"助手详情（点击对话顶部的助手名称）","words":["机器人自己的设置","approvals","safety","routines","memory","bot's notifications"]},
  {"id":"shortcuts","path":"侧边栏底部的用户菜单 → 键盘快捷键","words":["键盘快捷键","keyboard shortcuts","hotkeys","cheat sheet"]},
  {"id":"sidebar","path":"侧边栏","words":["sidebar","order","pin","group","archive"]},
  {"id":"show-helper","path":"侧边栏的助手菜单","words":[]},
  {"id":"server-config","path":"自托管服务器配置","words":[]},
  {"id":"tianshu-backdrop","path":"多米的聊天背景（app_settings）","words":[]},
  {"id":"other-assistant-backdrop","path":"助手的聊天背景（app_settings）","words":[]},
] as const satisfies readonly SettingsPlace[];

export type SettingsPlaceId = (typeof SETTINGS_PLACES)[number]["id"];
