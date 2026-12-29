# Bittu teaching tests

Open [Chapter 2](http://localhost:3000/play?chapter=2) and choose a building. Each round starts with a written exercise. Implement `collect(n)` and select **Run examples**. Passing every example unlocks **Teach Bittu** for that round. The three rounds cover counting up, counting down and collecting even numbers. Only structural cues such as a for loop, conditional or counter update leave the browser. Comments, literal values and raw source stay local. This summary is context, never grading evidence.

## Learning order

All ten chapters check the current solution in the browser’s QuickJS worker. Editing a passing file locks teaching until the current code passes. On reload the app rechecks a saved solution before resuming its unfinished teaching step. A failed check returns the learner to coding and keeps completed rounds intact. These are local progression checks on the public examples. They do not issue server-side coding credentials.

In the nine AI chapters, send a practice explanation and select the building action. In Chapter 2, pass Bittu’s assessment and select the building action. This completes the pair and opens the next coding exercise on the map. Reviewing an earlier round never advances the current one.

## Files to edit

- [prompts.ts](../apps/web/server/bittu/prompts.ts) contains the student system prompt, model context, Prism questions, explanation criteria, bug descriptions, Bittu's original English replies and the learner's retry guidance.
- [topics/loops.ts](../apps/web/server/bittu/topics/loops.ts) defines the code templates, starting misconception, required concepts and hidden inputs. [types.ts](../apps/web/server/bittu/types.ts) defines the lesson interface.
- [languages.ts](../apps/web/bittu/languages.ts) maps response modes to supported languages and voices. [response-mode.ts](../apps/web/server/bittu/response-mode.ts) detects mixed speech from transcripts. [hinglish.ts](../apps/web/server/bittu/hinglish.ts) pairs Roman and Devanagari lesson lines. [localization.ts](../apps/web/server/bittu/localization.ts) translates authored lesson text and validates the results.
- [engine.ts](../apps/web/server/bittu/engine.ts) owns turn limits, scoring, eligibility and QuickJS checks. [sarvam.ts](../apps/web/server/bittu/sarvam.ts) validates both model responses. [validation.ts](../apps/web/server/bittu/validation.ts) handles input limits.
- [route.ts](../apps/web/app/api/bittu/route.ts) binds requests to a Neon account or a guest cookie. [store.ts](../apps/web/server/bittu/store.ts) owns rate limits, session concurrency, transcript persistence and unique mastery records.
- [catalog.ts](../apps/web/lab/catalog.ts) contains the written tasks. [workshop.tsx](../apps/web/app/workshop.tsx) controls the learning order. [lesson.tsx](../apps/web/features/bittu/lesson.tsx) and [student-code.tsx](../apps/web/features/bittu/student-code.tsx) own the teaching screen.

## One exchange

1. A same-origin JSON request opens or resumes a server-owned attempt. The learner first explains the concept. No code or grade is supplied by the client.
2. The learner records, reviews and sends a voice answer. Optional browser captions show a preview. After sending, **Your transcript** shows the original Sarvam Saaras v4 text and its language. Select **Show full transcript** to expand a long answer. If transcription succeeds but grading fails, the text stays with the recording for review without adding a turn to the chat.
3. Prism checks independent yes/no criteria against the latest transcript. Positive evidence requires a probability of at least 0.70. Sarvam 105B chooses a supported program style, question focus and edit action. Bittu uses curated lines and allowed code edits. Neither provider can write arbitrary executable code, set the score, select a different topic or issue a reward.
4. The explanation is separate from the two to four debugging questions. Bittu starts with a missing or wrong counter update, or a boundary error if the learner described updating the counter but missed stopping. A repair requires both a student edit decision and a positive solution assessment. A correct repair is available in **Previous fix** before the next challenge. Incorrect suggestions keep the faulty code visible. Rejected audio, unrelated instructions, malformed responses and service failures consume no question.
5. The server runs the repaired file in a bounded QuickJS context with six hidden cases. The learner needs evidence from the opening, correct identification and repair of both required bugs, reasoning on at least one answer and every check passing. A score of 85 or more can finish after two questions. Questions three and four require 75. Failure after the fourth question offers a new attempt. A retry keeps the lab draft.
6. Explanation contributes 25 points. Identification, reasoning and solution quality contribute 25, 20 and 20 points respectively, averaged across follow-ups. Verification adds 10. Only a server pass unlocks the building action in this flow. Mastery is recorded once per owner, topic and round. The existing village and its visual rewards still use browser storage.

## Spoken replies

Bittu reads the opening question and new replies automatically in supported languages. The assessed lesson uses Bulbul v4 Flash. Practice uses the browser’s speech engine. Resuming a conversation or changing languages leaves previous replies silent.

The speaker beside **Conversation** mutes Bittu immediately and remembers the choice on this device. Unmuting enables future replies. Use the play button beside a message to hear it again or if the browser blocks autoplay. Recording, playing a voice note, leaving the lesson or hiding the tab stops Bittu’s voice.

## Code changes

When Bittu changes the program, **Changes** shows added lines in green with `+` and removed lines in red with `−`. **Current attempt** compares the new challenge with the last attempt. **Previous fix** compares just the repair with that same attempt. Select **Changes** again to read the program without highlights. The comparison survives reopening the lesson and clears when a new answer leaves the code unchanged.

In the coding lab, **Diff** shows changes as you type. It compares against the exercise starter in Chapter 1 and the draft you opened at the start of the session in Chapters 2–10.

## Score review

After either result, select **Score breakdown** to open `review.md` in the editor pane. Switch back with **bittu.js**. The Markdown preview shows all five point totals immediately. **Download review.md** saves the displayed report, including any quoted answers, to the learner's device.

Opening the report sends the attempt ID and active language to the existing Bittu endpoint. The server checks the owner, expiry and final status. [review.ts](../apps/web/server/bittu/review.ts) selects the opening and debugging answers that missed credit, along with the relevant question, bug and criteria. Sarvam 105B writes specific suggestions in English and the current response mode. English appears once when it is the selected language. Full marks get an extra practice challenge. Audio, lab drafts and private test inputs stay out of the review request.

The server keeps the latest complete review inside the expiring attempt. An uncached review has its own usage counter. The server tries translation if the second version is missing. If suggestions are unavailable, use **Retry feedback** without repeating an answer. Reviews never change scores, turns, mastery or the expiry time. The [Markdown viewer](../apps/web/features/bittu/score-document.tsx) renders the app's headings, score table, quotations and plain text without interpreting model-generated HTML or links.

## Language support

In **Teach Bittu**, use the globe menu next to **Problem statement**. **Auto-detect** starts in English and follows [Saaras v4 language detection](https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/how-to/specify-language-codes) on each turn. Bittu looks for English words beside Indian scripts or common Roman Hindi phrases alongside programming terms. A variable like `i` or `n` alone does not trigger a mixed reply. Short or ambiguous replies can be misclassified. Choose a language or mix to pin Bittu's replies, including the opening question. Speech recognition and optional browser captions use the base language. This choice is saved per learner in browser storage. You can switch during a lesson without spending a turn or losing a recording.

Under **Mixed with English**, choose **Hinglish (Roman)** or **Hinglish (देवनागरी)**. All three loop rounds use paired, authored lines that keep programming vocabulary in English. Both choices play the Devanagari version with Hindi voice settings. Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu also have English-mixed modes using [Mayura](https://docs.sarvam.ai/api/api-guides-tutorials/models/mayura). Language changes leave learner transcripts, marks and code intact.

Speech input and translated replies cover English and the 22 scheduled Indian languages, including Dogri (`doi-IN`). [Bulbul playback](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/how-to/set-the-language) is available for Bengali, English, Gujarati, Hindi, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil and Telugu. The other languages show **Text only** alongside Bittu's name. You can still record and replay your own voice.

- The optional `x-bittu-language` header accepts `auto`, a provider code or an allowlisted mixed mode. The server maps each mode to a provider code before calling speech, translation and grading services. Invalid client selections are rejected.
- Saaras uses code-mixed transcription. The original validated transcript stays in chat. For non-English speech, [Sarvam Translate](https://docs.sarvam.ai/api/api-guides-tutorials/models/sarvam-translate) supplies a temporary English translation to help both models. The original takes precedence. The English translation is checked for unsafe input and is never stored.
- The server translates a display copy of the problem, Bittu's messages and review hints. It checks numeric literals and loop bounds and falls back to English with a notice if a line fails. Only authored translations are cached. The scoring engine uses canonical questions, and code, lab cues, scores and controls stay unchanged.
- To listen, the client sends the attempt ID and Bittu message index. The server checks ownership, message role and language and returns a private WAV response. Playback and uncached language changes on open or resume have separate counters with the same per-minute and daily limits as submissions. Each translated view on open or resume uses at most one reservation. Cache hits are free.

## Running locally

Use the web environment template, with SARVAM_API_KEY, ENABLE_MODEL=1, ENABLE_VOICE=1 and KURMA_PAUSE=0. Apply the repository migrations with the direct migration URL for hosted Postgres. Local PGlite loads the same migrations at initialization. Restart an existing local fixture server after changing migrations. No Sarvam key belongs in client code.

Recordings are capped at 28 seconds in the UI and 1.5 MB at the route. Sending passes the audio to Sarvam. Sagar stores no raw audio on the server. Transcripts expire an hour after the last accepted turn and expired rows are removed on the next session open. The browser can retain local playback until exit. The guest cookie lasts one day. A failed transcription or assessment leaves the revision unchanged and still counts against the usage budget. Display translation and playback never advance a turn. The defaults are 10 submitted turns per minute and 60 per UTC day per owner, plus BITTU_DAILY_TURNS across all owners (300 by default).

## Adding a topic

1. Add the chapter index, stable topic ID and round count to [contract.ts](../apps/web/bittu/contract.ts). Use a new versioned ID if changing the meaning of persisted lesson state.
2. Add student dialogue and independent criteria to the prompts file and both Hinglish versions to the paired lines. Implement a Topic in the server topics directory and register it in [topics/index.ts](../apps/web/server/bittu/topics/index.ts). Use a trusted JavaScript entry point, serializable test inputs and expected values, an allowlist of styles, two core bugs and two extension questions. Render the repaired program for fault -1. The verifier calls the entry point with one argument, which can be an object.
3. Keep storage, voice transport and scoring shared. Run `corepack pnpm test` and `corepack pnpm typecheck`. [The registry test](../tests/bittu.test.ts) checks that each style passes its hidden cases and every intentional bug fails at least one case. Exercise both correct and incorrect spoken answers before enabling a new topic.
