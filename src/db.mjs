import pg from 'pg';
import {DatabaseSync} from 'node:sqlite';
const schema=[
'CREATE TABLE IF NOT EXISTS schools (id TEXT PRIMARY KEY, name TEXT NOT NULL, region TEXT NOT NULL, code TEXT NOT NULL UNIQUE, status TEXT NOT NULL)',
'CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password TEXT NOT NULL, role TEXT NOT NULL, school_id TEXT REFERENCES schools(id), subject TEXT, status TEXT NOT NULL, created TEXT NOT NULL)',
'CREATE TABLE IF NOT EXISTS children (id TEXT PRIMARY KEY, parent_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, first_name TEXT NOT NULL, last_name TEXT NOT NULL, age INTEGER NOT NULL, grade TEXT NOT NULL, lang TEXT NOT NULL, consent_at TEXT NOT NULL)',
'CREATE TABLE IF NOT EXISTS classes (id TEXT PRIMARY KEY, school_id TEXT NOT NULL REFERENCES schools(id), teacher_id TEXT NOT NULL REFERENCES accounts(id), name TEXT NOT NULL, grade TEXT NOT NULL, code TEXT NOT NULL UNIQUE)',
'CREATE TABLE IF NOT EXISTS enrollments (child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE, class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE, status TEXT NOT NULL, PRIMARY KEY(child_id,class_id))',
'CREATE TABLE IF NOT EXISTS assignments (id TEXT PRIMARY KEY, class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE, title TEXT NOT NULL, subject TEXT NOT NULL, question TEXT NOT NULL, a TEXT NOT NULL, b TEXT NOT NULL, c TEXT NOT NULL, answer INTEGER NOT NULL, created TEXT NOT NULL)',
'CREATE TABLE IF NOT EXISTS submissions (child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE, assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE, score INTEGER NOT NULL, submitted TEXT NOT NULL, PRIMARY KEY(child_id,assignment_id))',
'CREATE TABLE IF NOT EXISTS progress (child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE, game TEXT NOT NULL, score INTEGER NOT NULL, played TEXT NOT NULL, PRIMARY KEY(child_id,game))',
'CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, child_id TEXT REFERENCES children(id) ON DELETE CASCADE, csrf TEXT NOT NULL, expires TEXT NOT NULL)',
'CREATE TABLE IF NOT EXISTS learning_progress (child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE, kind TEXT NOT NULL, content_id TEXT NOT NULL, score INTEGER NOT NULL, completed TEXT NOT NULL, PRIMARY KEY(child_id,kind,content_id))',
'CREATE TABLE IF NOT EXISTS lesson_plans (id TEXT PRIMARY KEY, teacher_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE, title TEXT NOT NULL, subject TEXT NOT NULL, grade TEXT NOT NULL, body TEXT NOT NULL, created TEXT NOT NULL)',
'CREATE TABLE IF NOT EXISTS attendance (class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE, child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE, day TEXT NOT NULL, status TEXT NOT NULL, updated TEXT NOT NULL, PRIMARY KEY(class_id,child_id,day))',
'CREATE TABLE IF NOT EXISTS quizzes (id TEXT PRIMARY KEY, class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE, title TEXT NOT NULL, subject TEXT NOT NULL, questions TEXT NOT NULL, created TEXT NOT NULL)',
'CREATE TABLE IF NOT EXISTS quiz_results (child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE, quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE, score INTEGER NOT NULL, submitted TEXT NOT NULL, PRIMARY KEY(child_id,quiz_id))',
'CREATE TABLE IF NOT EXISTS child_projects (id TEXT PRIMARY KEY, child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE, title TEXT NOT NULL, category TEXT NOT NULL, body TEXT NOT NULL, status TEXT NOT NULL, created TEXT NOT NULL)',
'CREATE TABLE IF NOT EXISTS daily_habits (child_id TEXT NOT NULL REFERENCES children(id) ON DELETE CASCADE, day TEXT NOT NULL, habit TEXT NOT NULL, PRIMARY KEY(child_id,day,habit))',
'CREATE TABLE IF NOT EXISTS class_schedule (id TEXT PRIMARY KEY, class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE, weekday INTEGER NOT NULL, start_time TEXT NOT NULL, end_time TEXT NOT NULL, subject TEXT NOT NULL, room TEXT NOT NULL)',
'CREATE TABLE IF NOT EXISTS class_notices (id TEXT PRIMARY KEY, class_id TEXT NOT NULL REFERENCES classes(id) ON DELETE CASCADE, title TEXT NOT NULL, body TEXT NOT NULL, created TEXT NOT NULL)'
];
export async function openDb(){
 const bridge=process.env.KIDS_STORAGE_URL;
 const bridgeKey=process.env.KIDS_STORAGE_SECRET;
 if(bridge||bridgeKey){
  if(!bridge||!bridgeKey||!/^[a-f0-9]{64}$/.test(bridgeKey)||new URL(bridge).protocol!=='https:')throw new Error('Invalid Kids storage configuration');
 }
 const d1=!bridge&&process.env.D1_ACCOUNT_ID&&process.env.D1_DATABASE_ID&&process.env.D1_API_TOKEN;
 const anyD1=process.env.D1_ACCOUNT_ID||process.env.D1_DATABASE_ID||process.env.D1_API_TOKEN;
 if(!bridge&&anyD1&&!d1)throw new Error('Incomplete D1 configuration');
 const pool=!bridge&&!d1&&process.env.DATABASE_URL?new pg.Pool({connectionString:process.env.DATABASE_URL,max:8}):null;
 const local=pool||d1||bridge?null:new DatabaseSync(process.env.DATA_PATH || (process.env.RENDER?':memory:':'kids.sqlite'));
 if(local)local.exec('PRAGMA foreign_keys=ON');
 const q=async(sql,args=[])=>{
  if(bridge){
   const r=await fetch(bridge,{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+bridgeKey,'Content-Type':'application/json'},body:JSON.stringify({sql,params:args}),signal:AbortSignal.timeout(12000)});
   if(!r.ok)throw new Error('Kids storage request failed');
   const data=await r.json();
   if(!data.ok||!Array.isArray(data.results))throw new Error('Invalid Kids storage response');
   return data.results;
  }
  if(d1){const r=await fetch('https://api.cloudflare.com/client/v4/accounts/'+encodeURIComponent(process.env.D1_ACCOUNT_ID)+'/d1/database/'+encodeURIComponent(process.env.D1_DATABASE_ID)+'/query',{method:'POST',headers:{Authorization:'Bearer '+process.env.D1_API_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({sql,params:args}),signal:AbortSignal.timeout(15000)});const data=await r.json();if(!r.ok||!data.success||!data.result?.[0]?.success)throw new Error('D1 query failed');return data.result[0].results||[];}
  if(pool){let i=0;return (await pool.query(sql.replace(/\?/g,()=>'$'+(++i)),args)).rows;}
  if(/^\s*(SELECT|WITH)/i.test(sql))return local.prepare(sql).all(...args);
  local.prepare(sql).run(...args);return [];
 };
 for(const s of schema)await q(s);
 return {q,one:async(s,a=[])=>(await q(s,a))[0],persistent:!!bridge||!!d1||!!pool||(!process.env.RENDER&&process.env.DATA_PATH!==':memory:'),close:async()=>pool?pool.end():local?.close()};
}
