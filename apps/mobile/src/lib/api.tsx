import React, { createContext, useContext, useEffect, useState } from "react";
import { Platform } from "react-native";

const DEFAULT_HOST =
  Platform.OS === "android" ? "http://10.0.2.2:3001" : "http://localhost:3001";

const envApiUrl = (
  globalThis as { process?: { env?: Record<string, string | undefined> } }
).process?.env?.EXPO_PUBLIC_API_BASE_URL;

export const API_BASE_URL = envApiUrl ?? DEFAULT_HOST;

const SESSION_STORAGE_KEY = "dailyhelpz_auth_session_v1";

export interface AuthUser {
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

const GUEST_USER: AuthUser = {
  id: "",
  name: "Guest",
  shortName: "Guest",
  roleLabel: "Sign in to get started",
  profileId: "",
  initials: "?",
};

interface StoredSession {
  currentUser: AuthUser | null;
  familyId: string | null;
  providerSession: ProviderSession | null;
}

function readStoredSession(): StoredSession {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        return JSON.parse(raw) as StoredSession;
      }
    }
  } catch {
    // Ignore storage errors
  }
  return { currentUser: null, familyId: null, providerSession: null };
}

function writeStoredSession(session: StoredSession): void {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage errors
  }
}

interface PersonaContextValue {
  persona: AuthUser;
  isAuthenticated: boolean;
  familyId: string | null;
  providerSession: ProviderSession | null;
  setFamilyId: (id: string | null) => void;
  loginAsUser: (user: AuthUser, familyId?: string | null) => void;
  loginAsProvider: (provider: ProviderSession) => void;
  clearCustomAuth: () => void;
}

const PersonaContext = createContext<PersonaContextValue>({
  persona: GUEST_USER,
  isAuthenticated: false,
  familyId: null,
  providerSession: null,
  setFamilyId: () => {},
  loginAsUser: () => {},
  loginAsProvider: () => {},
  clearCustomAuth: () => {},
});

export function PersonaProvider({ children }: { children: React.ReactNode }) {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(
    () => readStoredSession().currentUser
  );
  const [familyId, setFamilyIdState] = useState<string | null>(
    () => readStoredSession().familyId
  );
  const [providerSession, setProviderSession] =
    useState<ProviderSession | null>(() => readStoredSession().providerSession);

  useEffect(() => {
    writeStoredSession({ currentUser, familyId, providerSession });
  }, [currentUser, familyId, providerSession]);

  const persona = currentUser ?? GUEST_USER;
  const isAuthenticated = Boolean(currentUser?.id || providerSession?.id);

  const setFamilyId = (id: string | null) => {
    setFamilyIdState(id);
  };

  const loginAsUser = (user: AuthUser, newFamilyId?: string | null) => {
    setProviderSession(null);
    setCurrentUser(user);
    setFamilyIdState(newFamilyId ?? null);
  };

  const loginAsProvider = (provider: ProviderSession) => {
    setCurrentUser(null);
    setFamilyIdState(null);
    setProviderSession(provider);
  };

  const clearCustomAuth = () => {
    setCurrentUser(null);
    setProviderSession(null);
    setFamilyIdState(null);
  };

  return (
    <PersonaContext.Provider
      value={{
        persona,
        isAuthenticated,
        familyId,
        providerSession,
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
      ...(actorUserId ? { "x-user-id": actorUserId } : {}),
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
