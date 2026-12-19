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

export interface ProviderSession {
  id: string;
  name: string;
  serviceTag: string;
  phoneLabel: string;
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
  familyId: string;
  providerSession: ProviderSession | null;
  setPersonaId: (id: string) => void;
  setFamilyId: (id: string) => void;
  loginAsUser: (user: DemoPersona, familyId?: string | null) => void;
  loginAsProvider: (provider: ProviderSession) => void;
  clearCustomAuth: () => void;
}

const PersonaContext = createContext<PersonaContextValue>({
  persona: DEMO_PERSONAS[0],
  familyId: DEMO_FAMILY_ID,
  providerSession: null,
  setPersonaId: () => {},
  setFamilyId: () => {},
  loginAsUser: () => {},
  loginAsProvider: () => {},
  clearCustomAuth: () => {},
});

export function PersonaProvider({ children }: { children: React.ReactNode }) {
  const [personaId, setPersonaIdState] = useState<string>(DEMO_PERSONAS[0].id);
  const [customUser, setCustomUser] = useState<DemoPersona | null>(null);
  const [familyId, setFamilyId] = useState<string>(DEMO_FAMILY_ID);
  const [providerSession, setProviderSession] =
    useState<ProviderSession | null>(null);

  const persona =
    customUser ??
    DEMO_PERSONAS.find((p) => p.id === personaId) ??
    DEMO_PERSONAS[0];

  const setPersonaId = (id: string) => {
    setCustomUser(null);
    setProviderSession(null);
    setFamilyId(DEMO_FAMILY_ID);
    setPersonaIdState(id);
  };

  const loginAsUser = (user: DemoPersona, newFamilyId?: string | null) => {
    setProviderSession(null);
    setCustomUser(user);
    if (newFamilyId) {
      setFamilyId(newFamilyId);
    }
  };

  const loginAsProvider = (provider: ProviderSession) => {
    setProviderSession(provider);
  };

  const clearCustomAuth = () => {
    setCustomUser(null);
    setProviderSession(null);
    setFamilyId(DEMO_FAMILY_ID);
    setPersonaIdState(DEMO_PERSONAS[0].id);
  };

  return (
    <PersonaContext.Provider
      value={{
        persona,
        familyId,
        providerSession,
        setPersonaId,
        setFamilyId,
        loginAsUser,
        loginAsProvider,
        clearCustomAuth,
      }}
    >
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
