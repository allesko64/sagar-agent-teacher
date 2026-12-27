# Bittu teaching tests

Open [Chapter 2](http://localhost:3000/play?chapter=2), choose a building, then use **Teach Bittu** in the existing lab. The three rounds cover counting up, counting down and collecting even numbers. Other chapters keep their existing practice flow. The lab draft is optional. Only structural cues such as a for loop, conditional or counter update leave the browser. Comments, literal values and raw source stay local. This summary is context, never grading evidence.

## Files to edit

- [prompts.ts](../apps/web/server/bittu/prompts.ts) contains the student system prompt, model context, Prism questions, explanation criteria, bug descriptions, Bittu's original English replies and the learner's retry guidance.
- [topics/loops.ts](../apps/web/server/bittu/topics/loops.ts) defines the code templates, starting misconception, required concepts and hidden inputs. [types.ts](../apps/web/server/bittu/types.ts) defines the lesson interface.
- [languages.ts](../apps/web/bittu/languages.ts) lists supported languages and voices. [localization.ts](../apps/web/server/bittu/localization.ts) translates authored lesson text and validates the results.
- [engine.ts](../apps/web/server/bittu/engine.ts) owns turn limits, scoring, eligibility and QuickJS checks. [sarvam.ts](../apps/web/server/bittu/sarvam.ts) validates both model responses. [validation.ts](../apps/web/server/bittu/validation.ts) handles input limits.
- [route.ts](../apps/web/app/api/bittu/route.ts) binds requests to a Neon account or a guest cookie. [store.ts](../apps/web/server/bittu/store.ts) owns rate limits, session concurrency, transcript persistence and unique mastery records.
- [lesson.tsx](../apps/web/features/bittu/lesson.tsx) and [student-code.tsx](../apps/web/features/bittu/student-code.tsx) own the teaching screen. The existing coding lab remains independent.

## One exchange

1. A same-origin JSON request opens or resumes a server-owned attempt. The learner first explains the concept. No code or grade is supplied by the client.
2. The learner records, reviews and sends a voice answer. Sarvam Saaras v4 transcribes it. Optional browser captions are a preview only. The speaker button requests a Bulbul v4 Flash reading of a saved Bittu message. This is a turn-based workflow, with no managed Voice Agent session.
3. Prism checks independent yes/no criteria against the latest transcript. Positive evidence requires a probability of at least 0.70. Sarvam 105B chooses a supported program style, question focus and edit action. Bittu uses curated lines and allowed code edits. Neither provider can write arbitrary executable code, set the score, select a different topic or issue a reward.
4. The explanation is separate from the two to four debugging questions. Bittu starts with a missing or wrong counter update, or a boundary error if the learner described updating the counter but missed stopping. A repair requires both a student edit decision and a positive solution assessment. A correct repair is available in **Previous fix** before the next challenge. Incorrect suggestions keep the faulty code visible. Rejected audio, unrelated instructions, malformed responses and service failures consume no question.
5. The server runs the repaired file in a bounded QuickJS context with six hidden cases. The learner needs evidence from the opening, correct identification and repair of both required bugs, reasoning on at least one answer and every check passing. A score of 85 or more can finish after two questions. Questions three and four require 75. Failure after the fourth question offers a new attempt. A retry keeps the lab draft.
6. Explanation contributes 25 points. Identification, reasoning and solution quality contribute 25, 20 and 20 points respectively, averaged across follow-ups. Verification adds 10. Only a server pass unlocks the building action in this flow. Mastery is recorded once per owner, topic and round. The existing village and its visual rewards still use browser storage.

## Language support

In **Teach Bittu**, use the globe menu next to **Problem statement**. **Auto-detect** starts in English and follows [Saaras v4 language detection](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/how-to/specify-language-codes) on each turn. Choose a language to pin it for speech recognition and all of Bittu's messages, including the opening question. This choice is saved per learner in browser storage. You can switch during a lesson without spending a turn or losing a recording. Browser live captions are optional, depend on device support and use the current lesson language.

Speech input and translated replies cover English and the 22 scheduled Indian languages, including Dogri (`doi-IN`). [Bulbul playback](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/how-to/set-the-language) is available for Bengali, English, Gujarati, Hindi, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu. The other languages show **Text only** alongside Bittu's name. You can still record and replay your own voice.

- The optional `x-bittu-language` header accepts `auto` or an allowlisted provider code. Missing or unrecognized detection results use English. Invalid client selections are rejected.
- Saaras uses code-mixed transcription. The original validated transcript stays in chat. For non-English speech, [Sarvam Translate](https://docs.sarvam.ai/api/api-guides-tutorials/models/sarvam-translate) supplies a temporary English translation to help both models. The original takes precedence. The English translation is checked for unsafe input and is never stored.
- The server translates a display copy of the problem, Bittu's messages and review hints. It checks numeric literals and loop bounds and falls back to English with a notice if a line fails. Only authored translations are cached. The scoring engine uses canonical questions, and code, lab cues, scores and controls stay unchanged.
- To listen, the client sends the attempt ID and Bittu message index. The server checks ownership, message role and language and returns a private WAV response. Playback and uncached language changes on open or resume have separate counters with the same per-minute and daily limits as submissions. Each translated view on open or resume uses at most one reservation. Cache hits are free.

## Running locally

Use the web environment template, with SARVAM_API_KEY, ENABLE_MODEL=1, ENABLE_VOICE=1 and KURMA_PAUSE=0. Apply the repository migrations with the direct migration URL for hosted Postgres. Local PGlite loads the same migrations at initialization. Restart an existing local fixture server after changing migrations. No Sarvam key belongs in client code.

Recordings are capped at 28 seconds in the UI and 1.5 MB at the route. Sending passes the audio to Sarvam. Sagar stores no raw audio on the server. Transcripts expire an hour after the last accepted turn and expired rows are removed on the next session open. The browser can retain local playback until exit. The guest cookie lasts one day. A failed transcription or assessment leaves the revision unchanged and still counts against the usage budget. Display translation and playback never advance a turn. The defaults are 10 submitted turns per minute and 60 per UTC day per owner, plus BITTU_DAILY_TURNS across all owners (300 by default).

## Adding a topic

1. Add the chapter index, stable topic ID and round count to [contract.ts](../apps/web/bittu/contract.ts). Use a new versioned ID if changing the meaning of persisted lesson state.
2. Add student dialogue and independent criteria to the prompts file. Implement a Topic in the server topics directory and register it in [topics/index.ts](../apps/web/server/bittu/topics/index.ts). Use a trusted JavaScript entry point, serializable test inputs and expected values, an allowlist of styles, two core bugs and two extension questions. Render the repaired program for fault -1. The verifier calls the entry point with one argument, which can be an object.
3. Keep storage, voice transport and scoring shared. Run `corepack pnpm test` and `corepack pnpm typecheck`. [The registry test](../tests/bittu.test.ts) checks that each style passes its hidden cases and every intentional bug fails at least one case. Exercise both correct and incorrect spoken answers before enabling a new topic.
