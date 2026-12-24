import type { ComponentProps, HTMLAttributes } from "react";
import { mixTuanzi, tuanziLook, type TuanziVariantKey } from "../../shared/tuanzi-bodies";
import { cn } from "@/lib/cn";
import { useCaptionChrome } from "./DesktopCapabilities";
import { FLOAT_SURFACE } from "./elevated";
import { TuanziMascot, type TuanziMood } from "./tuanzi/TuanziMascot";
import "./workspace-tabs.css";

export function WorkspaceTabs({ as: Tabs = "div", children, className, ...props }: HTMLAttributes<HTMLElement> & {
  as?: "div" | "h1";
}) {
  const { noDragStyle } = useCaptionChrome();
  return (
    <Tabs {...props} style={noDragStyle}
      className={cn("workspace-tabs relative grid max-w-full select-none rounded-full bg-inset text-[14px] font-semibold tracking-[-0.01em]", className)}>
      <span aria-hidden="true" className={cn(FLOAT_SURFACE, "workspace-tab-highlight pointer-events-none absolute rounded-full")} />
      {children}
    </Tabs>
  );
}

export function WorkspaceTab({ character, mood, children, ...props }: Omit<ComponentProps<"button">, "className" | "type"> & {
  character: TuanziVariantKey;
  mood?: TuanziMood;
}) {
  const variant = mixTuanzi({ ...tuanziLook(character), material: "fur" });
  return (
    <button {...props} type="button"
      className="relative flex min-h-8 min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-full whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus touch:min-h-10">
      <TuanziMascot size={28} variant={variant} mood={mood} animated={false} trackPointer={false} className="workspace-tab-mascot shrink-0" />
      {children}
    </button>
  );
}
