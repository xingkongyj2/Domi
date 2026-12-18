// Written by scripts/gen-settings-places.ts from Settings' own index and the English catalog; edit those, then run it.

/** A real place in Settings, as the person reads it in English. `advanced`: only Advanced mode shows it; `simplePath`:
 * where Simple mode shows it instead. `only`: the one kind of place or app it shows on. `note`: what it is and the state
 * it depends on, said with the path. */
export interface SettingsPlace {
  id: string;
  path: string;
  words: string[];
  advanced?: true;
  simplePath?: string;
  only?: string;
  note?: string;
}

export const SETTINGS_HOW_TO_OPEN = "Settings opens from the menu under the person's name at the bottom of the sidebar (or Cmd+, on a Mac, Ctrl+, elsewhere). Its first entry is named after the place (This computer, or the server's name).";

export const SETTINGS_PLACES = [
  {"id":"page:overview","path":"Settings → (the place's own name, at the top)","words":["overview","place","status","version","domain","address","sidebar"]},
  {"id":"page:ai","path":"Settings → Models","words":["ai","大模型","llm","subscription","api","models","model providers","providers","api keys","keys","key","claude","anthropic","kimi","codex","qwen","gemini","google gemini","deepseek","usage","plan"]},
  {"id":"page:assistants","path":"Settings → Assistant market","words":["assistant","assistants","market","store","助手","助手市场","内置助手","影视","网盘","菜单","打卡","ppt","文档"]},
  {"id":"page:skillMarket","path":"Settings → Skill market","words":["skill","skills","skill market","import skill","技能","技能市场","导入技能","github","skills.sh"]},
  {"id":"page:bots","path":"Settings → You and your bots","words":["all bots","bots","about you","about me","profile","new bots","defaults","effort","limits","rules"],"advanced":true},
  {"id":"page:desktops","path":"Settings → Desktops & browser","words":["bot desktops","computer","desktop","desktops","browser","built-in browser","external browser","外部浏览器","控制模式","chrome","edge","cdp","proxy","socks5"],"advanced":true},
  {"id":"page:transfer","path":"Settings → Import & export","words":["import","export","backup","backups","restore","bring"]},
  {"id":"page:data","path":"Settings → Data","words":["data","storage","attachments","cleanup","retention"],"advanced":true},
  {"id":"page:features","path":"Settings → Features","words":["features","turn off","turn on","hide","skill burger","skill burgers","tabs","thread tabs","awake","keep awake","sleep","唤醒","保持唤醒"]},
  {"id":"page:app","path":"Settings → This app","words":["this app","version","help","about","logs","tour"]},
  {"id":"page:general","path":"Settings → General","words":["general","language","typing","send","enter","notifications","sounds","startup","login"],"advanced":true},
  {"id":"page:appearance","path":"Settings → Appearance","words":["appearance","theme","skin","looks","dark mode","light mode","font","chat width","layout","threads","pins"]},
  {"id":"keep-awake","path":"Settings → Features → Keep this computer awake","words":["sleep","overnight","scheduled","awake","keep awake","唤醒","保持唤醒"],"only":"the desktop app, on this computer's own page"},
  {"id":"always-on","path":"Settings → Features → Auto start","words":["always on","always-on","home server","spare computer","mac mini","mini","server at home","run all day","24/7","open at login","awake","自启动"],"only":"the desktop app, on this computer's own page"},
  {"id":"domain","path":"Settings → (the place's own name, at the top) → Address","words":["domain","dns","https","custom domain"],"advanced":true,"only":"a server's own page"},
  {"id":"tianshu-backdrop","path":"Settings → (the place's own name, at the top) → In the sidebar → Tianshu background animation","words":["tianshu background","background animation","backdrop","wallpaper","天枢背景","背景动画"]},
  {"id":"other-assistant-backdrop","path":"Settings → (the place's own name, at the top) → In the sidebar → Other assistants background animation","words":["assistant background","other assistants background","background animation","backdrop","wallpaper","助手背景","背景动画"]},
  {"id":"show-helper","path":"Settings → (the place's own name, at the top) → In the sidebar → Show the helper in the sidebar","words":["helper","starter","default bot"]},
  {"id":"providers","path":"Settings → Models → Providers","words":["subscription","model providers","models","engines","claude","anthropic","kimi","codex","qwen","gemini","google gemini","sign in","hidden providers","unhide"]},
  {"id":"api-providers","path":"Settings → Models → API","words":["api","deepseek","qwen api","api keys","api key","qwen","custom api","openai-compatible","base url","thinking","keys","key"]},
  {"id":"keys","path":"Settings → Models → Helpers and pictures","words":["keys","key","images","jev","aliyun","dashscope","百炼","阿里云","万相","小助手","图片","判断","other services"]},
  {"id":"backup-model","path":"Settings → Models → Backup model → Automatic recovery","words":["backup model","fallback","recovery"],"advanced":true},
  {"id":"routing","path":"Settings → Models → Routing and extraction","words":["decision and extraction","decision","extraction","routing","who answers","jev","typesafe","custom"],"advanced":true},
  {"id":"images","path":"Settings → Models → Images","words":["image generation","images","generate","picture"],"advanced":true},
  {"id":"about-you","path":"Settings → You and your bots → About you","words":["name","my name","photo","avatar","picture","profile","profile picture","about me","rules","rules for every bot"],"advanced":true},
  {"id":"new-bots","path":"Settings → You and your bots → New bots","words":["defaults","effort","reasoning","preset","share as preset"],"advanced":true},
  {"id":"limits","path":"Settings → You and your bots → Limits","words":["group turns","timeout","tool time limit","parallel threads","concurrency","keep warm"],"advanced":true},
  {"id":"parallel","path":"Settings → You and your bots → Limits → Parallel threads","words":["parallel","threads","concurrency"],"advanced":true},
  {"id":"group-turns","path":"Settings → You and your bots → Limits → Group turns","words":["group","turns"],"advanced":true},
  {"id":"skills","path":"Settings → You and your bots → Skills","words":["skills","library"],"advanced":true,"only":"a place with the skills library on"},
  {"id":"early","path":"Settings → You and your bots → Early features","words":["experimental","early","preview","write their own skills"],"advanced":true},
  {"id":"all-bots","path":"Settings → You and your bots","words":["all bots"],"advanced":true},
  {"id":"browser","path":"Settings → Desktops & browser → Built-in browser","words":["browser","profiles","browser profiles","open sites","new browser","external browser","control mode","外部浏览器","内置浏览器","控制模式","chrome","cdp"],"advanced":true},
  {"id":"saved-steps","path":"Settings → Desktops & browser → Repeat computer tasks without AI","words":["repeat","saved steps","without ai"],"advanced":true},
  {"id":"ai-apps","path":"Settings → Import & export → Bring things in → From your AI apps","words":["import","bring","skills","claude code","codex","cursor","gemini","hermes","openclaw"]},
  {"id":"backup-import","path":"Settings → Import & export → Bring things in → Import backup","words":["restore","import","bring","backup","backups","bring back"]},
  {"id":"bring-in","path":"Settings → Import & export → Bring things in","words":["import","move from","bring"]},
  {"id":"backup-export","path":"Settings → Import & export → Take things out → Export full backup","words":["backup","backups","export","full backup","download"]},
  {"id":"take-out","path":"Settings → Import & export → Take things out","words":["export","backup"]},
  {"id":"clear-data","path":"Settings → Import & export → Clear data → Clear all data","words":["clear","clear data","reset","erase","wipe","start over","清空","清空数据","数据清空","清除数据","重置","抹掉"]},
  {"id":"storage","path":"Settings → Data → Storage","words":["attachments","clear attachments","event log","cleanup","retention"],"advanced":true},
  {"id":"help","path":"Settings → This app → Help","words":["help center","logs","tour","welcome tour"]},
  {"id":"language","path":"Settings → General → Language","words":["language","translate"],"advanced":true,"simplePath":"Settings → This app → Language"},
  {"id":"send-key","path":"Settings → General → Send messages with","words":["enter","return","shift+enter","new line","keyboard"],"advanced":true},
  {"id":"notifications","path":"Settings → General → Notifications","words":["notifications","notify","alerts","sounds","mute","silent","chime","feed"],"advanced":true,"simplePath":"Settings → This app → Notifications"},
  {"id":"startup","path":"Settings → General → Startup","words":["open at login","startup","launch"],"advanced":true,"only":"the desktop app"},
  {"id":"light-dark","path":"Settings → Appearance → Light or dark","words":["dark mode","night mode","light mode","dark","light","system"]},
  {"id":"theme","path":"Settings → Appearance → Theme","words":["skin","looks","themes"]},
  {"id":"bubbles","path":"Settings → Appearance → Use the bot's color for my messages","words":["message color","my messages","bubbles"]},
  {"id":"tool-calls","path":"Settings → Appearance → Chat","words":["tool calls","this run","chat width","font","typeface"]},
  {"id":"layout","path":"Settings → Appearance → Layout","words":["window frame","title bar","threads","tools layout","pinned","circles","universal pins","pinned panels"],"advanced":true},
  {"id":"skill-burger-switch","path":"Settings → Features → Skill Burger","words":["skill burger","skill burgers","burger","saved runs","workflows"]},
  {"id":"thread-tabs","path":"Settings → Features → Thread tabs","words":["tabs","threads"]},
  {"id":"suggested-replies","path":"Settings → Features → Suggested replies","words":["suggestions","autocomplete","next reply","tab"]},
  {"id":"bot-settings","path":"a bot's own Settings (click the bot's name at the top of its chat)","words":["a bot's own settings","approvals","safety","routines","memory","bot's notifications"]},
  {"id":"shortcuts","path":"the keyboard shortcut list (the menu under the person's name → Keyboard shortcuts)","words":["keyboard shortcuts","hotkeys","cheat sheet"]},
  {"id":"advanced-mode","path":"Settings → Advanced mode (the switch at the bottom of the list of pages)","words":["advanced","simple","advanced mode","simple mode","more settings"]},
  {"id":"sidebar","path":"the sidebar","words":["sidebar","order","pin","group","archive"]},
] as const satisfies readonly SettingsPlace[];

export type SettingsPlaceId = (typeof SETTINGS_PLACES)[number]["id"];
