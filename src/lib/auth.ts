export interface LocalUser {
  id: string;
  email: string;
  aud: string;
  role: string;
  user_metadata: {
    name: string;
  };
  app_metadata: {
    provider: string;
    providers: string[];
    role: string;
  };
  created_at: string;
}

const LOCAL_USER_KEY = "app_local_admin_session";
const AUTH_EVENT_NAME = "app_auth_state_change";

export function isAllowedCredentials(emailOrUsername: string, pass: string): boolean {
  const envEmail = (import.meta.env["VITE_EMAIL"] as string | undefined)?.toLowerCase();
  const envUsername = (import.meta.env["VITE_USERNAME"] as string | undefined)?.toLowerCase();
  const envPassword = import.meta.env["VITE_PASSWORD"] as string | undefined;

  const allowedUsernames = [
    "devagnihotri",
    "devagnihotri@gmail.com",
    envEmail,
    envUsername,
  ].filter(Boolean);

  const allowedPasswords = [
    "1000",
    envPassword,
  ].filter(Boolean);

  const inputUser = emailOrUsername.trim().toLowerCase();
  const inputPass = pass.trim();

  return allowedUsernames.includes(inputUser) && allowedPasswords.includes(inputPass);
}

export function getLocalUser(): LocalUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(LOCAL_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setLocalUser(email = "devagnihotri@gmail.com", name = "devagnihotri"): LocalUser {
  const user: LocalUser = {
    id: "admin-devagnihotri-local",
    email,
    aud: "authenticated",
    role: "authenticated",
    user_metadata: { name },
    app_metadata: { provider: "email", providers: ["email"], role: "admin" },
    created_at: new Date().toISOString(),
  };
  if (typeof window !== "undefined") {
    localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(user));
    window.dispatchEvent(new CustomEvent(AUTH_EVENT_NAME, { detail: { user } }));
  }
  return user;
}

export function clearLocalUser(): void {
  if (typeof window !== "undefined") {
    localStorage.removeItem(LOCAL_USER_KEY);
    window.dispatchEvent(new CustomEvent(AUTH_EVENT_NAME, { detail: { user: null } }));
  }
}

export function onLocalAuthChange(callback: (user: LocalUser | null) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback(getLocalUser());
  window.addEventListener(AUTH_EVENT_NAME, handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener(AUTH_EVENT_NAME, handler);
    window.removeEventListener("storage", handler);
  };
}
