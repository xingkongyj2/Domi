import { NavigationIcon } from "@/components/NavigationIcon";
import { automationsFrom, hasUnseenProblemRun } from "@/lib/automations";
import { t } from "@/lib/i18n";
import { closeInbox, useInboxPanel } from "@/state/inbox";
import { sameFields, useStoreDispatch, useStoreSelector } from "@/state/store-select";
import { useMemo } from "react";
import { SidebarNavRow } from "./SidebarNavRow";

export function useAutomationsNeedYou(): boolean {
  const { routines, runs, bots } = useStoreSelector((state) => ({
    routines: state.routines,
    runs: state.routineRuns,
    bots: state.bots,
  }), sameFields);
  return useMemo(() => hasUnseenProblemRun(automationsFrom({ routines, runs, bots })), [routines, runs, bots]);
}

export function SidebarAutomationsRow({ iconsOnly = false, onOpened }: { iconsOnly?: boolean; onOpened?: () => void }) {
  const dispatch = useStoreDispatch();
  const active = useStoreSelector((state) => state.activeView === "routines");
  const { open: homeOpen } = useInboxPanel();
  const attention = useAutomationsNeedYou();

  return <SidebarNavRow
    id="automations"
    label={t("sidebar.nav.automations")}
    tourId="nav-automations"
    iconsOnly={iconsOnly}
    active={active && !homeOpen}
    attention={attention}
    icon={(selected) => <NavigationIcon name="automations" className={selected ? "text-ink" : "text-ink-secondary"} />}
    onClick={() => {
      closeInbox();
      dispatch({ type: "showRoutines", view: "list" });
      onOpened?.();
    }}
  />;
}
