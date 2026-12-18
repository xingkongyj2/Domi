import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export const SIDEBAR_NAV_SHAPE = "h-9 rounded-xl";
export const SIDEBAR_NAV_HOVER = "hover:bg-ink/[0.045] hover:text-ink";

export function SidebarNavRow({
  id,
  label,
  icon,
  active = false,
  attention = false,
  iconsOnly,
  rail = false,
  tourId,
  trailing,
  className,
  ...props
}: Omit<ComponentProps<"button">, "children" | "id"> & {
  id?: string;
  label: string;
  icon: (active: boolean) => ReactNode;
  active?: boolean;
  attention?: boolean;
  iconsOnly: boolean;
  rail?: boolean;
  tourId?: string;
  trailing?: ReactNode;
}) {
  return (
    <button
      type="button"
      data-tour={tourId}
      data-sidebar-nav={id}
      aria-label={iconsOnly ? label : undefined}
      title={iconsOnly ? label : undefined}
      aria-current={active ? "page" : undefined}
      {...props}
      className={cn(
        SIDEBAR_NAV_SHAPE,
        "relative flex items-center transition-[background-color,box-shadow,color] duration-150 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus",
        rail || iconsOnly ? "mx-auto size-9 shrink-0 justify-center" : "w-full gap-2.5 px-3 text-left",
        active ? "bg-composer text-ink shadow-(--shadow-float)" : cn("text-ink/85", SIDEBAR_NAV_HOVER),
        className,
      )}
    >
      <span className="flex size-5 shrink-0 items-center justify-center">{icon(active)}</span>
      {!iconsOnly && <span className="flex-1 truncate text-[13.5px] font-medium leading-5">{label}</span>}
      {trailing}
      {attention && (
        <span
          data-testid="routines-attention"
          className={cn("size-2 shrink-0 rounded-full bg-danger", iconsOnly && "absolute right-1.5 top-1.5")}
        />
      )}
    </button>
  );
}

