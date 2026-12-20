import React, { createContext, useContext, useEffect, useState } from "react";
import { Platform } from "react-native";
import Constants from "expo-constants";

function resolveDefaultApiUrl(): string {
  if (Platform.OS === "web") {
    return "http://localhost:3001";
  }
  const rawHostUri =
    Constants.expoConfig?.hostUri ??
    (
      Constants as {
        manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } };
      }
    ).manifest2?.extra?.expoGo?.debuggerHost;
  const host = rawHostUri?.split(":")[0];
  if (host) {
    if (Platform.OS === "android" && (host === "localhost" || host === "127.0.0.1")) {
      return "http://10.0.2.2:3001";
    }
    return `http://${host}:3001`;
  }
  return Platform.OS === "android" ? "http://10.0.2.2:3001" : "http://localhost:3001";
}

const envApiUrl = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();

export const API_BASE_URL =
  envApiUrl && envApiUrl.length > 0 ? envApiUrl : resolveDefaultApiUrl();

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
  token?: string | null;
}

let activeAuthToken: string | null = null;

export function getActiveAuthToken(): string | null {
  return activeAuthToken;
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
  authToken?: string | null;
  providerToken?: string | null;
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
  return {
    currentUser: null,
    familyId: null,
    providerSession: null,
    authToken: null,
    providerToken: null,
  };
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
  authToken: string | null;
  providerToken: string | null;
  providerSession: ProviderSession | null;
  setFamilyId: (id: string | null) => void;
  loginAsUser: (user: AuthUser, familyId?: string | null, token?: string | null) => void;
  loginAsProvider: (provider: ProviderSession, token?: string | null) => void;
  clearCustomAuth: () => void;
}

const PersonaContext = createContext<PersonaContextValue>({
  persona: GUEST_USER,
  isAuthenticated: false,
  familyId: null,
  authToken: null,
  providerToken: null,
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
  const [authToken, setAuthToken] = useState<string | null>(() => {
    const stored = readStoredSession().authToken ?? null;
    if (stored) activeAuthToken = stored;
    return stored;
  });
  const [providerToken, setProviderToken] = useState<string | null>(
    () => readStoredSession().providerToken ?? null
  );

  useEffect(() => {
    activeAuthToken = authToken;
  }, [authToken]);

  useEffect(() => {
    writeStoredSession({
      currentUser,
      familyId,
      providerSession,
      authToken,
      providerToken,
    });
  }, [currentUser, familyId, providerSession, authToken, providerToken]);

  const persona = currentUser ?? GUEST_USER;
  const isAuthenticated = Boolean(currentUser?.id || providerSession?.id);

  const setFamilyId = (id: string | null) => {
    setFamilyIdState(id);
  };

  const loginAsUser = (
    user: AuthUser,
    newFamilyId?: string | null,
    token?: string | null
  ) => {
    setProviderSession(null);
    setProviderToken(null);
    setCurrentUser(user);
    setFamilyIdState(newFamilyId ?? null);
    const nextToken = token ?? null;
    activeAuthToken = nextToken;
    setAuthToken(nextToken);
  };

  const loginAsProvider = (
    provider: ProviderSession,
    token?: string | null
  ) => {
    setCurrentUser(null);
    setFamilyIdState(null);
    activeAuthToken = null;
    setAuthToken(null);
    const resolvedToken = token ?? provider.token ?? null;
    setProviderToken(resolvedToken);
    setProviderSession({ ...provider, token: resolvedToken });
  };

  const clearCustomAuth = () => {
    setCurrentUser(null);
    setProviderSession(null);
    setFamilyIdState(null);
    activeAuthToken = null;
    setAuthToken(null);
    setProviderToken(null);
  };

  return (
    <PersonaContext.Provider
      value={{
        persona,
        isAuthenticated,
        familyId,
        authToken,
        providerToken,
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
      ...(activeAuthToken ? { Authorization: `Bearer ${activeAuthToken}` } : {}),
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
