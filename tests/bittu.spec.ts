import { expect, test } from "@playwright/test";
import { begin, respond } from "../apps/web/server/bittu/engine";
import { displayView } from "../apps/web/server/bittu/localization";
import { topics } from "../apps/web/server/bittu/topics";
import { answers } from "./answers";
import { solveExercise } from "./solve";

test.use({
  launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
  reducedMotion: "reduce",
});

// A silent PCM response lets Chromium exercise real playback without a provider.
function voiceClip() {
  const wav = Buffer.alloc(44 + 8000 * 8, 128);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write("WAVEfmt ", 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(8000, 24);
  wav.writeUInt32LE(8000, 28);
  wav.writeUInt16LE(1, 32);
  wav.writeUInt16LE(8, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(wav.length - 44, 40);
  return { contentType: "audio/wav", body: wav };
}

test("only a passing loops lesson unlocks construction and the lab draft is preserved", async ({
  page,
}) => {
  const lesson = topics.loops.lessons[0];
  let attempt = begin(lesson, ["draft", "for", "update"]);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const played: number[] = [];
  await page.addInitScript(() => {
    const play = HTMLAudioElement.prototype.play;
    HTMLAudioElement.prototype.play = function () {
      this.onplaying = () => {
        document.documentElement.dataset.bittu = "playing";
      };
      this.onpause = () => {
        document.documentElement.dataset.bittu = "paused";
      };
      return play.call(this);
    };
  });
  const root = page.locator("html");
  const diff = page.locator(".assessed .monaco-diff-editor .editor.modified");
  const changes = page.getByRole("button", { name: "Changes", exact: true });
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await page.route("**/api/bittu", async (route) => {
    const req = route.request();
    if (req.headers()["content-type"] === "application/json") {
      if (req.postDataJSON().play) {
        expect(req.postDataJSON().play).toBe(attempt.view.id);
        played.push(req.postDataJSON().index);
        return route.fulfill(voiceClip());
      }
      expect(req.postDataJSON()).toEqual({
        topic: "loops",
        round: 0,
        context: ["draft", "for", "update"],
        retry: null,
      });
    } else {
      expect(req.headers()["content-type"]).toMatch(/^audio\//);
      expect(req.headers()["x-revision"]).toBe(String(attempt.view.revision));
      attempt = await respond(
        lesson,
        attempt,
        { text: "Explain the loop", language: "en-IN" },
        async () => ({
          style: "while",
          edit: "repair",
          focus: "trace",
          relevant: true,
          opening: [true, true, true],
          marks: { diagnosis: true, reasoning: true, solution: true },
        }),
      );
    }
    await route.fulfill({ json: attempt.view });
  });
  await page.goto("/play?chapter=2");
  await click("Buildings");
  await click("Choose Palace");
  const draft = `${answers.shells} // private`;
  await solveExercise(page, draft);
  await click("Teach Bittu");
  await expect(page.getByText("Explain first")).toBeVisible();
  await expect(root).toHaveAttribute("data-bittu", "playing");
  const build = page.getByRole("button", { name: "Lay foundation" });
  for (let i = 0; i < 3; i++) {
    await click("Start recording");
    await expect(root).toHaveAttribute("data-bittu", "paused");
    await expect(page.locator(".voice-time")).toHaveText(/00:0[1-9]/);
    await click("Stop recording");
    await expect(build).toHaveCount(0);
    await expect(page.getByText("Send to see your transcript.")).toBeVisible();
    await click("Send recording");
    const answers = page.locator(".bittu-answer");
    await expect(answers).toHaveCount(i + 1);
    await expect(answers.last().getByText("Your transcript")).toBeVisible();
    await expect(answers.last().getByText("Explain the loop")).toHaveAttribute("lang", "en-IN");
    await expect(answers.last().getByRole("button", { name: "Play voice message" })).toBeVisible();
    if (i === 0) {
      await expect(root).toHaveAttribute("data-bittu", "playing");
      await click("Mute Bittu");
      await expect(root).toHaveAttribute("data-bittu", "paused");
      await expect(page.locator(".assessed .monaco-editor")).toBeVisible();
      await expect(changes).toHaveCount(0);
    }
    if (i === 1) {
      await expect(changes).toHaveAttribute("aria-pressed", "true");
      await expect(diff.locator(".line-delete:visible")).toContainText("i < n");
      await expect(diff.locator(".insert-sign:visible")).toHaveCount(2);
      await expect(diff.locator(".line-delete:visible")).toHaveCSS(
        "background-color",
        /rgba?\(248, 81, 73/,
      );
      await expect(diff.locator(".line-insert:visible").first()).toHaveCSS(
        "background-color",
        /rgba?\(46, 160, 67/,
      );
      await click("Previous fix");
      await expect(diff.locator(".line-delete:visible")).toHaveCount(0);
      await expect(diff.locator(".insert-sign:visible")).toHaveCount(1);
      await click("Changes");
      await expect(diff).toHaveCount(0);
      await expect(page.locator(".assessed .monaco-editor .view-lines")).toContainText("i++");
      await click("Changes");
      await click("Current attempt");
      await expect(diff.locator(".delete-sign:visible")).toBeVisible();
      expect(played).toEqual([0, 2]);
      await click("Unmute Bittu");
    }
  }
  await expect(page.locator(".bittu-result")).toContainText("100/100");
  await expect(root).toHaveAttribute("data-bittu", "playing");
  await expect(diff.locator(".line-delete:visible")).toContainText("i <= n");
  await expect(diff.locator(".insert-sign:visible")).toHaveCount(1);
  await click("Coding lab");
  await expect(root).toHaveAttribute("data-bittu", "paused");
  await click("Plain text");
  await expect(page.getByLabel("Plain code")).toHaveValue(draft);
  await click("Teach Bittu");
  await page.setViewportSize({ width: 375, height: 667 });
  await expect(page.getByText("Your transcript")).toHaveCount(3);
  await expect(page.getByText("Explain the loop", { exact: true })).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Play voice message" })).toHaveCount(0);
  await expect(page.locator(".bittu-result")).toBeInViewport();
  await click("Code");
  await expect(changes).toBeInViewport({ ratio: 1 });
  await expect(diff.locator(".line-delete:visible")).toBeInViewport();
  await click("Chat");
  await build.click();
  await expect(page.locator(".launch")).toHaveAccessibleName(/Palace.*1\/3/);
  expect(played).toEqual([0, 2, 6]);
  expect(errors).toEqual([]);
});

test("a blocked Hinglish opening can be replayed on tap and mute survives reopening", async ({
  page,
}) => {
  const view = await displayView(begin(topics.loops.lessons[0], []).view, "hinglish");
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  let requests = 0;
  await page.addInitScript(() => {
    const play = HTMLAudioElement.prototype.play;
    HTMLAudioElement.prototype.play = () => {
      HTMLAudioElement.prototype.play = play;
      return Promise.reject(new DOMException("Tap required", "NotAllowedError"));
    };
  });
  await page.route("**/api/bittu", async (route) => {
    const req = route.request();
    if (!req.postDataJSON().play) return route.fulfill({ json: view });
    expect(req.headers()["x-bittu-language"]).toBe("hinglish");
    requests++;
    return route.fulfill(voiceClip());
  });
  await page.goto("/play?chapter=2");
  await click("Buildings");
  await click("Choose Palace");
  await solveExercise(page, answers.shells);
  await click("Teach Bittu");
  await expect(page.getByText(/Tap play beside Bittu/)).toBeVisible();
  await click("Read question aloud");
  await expect(page.getByLabel("Stop question audio")).toBeVisible();
  await click("Mute Bittu");
  await click("Coding lab");
  await click("Teach Bittu");
  await expect(page.getByLabel("Unmute Bittu")).toBeVisible();
  await expect(page.getByLabel("Read question aloud")).toBeDisabled();
  expect(requests).toBe(1);
});

test("shows the original transcript on retry and replaces browser captions on send", async ({
  page,
}) => {
  const { view } = begin(topics.loops.lessons[0], []);
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  const transcript = { text: "हर बार i को एक से बढ़ाओ।", language: "hi-IN" as const };
  const longAnswer = "जब तक i < n है, loop चलाओ और हर बार i को एक से बढ़ाओ। ".repeat(10).trim();
  await page.addInitScript(() => {
    Object.defineProperty(window, "SpeechRecognition", {
      value: class {
        onresult?: (event: unknown) => void;
        start() {
          this.onresult?.({ results: [[{ transcript: "Browser guess" }]] });
        }
        abort() {}
      },
    });
  });
  let uploads = 0;
  await page.route("**/api/bittu", async (route) => {
    if (
      route.request().headers()["content-type"] === "application/json" &&
      route.request().postDataJSON().play
    )
      return route.fulfill(voiceClip());
    if (route.request().headers()["content-type"].startsWith("audio/")) {
      if (++uploads === 1) {
        return route.fulfill({ status: 502, json: { error: "Please retry.", transcript } });
      }
      view.messages.push(
        { role: "learner", text: longAnswer, language: "hi-IN" },
        { role: "bittu", text: "What should I change?" },
      );
      view.revision++;
      view.questions++;
      view.status = "debug";
    }
    await route.fulfill({ json: view });
  });
  await page.goto("/play?chapter=2");
  await click("Buildings");
  await click("Choose Palace");
  await solveExercise(page, answers.shells);
  await click("Teach Bittu");
  await page.setViewportSize({ width: 375, height: 667 });
  await page.getByLabel(/Live captions/).check();
  const record = async () => {
    await click("Start recording");
    await expect(page.getByText("Browser guess")).toBeVisible();
    await expect(page.locator(".voice-time")).toHaveText(/00:0[1-9]/);
    await click("Stop recording");
    await click("Send recording");
  };
  await record();
  const history = page.getByRole("log", { name: "Conversation history" });
  await expect(page.getByText(transcript.text)).toBeInViewport();
  await expect(history.getByText("Your transcript")).toHaveCount(0);
  await expect(page.getByText("Browser guess")).toHaveCount(0);
  await click("Delete recording");
  await expect(page.getByText(transcript.text)).toHaveCount(0);
  await expect(page.getByText("Please retry.")).toHaveCount(0);
  await record();
  await expect(history.getByText("Your transcript")).toBeInViewport({ ratio: 1 });
  await expect(history.getByText("Hindi", { exact: true })).toBeInViewport();
  await expect(history.getByText(longAnswer)).toHaveAttribute("lang", "hi-IN");
  await expect(history.getByText("What should I change?")).toBeInViewport();
  await click("Show full transcript");
  const fullText = history.getByText(longAnswer);
  await expect.poll(() => fullText.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true);
  await click("Show less");
  await expect(page.getByText("Browser guess")).toHaveCount(0);
  await expect(page.getByLabel("Start recording")).toBeInViewport();
});

test("score breakdown opens a bilingual Markdown file, retries feedback and returns to code", async ({
  page,
}) => {
  const lesson = topics.loops.lessons[0];
  let attempt = begin(lesson, []);
  for (const text of [
    "Loop repeat karo, i badhao aur n par ruk jao.",
    "Counter ko increment karo.",
    "i < n use karo.",
    "Zero se start karo.",
    "i ko increase karo.",
  ]) {
    attempt = await respond(lesson, attempt, { text, language: "hinglish" }, async () => ({
      relevant: true,
      style: "while",
      focus: "trace",
      edit: "repair",
      opening: [true, true, true],
      marks: { diagnosis: true, reasoning: false, solution: true },
    }));
  }
  const { view } = attempt;
  expect(view.status).toBe("retry");
  const english = "Explain why the counter must change. If i stays at zero, the loop cannot reach n.";
  const local =
    "Counter badalna kyun zaroori hai? Agar i zero hi rahega, toh loop kabhi n tak nahi pahunchega.";
  let reviews = 0;
  await page.route("**/api/bittu", async (route) => {
    const req = route.request();
    const body = req.postDataJSON();
    const mode = req.headers()["x-bittu-language"];
    if (body.play) return route.fulfill(voiceClip());
    if (body.review) {
      expect(body).toEqual({ review: view.id });
      if (++reviews === 1) return route.fulfill({ status: 503, json: { error: "Unavailable" } });
      return route.fulfill({
        json: {
          language: mode,
          notes: [
            {
              turn: 1,
              title: "Question 1 · Reasoning",
              english,
              local: mode === "hinglish" ? local : undefined,
            },
          ],
        },
      });
    }
    if (body.retry) return route.fulfill({ json: begin(lesson, []).view });
    return route.fulfill({ json: await displayView(view, mode === "en-IN" ? "en-IN" : "auto") });
  });
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  await page.goto("/play?chapter=2");
  await click("Buildings");
  await click("Choose Palace");
  await solveExercise(page, answers.shells);
  await click("Teach Bittu");
  await expect(page.locator(".bittu-result")).toContainText("80/100");
  expect(reviews).toBe(0);
  await click("Score breakdown");
  const preview = page.getByRole("region", { name: "Markdown preview" });
  await expect(preview.getByRole("heading", { name: "Score breakdown" })).toBeVisible();
  await expect(preview.getByRole("row", { name: "Reasoning 0 / 20" })).toBeVisible();
  await click("Retry feedback");
  await click("AI feedback");
  await expect(preview.getByText(english)).toBeInViewport();
  await expect(preview.getByText(local)).toBeInViewport();
  await expect(preview.getByText(local)).toHaveAttribute("lang", "hi-Latn-IN");
  await expect(preview.getByRole("blockquote")).toHaveText("Counter ko increment karo.");
  const file = page.getByRole("link", { name: "Download review.md" });
  const download = page.waitForEvent("download");
  await file.click();
  expect((await download).suggestedFilename()).toBe("review.md");
  expect(decodeURIComponent((await file.getAttribute("href")) ?? "")).toContain("**Hinglish (Roman)**");
  await page.getByLabel("Lesson language").selectOption("en-IN");
  await expect(preview.getByText(english)).toBeVisible();
  await expect(preview.getByText(local)).toHaveCount(0);
  await click("bittu.js");
  await expect(page.locator(".assessed .monaco-diff-editor")).toBeVisible();
  await page.setViewportSize({ width: 375, height: 667 });
  await click("Chat");
  await click("Score breakdown");
  await expect(preview).toBeInViewport();
  await expect(preview.getByText(english)).toBeVisible();
  await expect(page.getByRole("button", { name: "bittu.js" })).toBeInViewport({ ratio: 1 });
  await click("Chat");
  await click("Try again");
  await expect(page.getByText("Explain first")).toBeVisible();
  await expect(preview).toHaveCount(0);
});

test("language selection keeps the same turn and only offers supported voices", async ({ page }) => {
  const { view } = begin(topics.loops.lessons[0], []);
  const pick = page.getByLabel("Lesson language");
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click();
  const played: string[] = [];
  await page.route("**/api/bittu", async (route) => {
    const req = route.request();
    const preference = req.headers()["x-bittu-language"];
    if ("play" in req.postDataJSON()) {
      expect(req.postDataJSON()).toEqual({ play: view.id, index: 0 });
      played.push(preference);
      return route.fulfill({ status: 503, json: { error: "Voice unavailable" } });
    }
    if (preference === "hinglish" || preference === "hinglish-deva") {
      return route.fulfill({ json: await displayView(view, preference) });
    }
    const language = preference === "auto" ? "en-IN" : preference;
    const text =
      language === "doi-IN"
        ? "इक लूप इक गैह्‌न गी कि’यां दोहरांदा ऐ?"
        : language === "hi-IN"
          ? "लूप कब रुकता है?"
          : view.messages[0].text;
    await route.fulfill({ json: { ...view, language, messages: [{ role: "bittu", language, text }] } });
  });
  await page.goto("/play?chapter=2");
  await click("Buildings");
  await click("Choose Palace");
  await solveExercise(page, answers.shells);
  await click("Teach Bittu");
  await expect(pick).toHaveValue("auto");
  await expect.poll(() => played).toEqual(["en-IN"]);
  await expect(pick.locator("option")).toHaveCount(35);
  await expect(pick.locator('optgroup[label="Mixed with English"] option')).toHaveCount(11);
  await pick.selectOption("doi-IN");
  await expect(page.getByText("Dogri · Text only")).toBeVisible();
  await expect(page.getByText(/इक लूप/)).toBeVisible();
  await expect(page.getByLabel("Read question aloud")).toHaveCount(0);
  await expect(page.getByText("Explain first")).toBeVisible();
  await click("Coding lab");
  await click("Teach Bittu");
  await expect(pick).toHaveValue("doi-IN");
  await pick.selectOption("hi-IN");
  await expect(page.getByText("लूप कब रुकता है?")).toBeVisible();
  await click("Read question aloud");
  await expect(page.getByRole("dialog", { name: "Teach Bittu" }).getByRole("alert")).toContainText(
    "Audio unavailable",
  );
  expect(played).toEqual(["en-IN", "hi-IN"]);
  await pick.selectOption("hinglish");
  await expect(page.getByText(/Loop ek step/)).toHaveAttribute("lang", "hi-Latn-IN");
  await click("Coding lab");
  await click("Teach Bittu");
  await expect(pick).toHaveValue("hinglish");
  await click("Read question aloud");
  await expect.poll(() => played).toEqual(["en-IN", "hi-IN", "hinglish"]);
  await expect(page.getByLabel("Start recording")).toBeEnabled();
  await page.setViewportSize({ width: 375, height: 667 });
  await pick.selectOption("hinglish-deva");
  await expect(page.getByText(/Loop एक step/)).toBeInViewport();
  await expect(page.getByText("Explain first")).toBeVisible();
  await expect(pick).toBeInViewport({ ratio: 1 });
  await pick.selectOption("auto");
  await expect(page.getByText(view.messages[0].text)).toBeVisible();
  await expect(page.getByLabel("Start recording")).toBeInViewport();
  await expect(pick).toBeInViewport();
});
