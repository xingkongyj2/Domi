import { ChevronUp } from "lucide-react";
import { useState } from "react";
import { t } from "@/lib/i18n";
import type { Bot } from "@/state/store";
import { BotAvatar } from "./Avatar";
import { PlushFriend } from "./onboarding/FirstMeetScene";
import "./conversation-scene.css";

type SceneProps =
  | { scene: "horizon" | "contours"; bot: Bot; onOpen: () => void }
  | { scene: "group"; members: Bot[]; onMention: (member: Bot) => void };

const VISIBLE_MEMBERS = 4;

export function ConversationScene(props: SceneProps) {
  const [expanded, setExpanded] = useState(false);
  const group = props.scene === "group";
  const bots = group ? props.members : [props.bot];
  const more = bots.length - VISIBLE_MEMBERS;
  const visible = expanded ? bots : bots.slice(0, VISIBLE_MEMBERS);
  return (
    <div className="conversation-cast"
      data-group-member-roster={group ? "" : undefined}
      data-home-wallpaper={group ? undefined : props.scene}
      data-home-backdrop={group ? undefined : props.scene}
      data-expanded={expanded && more > 0 ? "" : undefined}>
      {visible.map((bot) => {
        const label = t(group ? "groupEmpty.mentionTitle" : "chat.openProfileAria", { name: bot.name });
        return (
          <button type="button" key={bot.id} data-scene-bot={bot.id}
            data-group-member-card={group ? bot.id : undefined}
            onClick={() => group ? props.onMention(bot) : props.onOpen()}
            title={[label, bot.title, bot.description].filter(Boolean).join(" · ")} aria-label={label}
            className="conversation-pal relative shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-focus">
            <BotAvatar bot={bot} size={80} sceneFur animated={false} trackPointer={false} />
            {props.scene === "horizon" && <span className="conversation-star" aria-hidden="true">
              <PlushFriend name="star" />
            </span>}
          </button>
        );
      })}
      {more > 0 && <button type="button" aria-expanded={expanded}
        aria-label={expanded ? t("chat.showLess") : t("groupEmpty.memberCount", { count: bots.length })}
        onClick={() => setExpanded(!expanded)}
        className="mb-2 flex size-9 shrink-0 items-center justify-center rounded-full bg-ink/[0.04] text-[13px] font-medium text-ink-secondary hover:text-ink focus-visible:outline-2 focus-visible:outline-focus touch:size-11">
        {expanded ? <ChevronUp size={16} aria-hidden="true" /> : `+${more}`}
      </button>}
    </div>
  );
}
