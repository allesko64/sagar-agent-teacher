# Tales of Sagar

**Bittu is a baby turtle learning JavaScript. You’re his teacher.**

> “Mujhe teen shells chahiye the, par chaar mil gaye.”<br>
> _I wanted three shells, but I got four._

Your loop passes every test. Can you explain why [Bittu](docs/readme/lagoon.jpg) picks up an extra shell? Teach him out loud in English, Hindi, Hinglish or another supported language. **Sarvam** helps Bittu understand your explanation, try a change in his own editor and ask a follow-up question.

[**Play Tales of Sagar**](https://sagar.ayushlabs.tech/) · [**Try the Chapter 2 demo**](https://sagar.ayushlabs.tech/play?chapter=2) · [See the walkthrough](#one-lesson-from-code-to-conversation) · [Run locally](#run-locally)

<!-- Add [Watch the video](VIDEO_URL) above when the recording is ready. -->

|                                                           Sagar’s shell on day one                                                            |                                                            The island after 30 rounds                                                            |
| :-------------------------------------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------------------------------------: |
| [![Sagar asleep under an empty meadow with a single hammer marking the first plot](docs/readme/sagar-start.jpg)](docs/readme/sagar-start.jpg) | [![Sagar awake beneath a village of ten completed buildings connected by paths](docs/readme/sagar-complete.jpg)](docs/readme/sagar-complete.jpg) |

Sagar is the giant turtle carrying your island. Each **code → teach** pair unlocks a building action on his shell. Three stages finish a building. Ten chapters fill the island.

## Architecture

**Chapter 2 · Conditionals and Loops** is the hackathon demo. The learner’s solution runs in the browser. The server tests Bittu’s repaired program to check whether the learner’s explanation led to a working fix. This chapter needs [live Sarvam access](#enable-live-sarvam-assessment) for teaching. The nine AI chapters use ungraded voice practice.

[![A teaching round from Monaco and a local QuickJS worker through Next.js, Sarvam speech and reasoning, server-side verification, storage and spoken feedback](docs/readme/architecture.svg)](docs/readme/architecture.svg)

- **Browser.** [Monaco](apps/web/app/coding-lab.tsx) holds the learner’s draft. A [QuickJS worker](apps/web/runner/exercise.ts) runs the examples. React manages the lesson sequence and [Phaser](apps/web/features/game/scene.ts) draws the island.
- **Next.js.** [`POST /api/bittu`](apps/web/app/api/bittu/route.ts) binds a recording to a guest or signed-in learner, a round and an attempt revision. The [lesson engine](apps/web/server/bittu/engine.ts) controls the questions, repairs and score.
- **Storage.** [Postgres](apps/web/server/bittu/store.ts) holds attempts and mastery records. Local fixture mode uses PGlite. Signed-in learners can sync [Chapter 1 drafts](apps/web/lab/session.ts). Other drafts, the [island layout and building progress](apps/web/features/game/village.ts) stay in the browser.

## One lesson, from code to conversation

### 1. Write the working version

Open [**Conditionals and Loops**](https://sagar.ayushlabs.tech/play?chapter=2), choose a building and start **Number the shells**. For `n = 3`, the result should be `[0, 1, 2]`. Select **Run examples**. All four checks must pass to unlock **Teach Bittu**. Editing the file locks teaching again until that version passes.

<details>
<summary>Copy the working example to try the voice lesson</summary>

```js
function collect(n) {
  const values = [];
  for (let i = 0; i < n; i++) {
    values.push(i);
  }
  return values;
}
```

After the examples pass, select **Teach Bittu** and explain what repeats, what changes and when to stop. Watch what Bittu writes in `bittu.js`. If you’re running the app locally, [enable Sarvam](#enable-live-sarvam-assessment) before teaching.

</details>

[![The coding lab showing a for loop in collect(n), four passing examples and the unlocked Teach Bittu button](docs/readme/coding-lab.png)](docs/readme/coding-lab.png)

### 2. Teach Bittu to debug

Bittu’s [first attempt](docs/readme/first-bug.png) keeps collecting shell zero. The learner explains why in Hinglish and asks him to add `i++`. The green line shows that repair. Then Bittu tries a new version with `i <= n`. Can you explain where the fourth shell comes from?

[![A Hinglish conversation beside Bittu’s code diff showing the added increment and the new inclusive boundary](docs/readme/teaching.png)](docs/readme/teaching.png)

### 3. See what the tests couldn’t tell you

The learner tells Bittu to change `<=` to `<`. His program passes **6 of 6 checks**, yet the teaching score is **90/100**. The learner gave the right fix but skipped the reason on the second question. When `i` reaches 3, `3 <= 3` is still true, so the loop collects one extra shell.

**Score breakdown** opens a downloadable `review.md` beside the conversation. The score appears immediately. A separate coaching request quotes the learner’s answer and suggests an improvement in English and, when available, their chosen language. If coaching fails, the learner can retry without repeating the lesson.

[![The review.md panel showing 90 out of 100, ten missing reasoning points and feedback in English and Roman Hinglish](docs/readme/review.png)](docs/readme/review.png)

_Captured from the running app. The completed island uses the full-access layout. The teaching walkthrough uses scripted transcripts, model decisions and feedback with the actual lesson engine, QuickJS checks and scoring rules._

## Design choices

**Teach through a mistake.** The [lesson templates](apps/web/server/bittu/topics/loops.ts) can express the same task with a `for` or `while` loop. Bittu can miss an update, use the wrong boundary or take the wrong step. **Previous fix** lets learners inspect a repair separately from the next challenge.

**Keep the original words.** A learner can say _“i badal nahi raha”_ and keep the variable name intact. **Your transcript** shows what speech recognition returned. Learners can pin Roman or Devanagari Hinglish if [automatic detection](apps/web/server/bittu/response-mode.ts) misreads a short answer. The [language menu](apps/web/bittu/languages.ts) offers 23 base languages and 11 mixed modes. Spoken replies are available for 11 base languages.

**Give credit for the explanation.** The [rubric](apps/web/server/bittu/prompts.ts) separates explaining the concept (25), finding the bug (25), reasoning (20), proposing a solution (20) and passing code checks (10). A pass also requires both core bugs to be diagnosed and repaired, evidence of reasoning and every code check to pass. The [assessment guide](docs/bittu-teaching.md#one-exchange) covers thresholds and retries.

**Protect the learner’s work.** The teaching request includes [structural cues](apps/web/bittu/contract.ts) such as “uses a for loop”. The learner’s source stays out of the model prompt. In Chapter 2, Sagar sends submitted audio to Sarvam and stores no raw recordings on its server. Attempts expire after an hour of inactivity. The server clears expired attempts when a lesson opens and keeps a separate mastery record. Optional browser captions may process speech online.

## How Sarvam powers Bittu’s coding agent

Two model calls run in parallel on each debugging turn. **Prism** checks what the learner explained. **105B** decides what Bittu should try next. The [Sarvam adapter](apps/web/server/bittu/sarvam.ts) validates both responses before the lesson advances.

| Component                                     | Responsibility in the lesson                                                                                                                                                                                            |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Saaras v4** · `saaras:v4`                   | Transcribes a submitted voice note in `codemix` mode. The original transcript is the evidence used for assessment.                                                                                                      |
| **Sarvam Prism** · `sarvam-prism`             | Evaluates separate questions about relevance, diagnosis, reasoning and the proposed fix. Each positive decision needs a probability of at least 0.70.                                                                   |
| **Sarvam 105B** · `sarvam-105b-conversations` | Chooses a permitted loop style, question focus and edit. A separate [review request](apps/web/server/bittu/review.ts) generates targeted coaching after scoring.                                                        |
| **Sarvam Translate and Mayura**               | Supply an optional English translation for evaluation and [localize lesson text](apps/web/server/bittu/localization.ts). Roman and Devanagari Hinglish use [paired, authored lines](apps/web/server/bittu/hinglish.ts). |
| **Bulbul v4 Flash** · `bulbul:v4-flash`       | Reads new replies aloud. Learners can mute or replay them. Roman Hinglish stays on screen while the paired Devanagari line is used for speech.                                                                          |

For example, 105B can propose this action during a debugging turn.

```json
{ "style": "while", "focus": "reason", "edit": "repair" }
```

The server accepts the repair only when Prism also credits the proposed solution. It renders the JavaScript from an approved template. Only that program enters the verifier. The server owns the final grade and records mastery once per learner, topic and round.

## Beyond the demo

The **nine AI chapters** contain **27 coding exercises** and **164 public examples** across [AI Agents](apps/web/lab/catalog.ts) and [Chapters 3–10](apps/web/lab/ai-tasks.ts). They use local voice practice after coding. Sarvam assessment and the bilingual score report are available in all three Chapter 2 rounds.

<details>
<summary>Explore the six-week AI syllabus</summary>

The [lessons](apps/web/lab/ai-lessons.ts) follow a Pune delivery team building a dispatch assistant. Each chapter ends with an interview exercise. The examples use fixed inputs so learners can replay failures without paid infrastructure.

| Week | Chapters                                      | What the learner builds                                                         |
| ---- | --------------------------------------------- | ------------------------------------------------------------------------------- |
| 1    | 1 · AI Agents and 3 · Context & Memory        | A bounded sensor loop, scoped recall and a specialist handoff                   |
| 2    | 4 · Data Ingestion and 5 · Search & Retrieval | A versioned index, access checks, ranked retrieval and citation verification    |
| 3    | 6 · Agent Evaluations and 7 · Agent Security  | Trace comparisons, judge calibration, regression checks and tool permissions    |
| 4    | 8 · Deployment & CI/CD                        | Request validation, a deduplicated job queue and a release gate                 |
| 5    | 9 · Scaling & Alerts                          | Trace summaries, request budgets, caching and bounded batches                   |
| 6    | 10 · Production Capstone                      | A release review, a cost and latency decision, and a grounded answer or refusal |

[![Context and Memory lesson beside JavaScript that recalls the latest fact for the correct shop](docs/readme/ai-lab.png)](docs/readme/ai-lab.png)

</details>

## Run locally

Use **Node.js 22.14+** and **Corepack**. From the repository root, run

```sh
corepack pnpm install --frozen-lockfile
corepack pnpm lab
```

Open [the bookshelf](http://127.0.0.1:3000/) or go directly to [Chapter 2](http://127.0.0.1:3000/play?chapter=2). Without provider keys, try [AI Agents](http://127.0.0.1:3000/play) for the full code, practice and build sequence. Chapter 2 still runs coding examples, but its teaching step requires Sarvam. Allow microphone access for spoken answers. Local mode uses two test profiles and PGlite on the loopback interface.

### Enable live Sarvam assessment

Set these server variables in `apps/web/.env.local` using the [environment template](apps/web/.env.example), then restart `corepack pnpm lab`. Keep the key out of Git. Live requests consume provider quota.

```dotenv
SARVAM_API_KEY=your_sarvam_key
ENABLE_MODEL=1
ENABLE_VOICE=1
KURMA_PAUSE=0
```

Start with the [working example](#1-write-the-working-version). In the lesson language menu, choose **Hinglish (Roman)** to match the screenshots. Record, review and send each answer. After two to four debugging questions, open **Score breakdown**.

<details>
<summary>Checks and deployment checklist</summary>

```sh
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm test
corepack pnpm build
corepack pnpm exec playwright install chromium --only-shell
corepack pnpm e2e
```

The web build prepares Monaco and QuickJS and validates the exercise catalog. For browser tests without a build, run `corepack pnpm prepareweb` first. The [Playwright suite](playwright.config.ts) uses an in-memory database on a separate local server with live providers disabled. [Bittu tests](tests/bittu.spec.ts) exercise transcript display, code diffs and feedback with controlled responses.

1. Use `apps/web` as the Vercel root with access to the workspace, including the root scripts and development dependencies. Run `pnpm build` from that directory. The web app calls Sarvam directly through Next.js. The standalone `apps/voice` test room is separate.
2. Configure `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` and a pooled `DATABASE_URL`. Keep `KURMA_LOCAL=0`. Apply the [migrations](apps/web/server/migrations) with `corepack pnpm migrate` from the repository root. Supply the direct `MIGRATION_DATABASE_URL` only to that job.
3. Set the [Sarvam variables](#enable-live-sarvam-assessment) on the server and choose the daily turn budget in the [environment template](apps/web/.env.example). The browser examples and Chapter 2 teaching flow do not require Vercel Sandbox.
4. On the hosted preview, check [`GET /api/ready`](apps/web/app/api/ready/route.ts) for HTTP 200 with `ready` and `voiceConfigured` both true. This checks schema access and local configuration. Verify sign-in and a real spoken exchange separately.
5. On HTTPS, run the [shell exercise](#1-write-the-working-version), send a voice answer and check the transcript, spoken reply, code change and score review. Complete the building action and reload the island on the same device.

</details>
