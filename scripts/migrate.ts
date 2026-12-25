import { migration, postgres } from "../apps/web/server/db";
import { required } from "../apps/web/server/settings";
async function main() {
  const db = postgres(required("MIGRATION_DATABASE_URL"));
  try {
    const sql = await migration();
    await db.tx((q) => q(sql));
  } finally {
    await db.close();
  }
}
main().catch(() => {
  console.error("Migration failed. Check MIGRATION_DATABASE_URL and branch access.");
  process.exitCode = 1;
});
