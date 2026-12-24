import { useId, useState } from "react";
import { Shuffle } from "lucide-react";
import { cn } from "@/lib/cn";
import { t } from "@/lib/i18n";
import type { MausColor } from "../../../shared/wire";
import {
  freshTuanzi,
  lookForColor,
  mixTuanzi,
  TUANZI_CHARMS,
  TUANZI_COLORS,
  TUANZI_MATERIALS,
  TUANZI_SHAPES,
  tuanziBodyId,
  tuanziLook,
  tuanziVariantFromBodyId,
  type TuanziBodyId,
  type TuanziLook,
} from "../../../shared/tuanzi-bodies";
import { MASCOT_KEYS } from "./mascots";
import { TuanziMascot } from "./TuanziMascot";

const modes = ["presets", "color", "shape", "charm", "material"] as const;
type Mode = (typeof modes)[number];

function describe({ color, shape, charm, material }: TuanziLook) {
  return [
    t(`tuanzi.color.${color}`),
    t(`tuanzi.shape.${shape}`),
    charm === "plain" ? "" : t(`tuanzi.charm.${charm}`),
    material === "fur" ? t("tuanzi.material.fur") : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

function choices(mode: Mode, look: TuanziLook) {
  switch (mode) {
    case "presets":
      return MASCOT_KEYS.map((key) => {
        const preset = { ...tuanziLook(key), material: look.material };
        return { key: mixTuanzi(preset), title: describe(preset) };
      });
    case "material":
      return TUANZI_MATERIALS.map((material) => ({
        key: mixTuanzi({ ...look, material }),
        title: t(`tuanzi.material.${material}`),
      }));
    case "color":
      return TUANZI_COLORS.map((color) => ({
        key: mixTuanzi({ ...look, color }),
        title: t(`tuanzi.color.${color}`),
      }));
    case "shape":
      return TUANZI_SHAPES.map((shape) => ({
        key: mixTuanzi({ ...look, shape }),
        title: t(`tuanzi.shape.${shape}`),
      }));
    case "charm":
      return TUANZI_CHARMS.map((charm) => ({
        key: mixTuanzi({ ...look, charm }),
        title: t(`tuanzi.charm.${charm}`),
      }));
  }
}

export function TuanziPicker({
  selectedBody,
  color = "yellow",
  disabled = false,
  compact = false,
  existingBodies = [],
  onSelect,
}: {
  selectedBody?: string | null;
  color?: MausColor;
  disabled?: boolean;
  compact?: boolean;
  existingBodies?: readonly (string | null | undefined)[];
  onSelect: (bodyId: TuanziBodyId, color: TuanziLook["color"]) => void;
}) {
  const id = useId();
  const [mode, setMode] = useState<Mode>("presets");
  const key = tuanziVariantFromBodyId(selectedBody);
  const look = key ? tuanziLook(key) : lookForColor(color, selectedBody);
  const active = mixTuanzi(look);
  const select = (next: ReturnType<typeof mixTuanzi>) => onSelect(tuanziBodyId(next), tuanziLook(next).color);
  const options = choices(mode, look);
  return (
    <div data-tuanzi-picker="" className="min-w-0">
      <div className="mb-2 flex min-h-8 items-center gap-1">
        {!compact && <TuanziMascot variant={active} animated={false} trackPointer={false} size={36} />}
        <span
          aria-live="polite"
          className="min-w-0 flex-1 truncate text-[12px] text-ink-secondary"
          title={describe(look)}
        >
          {describe(look)}
        </span>
        <button
          type="button"
          data-tuanzi-shuffle=""
          disabled={disabled}
          onClick={() => select(freshTuanzi(existingBodies, active))}
          className="inline-flex min-h-8 shrink-0 items-center justify-center gap-1 rounded-lg px-1.5 text-[12px] font-medium text-ink transition-colors duration-[120ms] hover:bg-ink/[0.06] disabled:opacity-50 motion-reduce:transition-none"
        >
          <Shuffle size={14} aria-hidden="true" />
          {t("tuanzi.shuffle")}
        </button>
      </div>
      <div
        className="grid grid-cols-5 rounded-xl bg-ink/[0.045] p-0.5"
        role="tablist"
        aria-label={t("newBot.setup.avatarFacesAria")}
      >
        {modes.map((value, index) => (
          <button
            key={value}
            type="button"
            role="tab"
            id={id + value}
            aria-controls={id + "options"}
            aria-selected={mode === value}
            data-tuanzi-tab={value}
            tabIndex={mode === value ? 0 : -1}
            onClick={() => setMode(value)}
            onKeyDown={(e) => {
              const step = getComputedStyle(e.currentTarget).direction === "rtl" ? -1 : 1;
              const next =
                e.key === "Home"
                  ? 0
                  : e.key === "End"
                    ? modes.length - 1
                    : e.key === "ArrowLeft"
                      ? index - step
                      : e.key === "ArrowRight"
                        ? index + step
                        : null;
              if (next === null) return;
              e.preventDefault();
              const target = modes[(next + modes.length) % modes.length];
              setMode(target);
              document.getElementById(id + target)?.focus();
            }}
            className={cn(
              "min-h-8 truncate rounded-[10px] text-[12px] transition-colors duration-[120ms] motion-reduce:transition-none",
              mode === value
                ? "bg-composer font-medium text-ink shadow-(--shadow-float)"
                : "text-ink-secondary hover:text-ink",
            )}
          >
            {t(`tuanzi.tab.${value}`)}
          </button>
        ))}
      </div>
      <div
        key={mode}
        id={id + "options"}
        role="tabpanel"
        aria-labelledby={id + mode}
        data-tuanzi-options={mode}
        className={cn(
          "mt-2 grid content-start gap-1 overflow-y-auto p-0.5",
          mode === "material"
            ? "grid-cols-2"
            : compact
              ? "max-h-[180px] grid-cols-[repeat(auto-fit,minmax(36px,1fr))]"
              : "max-h-[240px] grid-cols-[repeat(auto-fit,minmax(44px,1fr))]",
        )}
      >
        {options.map(({ key: option, title }) => {
          const selected = option === active && selectedBody !== null;
          return (
            <button
              type="button"
              key={option}
              aria-pressed={selected}
              aria-label={title}
              title={title}
              disabled={disabled}
              data-tuanzi-option={option}
              onClick={() => select(option)}
              className={cn(
                "flex items-center justify-center rounded-xl transition-colors duration-[120ms] hover:bg-ink/[0.06] disabled:opacity-50 motion-reduce:transition-none",
                mode === "material" ? "flex-col gap-1 py-2 text-[12px] text-ink" : compact ? "h-10" : "h-11",
                selected && "bg-composer ring-[1.5px] ring-ink ring-inset",
              )}
            >
              <TuanziMascot
                variant={option}
                size={mode === "material" ? (compact ? 66 : 90) : compact ? 32 : 38}
                animated={false}
                trackPointer={false}
              />
              {mode === "material" && <span>{title}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
