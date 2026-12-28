"use client";

import { createContext, useCallback, useContext, useMemo } from "react";
import { personToneClass } from "@/lib/people/tone";
import type { HouseholdMember } from "@/lib/types/household-member";

interface People {
  me: HouseholdMember | null;
  household: HouseholdMember[];
}

const PeopleContext = createContext<People>({ me: null, household: [] });

export function PeopleProvider({
  me,
  household,
  children,
}: People & { children: React.ReactNode }) {
  const value = useMemo(() => ({ me, household }), [me, household]);
  return <PeopleContext.Provider value={value}>{children}</PeopleContext.Provider>;
}

export function usePeople(): People {
  return useContext(PeopleContext);
}

/** Returns a function because callers usually colour a whole list. */
export function usePersonTone(): (person: { id?: number; name?: string }) => string {
  const { household } = usePeople();
  return useCallback((person) => personToneClass(household, person), [household]);
}
