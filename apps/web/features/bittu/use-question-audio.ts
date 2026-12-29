import { useCallback, useEffect, useRef, useState } from "react";
import { hasVoice, type ResponseMode } from "../../bittu/languages";

const muteKey = "bittu-voice-muted";

export function useQuestionAudio() {
  const current = useRef<AbortController | null>(null);
  const lastClip = useRef<{ key: string; blob: Blob } | null>(null);
  const [muted, setMuted] = useState(() => {
    try {
      return (localStorage.getItem(muteKey) ?? localStorage.getItem("kurma.muted")) === "1";
    } catch {
      return false;
    }
  });
  const [index, setIndex] = useState<number>();
  const [error, setError] = useState("");
  const stop = useCallback(() => {
    current.current?.abort();
    current.current = null;
    setIndex(undefined);
    setError("");
  }, []);
  useEffect(() => {
    const hide = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      current.current?.abort();
    };
  }, [stop]);

  function toggleMute() {
    stop();
    setMuted(!muted);
    try {
      localStorage.setItem(muteKey, muted ? "0" : "1");
    } catch {
      // The preference still applies to this conversation.
    }
  }

  async function play(id: string | undefined, position: number, text: string, language: ResponseMode) {
    if (muted || document.hidden || !hasVoice(language)) return;
    stop();
    const controller = new AbortController();
    current.current = controller;
    setIndex(position);
    function failed(blocked = false) {
      if (controller.signal.aborted) return;
      stop();
      setError(
        blocked
          ? "Tap play beside Bittu’s message to hear it."
          : "Audio unavailable. You can still read Bittu’s message.",
      );
    }
    try {
      if (!id) {
        // Practice uses the browser's speech engine instead of the lesson API.
        if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return stop();
        const voice = new SpeechSynthesisUtterance(text);
        voice.lang = language;
        voice.onend = stop;
        voice.onerror = (event) => failed(event.error === "not-allowed");
        controller.signal.addEventListener(
          "abort",
          () => {
            voice.onend = null;
            voice.onerror = null;
            window.speechSynthesis.cancel();
          },
          { once: true },
        );
        window.speechSynthesis.speak(voice);
        return;
      }
      // A browser may require a direct tap. Keep the latest WAV in memory so
      // a retry can play synchronously without another request to Sarvam.
      const key = `${id}:${position}:${language}`;
      if (lastClip.current?.key !== key) {
        const response = await fetch("/api/bittu", {
          method: "POST",
          headers: { "content-type": "application/json", "x-bittu": "1", "x-bittu-language": language },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
          body: JSON.stringify({ play: id, index: position }),
        });
        if (!response.ok || response.headers.get("content-type") !== "audio/wav") return failed();
        const blob = await response.blob();
        if (controller.signal.aborted) return;
        lastClip.current = { key, blob };
      }
      const player = new Audio();
      const url = URL.createObjectURL(lastClip.current.blob);
      controller.signal.addEventListener(
        "abort",
        () => {
          player.onended = null;
          player.onerror = null;
          player.pause();
          URL.revokeObjectURL(url);
        },
        { once: true },
      );
      player.onended = stop;
      player.onerror = () => failed();
      player.src = url;
      await player.play();
    } catch (e) {
      failed(e instanceof DOMException && e.name === "NotAllowedError");
    }
  }
  return { play, stop, index, error, muted, toggleMute };
}
