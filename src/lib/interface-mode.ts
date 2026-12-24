import { useContext } from "react";
import { InterfaceScopeContext, type InterfaceScope } from "./interface-scope";

export function readAdvancedMode(scope: InterfaceScope = "app"): boolean {
  return scope !== "group";
}

export function useAdvancedMode(scope?: InterfaceScope): boolean {
  const current = useContext(InterfaceScopeContext);
  return readAdvancedMode(scope ?? current);
}
