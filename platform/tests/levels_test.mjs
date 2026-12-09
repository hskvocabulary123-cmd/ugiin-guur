const B='http://localhost:8787', K='test_admin_key_0123456789abcdef';
const post=(p,b,h={})=>fetch(B+p,{method:'POST',headers:{'content-type':'application/json',...h},body:JSON.stringify(b)});
const users={'99000011':['b1'],'99000012':['b3'],'99000013':['biz'],'99000014':['b2','b4']};
for (const [ph,prods] of Object.entries(users)) {
  let r=await post('/api/auth/register',{phone:ph,password:'testpass123',name:'T'+ph,device_id:'d'+ph});
  if(r.status!==201) r=await post('/api/auth/login',{phone:ph,password:'testpass123',device_id:'d'+ph});
  const ck=r.headers.get('set-cookie').split(';')[0]; const uid=(await r.json()).user.id;
  for (const p of prods) await post('/api/admin/entitlements',{user_id:uid,product_id:p},{'x-admin-key':K});
  const me=await (await fetch(B+'/api/me',{headers:{cookie:ck}})).json();
  const out=[ph,prods.join('+'),'app='+me.access.app,'levels='+me.access.levels.join(','),'r79='+JSON.stringify(me.access.r79)];
  for (const lv of ['1','5','7-9']) { const x=await fetch(B+'/api/vocab/'+lv+'?t='+Date.now(),{headers:{cookie:ck}}); let n=''; if(x.ok){const j=await x.json(); const ids=j.items.map(i=>i.id); n=`${j.items.length} [${Math.min(...ids)}..${Math.max(...ids)}]`;} out.push(`${lv}:${x.status} ${n}`); }
  for (const id of [100,2500,6000,9000]) { const x=await fetch(B+'/audio/'+id+'.bin',{headers:{cookie:ck}}); out.push(`a${id}:${x.status}`); }
  const c=await fetch(B+'/api/cards/state?learner_id='+me.learners[0].id,{headers:{cookie:ck}}); out.push('cards:'+c.status);
  console.log(out.join(' | '));
}
