import type { Draft } from "../server/service";
import { tasks, version } from "./catalog";

export async function api(action: string, params: object = {}) {
  const res = await fetch("/api/lab", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, version, ...params }),
    signal: AbortSignal.timeout(action === "check" ? 80000 : 10000),
  });
  const data = await res.json();
  if (!res.ok && !data.conflict && !(action === "load" && res.status === 401))
    throw new Error(data.error ?? "Retry when connected.");
  return data;
}
const key = (owner: string) => "kurma:" + version + ":" + owner + ":";
type BufferDraft = Draft & { dirty: boolean; conflict?: Draft };
export class Notebook {
  files: Record<string, BufferDraft> = {};
  active = "decision";
  owner = "guest";
  fullAccess = false;
  locale = "en";
  notice = "";
  imports: string[] = [];
  saving = false;
  private queue = Promise.resolve(true);
  private timer?: ReturnType<typeof setTimeout>;
  constructor(public update: () => void) {}
  offline() {
    this.notice = "Offline practice. Progress stays on this device.";
    this.hydrate({});
  }
  async load() {
    this.hydrate(await api("bootstrap"));
  }
  private hydrate(data: {
    owner?: string;
    active?: string;
    locale?: string;
    drafts?: Draft[];
    fullAccess?: boolean;
  }) {
    this.owner = data.owner ?? "guest";
    this.fullAccess = this.signed && data.fullAccess === true;
    this.active = data.active ?? "decision";
    this.locale = data.locale ?? "en";
    if (!tasks.some((t) => t.id === this.active)) this.active = tasks[0].id;
    for (const t of tasks) {
      const cloud: Draft = data.drafts?.find((d: Draft) => d.task === t.id) ?? {
        task: t.id,
        revision: 0,
        source: t.starter,
      };
      let saved: BufferDraft | undefined;
      try {
        const cached = JSON.parse(localStorage.getItem(key(this.owner) + t.id) ?? "null");
        if (cached?.task === t.id && typeof cached.source === "string") saved = cached;
      } catch {
        /* Fall back to the saved server revision or starter. */
      }
      this.files[t.id] =
        saved?.dirty && saved.source !== cloud.source
          ? { ...saved, conflict: saved.revision !== cloud.revision ? cloud : undefined }
          : { ...cloud, dirty: false };
      if (data.owner) {
        try {
          this.adopt(t.id);
        } catch {
          this.notice = "Browser storage unavailable. Keep this tab open.";
        }
      }
    }
    this.update();
  }
  // Bring guest work along when the account has nothing to lose. Otherwise ask.
  private adopt(task: string) {
    const guest = localStorage.getItem(key("guest") + task);
    if (!guest) return;
    const d = this.files[task];
    let source: unknown;
    try {
      source = JSON.parse(guest).source;
    } catch {
      return;
    }
    if (typeof source !== "string") return;
    if (source !== d.source) {
      if (d.revision || d.dirty) {
        this.imports.push(task);
        return;
      }
      d.source = source;
      d.dirty = true;
      this.cache(d);
      // Keep the guest copy unless the account copy really reached storage.
      if (!localStorage.getItem(key(this.owner) + task)) return;
    }
    localStorage.removeItem(key("guest") + task);
  }
  get signed() {
    return this.owner !== "guest";
  }
  get pending() {
    return this.signed && Object.values(this.files).some((d) => d.dirty);
  }
  private cache(d: BufferDraft) {
    const k = key(this.owner) + d.task;
    try {
      if (d.dirty) localStorage.setItem(k, JSON.stringify(d));
      else localStorage.removeItem(k);
    } catch {
      this.notice = "Browser storage unavailable. Keep this tab open.";
    }
  }
  edit(source: string) {
    const d = this.files[this.active];
    d.source = source;
    d.dirty = true;
    this.cache(d);
    this.update();
    clearTimeout(this.timer);
    if (this.signed) this.timer = setTimeout(() => this.flush(), 750);
  }
  choose(task: string, locale = this.locale) {
    this.active = task;
    this.locale = locale;
    this.update();
    if (this.signed)
      void api("preferences", { owner: this.owner, task, locale }).catch(() => {
        this.notice = "Preferences pending. Retry when online.";
        this.update();
      });
  }
  resolve(useLocal: boolean) {
    const d = this.files[this.active];
    if (!d.conflict) return;
    if (!useLocal) d.source = d.conflict.source;
    d.revision = d.conflict.revision;
    d.conflict = undefined;
    d.dirty = useLocal;
    this.cache(d);
    this.update();
    if (useLocal) void this.flush();
  }
  importGuest(task: string, accept: boolean) {
    const k = key("guest") + task;
    if (accept) {
      const d = this.files[task];
      if ((d.revision || d.dirty) && !confirm("Replace the current file with your guest draft?")) return;
      this.choose(task);
      this.edit(JSON.parse(localStorage.getItem(k) ?? "{}").source ?? d.source);
    }
    localStorage.removeItem(k);
    this.imports = this.imports.filter((t) => t !== task);
    this.update();
  }
  flush(force: string[] = []) {
    clearTimeout(this.timer);
    this.queue = this.queue.then(async () => {
      if (!this.signed) return true;
      this.saving = true;
      this.update();
      try {
        for (const d of Object.values(this.files)) {
          if (d.conflict || (!d.dirty && (!force.includes(d.task) || d.revision))) continue;
          const { task, source, revision } = d;
          const result = await api("save", { owner: this.owner, draft: { task, source, revision } });
          if (result.conflict && result.conflict.source !== d.source) {
            d.conflict = result.conflict;
            d.dirty = true;
          } else {
            d.revision = (result.saved ?? result.conflict).revision;
            d.dirty = source !== d.source;
          }
          this.cache(d);
        }
        this.notice = "";
        return !this.pending;
      } catch (e) {
        this.notice = e instanceof Error ? e.message : "Save pending";
        return false;
      } finally {
        this.saving = false;
        this.update();
      }
    });
    return this.queue;
  }
  dispose() {
    clearTimeout(this.timer);
  }
}
