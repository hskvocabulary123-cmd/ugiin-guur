// Логик тест (бодит Gemini-гүй). Ажиллуулах: worker.js-ийг worker.mjs нэрээр хуулж,
// TIMEOUT_MS-ийг 300 болгосон хуулбарыг worker_to.mjs гэж хийгээд `node test-local.mjs`.
import w from "./worker.mjs";
let calls=[], urls=[], heads=[], plan=[];
const OKBODY={candidates:[{content:{role:"model",parts:[{text:"бодол",thought:true},{text:"Сайн уу! HSK 1–4 ном 2,000 үгтэй."}]},finishReason:"STOP"}],usageMetadata:{promptTokenCount:3000,candidatesTokenCount:120,thoughtsTokenCount:40}};
globalThis.fetch = async (url, init) => {
  calls.push(JSON.parse(init.body)); urls.push(url); heads.push(init.headers);
  const p = plan.shift() || {status:200};
  if (p.throw) throw Object.assign(new Error("x"), {name:p.throw});
  if (p.hang) return new Promise((_,rej)=>init.signal.addEventListener("abort",()=>rej(Object.assign(new Error("a"),{name:"AbortError"}))));
  const body = p.body ?? OKBODY;
  return new Response(typeof body==="string"?body:JSON.stringify(body),{status:p.status,headers:p.headers||{}});
};
const env={GEMINI_API_KEY:"AIza-SECRET"}; const O="https://hskvocabulary123-cmd.github.io";
let ipn=0;
async function post(body,{origin=O,envv=env,raw=false,ip,W=w}={}) {
  const r = await W.fetch(new Request("https://x.workers.dev/chat",{method:"POST",headers:{"Origin":origin,"CF-Connecting-IP":ip||("1.1.1."+(ipn++)),"Content-Type":"application/json"},body:raw?body:JSON.stringify(body)}),envv,{});
  const t=await r.text(); return {s:r.status,j:JSON.parse(t),t,h:r.headers};
}
const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m); if(!c) process.exitCode=1;};
const q429=(perDay,delay)=>({status:429,body:{error:{code:429,status:"RESOURCE_EXHAUSTED",message:"Quota exceeded AIza-SECRET",details:[
  {"@type":"type.googleapis.com/google.rpc.QuotaFailure",violations:[{quotaMetric:"generativelanguage.googleapis.com/generate_content_free_tier_requests",quotaId:perDay?"GenerateRequestsPerDayPerProjectPerModel-FreeTier":"GenerateRequestsPerMinutePerProjectPerModel-FreeTier"}]},
  {"@type":"type.googleapis.com/google.rpc.RetryInfo",retryDelay:delay}]}}});
let r;
r=await post({messages:[{role:"user",content:"HSK 1–4 хэдэн үг?"}]});
ok(r.s===200&&r.j.reply==="Сайн уу! HSK 1–4 ном 2,000 үгтэй.","happy path, thought part hidden");
ok(urls[0]==="https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent","url");
ok(heads[0]["x-goog-api-key"]==="AIza-SECRET"&&!urls[0].includes("key="),"key in header, not url");
ok(calls[0].systemInstruction.parts[0].text.length>5000&&calls[0].contents[0].role==="user"&&calls[0].generationConfig.maxOutputTokens===1024&&!calls[0].generationConfig.thinkingConfig,"request body");
ok(r.j.usage.cost_usd===0&&r.j.usage.tier==="free"&&r.j.usage.thinking_tokens===40,"usage free");
ok(!r.t.includes("AIza"),"no key in response");
ok(r.h.get("access-control-allow-origin")===O,"cors");
r=await post({messages:[{role:"user",content:"   "}]}); ok(r.s===400&&r.j.error==="empty","empty msg");
r=await post({messages:[{role:"user",content:"а".repeat(801)}]}); ok(r.s===413,"too long");
r=await post("{bad json",{raw:true}); ok(r.s===400&&r.j.error==="bad_json","bad json");
r=await post({message:"сайн уу"}); ok(r.s===200,"single message form");
r=await post({message:"hi"},{origin:"https://evil.com"}); ok(r.s===403,"bad origin");
calls=[]; const hist=[];for(let i=0;i<20;i++)hist.push({role:i%2?"assistant":"user",content:"m"+i});hist.push({role:"user",content:"last"});
r=await post({messages:hist}); const c=calls[0].contents;
ok(c.length<=8&&c[0].role==="user"&&c.at(-1).parts[0].text==="last"&&c.some(x=>x.role==="model"),"history trimmed + model role "+c.length);
calls=[]; await post({messages:[{role:"user",content:"a"},{role:"user",content:"b"}]}); ok(calls[0].contents.length===1&&calls[0].contents[0].parts[0].text==="a\n\nb","merge same-role");
calls=[]; plan=[{status:503,body:{error:{status:"UNAVAILABLE"}}},{status:500,body:"<html>"}];
r=await post({message:"q"}); ok(r.s===200&&calls.length===3,"retry 2x then ok");
calls=[]; plan=[{status:503},{status:503},{status:503},{status:200}];
r=await post({message:"q"}); ok(r.s===503&&calls.length===3&&r.j.error==="busy","max 3 calls"); plan=[];
calls=[]; plan=[q429(false,"1s"),{status:200}];
r=await post({message:"q"}); ok(r.s===200&&calls.length===2,"per-minute 429 retried after 1s");
calls=[]; urls=[]; plan=[q429(false,"40s"),q429(false,"40s")];
r=await post({message:"q"}); ok(r.s===503&&calls.length===2&&urls[1].includes("gemini-3.1-flash-lite")&&r.j.error==="busy","long retryDelay -> fallback once, then busy");
calls=[]; urls=[]; plan=[q429(true,"30000s"),q429(true,"30000s")];
r=await post({message:"q"}); ok(r.s===503&&calls.length===2&&r.j.error==="daily"&&r.j.message.includes("Facebook")&&!r.t.includes("AIza"),"daily quota both models -> FB message");
calls=[]; urls=[]; plan=[q429(true,"30000s"),{status:200}];
r=await post({message:"q"}); ok(r.s===200&&r.j.usage.model==="gemini-3.1-flash-lite","daily on primary -> fallback answers");
calls=[]; urls=[]; plan=[{status:503},{status:503},{status:200}];
r=await post({message:"q"}); ok(r.s===200&&urls[0].includes("3.5")&&urls[1].includes("3.5")&&urls[2].includes("3.1")&&r.j.usage.model==="gemini-3.1-flash-lite","503 x2 -> 3rd attempt fallback ok");
calls=[]; plan=[q429(true,"1s")];
r=await post({message:"q"},{envv:{...env,GEMINI_FALLBACK_MODEL:""}}); ok(r.s===503&&calls.length===1&&r.j.error==="daily","no fallback -> daily immediately");
calls=[]; plan=[{status:400,body:{error:{status:"INVALID_ARGUMENT",message:"API key not valid"}}}];
r=await post({message:"q"}); ok(r.s===502&&calls.length===1,"400 no retry");
calls=[]; plan=[{status:400,body:{error:{status:"FAILED_PRECONDITION",message:"User location is not supported for the API use."}}}];
r=await post({message:"q"}); ok(r.s===502&&calls.length===1,"location error no retry");
calls=[]; plan=[{throw:"TypeError"},{status:200}];
r=await post({message:"q"}); ok(r.s===200&&calls.length===2,"network error retried");
r=await post({message:"q"},{envv:{}}); ok(r.s===503&&r.j.error==="not_configured","missing key");
plan=[{status:200,body:{promptFeedback:{blockReason:"SAFETY"}}}];
r=await post({message:"q"}); ok(r.s===502&&r.j.error==="blocked","blocked prompt");
plan=[{status:200,body:{candidates:[{content:{parts:[{text:"урт хариулт"}]},finishReason:"MAX_TOKENS"}]}}];
r=await post({message:"q"}); ok(r.s===200&&r.j.reply.includes("таслагдлаа"),"max tokens note");
let last; for(let i=0;i<11;i++){ last=await post({message:"q"},{ip:"9.9.9.9"}); } ok(last.s===429,"rate limit 11th");
r=await post({message:"q"},{envv:{...env,RATE_LIMITER:{limit:async()=>({success:false})}}}); ok(r.s===429,"binding deny");
urls=[]; r=await post({message:"q"},{envv:{...env,GEMINI_MODEL:"gemini-3.5-flash-lite",PAID_TIER:"true"}});
ok(urls[0].includes("gemini-3.5-flash-lite:generateContent")&&r.j.usage.tier==="paid","model override via env");
const h=await w.fetch(new Request("https://x/health"),env,{}); ok((await h.json()).hasKey===true,"health");
const o=await w.fetch(new Request("https://x/chat",{method:"OPTIONS",headers:{Origin:O}}),env,{}); ok(o.status===204,"preflight");
const w2=(await import("./worker_to.mjs")).default;
calls=[]; plan=[{hang:true},{status:200}];
r=await post({message:"q"},{W:w2}); ok(r.s===504&&calls.length===1,"timeout -> 504, no retry");
