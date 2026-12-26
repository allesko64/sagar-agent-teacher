import { redirect } from "next/navigation";
import { volumes } from "../../features/game/library";
import { localMode } from "../../server/settings";
import Workshop from "../workshop";

export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ chapter?: string | string[] }> };
async function chapterIndex({ searchParams }: Props) {
  const { chapter = "1" } = await searchParams;
  const index = volumes.findIndex((v, i) => v.path && chapter === String(i + 1));
  if (index < 0) redirect("/");
  return index;
}
export async function generateMetadata(props: Props) {
  return { title: volumes[await chapterIndex(props)].title + " · Tales of Sagar" };
}
export default async function Play(props: Props) {
  const index = await chapterIndex(props);
  return (
    <Workshop
      key={index}
      chapter={index}
      local={localMode()}
      configured={!!process.env.NEON_AUTH_BASE_URL}
    />
  );
}
