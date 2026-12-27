import { useCallback, useEffect, useRef, useState } from "react";

function release(stream: MediaStream) {
  for (const track of stream.getTracks()) track.stop();
}

function micError(error: unknown) {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "SecurityError")
      return "Allow microphone access in your browser, then try again.";
    if (error.name === "NotFoundError") return "Connect a microphone and try again.";
    if (error.name === "NotSupportedError") return "Microphone unavailable. Try another browser.";
    if (error.name === "NotReadableError")
      return "Your microphone is busy. Close other recording apps and try again.";
  }
  return "Couldn’t record. Check your microphone and try again.";
}

type Take = { blob: Blob; url: string; seconds: number };
type State =
  | { phase: "idle"; error?: string }
  | { phase: "requesting" | "finishing" }
  | { phase: "recording"; stream: MediaStream; started: number }
  | { phase: "review"; take: Take };

// Audio lives only in the open practice screen. A pending permission prompt
// can outlive that screen, so every attempt owns a cancellation token.
export function useRecording() {
  const [state, setState] = useState<State>({ phase: "idle" });
  const active = useRef<MediaRecorder | null>(null);
  const attempt = useRef(0);
  const url = state.phase === "review" ? state.take.url : undefined;

  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );

  const stop = useCallback(() => {
    const recorder = active.current;
    if (recorder?.state !== "recording") return;
    setState({ phase: "finishing" });
    recorder.stop();
    release(recorder.stream);
  }, []);

  useEffect(() => {
    function leave() {
      if (!document.hidden) return;
      if (active.current) stop();
      else {
        attempt.current++;
        setState((s) => (s.phase === "requesting" ? { phase: "idle" } : s));
      }
    }
    document.addEventListener("visibilitychange", leave);
    return () => {
      document.removeEventListener("visibilitychange", leave);
      attempt.current++;
      const recorder = active.current;
      if (recorder?.state === "recording") recorder.stop();
      if (recorder) release(recorder.stream);
      active.current = null;
    };
  }, [stop]);

  async function record() {
    if (active.current || state.phase === "requesting") return;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setState({ phase: "idle", error: "Use a browser with microphone support on HTTPS or localhost." });
      return;
    }
    const id = ++attempt.current;
    setState({ phase: "requesting" });
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (id !== attempt.current || document.hidden) {
        release(stream);
        return;
      }
      // Let the browser choose its native audio format (WebM, MP4, etc).
      const recorder = new MediaRecorder(stream);
      active.current = recorder;
      const chunks: Blob[] = [];
      const started = performance.now();
      recorder.ondataavailable = ({ data }) => {
        if (data.size && id === attempt.current) chunks.push(data);
      };
      recorder.onerror = () => {
        if (id !== attempt.current) return;
        attempt.current++;
        release(recorder.stream);
        active.current = null;
        setState({ phase: "idle", error: "Recording interrupted. Try again." });
      };
      recorder.onstop = () => {
        if (id !== attempt.current) return;
        release(recorder.stream);
        active.current = null;
        const seconds = (performance.now() - started) / 1000;
        if (!chunks.length || seconds < 0.25) {
          setState({ phase: "idle", error: "Too short to hear. Try again." });
          return;
        }
        const blob = new Blob(chunks, { type: chunks[0].type || recorder.mimeType });
        setState({ phase: "review", take: { blob, url: URL.createObjectURL(blob), seconds } });
      };
      recorder.start();
      setState({ phase: "recording", stream, started });
    } catch (error) {
      if (stream) release(stream);
      if (id !== attempt.current) return;
      active.current = null;
      setState({ phase: "idle", error: micError(error) });
    }
  }
  return { state, record, stop, discard: () => setState({ phase: "idle" }) };
}
