import http from 'http'; import crypto from 'crypto'; import {spawn} from 'child_process';
let sends=[], gem=[], gemText='Хариу', gemDelay=300;
http.createServer((q,r)=>{let b='';q.on('data',d=>b+=d);q.on('end',async()=>{const j=b?JSON.parse(b):{};
 if(q.url.includes('generateContent')){gem.push(j);await new Promise(z=>setTimeout(z,gemDelay));r.setHeader('content-type','application/json');r.end(JSON.stringify({candidates:[{content:{parts:[{text:gemText}]},finishReason:'STOP'}]}));}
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
await echo('A','Хариу'); await sleep(3500); reset(); await msg('A','odoo bgayyy','x1'); await sleep(8500); ok(sends.length===0,'хожуу давтагдсан event → 0');
await msg('A','vne hed we'); await sleep(8500); ok(sends.length===1&&JSON.stringify(gem[0].systemInstruction).includes('NO_REPLY'),'өөрийн echo ботыг зогсоогоогүй, дахин мэндлэхгүй заавартай');
reset(); gemText='[NO_REPLY]'; await msg('A','zugeere'); await sleep(8500); ok(gem.length===1&&sends.length===0,'талархал → чимээгүй'); gemText='Хариу';
reset(); await msg('B','sain uu'); await sleep(800); await echo('B','Admin bn, bi hariulya'); await sleep(9500); ok(sends.length===0,'админ бичвэл бот чимээгүй');
await msg('B','бот'); await sleep(8500); ok(sends.length===1,'«бот» гэхэд сэргэнэ');
reset(); await msg('C','aaa'); await sleep(7600); gemDelay=2500; await sleep(0); await msg('D','q1'); await sleep(8000); await msg('D','q2'); await sleep(11500); gemDelay=300; ok(sends.filter(x=>x.recipient.id==='D').length===2,'AI бодож байхад ирсэн шинэ мессеж алдагдахгүй'); 
reset(); const pb={sender:{id:'E'},recipient:{id:'PAGE'},postback:{mid:'p1',title:'t',payload:'Q:Үнэ?'}}; await Promise.all([post(pb),post(pb)]); await sleep(2500); ok(sends.length===1,'товчны давхар event → 1: '+sends.length);
reset(); for(let i=0;i<8;i++){await msg('F','m'+i);await sleep(4000)} await sleep(9000); ok(sends.length===2,'32 сек тасралтгүй бичихэд 2 хариу: '+sends.length);
console.log(bad?'FAILED '+bad:'ALL OK'); process.exit(bad?1:0);
