const loop = `function solve(n){
const h=[]
for(let i=0;i<n;i++){
const r=chat(h)
if(r.kind==='final')return r.text
if(r.kind!=='tool')return 'invalid'
const v=tool(r)
if(v.error)return 'failed'
h.push(v)
}
return 'limit'
}`;
export const answers: Record<string, string> = {
  shells: "function collect(n){const result=[]; for(let i=0;i<n;i++)result.push(i); return result}",
  countdown: "function collect(n){const result=[]; for(let i=n;i>0;i--)result.push(i); return result}",
  evens: "function collect(n){const result=[]; for(let i=0;i<n;i+=2)result.push(i); return result}",
  decision: `function solve(r){
if(r?.kind==='final'&&typeof r.text==='string'&&r.text.trim())return r;
if(r?.kind==='tool'&&r.name==='sensor'&&r.args?.unit==='C')return r;
return {kind:'invalid'}
}`,
  tool: `function solve(c){
if(c?.name!=='sensor'||c.args?.unit!=='C')return {error:'invalid'}
try{return {value:sensor()}}catch{return {error:'failed'}}
}`,
  loop,
  raid: `function solve(limit){
const history=[]
let steps=0
while(steps<limit){
const reply=chat(history)
steps++
if(reply.kind==='final')return reply.text
if(reply.kind!=='tool')return 'invalid'
const result=tool(reply)
if(result.error)return 'failed'
history.push(result)
}
return 'limit'
}`,
};
