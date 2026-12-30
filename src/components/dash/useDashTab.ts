import { useCallback, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useRememberedTab } from "@/lib/tabMemory";
import { DASH_ROLES, resolveTab, type DashRole, type DashTabId } from "./dashNav";

/**
 * The open tab of a dashboard. `?tab=` opens a tab; choosing another one drops
 * it from the address, so the address never pulls the member back.
 */
export function useDashTab(role: DashRole): [DashTabId, (tab: string) => void] {
  const [params, setParams] = useSearchParams();
  const asked = params.get("tab");
  const urlTab = resolveTab(role, asked);
  const tabs = useMemo(() => DASH_ROLES[role].tabs as string[], [role]);
  const [tab, setTab] = useRememberedTab(role, urlTab, "home", tabs);

  const select = useCallback(
    (name: string) => {
      const next = resolveTab(role, name);
      if (!next) return;
      setTab(next);
      if (asked !== null) {
        setParams(
          (now) => {
            const rest = new URLSearchParams(now);
            rest.delete("tab");
            return rest;
          },
          { replace: true },
        );
      }
    },
    [role, setTab, asked, setParams],
  );

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);

  return [tab as DashTabId, select];
}
