import { ChevronUp, Plus, Settings2, Users } from "lucide-react";
import { useState, type ReactNode } from "react";
import { groupResponseHint } from "@/lib/group-routing";
import { t } from "@/lib/i18n";
import type { Bot, Group } from "@/state/store";
import { BotAvatar } from "./Avatar";
import { ConversationScene, GreetingRays } from "./ConversationScene";

const VISIBLE_MEMBERS = 4;

function MemberRoster({ members, onMention }: { members: Bot[]; onMention: (bot: Bot) => void }) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? members : members.slice(0, VISIBLE_MEMBERS);
  const more = members.length - VISIBLE_MEMBERS;
  return (
    <div data-group-member-roster="" className="mb-3 flex max-w-full flex-wrap items-center justify-center gap-1">
      {visible.map((member) => {
        const mention = t("groupEmpty.mentionTitle", { name: member.name });
        const detail = [mention, member.title, member.description].filter(Boolean).join(" · ");
        return (
          <button
            key={member.id}
            type="button"
            data-group-member-card={member.id}
            onClick={() => onMention(member)}
            title={detail}
            aria-label={mention}
            className="group relative flex w-[72px] flex-col items-center gap-1 rounded-xl px-1 py-1.5 hover:bg-ink/[0.06] active:bg-ink/[0.08] focus-visible:outline-2 focus-visible:outline-focus"
          >
            <BotAvatar bot={member} state="idle" size={54} motion="none" animated={false} />
            <span dir="auto" className="max-w-full truncate text-[13px] font-medium leading-[18px] text-ink">
              <span aria-hidden="true" className="hidden group-hover:inline group-focus-visible:inline touch:inline">@</span>{member.name}
            </span>
          </button>
        );
      })}
      {more > 0 && <button
        type="button" aria-expanded={expanded}
        aria-label={expanded ? t("chat.showLess") : t("groupEmpty.memberCount", { count: members.length })}
        onClick={() => setExpanded(!expanded)}
        className="flex size-11 items-center justify-center rounded-full bg-composer text-[13px] font-medium text-ink-secondary shadow-sm hover:text-ink focus-visible:outline-2 focus-visible:outline-focus"
      >
        {expanded ? <ChevronUp size={16} aria-hidden="true" /> : `+${more}`}
      </button>}
    </div>
  );
}

export function GroupEmptyStage({
  group, members, remoteClient, composer, onOpenMembers, onOpenSettings, onMentionBot, jevOn,
}: {
  group: Group;
  members: Bot[];
  remoteClient: boolean;
  composer: ReactNode;
  onOpenMembers: () => void;
  onOpenSettings: (anchor: HTMLButtonElement) => void;
  onMentionBot: (bot: Bot) => void;
  jevOn?: boolean;
}) {
  const canManage = !remoteClient && !group.dm;
  const empty = members.length === 0;
  return (
    <div data-group-empty-stage="" data-plush="group" className="conversation-start">
      <ConversationScene key={group.threadId} scene="group" members={members} />
      <div className="conversation-viewport">
        <div className="m-auto flex w-full max-w-[580px] shrink-0 flex-col items-center">
          <div className="flex w-full flex-col items-center px-4 text-center">
            {empty
              ? <Users size={44} aria-hidden="true" className="mb-4 text-ink-secondary" />
              : <MemberRoster key={group.id} members={members} onMention={onMentionBot} />}
            <button
              type="button" data-group-empty-title=""
              onClick={(event) => onOpenSettings(event.currentTarget)}
              title={group.name} aria-label={t("room.panel.openAria", { name: group.name })}
              className="group relative max-w-full rounded-xl px-7 py-1 hover:bg-ink/[0.06] focus-visible:outline-2 focus-visible:outline-focus"
            >
              <h1 dir="auto" className="truncate text-[20px] font-semibold leading-7 tracking-[-0.01em] text-ink">{group.name}</h1>
              <GreetingRays />
              <Settings2 size={15} aria-hidden="true" className="absolute start-2 top-1/2 -translate-y-1/2 text-ink-secondary opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 touch:opacity-100" />
            </button>
            {group.description?.trim() && <p dir="auto" title={group.description} className="mt-1 line-clamp-2 max-w-[440px] text-[13px] leading-5 text-ink-secondary [overflow-wrap:anywhere]">
              {group.description.trim()}
            </p>}
            <p className="mt-1 text-[13px] leading-5 text-ink-secondary [overflow-wrap:anywhere]">
              {empty ? t("groupEmpty.noMembers") : groupResponseHint(group, members, { jevOn })}
            </p>
          </div>
          <div data-group-empty-composer="" className="relative z-[1] mt-6 w-full">{composer}</div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-[12px] text-ink-secondary">
            {!empty && <span data-group-member-count={members.length} className="sr-only">
              <Users size={14} aria-hidden="true" />{t("groupEmpty.memberCount", { count: members.length })}
            </span>}
            {canManage && <button
              type="button" data-group-manage-members="" onClick={onOpenMembers}
              className="inline-flex min-h-8 items-center gap-1 rounded-full bg-composer/60 px-3 font-medium hover:bg-composer hover:text-ink focus-visible:outline-2 focus-visible:outline-focus touch:min-h-11"
            >
              <Plus size={14} aria-hidden="true" />{empty ? t("groupEmpty.addMembers") : t("groupEmpty.manageMembers")}
            </button>}
          </div>
        </div>
      </div>
    </div>
  );
}
