import { sounds, strikeBeats, thunderClip } from "./assets.config";
export class Effects {
  private context?: AudioContext;
  private waves?: { source: AudioBufferSourceNode; gain: AudioParam };
  private thunder?: AudioBufferSourceNode;
  private recording?: Promise<ArrayBuffer | undefined>;
  private decoded?: AudioBuffer;
  private noise?: AudioBuffer;
  muted = false;
  private water = false;
  private buffer(ctx: AudioContext) {
    if (!this.noise) {
      this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const channel = this.noise.getChannelData(0);
      for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1;
    }
    return this.noise;
  }
  ambient(on: boolean) {
    this.water = on;
    if (this.waves) {
      const { source, gain } = this.waves;
      const now = source.context.currentTime;
      gain.setTargetAtTime(0, now, 0.05);
      source.stop(now + 0.3);
      this.waves = undefined;
    }
    if (!on || this.muted || document.hidden || !window.AudioContext) return;
    this.context ??= new AudioContext();
    const ctx = this.context;
    const sea = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      volume = ctx.createGain();
    sea.buffer = this.buffer(ctx);
    sea.loop = true;
    filter.frequency.value = 490;
    volume.gain.setValueAtTime(0, ctx.currentTime);
    volume.gain.setTargetAtTime(0.052, ctx.currentTime, 0.14);
    const swell = ctx.createOscillator(),
      depth = ctx.createGain();
    swell.frequency.value = 0.15;
    depth.gain.value = 295;
    swell.connect(depth).connect(filter.frequency);
    sea.connect(filter).connect(volume).connect(ctx.destination);
    sea.onended = () => swell.stop();
    swell.start();
    sea.start();
    this.waves = { source: sea, gain: volume.gain };
  }
  preloadThunder() {
    this.recording ??= fetch(thunderClip.path)
      .then((response) => (response.ok ? response.arrayBuffer() : undefined))
      .catch(() => undefined);
    return this.recording;
  }
  async cross(seconds: number) {
    if (this.muted || document.hidden || !window.AudioContext) return;
    this.context ??= new AudioContext();
    const ctx = this.context;
    const start = ctx.currentTime + seconds * strikeBeats[3] - thunderClip.impactSeconds;
    try {
      if (ctx.state === "suspended") await ctx.resume();
      if (!this.decoded) {
        const bytes = await this.preloadThunder();
        if (!bytes) {
          this.recording = undefined;
          return;
        }
        this.decoded = await ctx.decodeAudioData(bytes);
      }
      if (
        ctx !== this.context ||
        this.muted ||
        document.hidden ||
        ctx.currentTime >= start + thunderClip.impactSeconds
      )
        return;
      // Let the tail ring out after the clouds clear, unless another bolt arrives.
      this.thunder?.stop(start);
      const source = ctx.createBufferSource();
      source.buffer = this.decoded;
      source.connect(ctx.destination);
      source.start(start, Math.max(0, ctx.currentTime - start));
      this.thunder = source;
    } catch {
      // A missing or unsupported clip must never block travel. Retry next time.
      this.recording = undefined;
    }
  }
  play(name: keyof typeof sounds) {
    if (this.muted || document.hidden || !window.AudioContext) return;
    this.context ??= new AudioContext();
    const ctx = this.context;
    if (this.water && !this.waves) this.ambient(true);
    if (ctx.state === "suspended") void ctx.resume();
    for (const [from, to, duration, delay] of sounds[name]) {
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator(),
        gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(to, start + duration);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.095, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    }
  }
  dispose() {
    this.waves = undefined;
    this.thunder = undefined;
    void this.context?.close();
    this.context = undefined;
  }
}
