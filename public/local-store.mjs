export const KEY='hallaym-kids:local-practice:v1';
export function empty(){return {version:1,results:{},draft:'',sound:false}}
export function read(storage){try{const x=JSON.parse(storage.getItem(KEY)||'null');if(!x||x.version!==1)return empty();const safe=empty();safe.draft=typeof x.draft==='string'?x.draft.slice(0,2000):'';safe.sound=x.sound===true;for(const [id,score] of Object.entries(x.results||{})){if(/^(game|lesson|story):[a-z0-9-]{1,80}$/.test(id)&&Number.isInteger(score)&&score>=0&&score<=100)safe.results[id]=score}return safe}catch{return empty()}}
export function write(storage,state){try{storage.setItem(KEY,JSON.stringify(state));return true}catch{return false}}
export function record(state,id,score){if(!/^(game|lesson|story):[a-z0-9-]{1,80}$/.test(id)||!Number.isInteger(score)||score<0||score>100)return state;return {...state,results:{...state.results,[id]:Math.max(state.results[id]||0,score)}}}
export function totals(state){return {xp:Object.values(state.results).reduce((a,b)=>a+b,0),done:Object.keys(state.results).length}}
