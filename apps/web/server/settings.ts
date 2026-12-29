export function localMode() {
  return !process.env.VERCEL && process.env.NODE_ENV !== "production" && process.env.KURMA_LOCAL === "1";
}
export function required(name: string) {
  const v = process.env[name];
  if (!v) throw Error("Missing " + name);
  return v;
}
export function enabled(service: "SANDBOX" | "VOICE" | "MODEL") {
  return process.env.KURMA_PAUSE !== "1" && process.env["ENABLE_" + service] === "1";
}
export function voiceConfigured() {
  return enabled("MODEL") && enabled("VOICE") && !!process.env.SARVAM_API_KEY?.trim();
}
