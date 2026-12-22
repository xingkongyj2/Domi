import { useState } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import { SettingsDialog } from "./settings/SettingsDialog";
import { profileAvatars } from "./tuanzi/profile-avatars";

type Props = {
  current?: number;
  onChoose: (index: number) => void;
  onClose: () => void;
};

export function ProfileAvatarPicker({ current, onChoose, onClose }: Props) {
  const [selected, setSelected] = useState(current);
  return (
    <SettingsDialog
      title={t("profileAvatar.choose")}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="ui-button ui-button-md ui-button-pill" onClick={onClose}>
            {t("common.cancel")}
          </button>
          <button
            type="button"
            data-profile-avatar-confirm=""
            className="ui-button ui-button-md ui-button-pill ui-button-primary"
            disabled={selected === undefined}
            onClick={() => selected !== undefined && onChoose(selected)}
          >
            {t("common.done")}
          </button>
        </>
      }
    >
      <div className="grid grid-cols-4 gap-3 p-1">
        {profileAvatars.map(({ src, label }, index) => (
          <button
            key={label}
            type="button"
            data-autofocus={index === (current ?? 0) ? "" : undefined}
            aria-label={t(label)}
            aria-pressed={selected === index}
            onClick={() => setSelected(index)}
            className={cn(
              "relative aspect-square min-w-0 cursor-pointer rounded-full p-1",
              selected === index ? "ring-2 ring-ink focus-visible:ring-0" : "hover:bg-menu-hover",
            )}
          >
            <img src={src} alt="" draggable={false} className="size-full rounded-full" />
            {selected === index && (
              <span className="absolute bottom-0 end-0 grid size-5 place-items-center rounded-full bg-ink text-app">
                <Check size={13} strokeWidth={3} aria-hidden="true" />
              </span>
            )}
          </button>
        ))}
      </div>
    </SettingsDialog>
  );
}
