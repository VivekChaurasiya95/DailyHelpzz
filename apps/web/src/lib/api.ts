import { DEMO_FAMILY_ID, DEMO_USERS } from "@dailyhelpz/shared";

export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL?.trim() || "http://localhost:3001"
).replace(/\/+$/, "");

export interface DemoPersona {
  id: string;
  name: string;
  roleLabel: string;
  profileId: string;
}

export interface ProviderSession {
  id: string;
  name: string;
  serviceTag: string;
  phoneLabel: string;
  token?: string | null;
}

let activeWebAuthToken: string | null = null;

export function setWebAuthToken(token: string | null) {
  activeWebAuthToken = token;
}

export const DEMO_PERSONAS: DemoPersona[] = [
  {
    id: DEMO_USERS.AARAV,
    name: "Aarav Sharma",
    roleLabel: "Adult Child (Coordinator)",
    profileId: "prof_aarav",
  },
  {
    id: DEMO_USERS.MEERA,
    name: "Meera Sharma",
    roleLabel: "Elderly Parent (Member)",
    profileId: "prof_meera",
  },
  {
    id: DEMO_USERS.PRIYA,
    name: "Priya Nair",
    roleLabel: "Trusted Neighbor",
    profileId: "prof_priya",
  },
];

export const DEFAULT_FAMILY_ID = DEMO_FAMILY_ID;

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
      ...(activeWebAuthToken
        ? { Authorization: `Bearer ${activeWebAuthToken}` }
        : {}),
      ...(options?.headers ?? {}),
    },
    cache: "no-store",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg =
      data?.error?.message ?? `Request failed with status ${res.status}`;
    throw new Error(msg);
  }
  return data as T;
}

