import { createNeonAuth } from "@neon/auth/next/server";
import { cookies } from "next/headers";
import { localMode, required } from "./settings";
export function auth() {
  return createNeonAuth({
    baseUrl: required("NEON_AUTH_BASE_URL"),
    cookies: { secret: required("NEON_AUTH_COOKIE_SECRET") },
  });
}
export async function identity() {
  if (localMode()) {
    const value = (await cookies()).get("kurma-local")?.value;
    return value && ["one", "two"].includes(value) ? "fixture-" + value : null;
  }
  if (!process.env.NEON_AUTH_BASE_URL) return null;
  const { data, error } = await auth().getSession();
  if (error && error.status !== 401) throw Error("Auth unavailable");
  return data?.user.id ?? null;
}
