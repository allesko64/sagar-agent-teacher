import { useCallback, useEffect, useRef, useState } from "react";
import type { Language } from "../../bittu/languages";

export function useQuestionAudio() {
  const current = useRef<AbortController | null>(null);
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

  async function play(id: string, position: number, language: Language) {
    stop();
    if (index === position) return;
    const controller = new AbortController();
    current.current = controller;
    setIndex(position);
    function failed() {
      if (controller.signal.aborted) return;
      stop();
      setError("Audio unavailable. You can still read the question.");
    }
    try {
      const response = await fetch("/api/bittu", {
        method: "POST",
        headers: { "content-type": "application/json", "x-bittu": "1", "x-bittu-language": language },
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]),
        body: JSON.stringify({ play: id, index: position }),
      });
      if (!response.ok || response.headers.get("content-type") !== "audio/wav") return failed();
      const blob = await response.blob();
      if (controller.signal.aborted) return;
      const player = new Audio();
      const url = URL.createObjectURL(blob);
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
      player.onerror = failed;
      player.src = url;
      await player.play();
    } catch {
      failed();
    }
  }
  return { play, stop, index, error };
}
