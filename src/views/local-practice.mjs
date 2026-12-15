import {games} from '../games.mjs';
import {lessons,stories} from '../learning-content.mjs';
import {esc} from '../security.mjs';
import {heading,card,icon} from './layout.mjs';
export function localPractice(){
 const catalog=[
 ...games.map(g=>({id:'game:'+g.id,title:g.name,subject:g.subject,description:g.description,questions:g.questions.map(([q,choices,answer])=>({q,choices,answer}))})),
 ...lessons.map(l=>({id:'lesson:'+l.id,title:l.title,subject:l.subject,description:l.intro+' '+l.example,questions:[{q:l.question,choices:l.choices,answer:l.answer}]})),
 ...stories.map(s=>({id:'story:'+s.id,title:s.title,subject:'Kitobxonlik',description:s.text.join(' '),questions:[{q:s.question,choices:s.choices,answer:s.answer}]}))
 ];
 return '<section class="container section local-practice" id="local-practice" data-catalog="'+esc(JSON.stringify(catalog))+'">'+heading('HALLAYM KIDS · QURILMA REJIMI','Bilim sayohatingiz saqlanadi','Hisobsiz mashq qiling. Natijalar faqat shu brauzerda saqlanadi; maktab jurnaliga yuborilmaydi.')+'<div class="local-metrics"><div><small>Shaxsiy XP</small><strong id="local-xp">0</strong></div><div><small>Bajarilgan mashqlar</small><strong id="local-done">0</strong></div></div><p id="local-status" role="status">Qurilma xotirasi tekshirilmoqda.</p><div class="local-actions"><button class="button ghost" id="local-sound" type="button">Ovozni yoqish</button><button class="button ghost" id="local-reset" type="button">Lokal natijalarni tozalash</button></div><div id="local-catalog" class="local-grid"></div><section id="local-task" class="panel" hidden></section>'+card('Ijodiy g‘oya qoralamasi','<p>Shaxsiy ma’lumot yozmang. G‘oya faqat shu qurilmada, ochiq brauzer xotirasida saqlanadi.</p><label>G‘oyangiz<textarea id="local-draft" maxlength="2000" rows="4" placeholder="Masalan, qog‘ozdan ko‘prik qurish..."></textarea></label><div class="local-actions"><button class="button" type="button" id="local-draft-save">Qoralamani saqlash</button><button class="button ghost" type="button" id="local-draft-clear">Qoralamani o‘chirish</button></div>')+'<p>Umumiy yoki maktab kompyuterida ish tugagach lokal natijalarni tozalang. Brauzer ma’lumotlarini o‘chirish yoki boshqa qurilmaga o‘tish natijalarni yo‘qotishi mumkin.</p><a href="/login" class="button ghost">Maktab yoki ota-ona hisobiga kirish</a></section>';
}
