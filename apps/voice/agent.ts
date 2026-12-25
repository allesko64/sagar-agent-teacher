import { fileURLToPath } from "node:url";
import { cli, defineAgent, ServerOptions } from "@livekit/agents";
import {
  AudioFrame,
  AudioSource,
  AudioStream,
  LocalAudioTrack,
  RoomEvent,
  TrackKind,
  TrackPublishOptions,
  TrackSource,
} from "@livekit/rtc-node";
import { encode, exchange, sarvam } from "./speech.js";

// Phase A smoke room. Consume a single bounded utterance, then close the job.
export default defineAgent({
  entry: async (ctx) => {
    const room = ctx.room;
    if (!process.env.KURMA_PROBE_ROOM || ctx.job.room?.name !== process.env.KURMA_PROBE_ROOM) {
      ctx.shutdown("Not a test room");
      return;
    }
    const timer = setTimeout(() => ctx.shutdown("Probe expired"), 60000);
    const output = new AudioSource(24000, 1);
    ctx.addShutdownCallback(async () => {
      clearTimeout(timer);
      await output.close();
    });
    let claimed = false;
    room.on(RoomEvent.TrackSubscribed, async (track, _pub, participant) => {
      if (claimed || track.kind !== TrackKind.KIND_AUDIO || participant.identity !== "kurma-tester")
        return;
      claimed = true;
      try {
        const chunks: Buffer[] = [];
        let started = false,
          silence = 0;
        const stream = new AudioStream(track, { sampleRate: 16000, numChannels: 1, frameSizeMs: 20 });
        const reader = stream.getReader();
        try {
          while (true) {
            const { done, value: frame } = await reader.read();
            if (done) break;
            const loud = frame.data.some((x) => Math.abs(x) > 900);
            if (loud) started = true;
            if (!started) continue;
            chunks.push(
              Buffer.from(
                new Uint8Array(frame.data.buffer, frame.data.byteOffset, frame.data.byteLength),
              ),
            );
            silence = loud ? 0 : silence + 1;
            if (silence >= 40 || chunks.length >= 500) break;
          }
        } finally {
          await reader.cancel();
        }
        if (!chunks.length) return;
        const reply = await exchange(sarvam(), encode(Buffer.concat(chunks)));
        const me = room.localParticipant;
        if (!me || !reply) return;
        await me.sendText(reply.question + " → " + reply.text, { topic: "kurma.transcript" });
        const audio = LocalAudioTrack.createAudioTrack("teacher", output);
        await me.publishTrack(audio, new TrackPublishOptions({ source: TrackSource.SOURCE_MICROPHONE }));
        const start = reply.wav.indexOf("data") + 8;
        if (start < 8 || reply.wav.readUInt32LE(24) !== 24000) throw Error("Unexpected audio");
        for (let i = start; i + 1 < reply.wav.length; i += 960) {
          const block = new Int16Array(480);
          reply.wav.copy(Buffer.from(block.buffer), 0, i, i + 960);
          await output.captureFrame(new AudioFrame(block, 24000, 1, 480));
        }
        await output.waitForPlayout();
      } catch {
        console.error("Voice probe unavailable");
      } finally {
        ctx.shutdown("Probe complete");
      }
    });
    await ctx.connect();
  },
});
cli.runApp(new ServerOptions({ agent: fileURLToPath(import.meta.url) }));
