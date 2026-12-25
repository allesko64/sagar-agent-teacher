# Sagar · Agent Workshop

![Sagar’s empty meadow and first building plot](docs/iso-meadow.png)

Select the gold hammer on Sagar’s shell to pitch a starter tent and reveal the three lesson plots. Choose **Start Lab** to open the editor. **Back to Sagar** keeps your editor session open. Hover or focus a plot to see its name, or tap to inspect it.

Drag to pan, pinch or scroll to zoom, and double-click empty space to reset the view. Pick a building and use the two-arrow button to reveal the grid. Choose one of the eight plots to move onto open grass or swap places with another landmark. The tent and plot order are saved per browser profile. Earlier four-plot layouts keep their order and gain four open spaces. Signed-in task progress determines which landmarks are built, even on a new device.

Hover near a star to light up its constellation. Tap the open sky to launch a shooting star. Nearby taps draw [golden constellations](docs/sagar-sky.png) that fade after a few seconds.

The first chapter teaches how to interpret a model reply, call a tool and stop an agent loop. The model and sensor are deterministic. The coding checks run independently of AI services.

**Planned progression.** The [revised roadmap](./SAGAR_ROADMAP.md) puts Teach Bittu between the Workshop and the raid. Sarvam will help Bittu interpret a spoken explanation, ask follow-up questions and revise its own code. A verified repair supported by that explanation will unlock the raid. The local demo below still uses the earlier progression.

**Demo path.** Sign in to a local test profile, complete the three exercises and choose **Check all tasks**. The Workshop powers up on the map. Choose **Raid → Enter raid**, repair the stopping condition and check the task to wake Sagar. A win card then shows your island with a picture to save or share. Reopen it from **Raid → View win card**. Use **Journal** to inspect progress. Passing each task builds its landmark. Read the reply grows the Memory Tree, Call the sensor lights the Heart Core, and Stop the loop raises the Shield Dome.

[Placement grid](docs/iso-grid.png) · [Completed village preview](docs/iso-village.png) · [Art and prompts](docs/village-art.md)

## Bittu’s ocean

Choose Bittu’s portrait next to the raid button. The first crossing takes 3.6 seconds and the rest take 2.4 seconds until reload. Reduced motion skips the crossing. Tap the water, pop bubbles, scatter fish, tickle the starfish or pet Bittu. Choose Sagar’s portrait to return.

Select the chalkboard to **Teach Bittu**. Guests can explain a loop, and powering the Workshop unlocks the stopping-rule question. Tap the mic, speak in any language and tap again to stop. Play back, delete or replace your answer. Use HTTPS or localhost for microphone access. Audio stays in memory on your device until you leave the screen. This frontend preview has no transcription, AI feedback or new teaching rewards.

[Lagoon](docs/bittu-ocean.png) · [Voice practice preview](docs/bittu-voice.png) · [Ocean artwork and prompts](docs/bittu-art.md)

## Run locally

Use Node 22.14 and Corepack. From the repository root run

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm lab
```

Open [127.0.0.1:3000](http://127.0.0.1:3000). Guest mode runs examples and saves work in this browser. Choose **Check task** and then **Test profile one** to sign in. You return to the same task, your guest code comes along and the check runs. If the account already has saved work for a task, the lab asks which copy to keep. The two profiles share a local PGlite database under `apps/web/.local/db`. They are test identities accessible to anyone using that local server. Never expose the test server publicly. Use one local process per database directory.

The normal `corepack pnpm dev` command uses the configured Neon environment. Without credentials it supports guest practice. Fixture access is disabled in production and on Vercel. Never put real credentials into a test fixture.

## Checks

```sh
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
corepack pnpm exec playwright install chromium --only-shell
corepack pnpm e2e
```

The build generates the local Monaco assets and disposable QuickJS worker, validates the catalog, then compiles Next.js and the voice probe. Run the build or `corepack pnpm prepareweb` before standalone browser tests. Browser tests use port 3193, the `.next/e2e` build directory, two private browser contexts and an in-memory PGlite instance. They can run beside a local dev server. No production credentials are required.

## Preview deployment

1. Create a dedicated Neon preview branch and enable Neon Auth. Configure the preview origin, email verification and reset delivery. Enable Google with the callback URL supplied by Neon. Keep production and preview clients, secrets and origins separate.
2. Give the migration job the branch's direct connection in `MIGRATION_DATABASE_URL` and run `corepack pnpm migrate` from the root. Only the job needs DDL permission. Use a pooled, restricted application connection in `DATABASE_URL`. On a disposable branch, create a saved draft and reapply the migration to confirm preservation. Keep the source branch until verification finishes. Discard the disposable branch on failure. Never use a destructive down migration against live progress.
3. Set Vercel's root directory to `apps/web` and allow workspace files outside the root. Install using the workspace lockfile. Override the build command with `cd ../.. && corepack pnpm prepareweb && corepack pnpm exec tsx scripts/validate.ts && corepack pnpm --filter web build`. Set server variables from [the example](apps/web/.env.example) through the hosting dashboard. Generate an independent cookie secret of at least 32 characters per environment. Protect previews and restrict allowed OAuth origins.
4. Probe `GET /api/ready` for database access. Test email registration, password reset, Google cancellation, two separate accounts and cross-device restore. Verify that a preview-only draft cannot be found in production. The readiness endpoint checks configuration and database access only.
5. Keep Sandbox off until the plan and spend limits are confirmed. With a Vercel-authorized environment, set `ENABLE_SANDBOX=1` and `ALLOW_LIVE_PROBE=1` only for the smoke job and run `corepack pnpm exec tsx apps/web/server/probe.ts`. It creates two disposable sandboxes. Inspect timings and closure in Vercel. Record failures without secrets.
6. Supply `PRIVATE_CASES_JSON` as server-only JSON mapping decision, tool, loop and raid to nonempty arrays of {input, expected} using the shapes in [the catalog](apps/web/lab/catalog.ts). The tracked fixtures are public smoke cases. Keep private cases out of Git. Set `DAILY_CHECK_UNITS` from the available budget. Each task consumes one reservation for 24 hours, including failed attempts. A batch reserves three. This application limit does not measure the provider's CPU, transfer or billing. Set `KURMA_PAUSE=1` to block new checks.

## Private voice proof

Use the [voice environment template](apps/voice/.env.example) in a dedicated LiveKit test project. The installed LiveKit speech plugin lacked the requested v4 types, so the one-turn worker calls Sarvam REST directly. The full duplex experience belongs to Phase F.

Build the voice workspace and run `corepack pnpm --filter voice start` with the environment injected. Configure a unique test room and enable both speech and model flags only for a supervised run. Use `node apps/voice/dist/grant.js` in a private terminal to issue a two-minute tester token. Keep the token out of logs. Join that room using a trusted LiveKit test client supporting the `kurma.transcript` text topic. Speak a short Hindi-English question and check final text, audible playback, session closure and provider consumption. Pause or stop the worker when finished. No voice credits have been verified.

## Engineering notes

- [Task checklist](SAGAR_ROADMAP.md) and [verification record](docs/verification.md)
- [Game architecture](SAGAR_GAME_ARCHITECTURE.md)
- The app currently uses versioned SQL and parameterized queries shared by pg and PGlite. Draft, preference, check and recovery actions use one authenticated `POST /api/lab` endpoint. All account data is scoped by the verified identity.
- Local practice is bounded QuickJS execution in a Web Worker. Local profile checks use a separate child process with the same interpreter. Deployed checks require Vercel Sandbox with outbound access denied. Expected values and progress writes remain on the trusted server.
- Phase D world rules live in `apps/web/lab/world.ts`. The server derives the stage, unlocks and XP and coin totals from progress and unique reward events. Each first task pass pays 10 XP and 5 coins. Check all powers the Workshop and opens the raid. The raid pays 20 XP and 10 coins once. A complete run totals 50 XP and 25 coins.
- `apps/web/features/game` holds the scoped GameBus, full-screen Phaser scene, accessible map controls and Web Audio effects. The scene renders server snapshots and never changes progress. Original generated illustrations are packaged as WebP under `apps/web/public/game`. The asset manifest defines landmark positions, audio cues and image paths.
- In the local lab, a signed-in test profile can be reset to new, partial or won from the Account menu. The route accepts resets only in local mode from localhost.
