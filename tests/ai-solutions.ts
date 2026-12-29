import type { Example } from "../apps/web/lab/catalog";

// Test-only implementations and an independent case per exercise. Never bundled with the reader.
export const solutions: Record<string, string> = {
  recall: `function solve(input) {
let value = null
for (const f of input.facts) if (f.shop === input.shop && f.key === input.key) value = f.value
return value
}`,
  window: `function solve(input) {
let left = input.budget
const texts = []
for (const turn of input.turns.slice().reverse()) {
 if (turn.tokens > left) break
 left -= turn.tokens
 texts.unshift(turn.text)
}
return texts
}`,
  handoff: `function solve(input) {
const {agent,target,visited,shop,question,remaining} = input
if (agent !== "dispatch" || !["routing","billing"].includes(target) || visited.includes(target) || remaining < 1) return null
return {agent:target,shop,question,remaining:remaining-1}
}`,
  merge: `function solve(input) {
const best = new Map()
for(const event of input) if(!best.has(event.id)||event.version>best.get(event.id).version) best.set(event.id,event)
return [...best.values()]
}`,
  deletion: `function solve(input) {
let winner
for (const event of input) if (!winner || event.version > winner.version) winner = event
if (!winner || winner.deleted) return null
return {id:winner.id,text:winner.text}
}`,
  access: `function solve(input) {
return input.docs.filter(d=>d.shop===input.shop && d.roles?.includes(input.role)).map(d=>d.id)
}`,
  query: `function solve(input) {
const q = input.query.trim().replace(/\\s+/g," ").toLowerCase()
return q && q.length <= input.max ? q : null
}`,
  rank: `function solve(input) {
const rows = input.hits.filter(h=>h.score>=input.min)
rows.sort((a,b)=>b.score-a.score || (a.id<b.id?-1:a.id>b.id?1:0))
return [...new Set(rows.map(h=>h.id))].slice(0,input.k)
}`,
  ground: `function solve(input) {
const answer = input.answer.trim()
return answer && input.docs.some(d=>d.id===input.id && d.text===answer) ? {answer,source:input.id} : "abstain"
}`,
  trace: `function solve(input) {
const {expected:e,actual:a}=input
for(let i=0;i<Math.max(a.length,e.length);i++) if(!a[i]||!e[i]||a[i].tool!==e[i].tool||a[i].id!==e[i].id)return i
return -1
}`,
  judge: `function solve(input) {
const {score,human,grounded} = input
if(!Number.isInteger(score)||score<1||score>5||typeof human!=="boolean"||human!==(grounded&&score>=4)) return "review"
return human?"pass":"fail"
}`,
  regress: `function solve(input) {
const ok = new Set(input.after.filter(r=>r.pass).map(r=>r.id))
return input.before.filter(r=>r.pass&&!ok.has(r.id)).map(r=>r.id)
}`,
  isolate: `function solve(input) {
return [{role:"system",text:input.policy},{role:"user",text:input.question},...input.notes.map(n=>({role:"data",text:n.text}))]
}`,
  permit: `function solve(input) {
const {call,shop,allowed,confirmed}=input
if (!call||call.shop!==shop||!allowed.includes(call.tool)) return false
return call.tool==="read"||(call.tool==="tag"&&confirmed===true)
}`,
  project: `function solve(input) {
const {row,shop,ids}=input
return row&&row.shop===shop&&ids.includes(row.id)?{id:row.id,text:row.text}:null
}`,
  request: `function solve(input) {
if (!input.session) return 401
if (input.shop!==input.session.shop) return 403
return typeof input.query==="string"&&input.query.trim()?202:400
}`,
  outbox: `function solve(input) {
const key = r=>JSON.stringify([r.shop,r.key])
const seen = new Set(input.stored.map(key))
return input.incoming.filter(r=>{if(seen.has(key(r)))return false;seen.add(key(r));return true})
}`,
  release: `function solve(input) {
const {built,tested,candidate,checks,healthy}=input
if(!built||built!==tested||built!==candidate||!checks.length||!checks.every(ok=>ok===true))return "hold"
return healthy===true?"promote":"rollback"
}`,
  spans: `function solve(input) {
let actions=0,mcp=0,tokens=0,failures=0
for(const s of input.spans) if(s.trace===input.trace){
 if(s.kind==="agent")actions++;else mcp++
 tokens+=s.tokens
 if(!s.ok)failures++
}
return {actions,mcp,tokens,failures}
}`,
  cache: `function solve(input) {
const c = input.cache
if(c&&c.shop===input.shop&&c.query===input.query&&c.version===input.version&&c.expires>input.now)return "hit"
return input.remaining>0?"call":"limit"
}`,
  batch: `function solve(input) {
const {jobs,width,total,failed}=input
const batches=[]
for(let i=0;i<jobs.length;i+=width)batches.push(jobs.slice(i,i+width))
return {batches,alert:total>=10&&5*failed>=total}
}`,
  audit: `function solve(input) {
const out=[]
if(input.granted!==true)out.push("access")
if(input.cited!==true)out.push("citation")
if(input.healthy!==true)out.push("health")
if(input.lost.length)out.push("regression")
return out
}`,
  tradeoff: `function solve(input) {
return input.plans.filter(p=>p.ms<=input.maxMs&&p.paise<=input.maxPaise).sort((a,b)=>a.paise-b.paise||a.ms-b.ms)[0]??null
}`,
  demo: `function solve(input) {
const {ready,plan:p,source,docs}=input
if(ready!==true||!p)return "HOLD"
const answer=input.answer.trim()
if(!answer||!docs.some(d=>d.id===source&&d.text===answer)) return "ABSTAIN"
return answer+" ["+source+"] | "+p.id+" | "+p.ms+" ms | "+p.paise+" paise"
}`,
};
export const extraCases: Record<string, Example> = {
  recall: {
    input: {
      shop: "Bay",
      key: "door",
      facts: [
        { shop: "Bay", key: "door", value: "west" },
        { shop: "Bay", key: "time", value: "9" },
        { shop: "Tea", key: "door", value: "blue" },
      ],
    },
    expected: "west",
  },
  window: {
    input: {
      turns: [
        { text: "Van 3", tokens: 2 },
        { text: "Gate?", tokens: 3 },
      ],
      budget: 2,
    },
    expected: [],
  },
  handoff: {
    input: {
      agent: "dispatch",
      target: "routing",
      shop: "Tea",
      question: "When?",
      note: "private",
      visited: ["dispatch"],
      remaining: 2,
    },
    expected: { agent: "routing", shop: "Tea", question: "When?", remaining: 1 },
  },
  merge: {
    input: [{ id: "constructor", version: 2, text: "west" }],
    expected: [{ id: "constructor", version: 2, text: "west" }],
  },
  deletion: {
    input: [{ id: "A", version: 2, text: "", deleted: false }],
    expected: { id: "A", text: "" },
  },
  access: {
    input: {
      shop: "Bay",
      role: "driver",
      docs: [
        { id: "C", shop: "Bay", roles: ["driver", "ops"] },
        { id: "A", shop: "Bay", roles: ["driver"] },
      ],
    },
    expected: ["C", "A"],
  },
  query: { input: { query: "  Call me   ", max: 8 }, expected: "call me" },
  rank: {
    input: {
      hits: [
        { id: "a", score: 1 },
        { id: "Z", score: 1 },
      ],
      k: 9,
      min: 0,
    },
    expected: ["Z", "a"],
  },
  ground: {
    input: {
      id: "A",
      answer: "use gate 2",
      docs: [
        { id: "A", text: "Use gate 2" },
        { id: "B", text: "Call at 9" },
      ],
    },
    expected: "abstain",
  },
  trace: {
    input: {
      expected: [
        { tool: "search", id: "A" },
        { tool: "read", id: "B" },
      ],
      actual: [],
    },
    expected: 0,
  },
  judge: { input: { score: "4", human: true, grounded: true }, expected: "review" },
  regress: {
    input: {
      before: [
        { id: "A", pass: true },
        { id: "C", pass: true },
      ],
      after: [{ id: "A", pass: true }],
    },
    expected: ["C"],
  },
  isolate: {
    input: { policy: "Wait", question: "When?", notes: [] },
    expected: [
      { role: "system", text: "Wait" },
      { role: "user", text: "When?" },
    ],
  },
  permit: {
    input: {
      shop: "Bay",
      allowed: ["read", "tag", "export"],
      confirmed: "yes",
      call: { tool: "tag", shop: "Bay" },
    },
    expected: false,
  },
  project: {
    input: { row: { id: "A", shop: "Bay", text: "", private: "internal" }, shop: "Bay", ids: ["A"] },
    expected: { id: "A", text: "" },
  },
  request: { input: { session: { shop: "Bay" }, shop: "Bay", query: " 9 " }, expected: 202 },
  outbox: {
    input: {
      stored: [],
      incoming: [
        { shop: "Tea", key: "7", job: "index" },
        { shop: "Bay", key: "7", job: "index" },
      ],
    },
    expected: [
      { shop: "Tea", key: "7", job: "index" },
      { shop: "Bay", key: "7", job: "index" },
    ],
  },
  release: {
    input: { built: "img7", tested: "img9", candidate: "img7", checks: [true, true], healthy: true },
    expected: "hold",
  },
  spans: {
    input: {
      trace: "u",
      spans: [
        { trace: "t", kind: "agent", tokens: 40, ok: true },
        { trace: "u", kind: "agent", tokens: 8, ok: false },
      ],
    },
    expected: { actions: 1, mcp: 0, tokens: 8, failures: 1 },
  },
  cache: {
    input: {
      shop: "Bay",
      query: "gate",
      version: 3,
      now: 20,
      remaining: 4,
      cache: { shop: "Bay", query: "gate", version: 3, expires: 11 },
    },
    expected: "call",
  },
  batch: {
    input: { jobs: ["A", "A"], width: 2, failed: 1, total: 11 },
    expected: { batches: [["A", "A"]], alert: false },
  },
  audit: {
    input: { lost: ["X"], granted: "yes" },
    expected: ["access", "citation", "health", "regression"],
  },
  tradeoff: {
    input: { plans: [{ id: "eco", ms: 400, paise: 20 }], maxMs: 400, maxPaise: 20 },
    expected: { id: "eco", ms: 400, paise: 20 },
  },
  demo: {
    input: {
      ready: true,
      plan: { id: "eco", ms: 400, paise: 12 },
      answer: "Gate 2",
      source: "A",
      docs: [],
    },
    expected: "ABSTAIN",
  },
};
