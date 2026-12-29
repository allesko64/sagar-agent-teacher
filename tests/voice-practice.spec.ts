import { expect, type Page, test } from "@playwright/test";
import { answers } from "./answers";
import { solveExercise } from "./solve";

test.use({
  launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
  reducedMotion: "reduce",
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

async function enter(page: Page) {
  await page.goto("/play");
  await button(page, "Buildings").click();
  await button(page, "Choose Palace").click();
  const code = button(page, "Code");
  await expect(page.locator(".labbar")).toBeVisible();
  if (await code.isVisible()) await code.click();
  await solveExercise(page, answers.decision);
  await button(page, "Teach Bittu").click();
  await expect(page.getByRole("dialog")).toContainText("Any language");
}

test("practice records locally, plays back, deletes and releases the microphone", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const media = navigator.mediaDevices;
    const capture = media.getUserMedia.bind(media);
    media.getUserMedia = async (options) => {
      const stream = await capture(options);
      const root = document.documentElement;
      root.dataset.mic = "live";
      const track = stream.getAudioTracks()[0];
      const stop = track.stop.bind(track);
      track.stop = () => {
        stop();
        root.dataset.mic = track.readyState;
      };
      return stream;
    };
  });
  await enter(page);
  const root = page.locator("html");
  const take = page.locator(".teaching audio");
  await expect(root).not.toHaveAttribute("data-mic", "live");
  await expect(
    page.locator(".bittu-chat input, .bittu-chat textarea, .bittu-chat [contenteditable]"),
  ).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await button(page, "Start recording").click();
  await expect(root).toHaveAttribute("data-mic", "live");
  await expect(page.locator(".voice-time")).toHaveText(/00:0[1-9]/);
  await button(page, "Stop recording").click();
  await expect(root).toHaveAttribute("data-mic", "ended");
  await expect(take).toHaveAttribute("src", /^blob:/);
  await button(page, "Play recording").click();
  await expect
    .poll(() => take.evaluate((el) => (el as HTMLAudioElement).currentTime))
    .toBeGreaterThan(0);
  await button(page, "Delete recording").click();
  await expect(take).toHaveCount(0);
  await button(page, "Start recording").click();
  await expect(page.locator(".voice-time")).toHaveText(/00:0[1-9]/);
  await button(page, "Stop recording").click();
  await button(page, "Record again").click();
  await expect(root).toHaveAttribute("data-mic", "live");
  await page.keyboard.press("Escape");
  await expect(root).toHaveAttribute("data-mic", "ended");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // Restore the steady ocean before targeting the floating chalkboard again.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await button(page, "Teach Bittu").click();
  await expect(button(page, "Start recording")).toBeVisible();
  await expect(take).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("mobile microphone denial offers a retry without a typing fallback", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("Denied", "NotAllowedError");
    };
  });
  await enter(page);
  await button(page, "Start recording").click();
  await expect(
    page.getByText("Allow microphone access in your browser, then try again."),
  ).toBeInViewport();
  await expect(button(page, "Start recording")).toBeEnabled();
  await expect(page.locator(".bittu-chat").getByRole("textbox")).toHaveCount(0);
  await button(page, "Back to ocean").click();
  await expect(button(page, "Teach Bittu")).toBeVisible();
});

test("live captions and compact voice history stay beside the active draft", async ({ page }) => {
  await page.addInitScript(() => {
    window.speechSynthesis.speak = (voice) => {
      document.documentElement.dataset.question = voice.text;
    };
    window.speechSynthesis.cancel = () => {
      delete document.documentElement.dataset.question;
    };
    Object.defineProperty(window, "SpeechRecognition", {
      value: class {
        onresult?: (event: unknown) => void;
        start() {
          this.onresult?.({ results: [[{ transcript: "I check the kind first." }]] });
        }
        abort() {}
      },
    });
  });
  await enter(page);
  const chat = page.locator(".bittu-chat");
  await expect(chat).toBeVisible();
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-question", "How do I know which kind of reply I got?");
  await expect(page.locator(".teaching .filename")).toContainText("01-decision.js");
  await page.getByLabel("Live captions").selectOption("en-IN");
  for (let i = 0; i < 2; i++) {
    await button(page, "Start recording").click();
    await expect(root).not.toHaveAttribute("data-question", /.+/);
    await expect(page.locator(".voice-text")).toHaveText("I check the kind first.");
    await expect(page.locator(".voice-time")).toHaveText(/00:0[1-9]/);
    await button(page, "Stop recording").click();
    await button(page, "Send recording").click();
    await expect(root).toHaveAttribute(
      "data-question",
      i
        ? "Can you give me an example of a valid sensor request?"
        : "What should I do if the reply is missing?",
    );
  }
  await button(page, "Mute Bittu").click();
  await expect(root).not.toHaveAttribute("data-question", /.+/);
  await expect(chat.locator(".bittu-answer")).toHaveCount(2);
  await expect(chat.locator(".bittu-line")).toHaveCount(3);
  await expect(chat.locator(".bittu-history")).toHaveCSS("font-size", "14px");
  await expect(chat.locator(".bittu-line").first()).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 375, height: 667 });
  await expect(chat.locator(".bittu-line").first()).toBeInViewport({ ratio: 1 });
  await button(page, "Code").click();
  await expect(page.locator(".teaching .workspace")).toBeVisible();
  await button(page, "Chat").click();
  await expect(chat.locator(".bittu-answer")).toHaveCount(2);
});
