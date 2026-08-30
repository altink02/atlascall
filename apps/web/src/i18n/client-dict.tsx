"use client";

import { createContext, useContext } from "react";
import type { Dictionary } from "./types";

const DictContext = createContext<Dictionary | null>(null);

export function DictionaryProvider({
  dict,
  children,
}: {
  dict: Dictionary;
  children: React.ReactNode;
}) {
  return <DictContext.Provider value={dict}>{children}</DictContext.Provider>;
}

/** Use translated strings in any client component under AppShell. */
export function useDictionary(): Dictionary {
  const dict = useContext(DictContext);
  if (!dict) {
    throw new Error("useDictionary must be used inside DictionaryProvider (AppShell)");
  }
  return dict;
}

/** Safe variant when component may render outside AppShell. */
export function useDictionaryOptional(): Dictionary | null {
  return useContext(DictContext);
}
