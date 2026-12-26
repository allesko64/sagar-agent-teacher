import { redirect } from "next/navigation";
import { localMode } from "../server/settings";
import Library from "./library";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  // Older account emails return to the site root.
  const { token, error } = await searchParams;
  if (typeof token === "string") redirect("/play?token=" + encodeURIComponent(token));
  if (typeof error === "string") redirect("/play?error=" + encodeURIComponent(error));
  return <Library local={localMode()} configured={!!process.env.NEON_AUTH_BASE_URL} />;
}
