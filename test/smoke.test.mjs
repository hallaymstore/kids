import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
const port=await new Promise((resolve,reject)=>{const s=createServer();s.on('error',reject);s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p))})});
const password='Test-only-long-password-2026';
const env={...process.env,PORT:String(port),PUBLIC_URL:'http://127.0.0.1:'+port,DATA_PATH:':memory:',ADMIN_EMAIL:'admin@example.invalid',ADMIN_PASSWORD:password};delete env.DATABASE_URL;delete env.RENDER;
const server=spawn(process.execPath,['src/server.mjs'],{env,stdio:['ignore','pipe','pipe']});let logs='';server.stdout.on('data',d=>logs+=d);server.stderr.on('data',d=>logs+=d);
const url='http://127.0.0.1:'+port;
function client(){let cookie='',csrf='';return async(path,body)=>{
 const r=await fetch(url+path,{redirect:'manual',headers:{...(cookie?{cookie}:{}),...(body?{'content-type':'application/x-www-form-urlencoded','origin':url,'sec-fetch-site':'same-origin'}:{})},...(body?{method:'POST',body:new URLSearchParams({...body,csrf})}:{})});
 if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];
 const text=await r.text();const match=text.match(/name="csrf" value="([a-f0-9]+)"/);if(match)csrf=match[1];return {status:r.status,text,location:r.headers.get('location')};
 }}
const extract=(str,re)=>{const m=str.match(re);assert.ok(m,'Missing expected data: '+re);return m[1]};
test('real school, parent, child, teacher and admin flow',async(t)=>{
 t.after(()=>server.kill());
 let ready=false;for(let i=0;i<100;i++){try{const r=await fetch(url+'/health');if(r.ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,100));}
 assert.ok(ready,logs);
 const admin=client(), school=client(), teacher=client(), parent=client(), other=client();
 assert.equal((await admin('/')).status,200);
 const page=await fetch(url+'/register');assert.equal(page.headers.get('referrer-policy'),'strict-origin-when-cross-origin');
 for(const [origin,site] of [['https://evil.example','cross-site'],['null','same-origin']]){
 const bad=await fetch(url+'/register',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded',origin,'sec-fetch-site':site},body:'role=parent'});
 assert.equal(bad.status,403);
 }
 assert.equal((await admin('/login',{email:'admin@example.invalid',password})).location,'/admin');
 assert.equal((await admin('/admin')).status,200);
 assert.equal((await school('/register',{role:'school',name:'Demo Director',email:'school@example.invalid',password,agree:'yes',schoolName:'Demo School One',region:'Demo Region'})).status,200);
 const sc=extract((await admin('/admin/schools')).text,/action="\/admin\/schools\/([a-f0-9]+)"/);
 assert.equal((await admin('/admin/schools/'+sc,{status:'active'})).status,303);
 assert.equal((await school('/login',{email:'school@example.invalid',password})).location,'/school');
 const schoolCode=extract((await school('/school')).text,/Muassasa kodi: ([A-F0-9]+)/);
 assert.equal((await teacher('/register',{role:'teacher',name:'Demo Teacher',email:'teacher@example.invalid',password,agree:'yes',schoolCode,subject:'Math'})).status,200);
 const tid=extract((await school('/school/staff')).text,/action="\/school\/staff\/([a-f0-9]+)"/);
 assert.equal((await school('/school/staff/'+tid,{status:'active'})).status,303);
 assert.equal((await teacher('/login',{email:'teacher@example.invalid',password})).location,'/teacher');
 await teacher('/teacher');
 const cl=await teacher('/teacher/classes',{name:'Demo 4-V',grade:'4'});assert.equal(cl.status,303);
 const cls=cl.location, classCode=extract((await teacher(cls)).text,/Taklif kodi: ([A-F0-9]+)/);
 assert.equal((await teacher(cls+'/new',{title:'Demo Quiz',subject:'Math',question:'2+2?',a:'3',b:'4',c:'5',answer:'1'})).status,303);
 assert.equal((await parent('/register',{role:'parent',name:'Demo Parent',email:'parent@example.invalid',password,agree:'yes'})).location,'/parent/children');
 await parent('/parent/children');
 assert.equal((await parent('/parent/children',{first_name:'Demo',last_name:'Child',age:'9',grade:'4',lang:'uz',consent:'yes'})).status,303);
 const cid=extract((await parent('/parent/children')).text,/action="\/parent\/play\/([a-f0-9]+)"/);
 assert.equal((await parent('/parent/join',{child:cid,code:classCode,consent:'yes'})).status,303);
 assert.equal((await teacher(cls+'/enroll',{child:cid,action:'approve'})).status,303);
 assert.equal((await parent('/parent/play/'+cid,{})).location,'/kids');
 assert.equal((await parent('/parent')).status,403);
 const aid=extract((await parent('/kids')).text,/href="\/kids\/assignment\/([a-f0-9]+)"/);
 await parent('/kids/assignment/'+aid);
 assert.equal((await parent('/kids/assignment/'+aid,{answer:'1',score:'9999'})).status,303);
 assert.match((await parent('/kids/assignment/'+aid)).text,/100%/);
 await parent('/games/math');
 assert.match((await parent('/games/math',{q0:'1',q1:'0',q2:'2',q3:'0',q4:'1'})).text,/100 \/ 100 XP/);
 assert.match((await teacher(cls)).text,/Demo Child/);
 assert.match((await school('/school/students')).text,/Demo Child/);
 assert.equal((await parent('/kids/exit',{password:'wrong'})).status,401);
 assert.equal((await parent('/kids/exit',{password})).location,'/parent');
 assert.equal((await parent('/admin')).status,403);
 assert.equal((await other('/register',{role:'parent',name:'Other Parent',email:'other@example.invalid',password,agree:'yes'})).status,303);
 await other('/parent');
 assert.equal((await other('/parent/play/'+cid,{})).status,404);
 assert.doesNotMatch((await other('/parent/children')).text,/Demo Child/);
 assert.equal((await parent('/teacher')).status,403);
});
