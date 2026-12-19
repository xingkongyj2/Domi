import egoInstructions from "../../skills/ego-browser/SKILL.md?raw";
import type { LocaleKey } from "@/locales";

export type SkillMarketCategory = "all" | "life" | "writing" | "research" | "productivity";

export interface MarketSkill {
  /** Kebab-case skill slug matching SKILL.md frontmatter `name`. */
  slug: string;
  category: Exclude<SkillMarketCategory, "all">;
  nameKey: LocaleKey;
  summaryKey: LocaleKey;
  author: string;
  version: string;
  tagKeys: readonly LocaleKey[];
  /** Complete SKILL.md document installed when the user adds this skill. */
  skillMd: string;
}

export const SKILL_MARKET_CATEGORIES: readonly { id: SkillMarketCategory; labelKey: LocaleKey }[] = [
  { id: "all", labelKey: "skillMarket.category.all" },
  { id: "life", labelKey: "skillMarket.category.life" },
  { id: "writing", labelKey: "skillMarket.category.writing" },
  { id: "research", labelKey: "skillMarket.category.research" },
  { id: "productivity", labelKey: "skillMarket.category.productivity" },
];

export const EGO_BROWSER_SKILL: MarketSkill = {
  slug: "ego-browser",
  category: "productivity",
  nameKey: "skillMarket.ego.name",
  summaryKey: "skillMarket.ego.summary",
  author: "Domi",
  version: "1.0.0",
  tagKeys: ["skillMarket.ego.browser", "skillMarket.ego.automation"],
  skillMd: egoInstructions,
};

export const MARKET_SKILLS: readonly MarketSkill[] = [
  {
    slug: "weekly-meal-planner",
    category: "life",
    nameKey: "skillMarket.items.mealPlanner.name",
    summaryKey: "skillMarket.items.mealPlanner.summary",
    author: "Domi",
    version: "1.0.0",
    tagKeys: ["skillMarket.tag.life", "skillMarket.tag.menu"],
    skillMd: `---
name: weekly-meal-planner
description: Generate balanced weekly menus and categorized grocery lists based on household preferences and pantry items.
tags:
  - life
  - meal
---

# Weekly Meal Planner

When the user asks for meal ideas, a weekly menu, or a grocery list:

1. Clarify servings, dietary restrictions, and cooking time budget only when missing.
2. Group meals by day (Breakfast / Lunch / Dinner) and avoid repeating main proteins on consecutive days.
3. Append a compact shopping list grouped by Produce, Protein, Pantry, and Dairy.
`,
  },
  {
    slug: "meeting-notes-distiller",
    category: "productivity",
    nameKey: "skillMarket.items.meetingNotes.name",
    summaryKey: "skillMarket.items.meetingNotes.summary",
    author: "Domi",
    version: "1.0.0",
    tagKeys: ["skillMarket.tag.office", "skillMarket.tag.summary"],
    skillMd: `---
name: meeting-notes-distiller
description: Turn raw meeting transcripts or voice notes into structured decisions, action items, and open questions.
tags:
  - productivity
  - notes
---

# Meeting Notes Distiller

Convert raw notes into three clean sections:

- **Decisions**: Confirmed outcomes with brief context.
- **Action items**: Owner, task, and due date in a concise bullet list.
- **Open questions**: Unresolved topics that need follow-up.
`,
  },
  {
    slug: "resource-query-refiner",
    category: "research",
    nameKey: "skillMarket.items.resourceQuery.name",
    summaryKey: "skillMarket.items.resourceQuery.summary",
    author: "Domi",
    version: "1.0.0",
    tagKeys: ["skillMarket.tag.search", "skillMarket.tag.resources"],
    skillMd: `---
name: resource-query-refiner
description: Structure resource searches for media, cloud drives, and reference materials with clean filtering criteria.
tags:
  - research
  - search
---

# Resource Query Refiner

When helping locate movies, courses, documents, or cloud drive files:

1. Normalize titles, aliases, release years, and format requirements.
2. Present results in a scannable table with title, format/quality, update time, and verification status.
3. Highlight missing details so the user can narrow down in one reply.
`,
  },
  {
    slug: "slide-outline-architect",
    category: "writing",
    nameKey: "skillMarket.items.slideOutline.name",
    summaryKey: "skillMarket.items.slideOutline.summary",
    author: "Domi",
    version: "1.0.0",
    tagKeys: ["skillMarket.tag.ppt", "skillMarket.tag.writing"],
    skillMd: `---
name: slide-outline-architect
description: Draft clear presentation outlines with one takeaway per slide, suggested visuals, and speaker cues.
tags:
  - writing
  - slides
---

# Slide Outline Architect

Build a slide-by-slide outline following the pyramid principle:

- Each slide has one headline takeaway (<= 18 words).
- Include 3 concise supporting bullets and one suggested visual (chart, table, or diagram).
- End with a crisp summary and next-step slide.
`,
  },
  {
    slug: "habit-weekly-review",
    category: "life",
    nameKey: "skillMarket.items.habitReview.name",
    summaryKey: "skillMarket.items.habitReview.summary",
    author: "Domi",
    version: "1.0.0",
    tagKeys: ["skillMarket.tag.habit", "skillMarket.tag.review"],
    skillMd: `---
name: habit-weekly-review
description: Summarize weekly habit check-ins, spot friction patterns, and suggest small realistic adjustments.
tags:
  - life
  - habit
---

# Habit Weekly Review

Review the user's check-in log with an encouraging, calm tone:

1. Show completion rate and current streak per habit.
2. Identify the single biggest bottleneck day or trigger.
3. Propose one tiny adjustment for next week instead of a full overhaul.
`,
  },
  {
    slug: "polish-chinese-copy",
    category: "writing",
    nameKey: "skillMarket.items.copyPolish.name",
    summaryKey: "skillMarket.items.copyPolish.summary",
    author: "Domi",
    version: "1.0.0",
    tagKeys: ["skillMarket.tag.writing", "skillMarket.tag.editing"],
    skillMd: `---
name: polish-chinese-copy
description: Tighten Chinese prose, emails, and announcements so they read natural, crisp, and free of filler.
tags:
  - writing
  - chinese
---

# Polish Chinese Copy

Rewrite drafts to remove redundancy and stiff phrasing while preserving the author's intent:

1. Deliver the polished version first.
2. Optionally offer a shorter version for chat or mobile reading.
3. Keep formatting clean and avoid unnecessary buzzwords.
`,
  },
];
