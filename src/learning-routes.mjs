import {randomInt} from 'node:crypto';
import {clean,id,date} from './security.mjs';
import {lessons,stories} from './learning-content.mjs';
import * as v from './views/learning.mjs';
const dayValue=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!isNaN(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x?x:null;
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Tashkent',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function installLearning(app,{q,one,page,fail,role,childOnly,redirect,ownClass}){
 const progress=cid=>q('SELECT * FROM learning_progress WHERE child_id=?',[cid]);
 app.get('/kids/learn',childOnly,async(req,res)=>page(req,res,'Mustaqil ta’lim',v.learnIndex(req.child,await progress(req.child.id))));
 app.get('/kids/library',childOnly,async(req,res)=>page(req,res,'Kutubxona',v.library(await progress(req.child.id))));
 for(const [route,kind,content,view] of [['learn','lesson',lessons,v.readLesson],['library','story',stories,v.readStory]]){
  app.get('/kids/'+route+'/:id',childOnly,async(req,res)=>{const item=content.find(i=>i.id===req.params.id);if(!item)return fail(req,res,'Material topilmadi.',404);const p=await one('SELECT * FROM learning_progress WHERE child_id=? AND kind=? AND content_id=?',[req.child.id,kind,item.id]);page(req,res,item.title,view(req.user,item,p))});
  app.post('/kids/'+route+'/:id',childOnly,async(req,res)=>{const item=content.find(i=>i.id===req.params.id);if(!item||!['0','1','2'].includes(req.body.answer))return fail(req,res,'Javobni belgilang.');const score=Number(req.body.answer)===item.answer?100:0;await q('INSERT INTO learning_progress VALUES(?,?,?,?,?) ON CONFLICT(child_id,kind,content_id) DO UPDATE SET score=CASE WHEN excluded.score>learning_progress.score THEN excluded.score ELSE learning_progress.score END,completed=excluded.completed',[req.child.id,kind,item.id,score,date()]);redirect(res,'/kids/'+route+'/'+item.id)});
 }
 app.get('/kids/studio',childOnly,(req,res)=>page(req,res,'Ijod studiyasi',v.studio()));
 app.get('/kids/tools',childOnly,(req,res)=>page(req,res,'Bilim asboblari',v.toolsPage()));
 app.get('/kids/tools/flashcards',childOnly,(req,res)=>page(req,res,'So‘z kartalari',v.cardsPage()));
 app.get('/kids/tools/table',childOnly,(req,res)=>page(req,res,'Ko‘paytirish jadvali',v.multiplicationTable()));
 app.get('/kids/achievements',childOnly,async(req,res)=>page(req,res,'Yutuqlar',v.achievements(await progress(req.child.id),await q('SELECT * FROM progress WHERE child_id=?',[req.child.id]))));
 app.get('/parent/report',role('parent'),async(req,res)=>{const rows=await q("SELECT c.first_name,c.last_name,(SELECT COUNT(*) FROM learning_progress lp WHERE lp.child_id=c.id AND lp.kind='lesson' AND lp.score=100) AS lessons,(SELECT COUNT(*) FROM learning_progress lp WHERE lp.child_id=c.id AND lp.kind='story' AND lp.score=100) AS stories,(SELECT COALESCE(SUM(p.score),0) FROM progress p WHERE p.child_id=c.id) AS xp,(SELECT COUNT(*) FROM submissions s WHERE s.child_id=c.id) AS tasks FROM children c WHERE c.parent_id=? ORDER BY c.first_name",[req.user.id]);page(req,res,'Oila hisoboti',v.familyReport(rows))});
 app.get('/teacher/tools',role('teacher'),(req,res)=>page(req,res,'Metodik markaz',v.teacherTools()));
 app.get('/teacher/tools/board',role('teacher'),(req,res)=>page(req,res,'Elektron doska',v.studio()));
 app.get('/teacher/tools/worksheet',role('teacher'),(req,res)=>{
 const op=['add','sub','mul','div'].includes(req.query.op)?req.query.op:'add',level=['easy','medium','hard'].includes(req.query.level)?req.query.level:'easy',count=[10,20,30].includes(Number(req.query.count))?Number(req.query.count):10;
 const max={easy:10,medium:30,hard:100}[level], mulMax={easy:5,medium:10,hard:20}[level];
 const items=Array.from({length:count},()=>{let a=randomInt(1,max+1),b=randomInt(1,max+1);if(op==='add')return [a+' + '+b,a+b];if(op==='sub'){if(b>a)[a,b]=[b,a];return [a+' − '+b,a-b]}a=randomInt(1,mulMax+1);b=randomInt(1,mulMax+1);return op==='mul'?[a+' × '+b,a*b]:[a*b+' ÷ '+b,a]});
 page(req,res,'Ish varaqasi',v.worksheet(op,level,count,items));
 });
 app.get('/teacher/tools/plans',role('teacher'),async(req,res)=>page(req,res,'Dars rejalari',v.plans(req.user,await q('SELECT * FROM lesson_plans WHERE teacher_id=? ORDER BY created DESC',[req.user.id]))));
 app.post('/teacher/tools/plans',role('teacher'),async(req,res)=>{const title=clean(req.body.title),subject=clean(req.body.subject),grade=clean(req.body.grade,30),body=clean(req.body.body,6000);if(!title||!subject||!grade||!body)return fail(req,res,'Barcha maydonlarni to‘ldiring.');if(Number((await one('SELECT COUNT(*) AS n FROM lesson_plans WHERE teacher_id=?',[req.user.id])).n)>=200)return fail(req,res,'Rejalar limiti.');await q('INSERT INTO lesson_plans VALUES(?,?,?,?,?,?,?)',[id(),req.user.id,title,subject,grade,body,date()]);redirect(res,'/teacher/tools/plans')});
 app.post('/teacher/tools/plans/:id/delete',role('teacher'),async(req,res)=>{await q('DELETE FROM lesson_plans WHERE id=? AND teacher_id=?',[req.params.id,req.user.id]);redirect(res,'/teacher/tools/plans')});
 const activePupils=cid=>q("SELECT c.id,c.first_name,c.last_name FROM children c JOIN enrollments e ON e.child_id=c.id WHERE e.class_id=? AND e.status='active' ORDER BY c.first_name",[cid]);
 app.get('/teacher/classes/:id/attendance',role('teacher'),async(req,res)=>{const cl=await ownClass(req);if(!cl)return fail(req,res,'Sinf topilmadi.',404);const day=dayValue(req.query.day)||today();page(req,res,'Davomat',v.attendance(req.user,cl,await activePupils(cl.id),day,await q('SELECT * FROM attendance WHERE class_id=? AND day=?',[cl.id,day])))});
 app.post('/teacher/classes/:id/attendance',role('teacher'),async(req,res)=>{const cl=await ownClass(req),day=dayValue(req.body.day);if(!cl||!day||day>today())return fail(req,res,'Sinf yoki sana noto‘g‘ri.');for(const p of await activePupils(cl.id)){const status=req.body['a_'+p.id];if(status==='unmarked'){await q('DELETE FROM attendance WHERE class_id=? AND child_id=? AND day=?',[cl.id,p.id,day]);continue}if(['present','absent','late','excused'].includes(status))await q('INSERT INTO attendance VALUES(?,?,?,?,?) ON CONFLICT(class_id,child_id,day) DO UPDATE SET status=excluded.status,updated=excluded.updated',[cl.id,p.id,day,status,date()])}redirect(res,'/teacher/classes/'+cl.id+'/attendance?day='+day)});
 app.get('/school/attendance',role('school'),async(req,res)=>{const day=dayValue(req.query.day)||today();const rows=await q("SELECT cl.name,COUNT(e.child_id) AS total,SUM(CASE WHEN a.status='present' THEN 1 ELSE 0 END) AS present,SUM(CASE WHEN a.status='late' THEN 1 ELSE 0 END) AS late,SUM(CASE WHEN a.status='absent' THEN 1 ELSE 0 END) AS absent,SUM(CASE WHEN a.status='excused' THEN 1 ELSE 0 END) AS excused FROM classes cl LEFT JOIN enrollments e ON e.class_id=cl.id AND e.status='active' LEFT JOIN attendance a ON a.class_id=cl.id AND a.child_id=e.child_id AND a.day=? WHERE cl.school_id=? GROUP BY cl.id,cl.name ORDER BY cl.name",[day,req.user.school_id]);page(req,res,'Davomat hisoboti',v.schoolAttendance(day,rows))});
}
