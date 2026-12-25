import { localMode } from "../server/settings";
import Workshop from "./workshop";
export const dynamic = "force-dynamic";
export default function Home() {
  return <Workshop local={localMode()} configured={!!process.env.NEON_AUTH_BASE_URL} />;
}
