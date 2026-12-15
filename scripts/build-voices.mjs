// Build-time synthesis only: no model or external TTS calls needed during child use.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {phrases,spoken} from '../src/voice-catalog.mjs';
const out=path.resolve('public/voice'), cache=path.resolve('.voice-build');
await fs.mkdir(out,{recursive:true});await fs.mkdir(cache,{recursive:true});
const rev='6db443b3c1984bcdf5a8f026af08c02c19206851', root='https://huggingface.co/ali10x/ovoz-tts-v1/resolve/'+rev+'/';
const manifest={version:1,voices:{},phrases:{}};
const key=t=>createHash('sha256').update(t).digest('hex').slice(0,20);
async function download(name){const dest=path.join(cache,name);try{await fs.access(dest);return dest}catch{}const r=await fetch(root+name,{signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error('Model download '+r.status);await fs.writeFile(dest,Buffer.from(await r.arrayBuffer()));return dest}
function wav(samples){const b=Buffer.alloc(44+samples.length*2);b.write('RIFF',0);b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(24000,24);b.writeUInt32LE(48000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(samples.length*2,40);for(let i=0;i<samples.length;i++)b.writeInt16LE(Math.round(Math.max(-1,Math.min(1,samples[i]))*32767),44+i*2);return b}
async function openSource(){
 const ort=await import('onnxruntime-node');const files=await Promise.all(['ovoz-tts-v1.onnx','uz-frontend.mjs','ovoz-tts-v1.json','LICENSE'].map(download));const {pathToFileURL}=await import('node:url');const {phonemize,splitSentences}=await import(pathToFileURL(files[1]).href);
 const session=await ort.InferenceSession.create(files[0],{intraOpNumThreads:1,interOpNumThreads:1});
 const int64=x=>new ort.Tensor('int64',BigInt64Array.from(x,BigInt),[1,x.length]),fl=x=>new ort.Tensor('float32',Float32Array.of(x),[1]);
 await fs.copyFile(files[3],path.join(out,'LICENSE-OvozAI.txt'));
 for(const [voice,pitch,label] of [['natural',0,'OvozAI — tabiiy'],['cute',0.12,'OvozAI — quvnoq']]){
 let count=0;for(const text of phrases){try{const name=voice+'-'+key(text)+'.wav',dest=path.join(out,name);try{await fs.access(dest)}catch{let samples=[];for(const sentence of splitSentences(spoken(text))){const {ids,stress}=phonemize(sentence);if(!ids.length||ids.length>512)continue;const r=await session.run({tokens:int64(ids),stress:int64(stress),voice:new ort.Tensor('int64',BigInt64Array.of(0n),[1]),speed:fl(0.95),pitch_shift:fl(pitch),pitch_range:fl(1)});for(const x of r.audio.data)samples.push(x);for(let i=0;i<2400;i++)samples.push(0)}if(samples.length<2400)continue;await fs.writeFile(dest,wav(samples))}(manifest.phrases[text]??={})[voice]=name;count++}catch(e){console.warn('Voice item failed',voice,key(text),e.message)}}if(count)manifest.voices[voice]={label,count};
 }
}
async function azure(){const region=process.env.AZURE_SPEECH_REGION,keyValue=process.env.AZURE_SPEECH_KEY;if(!keyValue||!region||!/^[a-z0-9]+$/.test(region))return;const xml=t=>t.replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));for(const [voice,neural] of [['madina','Madina'],['sardor','Sardor']]){let count=0;for(const text of phrases){try{const name=voice+'-'+key(text)+'.mp3',dest=path.join(out,name);try{await fs.access(dest)}catch{const r=await fetch('https://'+region+'.tts.speech.microsoft.com/cognitiveservices/v1',{method:'POST',headers:{'Ocp-Apim-Subscription-Key':keyValue,'Content-Type':'application/ssml+xml','X-Microsoft-OutputFormat':'audio-24khz-48kbitrate-mono-mp3'},body:'<speak version="1.0" xml:lang="uz-UZ"><voice name="uz-UZ-'+neural+'Neural">'+xml(spoken(text))+'</voice></speak>',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Azure status '+r.status);await fs.writeFile(dest,Buffer.from(await r.arrayBuffer()))}(manifest.phrases[text]??={})[voice]=name;count++}catch(e){console.warn('Azure pack stopped:',e.message);break}}if(count)manifest.voices[voice]={label:neural,count}}}
try{await openSource()}catch(e){console.warn('Optional open-source voice pack unavailable:',e.message)}try{await azure()}catch(e){console.warn('Azure voice pack unavailable:',e.message)}
await fs.writeFile(path.join(out,'manifest.json'),JSON.stringify(manifest));
console.log('Voice pack:',JSON.stringify(manifest.voices));if(process.env.REQUIRE_VOICE_PACK==='1'&&(!manifest.voices.natural||manifest.voices.natural.count<phrases.length*.8))process.exitCode=1;
