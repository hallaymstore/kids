import {spawnSync} from 'node:child_process';
if(process.env.RENDER==='true'||process.env.RENDER==='1'||process.env.BUILD_VOICE_PACK==='1'){
const r=spawnSync(process.execPath,['scripts/build-voices.mjs'],{stdio:'inherit',timeout:240000});if(r.status!==0)console.warn('Voice build incomplete; browser fallback remains available.');
}