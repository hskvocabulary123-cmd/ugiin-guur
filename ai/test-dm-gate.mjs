import http from 'http'; import crypto from 'crypto'; import {spawn} from 'child_process';
let typing=0, hist={}, badBtn=false, sends=[], gem=[], gemText='Хариу', gemDelay=300, slowMain=false, failFb=false;
http.createServer((q,r)=>{let b='';q.on('data',d=>b+=d);q.on('end',async()=>{const j=b?JSON.parse(b):{};
 if(q.url.includes('generateContent')){gem.push(j);const slow=slowMain&&q.url.includes('3.5-flash-lite');await new Promise(z=>setTimeout(z,slow?12000:gemDelay));if(failFb&&q.url.includes('3.1-flash-lite')){r.statusCode=503;return r.end('{}')}r.setHeader('content-type','application/json');r.end(JSON.stringify({candidates:[{content:{parts:[{text:gemText}]},finishReason:'STOP'}]}));}
 else if(q.url.includes('/conversations')){const u=new URL(q.url,'http://x').searchParams.get('user_id');r.setHeader('content-type','application/json');if(!hist[u]){r.statusCode=400;return r.end('{"error":{"code":3}}')}r.end(JSON.stringify({data:[{messages:{data:hist[u].map(([w,m],i)=>({message:m,from:{id:w==='u'?u:'PAGE'},created_time:new Date(Date.now()-i*1000-1000).toISOString()}))}}]}));}
 else if(badBtn&&j.message?.quick_replies){r.statusCode=400;r.end('{}')}
 else if(j.sender_action){typing++;r.end('{}')}
 else{sends.push(j);r.setHeader('content-type','application/json');r.end(JSON.stringify({recipient_id:j.recipient?.id,message_id:'b'+sends.length}));}})}).listen(9911);
const S='s'.repeat(32), sleep=ms=>new Promise(r=>setTimeout(r,ms));
const post=(ev)=>{const b=JSON.stringify({object:'instagram',entry:[{id:'PAGE',messaging:[ev]}]});return fetch('http://127.0.0.1:8799/meta/webhook',{method:'POST',body:b,headers:{'X-Hub-Signature-256':'sha256='+crypto.createHmac('sha256',S).update(b).digest('hex')}}).then(r=>r.status)};
const of0=u=>sends.filter(x=>x.recipient.id===u).length;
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
reset(); gemDelay=2500; await msg('D','q1'); await sleep(2800); await msg('D','q2'); await sleep(6500); gemDelay=300; ok(of0('D')===1&&JSON.stringify(gem.at(-1).contents).includes('q1\\nq2'),'AI бодож байхад ирсэн мессеж нийлж → 1 хариу: '+of0('D'));
reset(); let tt=Date.now(); await msg('S1','une hed we'); while(!of0('S1')&&Date.now()-tt<9000)await sleep(50); const q1=Date.now()-tt; tt=Date.now(); await msg('S2','nom bnuu'); while(!of0('S2')&&Date.now()-tt<9000)await sleep(50); const q2=Date.now()-tt; ok(q1<1800&&q2<3000&&typing>0,'хурд: бэлэн хариу '+q1+' ms, AI '+q2+' ms');
reset(); await msg('S3','sain bna uu'); await sleep(2500); await msg('S3','une hed we'); await sleep(6000); ok(of0('S3')===1,'мэндчилгээ, дараа нь асуулт → 1 хариу: '+of0('S3'));
reset(); await msg('S4','nom bnuu'); await sleep(900); await echo('S4','Bi hariulya'); await sleep(6000); ok(of0('S4')===0,'админ зэрэг бичвэл бот чимээгүй');
reset(); const pb={sender:{id:'E'},recipient:{id:'PAGE'},postback:{mid:'p1',title:'t',payload:'Q:Үнэ?'}}; await Promise.all([post(pb),post(pb)]); await sleep(2500); ok(sends.length===1,'товчны давхар event → 1: '+sends.length);
ok(/^Сайн байна уу/.test(sends[0].message.text)&&sends[0].message.text.includes('hskvocabulary123-cmd.github.io'),'анхны товч: мэндчилгээ+линк');
reset(); await post({...pb,postback:{...pb.postback,mid:'p2'}}); await sleep(1500); ok(sends.length===1&&sends[0].message.text.split('github.io').length===2&&!sends[0].message.text.startsWith('Сайн'),'2 дахь товч: үнэ, линк нэг удаа, дахин мэндлэхгүй');
reset(); for(let i=0;i<8;i++){await msg('F','m'+i);await sleep(1000)} await sleep(4000); ok(of0('F')===1,'8 мессеж дараалан → 1 хариу: '+of0('F'));
// Анхны хариу (зэрэг): мэндчилгээ + холбоос
const L='hskvocabulary123-cmd.github.io', of=u=>sends.filter(x=>x.recipient.id===u).map(x=>x.message.text);
reset(); gemText='Үнэ 44,000₮.';
await msg('G','vne'); await post({sender:{id:'H'},recipient:{id:'PAGE'},message:{mid:'h1',attachments:[{type:'image'}]}});
await msg('I','nom bnuu'); await echo('I','Сайн байна уу! 😊 «Үгийн гүүр» HSK 3.0 хятад–монгол');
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
ok(r2.every(x=>bytes(x)<=1000)&&['81,000₮ ➡️ 44,000₮','94,000₮ ➡️ 51,000₮','барилгын ном ч бий','аль түвшинд'].every(x=>r2.join('\n').includes(x)),'бүх номын үнэ: '+r2.map(bytes));
gemText='HSK 5–6 ном 51,000₮.'; await msg('R3','dund shatnii nom'); await sleep(8500); ok(of('R3')[0].includes('❌ 94,000₮ ➡️ ✅ 51,000₮'),'AI тэмдэг тавиагүй ч задаргаа нэмэгдэнэ');
gemText='Хамт авбал:\n[[PRICE b1+b2]]\nап бас үнэгүй.'; await msg('R5','2lang ni'); await sleep(8500); ok(of('R5')[0].includes('❌ 167,000₮ ➡️ ✅ 95,000₮')&&of('R5')[0].includes('апп бас'),'хоёр ном хамт: нийт дүн');
gemText='Толь:\n[[PRICE mine]]'; await msg('R4','uurhai'); await sleep(8500); ok(of('R4')[0].includes('❌ 35,000₮ ➡️ ✅ 20,000₮')&&of('R4')[0].includes('Хүргэлт 7,000₮')&&!of('R4')[0].includes('8,000'),'тольд хүргэлт үнэгүй гэж хэлэхгүй');
}
{const c=async(b)=>{const t=Date.now();const j=await (await fetch('http://127.0.0.1:8799/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)})).json();return [j.reply||'',Date.now()-t]};
gem=[]; const [a,ms]=await c({message:'HSK 5 хэд вэ?'}); ok(a.includes('❌ 94,000₮ ➡️ ✅ 51,000₮')&&gem.length===0,'сайтын чат: шууд хариу '+ms+' ms');
gemText='AI хариу'; const [b]=await c({messages:[{role:'user',content:'uul uurhai'},{role:'assistant',content:'...'},{role:'user',content:'hed we'}]}); ok(b==='AI хариу'&&gem.length===1,'яриа дундах «hed we» AI-д очно');}
{const c=async(m)=>{const t=Date.now();const j=await (await fetch('http://127.0.0.1:8799/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({message:m})})).json();return [j.reply||'',Date.now()-t,j.usage&&j.usage.model]};
slowMain=true; gemText='нөөц'; const [a,ms,mo]=await c('аль ном тохирох вэ'); ok(a==='нөөц'&&ms>2300&&ms<5000&&mo==='gemini-3.1-flash-lite','үндсэн AI удвал нөөц AI хариулна: '+ms+' ms');
failFb=true; const [b,ms2]=await c('аль ном тохирох вэ?'); ok(b==='нөөц'&&ms2>11000&&ms2<14000,'нөөц AI унавал үндсэн хариуг хүлээнэ: '+ms2+' ms'); slowMain=failFb=false;}
// Яриаг үргэлжлүүлэх: түүх, товч, бэлэн карт
{const B=u=>(sends.filter(x=>x.recipient.id===u).at(-1)?.message.quick_replies||[]).map(b=>b.title), last=u=>of(u).at(-1)||'';
const btn=(u,t)=>post({sender:{id:u},recipient:{id:'PAGE'},message:{mid:'m'+(++n),text:t,quick_reply:{payload:'BTN'}}});
reset(); await msg('V1','une hed we'); await sleep(8500); ok(B('V1').length===5&&/\?$/.test(last('V1'))&&B('V1').every(t=>t.length<=20),'үнийн хариу асуулт + 5 товчоор төгсөнө');
let t0=Date.now(); await btn('V1','📘 HSK 5–6'); await sleep(2000); ok(last('V1').includes('51,000₮')&&B('V1')[0]==='👀 Жишээ үг · 5–6'&&!last('V1').startsWith('Сайн'),'товч → 2 сек дотор номын карт');
await btn('V1','👀 Жишээ үг · 5–6'); await sleep(2000); const w1=last('V1'); ok(/номын нэг үг/.test(w1)&&B('V1')[0]==='👀 Дахиад үг · 5–6','жишээ үг');
hist.V1=[['p',w1]]; await btn('V1','👀 Дахиад үг · 5–6'); await sleep(2000); ok(last('V1')!==w1&&/номын нэг үг/.test(last('V1')),'дахиад үг → өөр үг'); ok(gem.length===0,'картууд AI дуудаагүй');
for(const [t,x] of [['🌱 Дөнгөж эхэлсэн','44,000₮'],['🎓 HSK 7–9','46,000₮'],['💼 Ажлын орчуулга','салбарт'],['💼 Бизнес','47,000₮'],['⛏️ Уул уурхай','20,000₮'],['🏗️ Барилга, зам','20,000₮'],['🛒 Захиалах заавар','QPay'],['🚚 Хүргэлт','УБ-д авах уу'],['🏙 УБ-д','түвшинд'],['🚌 Орон нутагт','түвшинд'],['👀 Жишээ үг · 1–4','номын нэг үг'],['👀 Жишээ үг · 7–9','номын нэг үг']]){await btn('V1',t);await sleep(1200);ok(last('V1').includes(x)&&gem.length===0,'товч «'+t+'»')}
reset(); gemText='Хүлээж авлаа, эзэн маань шалгаад энд хариулна 🙏\n[[BTN none]]'; hist.V2=[['u','Hsk1-4 iin nom zahialsan ym'],['p','Захиалсан нэр, утсаа бичээрэй'],['u','Bat 99112233'],['u','Nom zahialsan']]; await msg('V2','Hsk1-4 iin nom zahialsan ym'); await sleep(8500);
const c=gem[0].contents, js=JSON.stringify(c); ok(c.length===3&&c[1].role==='model'&&js.includes('Bat [утас]')&&!js.includes('99112233')&&js.split('Hsk1-4 iin nom').length===2,'AI өмнөх яриаг харна, утас нуугдана, давхардахгүй'); ok(!last('V2').includes('BTN')&&B('V2').length===0,'захиалгын асуудалд товч, тэмдэг байхгүй');
reset(); hist.V3=[['p','Захиалсан ном, нэрээ бичээрэй']]; gemText='ok'; await msg('V3','hsk 1-4'); await sleep(8500); ok(gem.length===1,'захиалгын ярианы дунд «hsk 1-4» AI-д очно');
reset(); await msg('V4','1-4'); await sleep(8500); ok(gem.length===0&&last('V4').includes('44,000₮')&&last('V4').includes(L)&&/үзэх үү\?$/.test(last('V4')),'«1-4» шууд карт, асуулт сүүлд');
reset(); badBtn=true; await msg('V5','hsk'); await sleep(8500); ok(of('V5').length>0&&B('V5').length===0,'товч татгалзагдвал товчгүй очно'); badBtn=false;
reset(); gemText='Болно.\n\n👉 Номын дотроос нэг үг үзэх үү?\n[[BTN b1]]'; await msg('V6','pdf bgaa yu'); await sleep(8500); ok(/үзэх үү\?$/.test(last('V6'))&&last('V6').includes(L)&&B('V6').length===3,'анхны хариу: линк дунд, асуулт сүүлд');
const j=await (await fetch('http://127.0.0.1:8799/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({message:'🎓 HSK 7–9'})})).json(); ok(j.buttons?.length===3&&j.reply.includes('46,000₮'),'сайтын чатад товч ирнэ');
let ip=0;const chat=async(m,g)=>{gemText=g;gem=[];return (await fetch('http://127.0.0.1:8799/chat',{method:'POST',headers:{'content-type':'application/json','cf-connecting-ip':'10.0.0.'+(++ip)},body:JSON.stringify({message:m})})).json()};
const cnt=t=>(t.match(/👉/g)||[]).length;
let x=await chat('Ном авъя','Баярлалаа!\n\n👉 Та аль түвшинд сурч байна вэ?\n[[PRICE all]]\n[[BTN level]]'); ok(cnt(x.reply)===1&&/\?$/.test(x.reply)&&x.buttons.length===5,'асуулт давхардахгүй');
x=await chat('hyatadad bga','Та аль хотод байгаа вэ?\n\n👉\n[[BTN none]]'); ok(cnt(x.reply)===0&&/вэ\?$/.test(x.reply),'хоосон 👉 хасагдана');
x=await chat('1-4 sonirhoj bna uu','HSK 1–4 тохирно.\n[[PRICE b1]]\n👉 Та аль түвшинд сурч байна вэ?\n[[BTN level]]'); ok(/үзэх үү\?$/.test(x.reply)&&x.buttons[0].includes('1–4'),'нэг ном мэдэгдсэн бол түвшин асуухгүй');
x=await chat('Би хятад хэл дөнгөж эхэлж байгаа, аль нь дээр вэ','z'); ok(gem.length===0&&x.reply.includes('44,000₮')&&x.buttons.length===3,'эхлэгч → шууд карт');
x=await chat('Анхлан суралцагч байгаамаа сурах бичиг байдаг болов уу?','z'); ok(gem.length===1,'сурах бичгийн асуулт AI-д очно');
for(const [m,h,n] of [['Ном авъя','44,000₮',5],['Hsk 5,6 awie','51,000₮',3],['nom avya','44,000₮',5],['HSK 7-9 avya','46,000₮',3]]){x=await chat(m,'z');ok(gem.length===0&&x.reply.includes(h)&&x.buttons.length===n&&/\?$/.test(x.reply),'шууд хариу «'+m+'»');}
x=await chat('хятад хэл сурах гадаад худалдааны ном','z'); ok(gem.length===1,'гадаад худалдаа AI-д очно');
x=await chat('анхлан суралцагч','HSK 1–4 тохирно.\n[[PRICE b1]]\n👉 Та хятад хэлийг дөнгөж эхэлж байна уу?\n[[BTN level]]'); ok(/үзэх үү\?$/.test(x.reply)&&x.buttons.length===3,'эхэлж байна уу гэж дахин асуухгүй');
x=await chat('HSK 4 shalgalt','Тус болно! Өмнөх түвшний үгс [[PRICE b1]] номонд бүрэн багтсан.\n\n👉 Шалгалтаа хэзээ өгөх вэ?\n[[BTN b1]]'); ok(x.reply.startsWith('Тус болно! Өмнөх түвшний үгс HSK 1–4 номонд бүрэн багтсан.\n\n📗')&&x.reply.includes('44,000₮')&&/өгөх вэ\?$/.test(x.reply),'үнэ өгүүлбэрийг таслахгүй');
for(const m of ['Номгүйгээр апп дангаар нь авч болох уу','Hyatadad bga yma, hurgelt yvuulah uu']){x=await chat(m,'z');ok(x.reply.includes('m.me/1451350451393444')&&!x.reply.includes(' энд '),'сайтад хуудас руу бичүүлнэ «'+m+'»');}
reset(); await msg('W1','app dangaar ni avch boloh uu'); await sleep(3000); ok(of('W1').join('').includes('Эзэн маань энд бичиж'),'Instagram дээр эзэн энд хариулна');
x=await chat('app dotor yu bdag ve','HSK загвар шалгалт бий.\n[[BTN none]]'); ok(x.reply.includes('HSK жишиг шалгалт')&&JSON.stringify(gem[0].systemInstruction).includes('153 бүлэг'),'жишиг шалгалт гэж хэлнэ, шинэ боломж зааварт орсон');
x=await chat('сурах апп гэж юу вэ?','z'); ok(gem.length===0&&x.reply.includes('жишиг шалгалт')&&x.buttons.length===5,'аппын карт');
x=await chat('hsk4 tus boloh uu','Тус болно.\n[[PRICE b1]]\n👉 Шалгалтаа хэзээ өгөх вэ?'); ok(x.buttons.length===3,'үнийн хэсэгтэй хариунд товч заавал');
x=await chat('HSK 7-9-ийн жишиг шалгалт байгаа юу','z'); ok(gem.length===0&&x.reply.startsWith('Одоогоор байхгүй')&&x.buttons.length===3,'7–9 жишиг шалгалт байхгүй');
x=await chat('hsk 4 shalgalt apptai yu','Тус болно. 👉 Та шалгалтаа хэзээ өгөх вэ?\n[[BTN b1]]'); ok(x.reply==='Тус болно.\n\n👉 Та шалгалтаа хэзээ өгөх вэ?','асуулт тусдаа мөрөнд');
x=await chat('ali ni deer ve','Манай **2-р боть (HSK 5–6)** ном.\n[[PRICE b2]]\n[[BTN b2]]'); ok(x.reply.startsWith('Манай 2-р боть (HSK 5–6) ном.')&&x.reply.includes('51,000₮')&&x.buttons.length===3,'сайтад ** харагдахгүй');
x=await chat('hsk5 iin shalgaltand beldej bga, ali nom ni deer we','HSK 5–6 ном.\n[[PRICE b2]]\n[[BTN level]]'); ok(/үзэх үү\?$/.test(x.reply)&&x.buttons.length===3&&x.buttons[0].includes('5–6'),'түвшин мэдэгдсэн бол түвшний товч гарахгүй');
x=await chat('hsk5 beldej bga','За.\n\n👉 Шалгалтаа хэзээ өгөх вэ?\n[[BTN level]]'); ok(/өгөх вэ\?$/.test(x.reply)&&x.buttons.length===3,'өөр асуулт хэвээр, товч солигдоно');
{const A='👉 Та аль түвшинд сурч байна вэ?', c2=async(ms,g)=>{gemText=g;gem=[];return (await fetch('http://127.0.0.1:8799/chat',{method:'POST',headers:{'content-type':'application/json','cf-connecting-ip':'10.0.1.'+(++ip)},body:JSON.stringify({messages:ms.map(([w,m])=>({role:w==='u'?'user':'assistant',content:m}))})})).json()};
for(const [m,tag] of [['HSK 4 шалгалт өгөх гэж байгаа, апп тус болох уу','1–4'],['hsk5 iin shalgaltand beldej bga','5–6'],['bi 3-r tuvshin surch bga app tus boloh uu','1–4'],['анхлан суралцаж байна, апп тус болох уу','1–4']]){x=await chat(m,'Тийм ээ, тус болно!\n\n'+A+'\n[[BTN level]]');ok(x.reply.startsWith('Тийм ээ')&&/үзэх үү\?$/.test(x.reply)&&!x.reply.includes('түвшинд сурч')&&x.buttons[0]?.includes(tag),'түвшин дахин асуухгүй «'+m+'»');}
for(const m of ['HSK 4 ugsun, daraa ni yu uzeh ve','hsk 4 5 yalgaa yu ve','HSK 3.0 gej yu ve','app tus boloh uu']){x=await chat(m,'За.\n\n'+A);ok(/аль түвшинд сурч байна вэ\?$/.test(x.reply)&&x.buttons.length===5,'тодорхойгүй бол асууна «'+m+'»');}
x=await c2([['u','HSK 5'],['a','HSK 5–6 ном. 👉 Номын дотроос нэг үг үзэх үү?'],['u','app yu ym be']],'Апп.\n\n👉 Та ямар түвшний ном сонирхож байна вэ?'); ok(/явуулах уу\?$/.test(x.reply)&&x.buttons[0].includes('5–6'),'өмнөх мессежид хэлсэн түвшин');
x=await c2([['u','📗 HSK 1–4'],['a','...'],['u','🏙 УБ-д']],'z'); ok(gem.length===0&&/үзэх үү\?$/.test(x.reply)&&x.buttons[0].includes('1–4'),'хүргэлтийн карт түвшин дахин асуухгүй');
gem=[]; hist.V1=[['p','...'],['u','📘 HSK 5–6']]; await btn('V1','🚌 Орон нутагт'); await sleep(2000); ok(gem.length===0&&/үзэх үү\?$/.test(last('V1'))&&B('V1')[0].includes('5–6'),'Instagram: түүхээс түвшнийг мэднэ');}
console.log(last('V4'));}
console.log(bad?'FAILED '+bad:'ALL OK'); process.exit(bad?1:0);
