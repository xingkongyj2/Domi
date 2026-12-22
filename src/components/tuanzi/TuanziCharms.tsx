import { TUANZI_PRESETS } from "../../../shared/tuanzi-bodies";
import { TuanziMascot } from "./TuanziMascot";

export function TuanziCharms({ className }: { className?: string }) {
  return (
    <div
      className={["flex items-center justify-center gap-4 select-none", className].filter(Boolean).join(" ")}
      aria-hidden="true"
    >
      {[TUANZI_PRESETS.sheets, TUANZI_PRESETS.sun, TUANZI_PRESETS.travel].map((variant) => (
        <TuanziMascot key={variant} variant={variant} size={58} animated={false} trackPointer={false} />
      ))}
    </div>
  );
}
