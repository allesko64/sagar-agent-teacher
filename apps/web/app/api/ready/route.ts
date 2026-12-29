import { database } from "../../../server/db";
import { localMode, voiceConfigured } from "../../../server/settings";

const headers = { "Cache-Control": "no-store" };
export async function GET() {
  try {
    if (!localMode() && (!process.env.NEON_AUTH_BASE_URL || !process.env.NEON_AUTH_COOKIE_SECRET))
      throw Error();
    // Resolve the required schema without reading learner records or calling Sarvam.
    await (await database()).tx((q) =>
      q(`SELECT world_revision::text FROM profiles
         UNION ALL SELECT lab FROM enrollments
         UNION ALL SELECT revision::text FROM drafts
         UNION ALL SELECT awards::text FROM checks
         UNION ALL SELECT objective FROM progress
         UNION ALL SELECT xp::text FROM reward_events
         UNION ALL SELECT state::text FROM bittu_attempts
         UNION ALL SELECT score::text FROM bittu_mastery
         UNION ALL SELECT calls::text FROM bittu_usage
         LIMIT 0`),
    );
    return Response.json({ ready: true, voiceConfigured: voiceConfigured() }, { headers });
  } catch {
    return Response.json({ ready: false }, { status: 503, headers });
  }
}
