import express from 'express';
import {localPractice} from './views/local-practice.mjs';
import {installCoach} from './coach-routes.mjs';
import {installLife} from './life-routes.mjs';
import {installExplore} from './explore-routes.mjs';
import {installLearning} from './learning-routes.mjs';
import {rateLimit} from 'express-rate-limit';
import {openDb} from './db.mjs';
import {id,code,hashToken,passwordHash,verifyPassword,clean,date,cookieValue,esc} from './security.mjs';
import {games} from './games.mjs';
import {landing,register,login,privacy} from './views/public.mjs';
import {parent,childrenPage} from './views/parent.mjs';
import {kids,gamesPage,gamePage,assignmentPage} from './views/kids.mjs';
import {teacher,classPage,assignmentEditor} from './views/teacher.mjs';
import {school,schoolStaff,schoolStudents} from './views/school.mjs';
import {admin,adminSchools,adminAccounts} from './views/admin.mjs';
import {layout,notice} from './views/layout.mjs';
const db=await openDb(), {q,one}=db;
const demoMode=!db.persistent||process.env.DEMO_MODE==='true';
const dayMs=86400000;
const sessionLifetime=role=>role==='admin'?dayMs:90*dayMs;
const cookieOptions=req=>({httpOnly:true,secure:!!process.env.RENDER||req.secure,sameSite:'lax',path:'/'});
const rememberCookie=(req,res,token,role)=>res.cookie('kids_session',token,{...cookieOptions(req),maxAge:sessionLifetime(role)});
const loginAttempts=new Map();
const attemptWindow=15*60*1000;
function attemptKey(email){return hashToken(email.toLowerCase());}
function locked(email){const x=loginAttempts.get(attemptKey(email));return !!x&&x.until>Date.now()&&x.n>=5;}
function failedAttempt(email){const now=Date.now(),key=attemptKey(email);for(const [k,v] of loginAttempts)if(v.until<=now)loginAttempts.delete(k);if(loginAttempts.size>=10000&&!loginAttempts.has(key))return;const old=loginAttempts.get(key);loginAttempts.set(key,{n:(old?.n||0)+1,until:old?.until||now+attemptWindow});}
function clearAttempts(email){loginAttempts.delete(attemptKey(email));}
const validPassword=p=>typeof p==='string'&&p.length<=128&&(p.length>=12||(demoMode&&/^\d{4}$/.test(p)));
const app=express();app.disable('x-powered-by');if(process.env.RENDER)app.set('trust proxy',1);
const envAdmin=clean(process.env.ADMIN_EMAIL,200).toLowerCase(),envPass=process.env.ADMIN_PASSWORD;
if(envAdmin&&envPass&&envPass.length>=14&&!(await one('SELECT id FROM accounts WHERE email=?',[envAdmin])))await q('INSERT INTO accounts(id,name,email,password,role,status,created) VALUES(?,?,?,?,?,?,?)',[id(),'Platforma administratori',envAdmin,passwordHash(envPass),'admin','active',date()]);
app.use((req,res,next)=>{res.set({'X-Content-Type-Options':'nosniff','Referrer-Policy':'strict-origin-when-cross-origin','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':"default-src 'self'; script-src 'self' https://telegram.org; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self' https://web.telegram.org https://*.telegram.org"});next()});
app.use('/assets',express.static(new URL('../public/',import.meta.url).pathname,{maxAge:'1h'}));
app.get('/health',async(req,res)=>{await q('SELECT 1');res.json({ok:true,version:'0.7.1',persistent:db.persistent})});
app.use(express.urlencoded({extended:false,limit:'128kb'}));
const authPath=req=>['/login','/register'].includes(req.path);
const browserNavigation=req=>req.get('sec-fetch-mode')==='navigate'||req.get('sec-fetch-dest')==='document';
const formCookie=req=>(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('kids_form='))?.slice(10)||'';
const authFormToken=(req,res)=>{const token=id()+id();res.cookie('kids_form',token,{...cookieOptions(req),maxAge:1800000});return token;};
app.use(async(req,res,next)=>{
 res.set('Cache-Control','no-store');
 const raw=cookieValue(req);
 if(raw&&/^[a-f0-9]{64}$/.test(raw)){
 const s=await one('SELECT s.*,a.name,a.email,a.role,a.school_id,a.status FROM sessions s JOIN accounts a ON a.id=s.user_id WHERE s.token=? AND s.expires>?',[hashToken(raw),date()]);
 if(s&&s.status==='active'){req.user={id:s.user_id,name:s.name,email:s.email,role:s.role,school_id:s.school_id,child_id:s.child_id,csrf:s.csrf,token:s.token};if(s.child_id){req.child=await one('SELECT * FROM children WHERE id=? AND parent_id=?',[s.child_id,s.user_id]);if(!req.child)req.user=null;}}
 }
 if(raw&&!req.user){req.expiredSession=true;res.clearCookie('kids_session',cookieOptions(req));}
 if(req.user&&req.method==='GET'&&req.user.role!=='admin'){
  const expiry=await one('SELECT expires FROM sessions WHERE token=?',[req.user.token]);
  if(expiry&&Date.parse(expiry.expires)-Date.now()<89*dayMs){await q('UPDATE sessions SET expires=? WHERE token=?',[new Date(Date.now()+sessionLifetime(req.user.role)).toISOString(),req.user.token]);rememberCookie(req,res,raw,req.user.role);}
 }
 if(req.method==='POST'){
  const origin=req.get('origin'),site=req.get('sec-fetch-site');
  const configured=process.env.PUBLIC_URL||process.env.RENDER_EXTERNAL_URL;
  const trusted=new Set(configured?[new URL(configured).origin]:[req.protocol+'://'+req.get('host')]);
  const token=formCookie(req),validForm=authPath(req)&&/^[a-f0-9]{64}$/.test(token)&&req.body?.form_token===token;
  const goodOrigin=origin&&trusted.has(origin);
  const badOrigin=site==='cross-site'||(!goodOrigin&&!(validForm&&(!origin||origin==='null')));
  if(badOrigin){if(authPath(req)&&browserNavigation(req))return res.redirect(303,req.path+'?retry=1');return res.status(403).send(layout('So‘rov rad etildi',notice('Xavfsizlik tekshiruvidan o‘tmadi. Sahifani qayta ochib urinib ko‘ring.',authPath(req)?req.path:'/dashboard','Sahifani qayta ochish'),req.user,db.persistent));}
  if(req.user&&req.body?.csrf!==req.user.csrf){if(authPath(req))return res.redirect(303,'/dashboard');return res.status(403).send(layout('Sessiya eskirgan',notice('Sessiya eskirgan. Sahifani qayta oching.'),req.user,db.persistent));}
 }
 next();
});
const authRate=rateLimit({windowMs:15*60*1000,limit:30,standardHeaders:true,legacyHeaders:false});
const page=(req,res,title,body)=>res.send(layout(title,body,req.user,db.persistent));
const fail=(req,res,message,status=400)=>res.status(status).send(layout('Xabar',notice(message),req.user,db.persistent));
const home=u=>u.child_id?'/kids':({parent:'/parent',teacher:'/teacher',school:'/school',admin:'/admin'}[u.role]||'/');
const role=(...roles)=>(req,res,next)=>{if(!req.user)return res.redirect(req.expiredSession?'/login?expired=1':'/login');if(req.user.child_id||!roles.includes(req.user.role))return fail(req,res,'Bu bo‘limga ruxsatingiz yo‘q.',403);next()};
const childOnly=(req,res,next)=>{if(!req.user||!req.child)return res.redirect(req.user?home(req.user):req.expiredSession?'/login?expired=1':'/login');next()};
const required=(req,fields)=>fields.every(f=>clean(req.body[f],500));
const redirect=(res,path)=>res.redirect(303,path);
async function session(req,res,user,child=null){
 if(req.user)await q('DELETE FROM sessions WHERE token=?',[req.user.token]);
 const token=id()+id();await q('INSERT INTO sessions(token,user_id,child_id,csrf,expires) VALUES(?,?,?,?,?)',[hashToken(token),user.id,child,id(),new Date(Date.now()+sessionLifetime(user.role)).toISOString()]);
 rememberCookie(req,res,token,user.role);
}
app.get('/',(req,res)=>page(req,res,'Bilim — katta sarguzasht',landing(req.user)));
app.get('/practice',(req,res)=>page(req,res,'Qurilma rejimi',localPractice()));
app.get('/privacy',(req,res)=>page(req,res,'Maxfiylik',privacy()));
app.get('/register',(req,res)=>req.user?res.redirect(home(req.user)):page(req,res,'Ro‘yxatdan o‘tish',register(demoMode,authFormToken(req,res),req.query.retry==='1')));
app.get('/login',(req,res)=>req.user?res.redirect(home(req.user)):page(req,res,'Kirish',login(demoMode,req.query.expired==='1'||req.expiredSession,authFormToken(req,res),req.query.retry==='1')));
app.post('/register',authRate,async(req,res)=>{
 if(req.user)return redirect(res,home(req.user));
 const r=clean(req.body.role),name=clean(req.body.name,120),email=clean(req.body.email,200).toLowerCase(),pass=req.body.password;
 if(!['parent','teacher','school'].includes(r)||name.length<2||!/^\S+@\S+\.\S+$/.test(email)||!validPassword(pass)||req.body.agree!=='yes')return fail(req,res,demoMode?'Ma’lumotlarni tekshiring. Demo uchun 4 xonali PIN yoki kamida 12 belgili parol kiriting.':'Ma’lumotlarni tekshiring. Parol kamida 12 belgidan iborat bo‘lsin.');
 if(await one('SELECT id FROM accounts WHERE email=?',[email]))return fail(req,res,'Bu email bilan hisob mavjud.',409);
 let schoolId=null,subject=null,status=r==='parent'?'active':'pending';
 if(r==='teacher'){const s=await one("SELECT id FROM schools WHERE code=? AND status='active'",[clean(req.body.schoolCode).toUpperCase()]);if(!s)return fail(req,res,'Maktab kodi topilmadi.');schoolId=s.id;subject=clean(req.body.subject);if(!subject)return fail(req,res,'Fanni kiriting.')}
 if(r==='school'){if(!required(req,['schoolName','region']))return fail(req,res,'Maktab nomi va hududini kiriting.');schoolId=id();await q('INSERT INTO schools VALUES(?,?,?,?,?)',[schoolId,clean(req.body.schoolName,160),clean(req.body.region,120),code(),'pending']);}
 const user={id:id(),role:r};await q('INSERT INTO accounts(id,name,email,password,role,school_id,subject,status,created) VALUES(?,?,?,?,?,?,?,?,?)',[user.id,name,email,passwordHash(pass),r,schoolId,subject,status,date()]);
 if(status==='pending')return page(req,res,'Ariza yuborildi',notice('Arizangiz tekshiruvda. Maktab ma’muriyati yoki superadmin tasdiqlagandan keyin tizimga kiring.','/login','Kirish sahifasi'));
 await session(req,res,user);redirect(res,'/parent/children');
});
app.post('/login',authRate,async(req,res)=>{
 if(req.user)return redirect(res,home(req.user));const email=clean(req.body.email,200).toLowerCase(),pass=clean(req.body.password,128);
 // Passwords may include spaces; use original bounded input.
 const raw=typeof req.body.password==='string'&&req.body.password.length<=128?req.body.password:'';
 if(locked(email))return fail(req,res,'Ko‘p noto‘g‘ri urinish. 15 daqiqadan keyin qayta urinib ko‘ring.',429);
 const u=await one('SELECT * FROM accounts WHERE email=?',[email]);
 if(!u||!verifyPassword(raw,u.password)){failedAttempt(email);return fail(req,res,demoMode?'Email yoki PIN noto‘g‘ri. Server qayta ishga tushgan bo‘lsa, demo hisobingiz o‘chgan bo‘lishi mumkin. Qayta ro‘yxatdan o‘ting.':'Email yoki parol noto‘g‘ri.',401);}
 clearAttempts(email);
 if(u.status!=='active')return fail(req,res,'Hisob hali tasdiqlanmagan yoki bloklangan.',403);
 await session(req,res,u);redirect(res,home(u));
});
app.post('/logout',async(req,res)=>{if(req.user?.child_id)return fail(req,res,'Bola rejimidan chiqish uchun ota-ona paroli kerak.',403);if(req.user)await q('DELETE FROM sessions WHERE token=?',[req.user.token]);res.clearCookie('kids_session',cookieOptions(req));redirect(res,'/')});
app.get('/dashboard',(req,res)=>res.redirect(req.user?home(req.user):'/login'));
app.get('/account',role('parent','teacher','school','admin'),(req,res)=>page(req,res,'Hisob',notice('Hisob: '+req.user.name+' · '+req.user.email,'/dashboard','Kabinetga qaytish')+ '<div class="panel">'+ '<form method="post" action="/logout"><input type="hidden" name="csrf" value="'+esc(req.user.csrf)+'"><button class="button ghost">Hisobdan chiqish</button></form></div>'));
const parentData=async u=>q('SELECT c.*, (SELECT COALESCE(SUM(p.score),0) FROM progress p WHERE p.child_id=c.id) AS xp,(SELECT COUNT(*) FROM submissions s WHERE s.child_id=c.id) AS done FROM children c WHERE parent_id=? ORDER BY first_name',[u.id]);
app.get('/parent',role('parent'),async(req,res)=>page(req,res,'Ota-ona kabineti',parent(req.user,await parentData(req.user))));
app.get('/parent/children',role('parent'),async(req,res)=>{
 const list=await parentData(req.user),enroll=await q('SELECT e.*,cl.name,sc.name AS school FROM enrollments e JOIN classes cl ON cl.id=e.class_id JOIN schools sc ON sc.id=cl.school_id JOIN children c ON c.id=e.child_id WHERE c.parent_id=?',[req.user.id]);page(req,res,'Farzandlar',childrenPage(req.user,list,enroll));
});
app.post('/parent/children',role('parent'),async(req,res)=>{
 const age=Number(req.body.age),first=clean(req.body.first_name),last=clean(req.body.last_name),grade=clean(req.body.grade),lang=clean(req.body.lang);
 if(!first||!last||!Number.isInteger(age)||age<3||age>17||!['0','1','2','3','4','5','6','7','8','9','10','11'].includes(grade)||!['uz','ru','en'].includes(lang)||req.body.consent!=='yes')return fail(req,res,'Farzand ma’lumotlari va rozilikni tekshiring.');
 if(Number((await one('SELECT COUNT(*) AS n FROM children WHERE parent_id=?',[req.user.id])).n)>=10)return fail(req,res,'Profil limiti.');
 await q('INSERT INTO children VALUES(?,?,?,?,?,?,?,?)',[id(),req.user.id,first,last,age,grade,lang,date()]);redirect(res,'/parent/children');
});
app.post('/parent/children/:id/delete',role('parent'),async(req,res)=>{if(req.body.confirm!=='yes')return fail(req,res,'O‘chirishni tasdiqlang.');await q('DELETE FROM children WHERE id=? AND parent_id=?',[req.params.id,req.user.id]);redirect(res,'/parent/children')});
app.post('/parent/join',role('parent'),async(req,res)=>{
 const c=await one('SELECT id FROM children WHERE id=? AND parent_id=?',[clean(req.body.child),req.user.id]),cl=await one("SELECT cl.id FROM classes cl JOIN schools s ON s.id=cl.school_id JOIN accounts a ON a.id=cl.teacher_id WHERE cl.code=? AND s.status='active' AND a.status='active'",[clean(req.body.code).toUpperCase()]);
 if(!c||!cl||req.body.consent!=='yes')return fail(req,res,'Sinf kodi, farzand yoki rozilikni tekshiring.');
 await q("INSERT INTO enrollments VALUES(?,?,'pending') ON CONFLICT(child_id,class_id) DO NOTHING",[c.id,cl.id]);redirect(res,'/parent/children');
});
app.post('/parent/leave',role('parent'),async(req,res)=>{await q('DELETE FROM enrollments WHERE child_id IN (SELECT id FROM children WHERE parent_id=?) AND child_id=? AND class_id=?',[req.user.id,clean(req.body.child),clean(req.body.class)]);redirect(res,'/parent/children')});
app.post('/parent/play/:id',role('parent'),async(req,res)=>{const c=await one('SELECT id FROM children WHERE id=? AND parent_id=?',[req.params.id,req.user.id]);if(!c)return fail(req,res,'Profil topilmadi.',404);await session(req,res,req.user,c.id);redirect(res,'/kids')});
app.post('/kids/exit',childOnly,authRate,async(req,res)=>{const u=await one('SELECT * FROM accounts WHERE id=?',[req.user.id]);if(locked(u.email))return fail(req,res,'Ko‘p noto‘g‘ri urinish. 15 daqiqadan keyin urinib ko‘ring.',429);if(!verifyPassword(typeof req.body.password==='string'?req.body.password.slice(0,128):'',u.password)){failedAttempt(u.email);return fail(req,res,'Ota-ona PIN yoki paroli noto‘g‘ri.',401);}clearAttempts(u.email);await session(req,res,u);redirect(res,'/parent')});
const available=cid=>q("SELECT a.id,a.title,a.subject,cl.name AS class_name,s.score FROM assignments a JOIN classes cl ON cl.id=a.class_id JOIN schools sc ON sc.id=cl.school_id JOIN accounts t ON t.id=cl.teacher_id JOIN enrollments e ON e.class_id=cl.id LEFT JOIN submissions s ON s.assignment_id=a.id AND s.child_id=e.child_id WHERE e.child_id=? AND e.status='active' AND sc.status='active' AND t.status='active' ORDER BY a.created DESC",[cid]);
app.get('/kids',childOnly,async(req,res)=>page(req,res,'Mening olamim',kids(req.user,req.child,await q('SELECT * FROM progress WHERE child_id=?',[req.child.id]),await available(req.child.id))));
app.get('/games',childOnly,async(req,res)=>page(req,res,'O‘yinlar',gamesPage(req.user,req.child,games,await q('SELECT * FROM progress WHERE child_id=?',[req.child.id]))));
app.get('/games/:id',childOnly,(req,res)=>{const g=games.find(x=>x.id===req.params.id);return g?page(req,res,g.name,gamePage(req.user,g)):fail(req,res,'O‘yin topilmadi.',404)});
app.post('/games/:id',childOnly,async(req,res)=>{const g=games.find(x=>x.id===req.params.id);if(!g)return fail(req,res,'O‘yin topilmadi.',404);if(!g.questions.every((_,i)=>['0','1','2'].includes(req.body['q'+i])))return fail(req,res,'Barcha savollarga javob bering.');const score=g.questions.reduce((n,v,i)=>n+(Number(req.body['q'+i])===v[2]?20:0),0);await q('INSERT INTO progress VALUES(?,?,?,?) ON CONFLICT(child_id,game) DO UPDATE SET score=CASE WHEN excluded.score>progress.score THEN excluded.score ELSE progress.score END,played=excluded.played',[req.child.id,g.id,score,date()]);page(req,res,'Natija',notice('Natijangiz: '+score+' / 100 XP.','/games','O‘yinlar olamiga qaytish'))});
async function childAssignment(req){return one("SELECT a.* FROM assignments a JOIN classes cl ON cl.id=a.class_id JOIN schools sc ON sc.id=cl.school_id JOIN accounts t ON t.id=cl.teacher_id JOIN enrollments e ON e.class_id=a.class_id WHERE a.id=? AND e.child_id=? AND e.status='active' AND sc.status='active' AND t.status='active'",[req.params.id,req.child.id])}
app.get('/kids/assignment/:id',childOnly,async(req,res)=>{const a=await childAssignment(req);if(!a)return fail(req,res,'Topshiriq topilmadi.',404);const s=await one('SELECT score FROM submissions WHERE child_id=? AND assignment_id=?',[req.child.id,a.id]);page(req,res,a.title,assignmentPage(req.user,a,s))});
app.post('/kids/assignment/:id',childOnly,async(req,res)=>{const a=await childAssignment(req);if(!a||!['0','1','2'].includes(req.body.answer))return fail(req,res,'Topshiriq yoki javob noto‘g‘ri.');await q('INSERT INTO submissions VALUES(?,?,?,?) ON CONFLICT(child_id,assignment_id) DO NOTHING',[req.child.id,a.id,Number(req.body.answer)===a.answer?100:0,date()]);redirect(res,'/kids/assignment/'+a.id)});
const teacherClasses=u=>q('SELECT cl.*, (SELECT COUNT(*) FROM enrollments e WHERE e.class_id=cl.id AND e.status=\'active\') AS pupils,(SELECT COUNT(*) FROM assignments a WHERE a.class_id=cl.id) AS tasks FROM classes cl WHERE teacher_id=? AND school_id=? ORDER BY name',[u.id,u.school_id]);
app.get('/teacher',role('teacher'),async(req,res)=>page(req,res,'O‘qituvchi kabineti',teacher(req.user,await teacherClasses(req.user))));
app.post('/teacher/classes',role('teacher'),async(req,res)=>{if(!required(req,['name','grade']))return fail(req,res,'Sinf nomi va darajasini kiriting.');const c=id();await q('INSERT INTO classes VALUES(?,?,?,?,?,?)',[c,req.user.school_id,req.user.id,clean(req.body.name),clean(req.body.grade),code()]);redirect(res,'/teacher/classes/'+c)});
const ownClass=req=>one('SELECT * FROM classes WHERE id=? AND teacher_id=? AND school_id=?',[req.params.id,req.user.id,req.user.school_id]);
app.get('/teacher/classes/:id',role('teacher'),async(req,res)=>{
 const cl=await ownClass(req);if(!cl)return fail(req,res,'Sinf topilmadi.',404);
 const pupils=await q('SELECT c.id,c.first_name,c.last_name,e.status FROM children c JOIN enrollments e ON e.child_id=c.id WHERE e.class_id=? ORDER BY c.first_name',[cl.id]);
 const tasks=await q('SELECT a.id,a.title,a.subject,(SELECT COUNT(*) FROM submissions s JOIN enrollments e ON e.child_id=s.child_id AND e.class_id=a.class_id WHERE s.assignment_id=a.id AND e.status=\'active\') AS done,(SELECT AVG(s.score) FROM submissions s JOIN enrollments e ON e.child_id=s.child_id AND e.class_id=a.class_id WHERE s.assignment_id=a.id AND e.status=\'active\') AS average FROM assignments a WHERE a.class_id=? ORDER BY created DESC',[cl.id]);
 const results=await q("SELECT c.first_name,c.last_name,a.title,s.score,s.submitted FROM submissions s JOIN children c ON c.id=s.child_id JOIN assignments a ON a.id=s.assignment_id JOIN enrollments e ON e.child_id=c.id AND e.class_id=a.class_id WHERE a.class_id=? AND e.status='active' ORDER BY s.submitted DESC",[cl.id]);
 page(req,res,cl.name,classPage(req.user,cl,pupils,tasks,results));
});
app.post('/teacher/classes/:id/enroll',role('teacher'),async(req,res)=>{const cl=await ownClass(req);if(!cl)return fail(req,res,'Sinf topilmadi.',404);const child=clean(req.body.child);if(req.body.action==='approve')await q("UPDATE enrollments SET status='active' WHERE class_id=? AND child_id=? AND status='pending'",[cl.id,child]);else if(req.body.action==='remove')await q('DELETE FROM enrollments WHERE class_id=? AND child_id=?',[cl.id,child]);redirect(res,'/teacher/classes/'+cl.id)});
app.get('/teacher/classes/:id/new',role('teacher'),async(req,res)=>{const cl=await ownClass(req);if(!cl)return fail(req,res,'Sinf topilmadi.',404);page(req,res,'Topshiriq yaratish',assignmentEditor(req.user,cl))});
app.post('/teacher/classes/:id/new',role('teacher'),async(req,res)=>{const cl=await ownClass(req);if(!cl||!required(req,['title','subject','question','a','b','c'])||!['0','1','2'].includes(req.body.answer))return fail(req,res,'Topshiriq maydonlarini tekshiring.');await q('INSERT INTO assignments VALUES(?,?,?,?,?,?,?,?,?,?)',[id(),cl.id,clean(req.body.title),clean(req.body.subject),clean(req.body.question,500),clean(req.body.a,200),clean(req.body.b,200),clean(req.body.c,200),Number(req.body.answer),date()]);redirect(res,'/teacher/classes/'+cl.id)});
const schoolData=async sid=>{
 const teachers=await q("SELECT id,name,email,subject,status FROM accounts WHERE role='teacher' AND school_id=? ORDER BY name",[sid]);
 const classes=await q('SELECT cl.id,cl.name,a.name AS teacher,(SELECT COUNT(*) FROM enrollments e WHERE e.class_id=cl.id AND e.status=\'active\') AS pupils FROM classes cl JOIN accounts a ON a.id=cl.teacher_id WHERE cl.school_id=? ORDER BY cl.name',[sid]);
 const students=await q("SELECT c.id,c.first_name,c.last_name,cl.name AS class_name,(SELECT COUNT(*) FROM submissions s JOIN assignments a ON a.id=s.assignment_id WHERE s.child_id=c.id AND a.class_id=cl.id) AS done,(SELECT AVG(s.score) FROM submissions s JOIN assignments a ON a.id=s.assignment_id WHERE s.child_id=c.id AND a.class_id=cl.id) AS average FROM children c JOIN enrollments e ON e.child_id=c.id JOIN classes cl ON cl.id=e.class_id WHERE cl.school_id=? AND e.status='active' ORDER BY cl.name,c.first_name",[sid]);
 return {teachers,classes,students,unique:new Set(students.map(x=>x.id)).size};
};
app.get('/school',role('school'),async(req,res)=>page(req,res,'Maktab boshqaruvi',school(req.user,await one('SELECT * FROM schools WHERE id=?',[req.user.school_id]),await schoolData(req.user.school_id))));
app.get('/school/staff',role('school'),async(req,res)=>page(req,res,'O‘qituvchilar',schoolStaff(req.user,(await schoolData(req.user.school_id)).teachers)));
app.get('/school/students',role('school'),async(req,res)=>page(req,res,'O‘quvchilar',schoolStudents(req.user,(await schoolData(req.user.school_id)).students)));
app.post('/school/staff/:id',role('school'),async(req,res)=>{if(!['active','blocked'].includes(req.body.status))return fail(req,res,'Holat noto‘g‘ri.');await q("UPDATE accounts SET status=? WHERE id=? AND school_id=? AND role='teacher'",[req.body.status,req.params.id,req.user.school_id]);redirect(res,'/school/staff')});
app.get('/admin',role('admin'),async(req,res)=>{const counts={};for(const [k,sql] of Object.entries({schools:'SELECT COUNT(*) AS n FROM schools',teachers:"SELECT COUNT(*) AS n FROM accounts WHERE role='teacher'",children:'SELECT COUNT(*) AS n FROM children',parents:"SELECT COUNT(*) AS n FROM accounts WHERE role='parent'",tasks:'SELECT COUNT(*) AS n FROM assignments',pending:"SELECT COUNT(*) AS n FROM schools WHERE status='pending'"}))counts[k]=Number((await one(sql)).n);page(req,res,'Superadmin',admin(req.user,counts))});
app.get('/admin/schools',role('admin'),async(req,res)=>page(req,res,'Maktablar',adminSchools(req.user,await q('SELECT s.*,a.name AS contact,a.email FROM schools s LEFT JOIN accounts a ON a.school_id=s.id AND a.role=\'school\' ORDER BY s.name'))));
app.post('/admin/schools/:id',role('admin'),async(req,res)=>{if(!['active','blocked'].includes(req.body.status))return fail(req,res,'Holat noto‘g‘ri.');await q('UPDATE schools SET status=? WHERE id=?',[req.body.status,req.params.id]);await q("UPDATE accounts SET status=? WHERE school_id=? AND role='school'",[req.body.status,req.params.id]);if(req.body.status==='blocked')await q("UPDATE accounts SET status='blocked' WHERE school_id=? AND role='teacher'",[req.params.id]);redirect(res,'/admin/schools')});
app.get('/admin/accounts',role('admin'),async(req,res)=>page(req,res,'Hisoblar',adminAccounts(req.user,await q("SELECT a.id,a.name,a.email,a.role,a.status,s.name AS school FROM accounts a LEFT JOIN schools s ON s.id=a.school_id WHERE a.role<>'admin' ORDER BY a.created DESC LIMIT 500"))));
installLearning(app,{q,one,page,fail,role,childOnly,redirect,ownClass});
installExplore(app,{q,one,page,fail,role,childOnly,redirect,ownClass});
installLife(app,{q,one,page,fail,role,childOnly,redirect,ownClass});
installCoach(app,{childOnly,fail});
app.use((req,res)=>fail(req,res,'Sahifa topilmadi.',404));
app.use((err,req,res,next)=>{console.error('Request failed:',err.code||err.name);if(!res.headersSent)fail(req,res,'Tizimda xatolik yuz berdi. Qayta urinib ko‘ring.',500)});
const port=Number(process.env.PORT||3000);app.listen(port,'0.0.0.0',()=>console.log('HALLAYM Kids listening on '+port));
