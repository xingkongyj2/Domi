import { Users } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { groupResponseHint } from "@/lib/group-routing";
import { t } from "@/lib/i18n";
import { closeRoomPanel, useRoomPanel } from "@/lib/room-panel";
import type { Bot, Group } from "@/state/store";
import { RecentGroupConversations } from "./HomeRecentSessions";
import { useCaptionChrome } from "./DesktopCapabilities";
import { SidePanelIcon } from "./SidePanelIcon";
import { ConversationScene } from "./ConversationScene";

function GroupHomeControls({ group, onOpen }: { group: Group; onOpen: (anchor: HTMLButtonElement) => void }) {
  const { dragProps, noDragStyle, windowsCaption } = useCaptionChrome();
  const open = useRoomPanel() === group.id;
  return (
    <div {...dragProps} className="absolute inset-x-0 top-0 z-[2] flex h-11 items-center justify-end px-3">
      <button
        type="button"
        data-top-bar-panel=""
        aria-pressed={open}
        aria-label={t("room.panel.openAria", { name: group.name })}
        title={t("room.panel.open")}
        style={noDragStyle}
        onClick={event => open ? closeRoomPanel() : onOpen(event.currentTarget)}
        className={cn(
          "flex size-7 items-center justify-center rounded-lg text-ink-secondary hover:bg-ink/[0.06] hover:text-ink aria-pressed:bg-ink/[0.07] focus-visible:outline-2 focus-visible:outline-focus touch:size-11",
          windowsCaption && "me-[140px]",
        )}
      >
        <SidePanelIcon size={17} open={open} />
      </button>
    </div>
  );
}

export function GroupEmptyStage({
  group, members, remoteClient, composer, onOpenMembers, onOpenSettings, onMentionBot, jevOn, floatingControls = false,
}: {
  group: Group;
  members: Bot[];
  remoteClient: boolean;
  composer: ReactNode;
  onOpenMembers: () => void;
  onOpenSettings: (anchor: HTMLButtonElement) => void;
  onMentionBot: (bot: Bot) => void;
  jevOn?: boolean;
  floatingControls?: boolean;
}) {
  const canManage = !remoteClient && !group.dm;
  const empty = members.length === 0;
  return (
    <div data-group-empty-stage="" data-plush="group" className="conversation-start">
      {floatingControls && <GroupHomeControls group={group} onOpen={onOpenSettings} />}
      <div className="conversation-viewport">
        <div className="conversation-content mx-auto w-full max-w-[580px] shrink-0">
          <div className="conversation-heading">
            <button type="button" data-group-empty-title="" className="conversation-title"
              onClick={event => onOpenSettings(event.currentTarget)}
              title={group.description?.trim() || group.name} aria-label={t("room.panel.openAria", { name: group.name })}>
              <h1 dir="auto">{group.name}</h1>
            </button>
            <ConversationScene key={group.id} scene="group" members={members} onMention={onMentionBot} />
          </div>
          <div data-group-empty-composer="" className="relative z-[1] w-full">{composer}</div>
          <div className="w-full">
            <span data-group-member-count={members.length} className="sr-only">
              {t("groupEmpty.memberCount", { count: members.length })}
              {empty ? t("groupEmpty.noMembers") : groupResponseHint(group, members, { jevOn })}
            </span>
            <RecentGroupConversations group={group}>
              {canManage && <button type="button" data-group-manage-members="" onClick={onOpenMembers}
                className="conversation-manage">
                <Users size={15} aria-hidden="true" />{empty ? t("groupEmpty.addMembers") : t("groupEmpty.manageMembers")}
              </button>}
            </RecentGroupConversations>
          </div>
        </div>
      </div>
    </div>
  );
}
