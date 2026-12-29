# Domi design rules

These are the rules for how Domi looks, reads and behaves. They cover
the desktop and web app in `src/`. Every UI change follows them, whoever
writes it: a maintainer, a first-time contributor or a coding agent.

They are rules, not suggestions. A reviewer can point at a section number and
ask for a change. If a rule stops you from doing the right thing, change the
rule in the same PR and say why in the description. Don't quietly break it.

## Domi 默认界面规范

**左侧菜单与窗口底色连成一体，右侧内容放在一张圆角卡片上。**
新页面沿用这套层次。默认使用暖白（SheetMate），也支持极夜暗色（Midnight）和用户主动选择的跟随系统。

| 桌面层级 | 暖白 | 极夜暗色 | 实现 |
|---|---|---|---|
| 窗口底色、左侧菜单 | 暖灰 `#f5f4f2` | `#0e0e0e` | `frame`、`panel` |
| 右侧工作区、首页各卡片 | 暖白 `#fdfdfc` | `#121212` | `workspace-card`，使用 `app` 背景 |
| 菜单选中项、页内分组 | 纯白 `#ffffff` | `#1f1f1f` | `FLOAT_SURFACE`、`CONTENT_CARD`，使用 `composer` 背景 |
| 主文字与图标 | 墨黑 `#0b0b0c` | `#f5f5f5` | `ink` |

表中颜色用于核对效果。实现时引用 [主题变量](src/styles.css)，让主题切换和窄屏适配自动生效。

- **左侧菜单**　桌面默认宽 280px，可调整，收起后为 56px 图标栏。侧栏透明，无竖分割线。主导航复用 [SidebarNavRow](src/components/SidebarNavRow.tsx)，行高 36px，左右内边距 12px，图文间距 10px。20px 图标槽放 16px 单色图标，文字 13.5px、行高 20px、字重 500，过长省略。悬停用 4.5% 的前景色，当前页用 `aria-current="page"` 和 `rounded-xl` 浮起底色。暖白用轻阴影，深色靠明度区分。
- **右侧单页**　宽度至少 768px 时，外壳自动给主区域和并列面板应用 16px 圆角、`--shadow-workspace-panel` 阴影和 8px 外间距。统一标题栏下方无需重复留白。窄屏使用抽屉导航，主页面铺满可用空间。
- **首页多卡**　主区域使用 `data-workspace-layout="cards"` 露出窗口底色，每张卡复用 [HOME_CARD](src/components/inbox/home-card.ts)。普通页面内需要分组时用 [CONTENT_CARD](src/components/elevated.ts)，组内靠间距或细分割线排版，避免层层套卡。
- **新工具页**　复用 [ToolPage、ToolPageToolbar、ToolPageActions](src/components/ToolPageShell.tsx)。页面名称用 `ToolPage` 的 `label` 提供给读屏软件，左上角不重复展示页名。保留分组标题、笔记名称和返回按钮。筛选用 `TOOL_PAGE_FILTER` 或 `Select`，操作用 `.ui-button`，弹窗用 `.ui-modal`。保留键盘焦点、触控尺寸和窗口按钮安全区。
- **界面文案只写重点**　标题和按钮已经说清用途时，省略重复的副标题、功能介绍和操作说明。需要补充时，只写影响判断或操作的新信息。
- **已有页面**　统一样式时保留原有布局、内容层次和操作位置。页面、空状态、详情与弹窗继承全局主题。只有主题预览可以局部设置 `data-skin`。功能页不强制 `color-scheme`，也不另写一套控件配色。
- **助手详情**　顶部居中显示可编辑的头像、名称和职务，下方依次是详情、资料库和电脑。详情先展示常用项，对话活动和其他设置放在详情底部的“更多设置”中。
- **助手行**　桌面端的助手对话统一用顶部标签页切换，左侧只列助手，不展开对话。每个会话标题都是独立的圆角悬浮卡片，未选中时底色和阴影较淡，打开右侧面板时样式保持一致。普通和悬停时都显示自定义页面入口和更多，不显示对话数量。选中助手或打开其自定义页面时，依次显示新建对话（圆形对话气泡）、自定义页面、更多。按钮尺寸和间距一致，更多始终靠右。没有自定义页面时省略该入口。
- **影视库**　左侧助手行只显示带播放符号的银幕图标，提示和无障碍名称使用“影视库”。右侧保留随选片切换的背景图，左上角显示标题，顶部居中依次放返回对话、添加和搜索三个图标按钮。保留横向海报架、放大的选中海报、下方片名与进度，以及详情封面。影视库和首页影视卡有剧照时用深色衬底与浅色文字，保留图像的明暗和色彩。沿用[原版渐变](src/components/assistant-workspaces/media/media-library.css)，宽屏顶部从 45% 渐隐至 30% 高度处完全透明，画面中右侧保持清晰。不要用整层主题底色覆盖剧照。无图或加载失败时回到当前主题的卡片底色。

验收时同时看两种主题、窄窗口和手机宽度，检查文字可读性、内容溢出和选中态。[第 15 节](#15-what-the-checks-enforce)列出自动检查。

## 1. Principles

1. **Calm by default.** The resting screen is quiet. Nothing blinks, counts
   or competes for attention unless the person needs to act. When in doubt,
   leave it out.
2. **One product.** A new screen looks like it was always there. Use the
   tokens, components and words that already exist. A one-off style is a bug.
3. **Name it, don't explain it.** A good label beats a paragraph. If a
   control needs a sentence of help text to be understood, rename or redesign
   it first.
4. **Plain words.** Say what a person knows, not what the code calls it:
   "AI", not "engine"; "cloud desktop", not "VM".
5. **Every state is designed.** Empty, loading, error, long text, narrow
   window, light and dark skins. Nobody ships only the happy path.
6. **Everyone can use it.** Keyboard, touch, screen readers, right-to-left
   languages and reduced motion are part of the design, not a follow-up.
7. **Borrow the feel, never the form.** Another product can inspire the
   finish. Don't copy its signature parts; build ours.

The first-run profile screen pairs a branded illustration with a short
form. Its artwork, hand-lettered greeting and local colour tokens stay
consistent across skins. Only the illustration may loop here. Keep it
still when reduced motion is enabled.

## 2. Where things go

The app has three places: the **sidebar** (bots and conversations), the
**chat**, and the **bot panel** (everything about one bot). Put new things
where they belong instead of adding new places.

- **No new header buttons.** The chat header shows the bot, its model and its
  screen. The composer shows the model under its field. Other controls go in
  the bot panel, a menu or the command palette.
  A button that exists only while the conversation has what it shows (its
  pinned message) is fine: it opens a menu and is gone when there is nothing
  to show. One exception: **New thread** (a plus, also ⌘T) sits at the end of the
  header because starting a thread is an everyday action people
  look for at the top. On desktop, the bot's threads appear as tabs in
  the header, with the plus at their end.
- **No count badges and no "needs you" summaries** above the sidebar list or
  in the header. A status mark on the row it belongs to is fine.
- **Settings for one bot live in its bot panel.** App-wide settings live in
  Settings. Don't add a second home for the same setting.
- **No new settings.** No new global settings, toggles or hidden flags. Make
  the behaviour automatic with a good default. An optional field on something
  the person sets up is fine. **Settings → General → Features** is the one
  exception. It lists plain on/off switches for whole features some people don't want
  (Skill Burger, suggested replies). A switch belongs here when turning
  it off hides the whole feature and preserves the person's work.
- **No new asks.** No new permission asks, approval cards, confirm dialogs,
  nags or waits that interrupt the person, and no default below Full access.
  A bot gets on with the work; a change that needs undoing gets **Undo**.
- **Bots set themselves up.** A new bot asks its questions in chat
  (`/setup`). Don't add form fields for things the bot can learn by asking.
- **Don't hide everyday features.** A thing most people use must be reachable
  in two clicks from the chat.

## 3. Colour

Every colour comes from a token in [`src/styles.css`](src/styles.css). Use
them through Tailwind (`bg-panel`, `text-ink-secondary`, `border-hairline`).

| Job | Tokens |
|---|---|
| Surfaces | `frame` (window), `panel` (sidebar), `app` (workspace), `composer` (selected navigation and inner cards), `card`, `raised` / `raised-hover`, `inset` (search field), `control`, `menu` / `menu-hover` / `menu-active` |
| Text | `ink` (primary), `ink-secondary` (supporting), `ink-tertiary` (timestamps, hints, placeholders) |
| Lines | `hairline` (borders, dividers), `edge` (where two panes meet) |
| Accent | `accent`, `accent-text` (accent-coloured text), `accent-ink` (text on an accent fill), `focus` (keyboard ring) |
| Status | `success`, `warning`, `danger`, each with an `-ink` for text on its fill |
| Bots | `identity-*`, one per bot colour |

Rules:

- **No raw colours.** No hex, `rgb()`, or Tailwind palette classes
  (`text-gray-500`, `bg-white`, `text-black`). A skin can't restyle them.
  The only exception is a third-party logo that needs its own plate.
- **Hover and pressed fills are ink at low opacity:** `hover:bg-ink/[0.06]`,
  `active:bg-ink/[0.08]`. They work on every skin.
- **Hierarchy comes from ink, not colour.** Use the three ink levels and
  size. Don't use grey hex values or extra opacity to make a fourth level.
- **Accent is rare.** Use it for links, focus and the selected state. In
  Midnight and SheetMate the primary button is a neutral ink pill, not an
  accent one. Give a view one primary action at most.
- **Status colours mean status.** Use `danger` for destructive actions and
  errors only, never as decoration.
- **Bot colours belong to bots.** Use `identity-*` only for things owned by
  one bot: its mark, its bubble, `.bot-button`.
- **A new token goes in every skin.** `src/lib/skins.test.ts` fails
  otherwise. Run `pnpm check:contrast`: text clears 4.5:1 on every surface it
  sits on.
- **Check both reference skins.** Test SheetMate (light) and Midnight (dark)
  on desktop and at phone width.

## 4. Type

SheetMate uses **Outfit** with normal tracking. Midnight uses **Geist** at
+0.012em. Inherit the skin's UI, chat and monospace fonts. Regular text uses
`font-normal` (400). Titles of 17px and up use `tracking-[-0.01em]`.

| Use | Size / line height | Weight | Ink |
|---|---|---|---|
| Page or dialog title | 20px, `tracking-[-0.01em]` | 600 | `ink` |
| Sheet, section or Settings page title | 17px | 600 | `ink` |
| Chat text, both modes | 14 / 24px | 400 | `ink` |
| Inline code | 0.93em of its text, on ink at 4% | 400 | `ink-secondary` |
| Menu item (`MENU_ITEM`) | 14 / 18px; the composer's menu 14 / 20px in 32px rows | 400 | `ink` |
| Body, rows, menu rows (`MENU_ROW`) | 13 / 18px | 400 | `ink` or `ink-secondary` |
| Names in lists (bots in the sidebar 14 / 20px) | 13 / 18px | 500 | `ink` |
| Sidebar group labels ("Bots", "Tools", a department) | 13 / 18px | 400 | `ink-secondary` |
| Sidebar navigation | 13.5 / 20px | 500 | `ink` |
| Pinned bot captions | 12 / 16px | 400 | `ink` |
| Speaker names in transcripts (people and bots) | 13px | 600 | bot colour, else `ink-secondary` |
| Meta, hints, menu group labels | 12 / 16px | 400 (menu group labels 500) | `ink-tertiary` |
| Timestamps | 12 / 16px | 500 | `ink-tertiary` or `ink-secondary` |
| Keycaps (`ShortcutHint`), tiny badges | 11px | 400 | `ink-secondary` or `ink-tertiary` |

Rules:

- **Buttons size their own labels.** `.ui-button` and its variants set the
  size and weight; don't add text classes to them.
- **Stick to the table.** No 16px or 18px body text. Nothing under 12px
  except keycaps and tiny badges.
- **Three weights:** 400 for text (`font-normal`), 500 for names, labels and
  timestamps, 600 for titles and for speaker names in transcripts. No 700.
- **Sentence case everywhere.** Titles, buttons, menu items and labels.
  No ALL CAPS labels and no Title Case.
- **One line for titles and rows.** Truncate with `truncate` and keep the
  full text reachable (a `title` or the opened view). Let body text wrap.
- **Numbers that change in place** (timers, counts, usage) use
  `tabular-nums` so they don't jitter.

## 5. Shape

Desktop radii follow the active skin. Use the class for each element so
phone layouts can adjust the values.

| Element | SheetMate / Midnight | Class |
|---|---|---|
| Buttons, pills, chips, avatars | full | the button and chip classes, `rounded-full` |
| Menu rows | 8 / 6px | `rounded-md` |
| Fields, controls | 10 / 8px | `rounded-lg` |
| Content cards, sidebar rows and pinned bots | 14 / 12px | `rounded-xl` |
| Menus | 16 / 14px | `menu-surface` |
| Dialogs | 20 / 14px | `.ui-modal` |
| Bubbles and transcript cards | 18px, with a 6px tail for joined bubbles | `rounded-4xl`, `joinedCorners` |
| Composer | 18px with the field above a footer row | set by the composer |
| Workspace panes and Home cards | 16px | `workspace-card` |

- **Home cards use the workspace panel surface.** The page shows the frame
  behind them. Each card carries the panel's fill, radius and shadow.
- **No in-between values** (`rounded-[10px]`, `rounded-[14px]`). Pick the step
  for the element's job.
- **A nested shape is smaller than its container.** A card (12) in a dialog
  (14) is right; a 12px card inside a 12px menu is not.

## 6. Space and layout

- **Use the 4px grid.** Tailwind's spacing scale. An arbitrary value like
  `py-[7px]` belongs in a shared recipe with a reason, not in a one-off.
- **One inset per surface.** Everything in a panel, menu or card starts at the
  same left edge and ends at the same right edge. Leading icons sit in a fixed
  gutter (`MENU_GUTTER`, 16px) so labels line up whether or not a row has an
  icon.
- **Labels line up with their heading.** Put shortcut letters, counts and
  chevrons at the end of a row, not before the label.
- **Control heights: 24, 28, 32 or 36px.** Menu rows are 30px (32px in the
  composer's menu). The chat header's controls and the sidebar's top buttons
  are 36px; beside the thread tabs band both are 32px, on the same centre
  line. On touch screens, targets grow to 40–44px with the `touch:`
  variant.
- **Sidebar navigation** uses `SidebarNavRow` and `NavigationIcon`. Keep the
  36px row, 12px horizontal inset and 10px gap. Use the shared hover and
  selected states in expanded and rail layouts.
- **A room is a feed of its threads** (no switch; a home older than 0.1.181,
  which lacks the feed's routes, keeps the single transcript). Each row is a
  thread's first line, its reply count, who replied and when; a row, a room
  thread opened from anywhere, and an Inbox line open their thread in a panel
  beside the chat (`ForkPanel`), never by moving the room's current thread,
  which is everyone's. The feed's composer starts a new thread; the room's
  "+" in the sidebar brings the room up with the cursor in that composer. A row carries
  the sidebar thread row's menu behind a quiet More (hover, focus and touch),
  a pin mark when pinned, and its unread or waiting dot; the thread beside the
  feed has the same menu in its header, with its export. Archived threads come
  back under "Show archived threads" at the top of the feed. A closed thread (its
  work done; Close in the menu, or its bot closes it) folds with its closed
  neighbours into one quiet "4 closed threads" row that opens in place, ten at a
  time; one with news stays a row, and a new line opens it again. The header is plain
  words, so the feed is masked under it. Below 768px the room is today's single
  transcript.
- **The sidebar stays open beside a side panel** while the chat keeps 440px:
  from 1040px with a 320px panel (a room, Simple's inbox, Notifications), from
  1280px with a wider one. Narrower, it folds to its avatars.
- **The bot panel never moves the sidebar.** Opening or closing it leaves
  the sidebar's width and its pinned bots exactly as they were. The chat makes
  the room; under 920px, where the chat would get less than 320px, the panel
  floats over the chat's edge instead.
- **Simple's chat header floats over the transcript** (see [section 8](#8-surfaces-and-depth)):
  the first message rests just below it at the top of the history, and only its
  controls take clicks.
- **The chat header's model pill folds to its AI's mark** while a side panel
  narrows the chat, in a round button the size of the header's others; its
  label still names the model.
- **Group with space before you group with lines.** Add a divider only between
  groups that space alone can't separate. Never a divider under a heading.
- **No cards inside cards.** If a card needs sections, use spacing and a group
  label.
- **Use logical properties.** Write `ms-`, `me-`, `ps-`, `pe-`, `start-` and
  `end-`, never `ml-` or `left-`, so right-to-left layouts mirror. Directional
  icons flip with `rtl:-scale-x-100`.
- **Design for 1440×900 and check it narrow.** Nothing may clip or overlap at
  the smallest window the app allows.

## 7. Icons

- Use `lucide-react` for functional icons. Keep the 24-unit view box, rounded
  caps and joins, and the shared `--icon-stroke` of 2.4 (1.6px at 16px).
  Use black outlines and solid white interiors in SheetMate. Reverse the
  two colours in Midnight. Preserve internal strokes where shapes overlap
  and keep open strokes such as chevrons unfilled. Status indicators and
  solid buttons inherit the control colour. Controls own disabled opacity.
- Use `NavigationIcon` for shared actions. Back and forward use paired
  chevrons, the creation menu uses a circled plus, and new conversations in
  assistant rows use a round speech bubble. My Notes uses a feather,
  individual notes use a folded sticky note, and automations use connected nodes.
  Each settings page declares one icon in `SETTINGS_PAGES` for both the
  navigation list and search results. Custom API providers use a plug.
- Preserve the two title-bar panel controls (`SidebarModeIcon` and
  `SidePanelIcon`), including their inset panels and open/closed strokes.
  Brand marks, avatars, illustrations and charts keep their own artwork.
- Use 16px in menus, rows and toolbars, and in every 36px or 28px button,
  14px next to 12–13px text and 12px for disclosure chevrons.
- Omit `strokeWidth` on Lucide controls. Only a glyph on a filled control
  or a deliberately heavy check or badge may specify its own weight.
- **Icons are bare.** Don't put them in tinted squares or circles. A bot's
  avatar is the only mark that gets a plate.
- **Decorative icons get `aria-hidden="true"`.** An icon-only button needs an
  `aria-label`, and a `title` when its meaning isn't obvious.
- **One icon, one meaning.** If an icon already means something in the app,
  don't reuse it for something else.

## 8. Surfaces and depth

- **Workspace panes and Home cards** use `workspace-card`. A regular desktop
  `main` gets this surface from the app shell. The Home grid assigns it to
  each card and leaves the parent transparent.
- **Selected navigation and inner groups** use `FLOAT_SURFACE`. Use
  `CONTENT_CARD` for a rounded group in a tool or Settings. Let the theme
  provide the fill and shadow. Keep keyboard focus visible.
- **Menus and popovers** use `menu-surface` and `popover-surface`. The chat
  header and composer use `ELEVATED_FLOAT` and `ELEVATED_COMPOSER`.
  SheetMate hides the composer's resting ring until hover or focus.
- **Simple's chat header has no band.** The transcript runs up to the
  window's top edge under the floating pill and buttons and fades in, in even
  steps, over the header's 60px (a mask on the scroller, so any skin's ground
  shows through). A solid band cut messages off at the header; the floating
  controls already carry their own lift. Advanced keeps its band.
- **Dividers** use the 1px `hairline` token. Give shared surfaces room to show
  their own edges. Bot replies use `BOT_BUBBLE_FINISH` on light grounds.
- **Rich content in a reply stays in the bubble.** Tables, code and quotes are
  drawn alike: no fill of their own, a 1px hairline and a faint tint. One
  reply is one bubble.
- **Scrims** (`ui-scrim`) dim the app behind a modal dialog; nothing else
  dims the app.

## 9. Components

Reuse what exists. If something is missing, add it once to the shared module
and use it everywhere, rather than styling a one-off.

| You need | Use |
|---|---|
| Sidebar navigation | `SidebarNavRow`, `NavigationIcon` |
| Tool workspace | `ToolPage`, `ToolPageHeader`, `ToolPageActions` from `ToolPageShell.tsx` |
| Content group | `CONTENT_CARD` from `elevated.ts` |
| Class merging | `cn()` from `src/lib/cn.ts` |
| A button | `.ui-button` with `-sm` / `-md` / `-lg`, `-pill`, `-primary`, or `.ui-icon-button` |
| A chip or pill | `.ui-chip` (static), `.ui-pill` (clickable) |
| A menu | `MENU_SHEET`, `MENU_ROW`, `MENU_LABEL`, `MENU_SEPARATOR`, `MENU_META` and the rest of `src/components/menu-recipe.ts`; `SidebarPopoverMenu` for anchored menus; `useMenuMotion` |
| A dropdown | `Select` from `src/components/Select.tsx`; never a native `<select>` |
| A dialog | `.ui-modal`; `useModalDialog` for the focus trap, Escape and returning focus |
| A confirmation | Don't add one (see [section 2](#2-where-things-go)). Existing ones use `ConfirmDialog` |
| Closing on Escape or outside click | `usePopoverDismiss` |
| A switch | `Switch` from `src/components/SettingsPrimitives.tsx` |
| Settings rows | `SettingsGroup`, `SettingRow`, `SettingsDisclosureRow` |
| Bot panel rows | `src/components/bot-panel/rows.tsx` (`NavRow`, `SwitchRow`, `Segmented`, `ItemRow` and more) |
| A keyboard shortcut hint | `ShortcutHint` |
| Copy to clipboard | `copyText` from `src/lib/copy-text.ts` |

## 10. Motion

Motion explains a change. It never decorates.

- **Use the tokens:** `animate-pop-in` / `pop-out` (menus, 200ms),
  `animate-panel-in` (240ms), `animate-msg-in` (180ms), `animate-fade-in`.
  Movement eases with `cubic-bezier(0.22, 1, 0.36, 1)`; fades use `ease-out`.
- **Panes keep their width while they move.** A side panel slides in and out
  over the window's edge at its full width (`animate-panel-beside-in`, 240ms)
  while the room it takes grows or shrinks, so the chat glides and nothing in
  the panel rewraps. Words leaving a control fade, drift a few pixels and soften
  rather than being cut off; they never wrap mid-way.
- **300ms ceiling.** Only first-run onboarding and a streaming reply's blocks
  fading in (600ms, `ease-out`, once per block) may run longer.
- **Nothing scales in from zero.** Things grow from about 96% and fade.
- **Hover and press transitions are 120ms** on colour and opacity only. Don't
  animate layout. One exception: buttons (`.ui-button`, `.ui-icon-button`)
  and the sidebar's bot rows and pinned bots shrink to 98% while pressed, over
  50ms, and not at all with reduced motion. The stylesheet does this; don't
  add your own press scale.
- **No loops** except a live status that is really live (a bot working).
  Never animate something just to draw the eye.
- **Mascots hold still at rest.** A mascot moves while its bot is doing
  something, for a beat that explains a change, and under the pointer (its
  eyes follow, it blinks). Every change blends in over about 300ms, and it
  settles and stops when the reason ends.
- **Respect reduced motion.** Pair every transition with
  `motion-reduce:transition-none` and every animation with
  `motion-reduce:animate-none`, or gate it in CSS on
  `prefers-reduced-motion` and `[data-reduced-motion="true"]`.

## 11. Words

The words are part of the design. Write the way a calm, competent colleague
talks.

- **Sentence case, short sentences, no exclamation marks.** No marketing
  excitement inside the app.
- **Buttons say what they do:** "Save", "Connect Gmail", "Delete bot". Not
  "OK", "Submit" or "Yes".
- **Errors say what happened and what to do next:** "Couldn't reach Gmail.
  Check that you're online and try again." Never blame the person, never show
  a raw error code without a sentence before it.
- **Name controls exactly as they're labelled.** If copy says "open
  Automations", the button reads "Automations" (a test checks this).
- **Use the product's words.** "MausBot Cloud" or "the Cloud", "cloud
  desktop", "This computer", "AI", "Organization". The vocabulary tests list
  the retired ones and the internal words to avoid.
- **Show values, not explanations.** "Theme · Midnight" beats a sentence about
  themes. "Your name · Not set yet" beats an empty field with grey text.
- **Empty states are one line and one action.** Say what goes here and how
  to add the first one. No paragraphs, no illustrations made for the occasion.
- **Never promise.** No "coming soon" and no teasers for unbuilt features.
- **Use "…" (one character)** for work in progress ("Saving…") and for a
  command that asks for more before acting ("Rename…").
- **Every interface string goes through `t("…")`** with its Simplified Chinese
  copy in `src/locales/zh.json`. This is the only application catalog.
  Placeholders are never labels: a field has a visible label or a clear
  `aria-label`.

## 12. States

Before a UI change is done, it handles each of these:

- **Default, hover, focus-visible, pressed, disabled.** The shared classes
  dim disabled controls themselves; a custom row uses `disabled:opacity-50`
  and drops its hover fill. Say why it's disabled when the reason isn't
  obvious.
- **Loading.** Keep the layout steady; reserve the space. A spinner only if it
  takes over 300ms. No skeletons for things that load in under a second.
- **Empty.** See [section 11](#11-words).
- **Error.** Inline, next to what failed, with a way to retry.
- **Long and odd content.** A 60-character name, a 2,000-row table, an emoji,
  Arabic or Hebrew text, no avatar.
- **Narrow window, touch screen, light and dark skins.**

## 13. Settings and tools

- The app has one interface. Settings search and sidebar navigation expose the
  same controls, subject to device capabilities and permissions.
- General contains typing, notifications, feature switches and startup. Appearance contains
  the theme, typography, chat width and layout.
- The composer puts the model and effort picker below the message field
  beside the add menu.

## 14. Accessibility

- **Never remove the focus ring without a replacement.** The global
  `:focus-visible` ring uses `--color-focus`. Menu rows show focus as their
  hover fill; text fields colour their border.
- **Everything works from the keyboard.** Menus move with the arrows, Home and
  End, type-ahead, Enter and Escape (`src/components/model-menu-keys.ts`,
  `src/lib/menu-keys.ts`). Tab never lands on something hidden.
- **Hover-only controls also show on touch and on keyboard focus.** Pair
  `group-hover:opacity-100` with a `touch:` rule and a `focus-visible` or
  `focus-within` rule. A test enforces this.
- **Disclosures** use a button with `aria-expanded` and `aria-controls`, and
  hide their content with the `hidden` attribute.
- **Dialogs trap focus and give it back** (`useModalDialog`, or
  `ConfirmDialog`, which does it itself). A destructive
  confirmation focuses Cancel, so a stray Enter never deletes anything.
- **Use the right role:** `role="switch"` with `aria-checked` for switches,
  `aria-pressed` for segmented buttons, `aria-live="polite"` or
  `role="status"` for messages that appear on their own.
- **Contrast:** text 4.5:1, focus rings and control edges 3:1, on every skin.
- **Chat text and inputs use `dir="auto"`** so mixed-direction text reads
  correctly.

## 15. What the checks enforce

| Check | Rule |
|---|---|
| `pnpm check:contrast` | Every skin's text clears 4.5:1 on its surfaces |
| `src/lib/workspace-surfaces.test.ts` | Shared workspace surfaces and inherited page themes |
| `src/lib/skins.test.ts` | Every skin defines every token |
| `src/lib/control-scale.test.ts` | Button heights 32 / 28 / 24px, on skin tokens |
| `src/components/Select.guard.test.ts` | No native `<select>` |
| `src/components/touch-actions.test.ts` | Hover reveals have touch and focus versions |
| `src/components/chat-dir-auto.test.ts` | Chat inputs use `dir="auto"` |
| `src/lib/copy-text.guard.test.ts` | Clipboard writes go through `copyText` |
| `src/locales/vocabulary.test.ts`, `everyday-words.test.ts`, `words.test.ts`, `welcome-words.test.ts` | Product words, no internal words, no retired names, no em dashes in the welcome |
| `pnpm i18n:check` | Locale structure, placeholders, stale translations |
| `scripts/testing/file-size-ratchet.test.ts` | No file grows past its line limit |

## 16. Before you open a UI pull request

- [ ] It follows sections 1–14, or the PR changes this file and says why.
- [ ] Only tokens, the radius scale, the type table and existing components.
- [ ] Checked in **Midnight and SheetMate**, at 1440×900 and at a narrow width.
- [ ] Every state in [section 12](#12-states) handled.
- [ ] Works with the keyboard alone; focus is visible throughout.
- [ ] New strings go through `t()`; `pnpm i18n:check` passes.
- [ ] Before/after screenshots in the PR for both skins; a short video for
      anything that moves.
- [ ] Screenshots use test data, never real accounts, names or messages.
