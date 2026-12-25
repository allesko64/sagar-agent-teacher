import { expect, it } from "vitest";
import { encode, exchange, sarvam } from "../apps/voice/speech";

it("plays a bounded fake turn without live keys and skips silence", async () => {
  const wav = encode(Buffer.alloc(3200));
  expect(wav.readUInt32LE(24)).toBe(16000);
  const fake = {
    transcribe: async () => "Loop kab rukega?",
    respond: async () => "Check your limit.",
    speak: async () => wav,
  };
  expect((await exchange(fake, wav))?.question).toBe("Loop kab rukega?");
  expect(await exchange({ ...fake, transcribe: async () => "" }, wav)).toBeNull();
  await expect(exchange(sarvam(), wav)).rejects.toThrow("disabled");
});
