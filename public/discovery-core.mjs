export const planets=[
['Merkuriy','Quyoshga eng yaqin sayyora.','88 kun','#b6aaa0',5],
['Venera','Qalin atmosferasi sabab sirt harorati juda yuqori.','225 kun','#d8b16d',9],
['Yer','Biz yashaydigan, suyuq suvga boy sayyora.','365 kun','#479dd9',10],
['Mars','Temir oksidi tufayli qizg‘ish ko‘rinadi.','687 kun','#d97c50',7],
['Yupiter','Quyosh tizimidagi eng katta sayyora.','11,9 yil','#c5a178',20],
['Saturn','Muz va tosh zarrachalaridan iborat halqalari bilan mashhur.','29,4 yil','#e4c78c',17],
['Uran','O‘z o‘qi kuchli qiyalangan muz giganti.','84 yil','#91d4d8',13],
['Neptun','Quyoshdan eng uzoq sayyora.','165 yil','#6278ca',13]];
export const organs=[['brain','Miya','Fikrlash, xotira va tana harakatlarini boshqarishda ishtirok etadi.'],['lungs','O‘pka','Nafas olishda kislorod va karbonat angidrid almashinuvini ta’minlaydi.'],['heart','Yurak','Qonni qon tomirlari orqali haydaydi.'],['stomach','Oshqozon','Ovqatni aralashtiradi va hazm qilishda ishtirok etadi.'],['kidney','Buyrak','Qonni filtrlash, ortiqcha suv va chiqindilarni chiqarishda ishtirok etadi.']];
export const typingTexts=['Men kitob o‘qishni yaxshi ko‘raman.','Bugun yangi bilimlarni o‘rganamiz.','Tabiatni asrash har birimizning vazifamiz.','Quyosh Yerga yorug‘lik va issiqlik beradi.','Do‘stlar bir-biriga yordam beradilar.'];
export const ecoItems=[['Eski gazeta','paper'],['Plastik suv idishi','plastic'],['Shisha banka','glass'],['Olma po‘sti','organic'],['Qog‘oz quti','paper'],['Banan po‘sti','organic'],['Bo‘sh plastik idish','plastic'],['Butun shisha butilka','glass']];
export const pieces=[['rook','Rux'],['bishop','Fil'],['knight','Ot'],['queen','Farzin'],['king','Shoh'],['pawn','Piyoda']];
export function legalTargets(piece,x,y){const out=[];for(let a=0;a<8;a++)for(let b=0;b<8;b++){const dx=Math.abs(a-x),dy=Math.abs(b-y);if(!dx&&!dy)continue;let ok=false;if(piece==='rook')ok=dx===0||dy===0;if(piece==='bishop')ok=dx===dy;if(piece==='queen')ok=dx===0||dy===0||dx===dy;if(piece==='knight')ok=dx*dy===2;if(piece==='king')ok=Math.max(dx,dy)===1;if(piece==='pawn')ok=a===x&&(b===y-1||(y===6&&b===4));if(ok)out.push([a,b])}return out}
export function typingStats(target,input){const a=Array.from(target.normalize('NFC')),b=Array.from(input.normalize('NFC'));let correct=0;for(let i=0;i<b.length;i++)if(b[i]===a[i])correct++;return {correct,accuracy:b.length?Math.round(100*correct/b.length):0,done:target.normalize('NFC')===input.normalize('NFC')}}
