import { database } from "../../../server/db";
import { localMode } from "../../../server/settings";
export async function GET() {
  try {
    if (!localMode() && (!process.env.NEON_AUTH_BASE_URL || !process.env.NEON_AUTH_COOKIE_SECRET))
      throw Error();
    await (await database()).tx((q) => q("SELECT owner FROM profiles LIMIT 0"));
    return Response.json({ ready: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ ready: false }, { status: 503 });
  }
}
