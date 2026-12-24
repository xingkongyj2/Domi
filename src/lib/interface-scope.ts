import { createContext } from "react";

export type InterfaceScope = "app" | "group";
export const InterfaceScopeContext = createContext<InterfaceScope>("app");
