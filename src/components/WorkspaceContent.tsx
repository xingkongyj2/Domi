import type { ComponentPropsWithRef } from "react";
import { cn } from "@/lib/cn";

export function WorkspaceContent({ className, ...props }: ComponentPropsWithRef<"main">) {
  return <main data-look="chat" className={cn("relative flex h-full min-w-0 flex-1 flex-col bg-app", className)} {...props} />;
}
