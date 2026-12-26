# Sagar · Implementation and verification record

## 26 December 2026 · Roadmap review

Type checking and 29 Vitest tests across five files passed in the local Windows workspace. The browser count below is the prior 25 December result. This review did not exercise hosted providers.

| Area | Confirmed locally | Open acceptance |
| --- | --- | --- |
| Voice practice | [Recorder](../apps/web/features/game/use-recording.ts) and [browser scenarios](../tests/voice-practice.spec.ts) cover local microphone permission, playback, deletion, retry and release. | Verify a managed Sarvam browser session with explicit consent, authenticated learner turns, interruption, cleanup and billing. |
| Teaching | The screen offers guest practice and a stopping-rule question after Workshop power. | Verify Prism decisions, 105B clarification and repair, trusted code tests, memory deletion and the one-time star. |
| Progression | [Current rules](../apps/web/lab/world.ts) open teaching and the raid together. | D8–D10 require verified teaching before a new raid and preserve past wins without inferring mastery. |
| Infrastructure | Git is initialized. The existing CI definition and legacy voice probe remain present. | Hosted CI, account entitlements, deployed Neon Auth, Vercel Sandbox and managed voice remain unverified here. |

## 25 December 2026 · Original A–D baseline

25 December 2026 IST · Local Windows workspace · Node 22.14.0 · pnpm 10.28.2 · Chromium · No production or preview deployment

A checked item in the roadmap has local implementation and local test evidence. Cloud acceptance remains separate. No account entitlements, billing balances or live audio are inferred from passing fixtures.

## Reproduction

Use [the setup and test commands](../README.md). The frozen install passed in a separate empty installation directory using the three package manifests and lockfile. The full web and voice builds passed. Type checking and Biome passed without warnings. Vitest passed 10 tests. Playwright passed 3 scenarios in 28.7 seconds. The persistent local server returned 200 for the home page and ready=true for the database probe.

| Item | Evidence | Remaining acceptance |
|---|---|---|
| A1 | [Sarvam event page](https://www.sarvam.ai/year-end-hackathon) confirms the learning track, a Dec 30 close, public repo and daily commits for scoring. The progress form asks for registered email, name, Discord username and a public repo, with team name, live URL and demo optional. | Final submission instructions are announced on Discord. Verify exact cutoff and account entitlements. No upgrades authorized. |
| A2 | Version pins, environment templates, frozen install and missing-setting test passed. | Git was subsequently initialized. Verify hosted CI separately. |
| A3 | Workflow configured. A temporary failing Vitest assertion returned exit 1 and was removed. Normal tests and both builds passed. | Run the workflow on a hosted branch to confirm CI behavior. |
| A4 | Local PGlite readiness passed. Application and migration URLs are distinct. | Connect a protected preview, write a preview-only row, verify branch isolation and exercise DB outage. |
| A5 | Live sandbox smoke script prepared with explicit opt-in. Local worker and interpreter tests exercised limits. | Verify Vercel network denial, timeout, cold and repeat durations, credential isolation and teardown on the actual service. |
| A6 | The legacy LiveKit probe compiled. Fake audio covered one turn and silence. | Superseded by the Sarvam Voice Agents proof. Verify server-side credentials, a bound tool call, a real spoken response, usage and session closure. |
| A7 | Normal suite uses fake sensor/model, injected runner, PGlite and fake speech. Disabled live provider paths tested without provider credentials. | Repeat on clean hosted CI. |
| A8 | Concurrent requests for one slot admit one. Expiration releases a hold. Route diagnostics log an event and request ID only. Rolling 24-hour check units are conservative. | Metering for continuous paid tutor sessions belongs to E/F. |
| B1 | Disposable PostgreSQL-compatible DB accepted new migration, repeat application preserved drafts and duplicate awards failed. | Test real Neon branch upgrade and restore before rollout. |
| B2 | Email signup, login, reset, verification prompts, sign-out and profile provisioning are implemented. | Real delivery, wrong password, verification and session renewal require Neon Auth. |
| B3 | OAuth start and cancellation flow implemented. Signed-out private route returned 401. | Configure Google provider and callback URLs. Test verified linking and cancellation. |
| B4 | Two local profiles cannot see one another's drafts or results. Cross-origin request returned 403. | Repeat with two real identities. Check future private message and voice session endpoints as they land. |
| B5 | Chromium exercised guest import, cross-context resume and a disconnected edit followed by save on reconnect. | Repeat on two physical devices against preview. |
| B6 | A stale save returns conflict with current source. Two browser contexts exercised the cloud choice. Local choice and copy controls provided. | Verify clipboard permissions on target devices. |
| B7 | Guest ran examples and imported work into a test identity. Account switching isolated saved work. | Repeat after real email registration. |
| C1 | Build validates the catalog. Negative fixtures reject duplicates, bad dependencies, cycles and empty starters. Public examples include their outputs. Private expectations stay out of source control. | Check deployment assets before opening the preview. |
| C2 | Primer, trace, three exercises, file comments and nine hints available. | Conduct a beginner walkthrough and revise confusing instructions. |
| C3 | Ten correct reruns per exercise and negative starter cases passed without AI calls. | None locally. |
| C4 | Chromium verified Monaco file switching, undo and redo, diff, reset cancellation, reset confirmation and recovery after an endless loop. The test checks uncaught page errors. | None locally. |
| C5 | Local bounded runner tested with syntax errors, timeout and excessive output. Provider outage simulated. | Real Sandbox isolation and cleanup remain unverified. |
| C6 | Printed success and malformed output rejected. Separate private fixtures passed positive and negative reference checks. | Load the private JSON into the server-only preview environment. |
| C7 | Playwright discarded a successful check response, recovered by ID and showed the saved revision. Unit tests verified idempotency and owner isolation. | None locally. |
| C8 | Two passes plus failure, infrastructure error and mid-run revision change did not power the chapter. Fresh complete batch passed in both DB tests and Chromium. | Exercise a real three-sandbox batch before release. |
| D1 | A table test covers every stage and fact transition. A new learner's raid save and raid check both return 403. A batch that includes the raid returns 400. | None locally. |
| D2 | A single check raced with Check all produced exactly one award for the shared task, 30 XP and 15 coins in total. A forced failure on the award insert left no progress, no award and an unchanged world revision. | Repeat the race against Neon with pooled connections. |
| D3 | Phaser 4.3.0 renders the [full-screen painted map](sagar-home.png). Chromium clicked the Workshop on the canvas, opened the lesson preview and entered Monaco. Ten round trips between the world and lab left one game canvas and no uncaught page errors. Every landmark also has a DOM button. | Check frame times on physical devices. |
| D4 | Two single passes followed by two Check all runs paid only the third task, then nothing. Feedback distinguishes a new pass, still passing, Workshop powered and the locked raid reason. A lost response is recovered by request ID, as in C7. | Watch a tester complete the tasks in different orders on preview. |
| D5 | A failed raid left all three chapter drafts unchanged. The repaired raid cleared once. Two replays paid nothing, ending at 50 XP and 25 coins in both the database test and Chromium. | Real Sandbox raid run. Supply raid private cases on the server. |
| D6 | A second page in the same session loaded swimming, raid cleared and 50 XP and 25 coins. Cues play only for a foreground result, never when a page loads. | Sign in on a second physical device against preview. |
| D7 | Rebuilding the new, partial and won checkpoints produced the expected stage and totals. Outside local mode `rebuild` rejects the request, and the route accepts it only in local mode from localhost. | Confirm on the production deployment that reset returns an error. |

Phase D local verification covered 19 passing Vitest tests and 5 passing Chromium scenarios. The map test also checked keyboard return to the editor, a 390 × 844 viewport, reduced motion, mute persistence and draft recovery. The raid test checked coin creation and cleanup after powering the Workshop. The unassisted keyboard-only walkthrough with a new learner remains open.

## Learner experience update

Local verification on 25 December 2026 covered 29 Vitest tests and 14 Chromium scenarios, all passing.

- A guest check opens sign-in, returns to the same task with the guest draft and runs the check, including when the first check response is lost. Drafts that would replace saved account work still need a choice. Tested with local profiles only. The email and Google routes need a real Neon Auth preview.
- Example results show input, expected and actual values, or the call order. Server checks list only the task, revision and result category, so private cases stay hidden.
- A first pass shows its building and reward in the lab. The map animation still plays on return.
- Sagar's eyes stay closed until the raid is cleared, unless petted. The win card opens on a timer and does not depend on the renderer. Saving the picture was tested. The system share sheet needs a check on a physical phone.

## Budget and access

Live checks are off by default. The lab uses two local fixture identities and a local subprocess for simulated server checks. It has no provider billing. Cloud limits and credit balances are unknown until the project accounts are connected. Keep provider secrets in the hosting environment or ignored files. Never commit the private fixture JSON or a signed voice session URL.

The local machine has an ignored `.local/private-cases.json`. Run `corepack pnpm exec tsx scripts/verify-cases.ts` to verify this set or a separately supplied `PRIVATE_CASES_JSON` without printing its contents. A fresh checkout needs that file provisioned separately for this optional command. The public CI suite uses tracked smoke fixtures only.
