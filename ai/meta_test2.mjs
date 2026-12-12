import w from "./worker.mjs";
import crypto from "node:crypto";
const ok=(c,m)=>{console.log((c?"PASS ":"FAIL ")+m); if(!c) process.exitCode=1;};
let calls=[]; let n=0;
globalThis.fetch = async (url, init) => {
  calls.push({url:String(url), body: init && init.body ? JSON.parse(init.body) : null});
  if (String(url).includes("generativelanguage")) return new Response(JSON.stringify({candidates:[{content:{parts:[{text:"HSK 1–4 ном 42,000₮."}]},finishReason:"STOP"}]}),{status:200});
  return new Response(JSON.stringify({recipient_id:"1",message_id:"bot"+(++n), id:"c"+n}),{status:200});
};
const store=new Map();
const STATE={get:async k=>{const v=store.get(k);return v&&v.exp>Date.now()?v.v:null},put:async(k,v,o)=>store.set(k,{v,exp:Date.now()+o.expirationTtl*1000,ttl:o.expirationTtl}),delete:async k=>store.delete(k)};
const env={GEMINI_API_KEY:"g",META_VERIFY_TOKEN:"v",META_APP_SECRET:"s",META_PAGE_TOKEN:"T",STATE};
const B="https://x.workers.dev/meta/webhook";
const sign=raw=>"sha256="+crypto.createHmac("sha256","s").update(raw).digest("hex");
async function post(p){let waits=[];const raw=JSON.stringify(p);const r=await w.fetch(new Request(B,{method:"POST",body:raw,headers:{"X-Hub-Signature-256":sign(raw)}}),env,{waitUntil:x=>waits.push(x)});await Promise.all(waits);return r;}
const dm=(u,t,obj="page")=>({object:obj,entry:[{id:"P",messaging:[{sender:{id:u},recipient:{id:"P"},message:{mid:"u"+Math.random(),text:t}}]}]});
const echo=(u,t,extra={},obj="page")=>({object:obj,entry:[{id:"P",messaging:[{sender:{id:"P"},recipient:{id:u},message:{mid:"e"+Math.random(),text:t,is_echo:true,...extra}}]}]});
const sends=()=>calls.filter(c=>c.url.includes("me/messages"));
// 1. normal reply stores bot mid
calls=[]; await post(dm("U1","үнэ?")); ok(sends().length===1 && store.has("botmid:bot1"),"bot replies + stores mid");
// 2. echo of bot (by mid) -> no pause
await post(echo("U1","x",{mid:"bot1"})); ok(!store.has("pause:U1"),"bot echo by mid: no pause");
// 3. echo with our app_id -> no pause
await post(echo("U1","x",{app_id:1697906432044357})); ok(!store.has("pause:U1"),"bot echo by app_id: no pause");
// 4. admin echo (other app / inbox) -> pause 30 min
let t=Date.now(); await post(echo("U1","Сайн байна уу, би админ",{app_id:263902037430900})); ok(store.get("pause:U1")?.ttl===600 && Date.now()-t>=2400,"admin echo -> 10 min pause (after wait)");
calls=[]; await post(dm("U1","тэгээд?")); ok(sends().length===0 && !calls.some(c=>c.url.includes("generativelanguage")),"paused: no AI, no send");
calls=[]; await post(dm("U2","сайн уу")); ok(sends().length===1,"other user still answered");
// 5. #bot resumes
await post(echo("U1","#bot")); ok(!store.has("pause:U1"),"#bot resumes");
calls=[]; await post(dm("U1","дахиад")); ok(sends().length===1,"answers again after resume");
// 6. IG admin echo (no app_id)
await post(echo("I1","hi",{},"instagram")); ok(store.has("pause:I1"),"IG admin echo pauses");
// 7. FB comment
calls=[]; await post({object:"page",entry:[{id:"P",changes:[{field:"feed",value:{item:"comment",verb:"add",comment_id:"P_1_c1",post_id:"P_1",message:"үнэ хэд вэ",from:{id:"U9",name:"A"}}}]}]});
let pr=calls.find(c=>c.url.includes("me/messages")), pub=calls.find(c=>c.url.includes("P_1_c1/comments"));
ok(pr && pr.body.recipient.comment_id==="P_1_c1" && pr.body.message.text.includes("42,000") && pr.body.message.text.includes("github.io/ugiin-guur"),"FB comment private reply with AI + link");
ok(pub && pub.body.message.length>5,"FB public comment reply");
calls=[]; await post({object:"page",entry:[{id:"P",changes:[{field:"feed",value:{item:"comment",verb:"add",comment_id:"P_1_c1",message:"үнэ хэд вэ",from:{id:"U9"}}}]}]});
ok(calls.length===0,"duplicate comment ignored");
calls=[]; await post({object:"page",entry:[{id:"P",changes:[{field:"feed",value:{item:"comment",verb:"add",comment_id:"P_1_c2",message:"Танд мессеж илгээлээ",from:{id:"P"}}}]}]});
ok(calls.length===0,"own page comment ignored");
// 8. IG comment
calls=[]; await post({object:"instagram",entry:[{id:"IG1",changes:[{field:"comments",value:{id:"17c",text:"+",from:{id:"IGU",username:"x"},media:{id:"m"}}}]}]});
ok(calls.some(c=>c.url.includes("me/messages")&&c.body.recipient.comment_id==="17c") && calls.some(c=>c.url.includes("17c/replies")),"IG comment private + public reply");
calls=[]; await post({object:"instagram",entry:[{id:"IG1",changes:[{field:"comments",value:{id:"17d",text:"hi",from:{id:"IG1"}}}]}]});
ok(calls.length===0,"own IG comment ignored");
// 9. no KV -> still works
const env2={...env}; delete env2.STATE; calls=[]; let waits=[]; const raw=JSON.stringify(dm("U5","сайн уу"));
await w.fetch(new Request(B,{method:"POST",body:raw,headers:{"X-Hub-Signature-256":sign(raw)}}),env2,{waitUntil:x=>waits.push(x)}); await Promise.all(waits);
ok(sends().length===1,"works without KV");
// 10. IG bot echo with different mid but same text -> no pause
calls=[]; await post(dm("I7","сайн уу","instagram")); const sentTxt=sends()[0].body.message.text;
await post(echo("I7",sentTxt,{mid:"different"},"instagram")); ok(!store.has("pause:I7"),"IG bot echo matched by text: no pause");
// 11. postbacks
calls=[]; await post({object:"page",entry:[{id:"P",messaging:[{sender:{id:"U20"},recipient:{id:"P"},postback:{title:"📚 Номын үнэ хэд вэ?",payload:"Q:Номын үнэ хэд вэ? Бүх номын үнийг товч хэлж өгөөч."}}]}]});
ok(calls.some(c=>c.url.includes("generativelanguage")&&c.body.contents[0].parts[0].text.startsWith("Номын үнэ")) && sends().length===1,"ice breaker postback -> AI answer");
calls=[]; await post({object:"instagram",entry:[{id:"P",messaging:[{sender:{id:"U21"},recipient:{id:"P"},postback:{title:"🙋 Админтай ярих",payload:"HUMAN"}}]}]});
ok(store.get("pause:U21")?.ttl===10800 && sends().length===1 && !calls.some(c=>c.url.includes("generativelanguage")),"HUMAN postback -> pause 3h + notice");
calls=[]; await post(dm("U21","сайн уу","instagram")); ok(sends().length===0,"paused after HUMAN");
calls=[]; await post(dm("U21","бот","instagram")); ok(sends().length===1,"customer 'бот' resumes");
// 12. admin profile
store.set("admin:code",{v:"y".repeat(24),exp:Date.now()+1e6}); calls=[];
let rr=await w.fetch(new Request("https://x/meta/admin?code="+"y".repeat(24)+"&page=1&action=profile"),env,{});
const prof=calls.filter(c=>c.url.includes("messenger_profile"));
ok(rr.status===200 && prof.length===2 && prof[0].body.ice_breakers[0].call_to_actions.length===4 && prof[1].url.includes("platform=instagram") && prof[0].body.persistent_menu[0].call_to_actions[2].payload==="HUMAN","admin profile sets FB+IG ice breakers/menu");
