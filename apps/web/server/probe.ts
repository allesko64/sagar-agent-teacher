import { Sandbox } from "@vercel/sandbox";
import { enabled } from "./settings";

async function probe() {
  if (!enabled("SANDBOX") || process.env.ALLOW_LIVE_PROBE !== "1") throw Error("Live probe is disabled");
  for (const run of ["first", "second"]) {
    const start = performance.now();
    const box = await Sandbox.create({
      image: "vercel/sandbox/node:22",
      timeout: 15000,
      persistent: false,
      networkPolicy: "deny-all",
    });
    try {
      const result = await box.runCommand("node", [
        "-e",
        `
if(process.env.DATABASE_URL||process.env.SARVAM_API_KEY)process.exit(2)
fetch("https://example.com",{signal:AbortSignal.timeout(3000)}).then(()=>process.exit(3)).catch(()=>console.log(2+2))
`,
      ]);
      if (result.exitCode !== 0 || (await result.stdout()).trim() !== "4")
        throw Error("Sandbox controls failed");
      const timeout = await box.runCommand("node", [
        "-e",
        "const r=require('node:child_process').spawnSync(process.execPath,['-e','while(true){}'],{timeout:200});if(r.error?.code!=='ETIMEDOUT')process.exit(4)",
      ]);
      if (timeout.exitCode !== 0) throw Error("Timeout check failed");
    } finally {
      await box.stop();
    }
    console.log({ run, elapsedMs: Math.round(performance.now() - start) });
  }
}
probe().catch(() => {
  console.error("Check sandbox opt-in, credentials and controls.");
  process.exitCode = 1;
});
