import React, { createContext, useContext, useState } from "react";
import { Platform } from "react-native";
import { DEMO_FAMILY_ID, DEMO_USERS } from "@dailyhelpz/shared";

const DEFAULT_HOST =
  Platform.OS === "android" ? "http://10.0.2.2:3001" : "http://localhost:3001";

const envApiUrl = (
  globalThis as { process?: { env?: Record<string, string | undefined> } }
).process?.env?.EXPO_PUBLIC_API_BASE_URL;

export const API_BASE_URL = envApiUrl ?? DEFAULT_HOST;

export interface DemoPersona {
  id: string;
  name: string;
  shortName: string;
  roleLabel: string;
  profileId: string;
  initials: string;
}

export const DEMO_PERSONAS: DemoPersona[] = [
  {
    id: DEMO_USERS.AARAV,
    name: "Aarav Sharma",
    shortName: "Aarav",
    roleLabel: "Adult Child · Coordinator",
    profileId: "prof_aarav",
    initials: "AS",
  },
  {
    id: DEMO_USERS.MEERA,
    name: "Meera Sharma",
    shortName: "Meera",
    roleLabel: "Elderly Parent · Member",
    profileId: "prof_meera",
    initials: "MS",
  },
  {
    id: DEMO_USERS.PRIYA,
    name: "Priya Nair",
    shortName: "Priya",
    roleLabel: "Trusted Neighbor",
    profileId: "prof_priya",
    initials: "PN",
  },
  {
    id: DEMO_USERS.ROHAN,
    name: "Rohan Sharma",
    shortName: "Rohan",
    roleLabel: "Adult Child · Member",
    profileId: "prof_rohan",
    initials: "RS",
  },
];

export const DEFAULT_FAMILY_ID = DEMO_FAMILY_ID;

interface PersonaContextValue {
  persona: DemoPersona;
  setPersonaId: (id: string) => void;
}

const PersonaContext = createContext<PersonaContextValue>({
  persona: DEMO_PERSONAS[0],
  setPersonaId: () => {},
});

export function PersonaProvider({ children }: { children: React.ReactNode }) {
  const [personaId, setPersonaId] = useState<string>(DEMO_PERSONAS[0].id);
  const persona =
    DEMO_PERSONAS.find((p) => p.id === personaId) ?? DEMO_PERSONAS[0];

  return (
    <PersonaContext.Provider value={{ persona, setPersonaId }}>
      {children}
    </PersonaContext.Provider>
  );
}

export function usePersona() {
  return useContext(PersonaContext);
}

export async function apiFetch<T>(
  path: string,
  actorUserId: string,
  options?: RequestInit
): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "x-demo-user-id": actorUserId,
      ...(options?.headers ?? {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      data?.error?.message ?? `Request failed with status ${res.status}`;
    throw new Error(msg);
  }
  return data as T;
}

