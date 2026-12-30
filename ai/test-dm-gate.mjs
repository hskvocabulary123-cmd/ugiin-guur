import http from 'http'; import crypto from 'crypto'; import {spawn} from 'child_process';
let sends=[], gem=[], gemText='Хариу', gemDelay=300, slowMain=false, failFb=false;
http.createServer((q,r)=>{let b='';q.on('data',d=>b+=d);q.on('end',async()=>{const j=b?JSON.parse(b):{};
 if(q.url.includes('generateContent')){gem.push(j);const slow=slowMain&&q.url.includes('3.5-flash-lite');await new Promise(z=>setTimeout(z,slow?12000:gemDelay));if(failFb&&q.url.includes('3.1-flash-lite')){r.statusCode=503;return r.end('{}')}r.setHeader('content-type','application/json');r.end(JSON.stringify({candidates:[{content:{parts:[{text:gemText}]},finishReason:'STOP'}]}));}
 else{sends.push(j);r.setHeader('content-type','application/json');r.end(JSON.stringify({recipient_id:j.recipient?.id,message_id:'b'+sends.length}));}})}).listen(9911);
const S='s'.repeat(32), sleep=ms=>new Promise(r=>setTimeout(r,ms));
const post=(ev)=>{const b=JSON.stringify({object:'instagram',entry:[{id:'PAGE',messaging:[ev]}]});return fetch('http://127.0.0.1:8799/meta/webhook',{method:'POST',body:b,headers:{'X-Hub-Signature-256':'sha256='+crypto.createHmac('sha256',S).update(b).digest('hex')}}).then(r=>r.status)};
let n=0; const msg=(u,t,mid)=>post({sender:{id:u},recipient:{id:'PAGE'},message:{mid:mid||'m'+(++n),text:t}});
const echo=(u,t)=>post({sender:{id:'PAGE'},recipient:{id:u},message:{mid:'e'+(++n),is_echo:true,text:t}});
let bad=0; const ok=(c,l)=>{console.log(c?'PASS':'FAIL',l);if(!c)bad++}; const reset=()=>{sends=[];gem=[]};
for(let i=0;i<60;i++){try{await fetch('http://127.0.0.1:8799/health');break}catch{await sleep(500)}}
await Promise.all([msg('A','odoo bgayyy','x1'),msg('A','odoo bgayyy','x1'),msg('A','odoo bgayyy','x1')]); await sleep(1000); await msg('A','beln');
await sleep(9500); ok(sends.length===1&&gem.length===1,'давхар event + 2 мессеж → 1 хариу: '+sends.length);
ok(JSON.stringify(gem[0].contents).includes('odoo bgayyy\\nbeln'),'2 мессеж нэг асуулт болсон'); ok(!JSON.stringify(gem[0].systemInstruction).includes('NO_REPLY'),'анх удаа мэндэлж болно');
await echo('A',sends[0].message.text); await sleep(3500); reset(); await msg('A','odoo bgayyy','x1'); await sleep(8500); ok(sends.length===0,'хожуу давтагдсан event → 0');
await msg('A','hurgelt hed we'); await sleep(8500); ok(sends.length===1&&JSON.stringify(gem[0].systemInstruction).includes('NO_REPLY'),'өөрийн echo ботыг зогсоогоогүй, дахин мэндлэхгүй заавартай');
reset(); gemText='[NO_REPLY]'; await msg('A','zugeere'); await sleep(8500); ok(gem.length===1&&sends.length===0,'талархал → чимээгүй'); gemText='Хариу';
reset(); await msg('B','sain uu'); await sleep(800); await echo('B','Admin bn, bi hariulya'); await sleep(9500); ok(sends.length===0,'админ бичвэл бот чимээгүй');
await msg('B','бот'); await sleep(8500); ok(sends.length===1,'«бот» гэхэд сэргэнэ');
reset(); await msg('C','aaa'); await sleep(7600); gemDelay=2500; await sleep(0); await msg('D','q1'); await sleep(8000); await msg('D','q2'); await sleep(11500); gemDelay=300; ok(sends.filter(x=>x.recipient.id==='D').length===2,'AI бодож байхад ирсэн шинэ мессеж алдагдахгүй'); 
reset(); const pb={sender:{id:'E'},recipient:{id:'PAGE'},postback:{mid:'p1',title:'t',payload:'Q:Үнэ?'}}; await Promise.all([post(pb),post(pb)]); await sleep(2500); ok(sends.length===1,'товчны давхар event → 1: '+sends.length);
ok(/^Сайн байна уу/.test(sends[0].message.text)&&sends[0].message.text.includes('hskvocabulary123-cmd.github.io'),'анхны товч: мэндчилгээ+линк');
reset(); await post({...pb,postback:{...pb.postback,mid:'p2'}}); await sleep(1500); ok(sends.length===1&&sends[0].message.text.split('github.io').length===2&&!sends[0].message.text.startsWith('Сайн'),'2 дахь товч: үнэ, линк нэг удаа, дахин мэндлэхгүй');
reset(); for(let i=0;i<8;i++){await msg('F','m'+i);await sleep(4000)} await sleep(9000); ok(sends.length===2,'32 сек тасралтгүй бичихэд 2 хариу: '+sends.length);
// Анхны хариу (зэрэг): мэндчилгээ + холбоос
const L='hskvocabulary123-cmd.github.io', of=u=>sends.filter(x=>x.recipient.id===u).map(x=>x.message.text);
reset(); gemText='Үнэ 44,000₮.';
await msg('G','vne'); await post({sender:{id:'H'},recipient:{id:'PAGE'},message:{mid:'h1',attachments:[{type:'image'}]}});
await msg('I','HSK'); await echo('I','Сайн байна уу! 😊 «Үгийн гүүр» HSK 3.0 хятад–монгол');
await msg('J','бот'); await sleep(8500);
ok(of('G').length===1&&/^Сайн байна уу/.test(of('G')[0])&&of('G')[0].includes(L)&&of('G')[0].includes('44,000'),'анхны хариу: мэндчилгээ+хариу+линк');
ok(of('H').length===1&&of('H')[0].includes(L),'анх зураг илгээсэн → мэндчилгээ+линк');
ok(of('I').length===1&&!of('I')[0].includes(L),'Meta автомат мессеж явсан бол AI дахин мэндлэхгүй');
await post({sender:{id:'H'},recipient:{id:'PAGE'},message:{mid:'h2',attachments:[{type:'image'}]}}); await msg('G','hurgelt'); await sleep(8500); gemText='Сайн уу! https://hskvocabulary123-cmd.github.io/ugiin-guur/ үзээрэй'; await msg('K','hi'); await sleep(8500);
ok(of('H').length===1,'хоёр дахь зурагт хариулахгүй'); ok(of('G').length===2&&!of('G')[1].includes(L),'2 дахь хариунд линк давтахгүй');
await msg('N','site?'); gemText='Сайн уу! https://hscvocabulary123-cmd.github.io/ugiin-guur/#faq ба https://ugiin-guur-app-api.hscvocabulary123.workers.dev/'; await sleep(8500); ok(of('N')[0].startsWith('Сайн уу! https://hskvocabulary123-cmd.github.io/ugiin-guur/#faq ба https://ugiin-guur-app-api.hskvocabulary123.workers.dev/'),'буруу холбоос засагдана');
await msg('T1','salbar?'); gemText='Бүх ном сайхаар дамжин хүргэгддэг. Сайхаар орно уу. Сайхан ном. Хөдөө орон нутагт, хөдөө орон нутагт. Хөдөө аж ахуй. Захиалга баталгаажсанаас хойш 24 цагийн дотор, захиалга хийснээс хойш 24 цагийн дотор.'; await sleep(8500); ok(of('T1')[0].includes('Бүх ном сайтаар дамжин хүргэгддэг. Сайтаар орно уу. Сайхан ном. Орон нутагт, орон нутагт. Хөдөө аж ахуй.'),'«сайхаар», «хөдөө орон нутаг» засагдана'); ok(of('T1')[0].includes('Захиалга баталгаажсаны маргааш нь 24 цагийн дотор, захиалга хийсний маргааш нь 24 цагийн дотор.'),'хүргэлт маргааш нь гэж засагдана');
ok(of('K')[0].split(L).length===2&&!of('K')[0].startsWith('Сайн байна уу! 😊'),'AI өөрөө мэндэлж линк өгсөн бол давтахгүй');
gemText=''; await msg('M','yu bn'); await sleep(9500); ok(of('M').length===1&&of('M')[0].includes(L),'AI алдаа → мэндчилгээ+линк');
// Анхны хариунд үнэгүй хүргэлт, апп заавал; 1000 byte-аас урт хариу хуваагдана
const P=t=>/хүргэлт ҮНЭГҮЙ/i.test(t)&&/апп(, хүргэлт)? ҮНЭГҮЙ/i.test(t), bytes=t=>Buffer.byteLength(t);
ok(['G','H','K','M'].every(u=>P(of(u)[0])),'анхны хариу бүрт үнэгүй хүргэлт+апп'); ok(!P(of('G')[1]),'2 дахь хариунд давтахгүй');
gemText='Энэ бол урт хариулт, үнэ нь 44,000 төгрөг. '.repeat(20)+'ТӨГСӨВ.'; await msg('Q','urt'); await sleep(9000); const q=of('Q');
ok(q.length>1&&q.every(t=>bytes(t)<=1000)&&P(q.join('\n'))&&q.join('\n').includes(L)&&q.join(' ').includes('ТӨГСӨВ')&&q.join(' ').split('44,000').length===21,'урт хариу ≤1000 byte хэсгүүдээр бүтэн очно: '+q.map(bytes));
// Нээлтийн урамшуулал: [[PRICE …]] → ном, апп, хүргэлтийн үнийн задаргаа
if(Date.now()<Date.parse('2027-01-16T00:00:00+08:00')){
gemText='HSK 1–4 ном бэлэн байна.\n[[PRICE b1]]'; await msg('R1','ehnii shatnii nom'); await sleep(8500); const r1=of('R1')[0];
ok(['📗 HSK 1–4 ном + 📱 апп + 🚚 хүргэлт','❌ 81,000₮ ➡️ ✅ 44,000₮ болж хямдарсан','1-р сарын 15 хүртэл',L].every(x=>r1.includes(x))&&(r1.match(/₮/g).length===2)&&!r1.includes('PRICE')&&!r1.includes('авбал хүргэлт ҮНЭГҮЙ'),'нэг номын үнийн задаргаа, давхар мөргүй');
gemText='AI ДУУДАГДСАН'; gem=[]; await msg('R2','une hed we'); await sleep(8500); const r2=of('R2'); ok(gem.length===0&&!r2.join('').includes('AI ДУУ')&&r2.join('\n').split(L).length===2&&r2[0].startsWith('Сайн байна уу! 😊'),'«une hed we» AI дуудахгүй, шууд хариулна');
ok(r2.every(x=>bytes(x)<=1000)&&['81,000₮ ➡️ 44,000₮','94,000₮ ➡️ 51,000₮','85,000₮ ➡️ 46,000₮','87,000₮ ➡️ 47,000₮','барилгын толь ч бий','аль түвшинд'].every(x=>r2.join('\n').includes(x)),'бүх номын үнэ: '+r2.map(bytes));
gemText='HSK 5–6 ном 51,000₮.'; await msg('R3','dund shatnii nom'); await sleep(8500); ok(of('R3')[0].includes('❌ 94,000₮ ➡️ ✅ 51,000₮'),'AI тэмдэг тавиагүй ч задаргаа нэмэгдэнэ');
gemText='Хамт авбал:\n[[PRICE b1+b2]]\nап бас үнэгүй.'; await msg('R5','2lang ni'); await sleep(8500); ok(of('R5')[0].includes('❌ 167,000₮ ➡️ ✅ 95,000₮')&&of('R5')[0].includes('апп бас'),'хоёр ном хамт: нийт дүн');
gemText='Толь:\n[[PRICE mine]]'; await msg('R4','uurhai'); await sleep(8500); ok(of('R4')[0].includes('❌ 35,000₮ ➡️ ✅ 20,000₮')&&of('R4')[0].includes('Хүргэлт 7,000₮')&&!of('R4')[0].includes('8,000'),'тольд хүргэлт үнэгүй гэж хэлэхгүй');
}
{const c=async(b)=>{const t=Date.now();const j=await (await fetch('http://127.0.0.1:8799/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)})).json();return [j.reply||'',Date.now()-t]};
gem=[]; const [a,ms]=await c({message:'HSK 5 хэд вэ?'}); ok(a.includes('❌ 94,000₮ ➡️ ✅ 51,000₮')&&gem.length===0,'сайтын чат: шууд хариу '+ms+' ms');
gemText='AI хариу'; const [b]=await c({messages:[{role:'user',content:'uul uurhai'},{role:'assistant',content:'...'},{role:'user',content:'hed we'}]}); ok(b==='AI хариу'&&gem.length===1,'яриа дундах «hed we» AI-д очно');}
{const c=async(m)=>{const t=Date.now();const j=await (await fetch('http://127.0.0.1:8799/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({message:m})})).json();return [j.reply||'',Date.now()-t,j.usage&&j.usage.model]};
slowMain=true; gemText='нөөц'; const [a,ms,mo]=await c('аль ном тохирох вэ'); ok(a==='нөөц'&&ms>3800&&ms<6500&&mo==='gemini-3.1-flash-lite','үндсэн AI удвал нөөц AI хариулна: '+ms+' ms');
failFb=true; const [b,ms2]=await c('аль ном тохирох вэ?'); ok(b==='нөөц'&&ms2>11000&&ms2<14000,'нөөц AI унавал үндсэн хариуг хүлээнэ: '+ms2+' ms'); slowMain=failFb=false;}
console.log(bad?'FAILED '+bad:'ALL OK'); process.exit(bad?1:0);
