export interface Speech {
  transcribe: (wav: Buffer) => Promise<string>;
  respond: (question: string) => Promise<string>;
  speak: (text: string) => Promise<Buffer>;
}
export async function exchange(speech: Speech, wav: Buffer) {
  const question = await speech.transcribe(wav);
  if (!question.trim()) return null;
  const text = await speech.respond(question);
  return { question, text, wav: await speech.speak(text) };
}
export function sarvam(): Speech {
  async function call(path: string, payload: FormData | object) {
    const key = process.env.SARVAM_API_KEY;
    if (
      !key ||
      process.env.ENABLE_VOICE !== "1" ||
      process.env.ENABLE_MODEL !== "1" ||
      process.env.KURMA_PAUSE === "1"
    )
      throw Error("Speech disabled");
    const headers = new Headers({ "api-subscription-key": key });
    if (!(payload instanceof FormData)) headers.set("Content-Type", "application/json");
    const res = await fetch("https://api.sarvam.ai/" + path, {
      method: "POST",
      headers,
      body: payload instanceof FormData ? payload : JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw Error("Provider unavailable");
    return res.json();
  }
  return {
    async transcribe(wav) {
      const form = new FormData();
      form.set("file", new Blob([new Uint8Array(wav)], { type: "audio/wav" }), "turn.wav");
      form.set("model", "saaras:v4");
      form.set("mode", "codemix");
      form.set("language_code", "hi-IN");
      return (await call("speech-to-text", form)).transcript;
    },
    async respond(question) {
      const result = await call("v2/chat/completions", {
        model: "sarvam-105b-conversations",
        max_tokens: 96,
        messages: [
          {
            role: "system",
            content:
              "Explain agent loops briefly in conversational Hindi and English. Ask a guiding question.",
          },
          { role: "user", content: question.slice(0, 600) },
        ],
      });
      return result.choices[0].message.content;
    },
    async speak(text) {
      const result = await call("text-to-speech", {
        model: "bulbul:v4-flash",
        target_language_code: "hi-IN",
        text,
        speech_sample_rate: 24000,
        output_audio_codec: "wav",
      });
      return Buffer.from(result.audios[0], "base64");
    },
  };
}
export function encode(samples: Buffer) {
  const h = Buffer.alloc(44);
  h.write("RIFF");
  h.writeUInt32LE(36 + samples.length, 4);
  h.write("WAVEfmt ", 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(16000, 24);
  h.writeUInt32LE(32000, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(samples.length, 40);
  return Buffer.concat([h, samples]);
}
