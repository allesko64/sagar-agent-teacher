import variant from "@jitl/quickjs-singlefile-cjs-release-sync";
import { newQuickJSWASMModuleFromVariant } from "quickjs-emscripten-core";
import { getTask } from "../lab/catalog";

let engine: ReturnType<typeof newQuickJSWASMModuleFromVariant> | undefined;
export function boot() {
  engine ??= newQuickJSWASMModuleFromVariant(variant);
  return engine;
}
export type Job = { id: string; source: string; inputs: unknown[] };
export type Outcome = { value?: unknown; trace: string[]; error?: string };
export async function run(job: Job): Promise<Outcome[]> {
  const { type } = getTask(job.id);
  const module = await boot();
  const until = Date.now() + 1500;
  return job.inputs.map((input) => {
    const vm = module.newContext();
    const trace: string[] = [];
    const runtime = vm.runtime;
    runtime.setMemoryLimit(4 * 1024 * 1024);
    runtime.setMaxStackSize(256 * 1024);
    runtime.setInterruptHandler(() => Date.now() > until);
    try {
      const helper = vm.newFunction("record", (item) => {
        if (trace.length < 100) trace.push(vm.getString(item).slice(0, 100));
      });
      vm.setProp(vm.global, "record", helper);
      helper.dispose();
      // Helpers close over a fresh fixture. No host objects or expected values cross into the VM.
      const fixture = JSON.stringify(input);
      const init = vm.evalCode(`const {sensor,chat,tool}=(()=>{
 const fixture=${fixture}, log=record, stringify=JSON.stringify
 let calls=0
 const read=()=>{log("sensor");if(fixture.failed)throw Error("unavailable");return fixture.reading}
 return {sensor:read,chat(history){log("chat "+stringify(history));return fixture.script[calls++]??{kind:"invalid"}},
 tool(reply){if(reply?.name!=="sensor")return {error:"failed"};try{return {value:read()}}catch{return {error:"failed"}}}}
 })(); delete globalThis.record;`);
      if (init.error) {
        init.error.dispose();
        return { error: "runtime", trace };
      }
      init.value.dispose();
      const call = {
        classify: "solve(input)",
        dispatch: "solve(input.call)",
        loop: "solve(input.limit)",
        collect: "collect(input)",
      }[type];
      const result = vm.evalCode(`${job.source}\n;((input)=>JSON.stringify(${call}))(${fixture})`);
      if (result.error) {
        const name = vm.getProp(result.error, "name");
        const syntax = vm.getString(name) === "SyntaxError";
        name.dispose();
        result.error.dispose();
        return { error: Date.now() > until ? "timeout" : syntax ? "syntax" : "runtime", trace };
      }
      const raw = result.value.consume((v) => (vm.typeof(v) === "string" ? vm.getString(v) : ""));
      if (!raw || raw.length > 4096) return { error: "output", trace };
      return { value: JSON.parse(raw), trace };
    } catch {
      return { error: "runtime", trace };
    } finally {
      vm.dispose();
    }
  });
}
