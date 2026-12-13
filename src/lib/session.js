import { cookies } from "next/headers";

export async function getSessionFromCookies() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("session");
  if (!sessionCookie?.value) return null;
  try {
    return JSON.parse(decodeURIComponent(sessionCookie.value));
  } catch {
    try {
      return JSON.parse(sessionCookie.value);
    } catch {
      return null;
    }
  }
}

export function isAdminSession(session) {
  if (!session) return false;
  return session.role === "admin" || session.id === 1;
}

export function isStaffSession(session) {
  if (!session) return false;
  return ["guru", "admin", "bk"].includes(session.role);
}

export function isBkOrAdminSession(session) {
  if (!session) return false;
  return session.role === "bk" || session.role === "admin" || session.id === 1;
}
