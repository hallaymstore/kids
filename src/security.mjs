import {randomBytes,scryptSync,timingSafeEqual,createHash} from 'node:crypto';
export const id=()=>randomBytes(16).toString('hex');
export const code=()=>randomBytes(6).toString('hex').toUpperCase();
export const hashToken=t=>createHash('sha256').update(t).digest('hex');
export function passwordHash(p){const salt=id();return salt+':'+scryptSync(p,salt,64).toString('hex')}
export function verifyPassword(p,h){try{const [s,k]=h.split(':');return timingSafeEqual(scryptSync(p,s,64),Buffer.from(k,'hex'))}catch{return false}}
export const clean=(s,max=100)=>typeof s==='string'?s.trim().slice(0,max):'';
export const date=()=>new Date().toISOString();
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const cookieValue=req=>(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('kids_session='))?.slice(13)||'';
