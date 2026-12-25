// Signing in reloads the page. Remember where the guest was, for this tab only.
export type Resume = { lab: boolean; task: string; check?: "check" | "all" };
const key = "sagar:resume";
const lifetime = 30 * 60_000;
export function remember(resume: Resume) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ ...resume, at: Date.now() }));
  } catch {
    /* Sign-in still works. The learner lands on the map. */
  }
}
export function forget() {
  try {
    sessionStorage.removeItem(key);
  } catch {
    /* Nothing was stored. */
  }
}
export function takeResume(): Resume | undefined {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? "null");
    forget();
    if (!saved || typeof saved.task !== "string" || !(Date.now() - saved.at < lifetime)) return;
    return {
      lab: saved.lab === true,
      task: saved.task,
      check: ["check", "all"].includes(saved.check) ? saved.check : undefined,
    };
  } catch {
    return;
  }
}
