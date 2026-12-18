// A setting's own control in the conversation (app_settings show_card). The row names the setting; the control reads
// and changes the app directly, so nothing it shows goes through the bot.
import { lazy, Suspense, type ReactNode } from "react";

import type { Message } from "@/state/store";
import { cn } from "@/lib/cn";
import type { SettingsCardId } from "../../shared/app-settings";
import { CHAT_CARD_WIDTH } from "./chat-card";
import { SettingsLook } from "./SettingsPrimitives";

const AiSignIn = lazy(() => import("./EnginesSettings").then((module) => ({ default: module.AiSignInSettings })));

const CARDS: Partial<Record<SettingsCardId, { control: () => ReactNode }>> = {
  "ai-sign-in": { control: () => <AiSignIn /> },
};

export function SettingsCard({ message }: { message: Message }) {
  const card = message.settingsCard && Object.hasOwn(CARDS, message.settingsCard.id) ? CARDS[message.settingsCard.id] : null;
  if (!card) return <p dir="auto" className={cn(CHAT_CARD_WIDTH, "text-[15px] leading-relaxed text-ink")}>{message.text}</p>;
  return (
    <SettingsLook.Provider value={true}>
      <div data-settings-card={message.settingsCard!.id} data-settings-look="simple" className={cn(CHAT_CARD_WIDTH, "flex flex-col gap-2")}><Suspense fallback={null}>{card.control()}</Suspense></div>
    </SettingsLook.Provider>
  );
}
