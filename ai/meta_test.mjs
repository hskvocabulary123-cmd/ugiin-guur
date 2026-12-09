import w from "./worker.mjs";
import crypto from "node:crypto";
const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m); if(!c) process.exitCode=1;};
let calls=[];
globalThis.fetch = async (url, init) => {
  calls.push({url:String(url), body: init && init.body ? JSON.parse(init.body) : null});
  if (String(url).includes("generativelanguage")) return new Response(JSON.stringify({candidates:[{content:{parts:[{text:"**HSK 1–4** ном 2,000 үгтэй.\n# Гарчиг"}]},finishReason:"STOP"}]}),{status:200});
  return new Response(JSON.stringify({recipient_id:"1",message_id:"m"}),{status:200});
};
const env={GEMINI_API_KEY:"g",META_VERIFY_TOKEN:"vt123",META_APP_SECRET:"appsecret",META_PAGE_TOKEN:"PAGETOKEN"};
let waits=[]; const ctx={waitUntil:p=>waits.push(p)};
const B="https://x.workers.dev/meta/webhook";
let r=await w.fetch(new Request(B+"?hub.mode=subscribe&hub.verify_token=vt123&hub.challenge=42"),env,ctx); ok(r.status===200&&await r.text()==="42","verify ok");
r=await w.fetch(new Request(B+"?hub.mode=subscribe&hub.verify_token=bad&hub.challenge=42"),env,ctx); ok(r.status===403,"verify bad token");
const sign=(raw,sec="appsecret")=>"sha256="+crypto.createHmac("sha256",sec).update(raw).digest("hex");
const payload={object:"page",entry:[{id:"PAGE1",messaging:[
  {sender:{id:"U1"},recipient:{id:"PAGE1"},message:{mid:"a",text:"HSK 1–4 хэдэн үг вэ?"}},
  {sender:{id:"PAGE1"},recipient:{id:"U1"},message:{mid:"b",text:"echo",is_echo:true}},
  {sender:{id:"U2"},recipient:{id:"PAGE1"},message:{mid:"c",attachments:[{type:"image"}]}}]}]};
// Meta sends escaped unicode
const raw=JSON.stringify(payload).replace(/[\u007f-￿]/g,c=>"\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"));
r=await w.fetch(new Request(B,{method:"POST",body:raw,headers:{"X-Hub-Signature-256":sign(raw)}}),env,ctx);
ok(r.status===200&&waits.length===1,"post accepted, async");
await Promise.all(waits);
const g=calls.filter(c=>c.url.includes("generativelanguage")), s=calls.filter(c=>c.url.includes("graph.facebook.com"));
ok(g.length===1&&g[0].body.contents[0].parts[0].text==="HSK 1–4 хэдэн үг вэ?","one AI call, unicode decoded, echo+image skipped");
ok(g[0].body.systemInstruction.parts[1].text.includes("Facebook Messenger"),"DM instruction");
ok(s.length===1&&s[0].body.recipient.id==="U1"&&s[0].body.messaging_type==="RESPONSE"&&s[0].body.message.text==="HSK 1–4 ном 2,000 үгтэй.\nГарчиг","send API body, markdown stripped");
ok(s[0].url.startsWith("https://graph.facebook.com/v25.0/me/messages?access_token=PAGETOKEN"),"send url");
r=await w.fetch(new Request(B,{method:"POST",body:raw,headers:{"X-Hub-Signature-256":sign(raw,"wrong")}}),env,ctx); ok(r.status===401,"bad signature 401");
r=await w.fetch(new Request(B,{method:"POST",body:raw}),env,ctx); ok(r.status===401,"no signature 401");
calls=[];waits=[];
const ig={object:"instagram",entry:[{id:"IG1",messaging:[{sender:{id:"IGU"},recipient:{id:"IG1"},message:{mid:"x",text:"сайн уу"}}]}]};
const raw2=JSON.stringify(ig).replace(/[\u007f-￿]/g,c=>"\\u"+c.charCodeAt(0).toString(16).padStart(4,"0"));
r=await w.fetch(new Request(B,{method:"POST",body:raw2,headers:{"X-Hub-Signature-256":sign(raw2)}}),env,ctx); await Promise.all(waits);
ok(calls.some(c=>c.url.includes("graph.facebook.com")&&c.body.recipient.id==="IGU")&&calls[0].body.systemInstruction.parts[1].text.includes("Instagram"),"instagram reply");
calls=[];waits=[];
r=await w.fetch(new Request(B,{method:"POST",body:raw2,headers:{"X-Hub-Signature-256":sign(raw2)}}),{...env,META_ENABLED:"false"},ctx); ok(r.status===200&&waits.length===0,"META_ENABLED=false -> no reply");
// AI failure -> no send
globalThis.fetch = async (url, init) => { calls.push({url:String(url)}); if (String(url).includes("generativelanguage")) return new Response("{}",{status:400}); return new Response("{}",{status:200}); };
calls=[];waits=[];
r=await w.fetch(new Request(B,{method:"POST",body:raw2,headers:{"X-Hub-Signature-256":sign(raw2)}}),env,ctx); await Promise.all(waits);
ok(!calls.some(c=>c.url.includes("graph.facebook.com")),"AI error -> silent, no send");
const h=await (await w.fetch(new Request("https://x/health"),env,ctx)).json(); ok(h.meta.page&&h.meta.secret&&h.meta.verify,"health meta flags");
