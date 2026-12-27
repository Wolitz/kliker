"use client";
import { createContext, useContext } from "react";

export type Lookups = {
  children: { id: string; name: string; group: string }[];
  parents: { id: string; name: string }[];
  staff: { id: string; name: string }[];
  groups: { id: string; name: string }[];
};
export type ShellCtx = { lookups: Lookups; kindergarten: { name: string; ownerName: string } };
export const ShellContext = createContext<ShellCtx | null>(null);
export function useShell() {
  const c = useContext(ShellContext);
  if (!c) throw new Error("useShell outside Shell");
  return c;
}
