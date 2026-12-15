import {games} from './games.mjs';
import {lessons,stories} from './learning-content.mjs';
export function installCoach(app,{childOnly,fail}){
 app.post('/api/coach/check',childOnly,(req,res)=>{
  const {kind,content,index,answer}=req.body;let expected;
  if(!['0','1','2','3'].includes(answer))return res.status(400).json({error:'invalid'});
  if(kind==='game'&&/^\d{1,2}$/.test(index||'')){const g=games.find(g=>g.id===content);expected=g?.questions[Number(index)]?.[2]}
  if(kind==='lesson'||kind==='story'){const c=(kind==='lesson'?lessons:stories).find(c=>c.id===content);expected=c?.answer}
  if(!Number.isInteger(expected))return res.status(404).json({error:'not_found'});
  return res.json({correct:Number(answer)===expected});
 });
}
