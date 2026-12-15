document.querySelectorAll('form[data-wizard]').forEach(form=>{
 const steps=Array.from(form.querySelectorAll('[data-step]')), back=form.querySelector('[data-back]'),next=form.querySelector('[data-next]'),finish=form.querySelector('[data-finish]'),scope=form.closest('.panel')||form;let i=0;
 const applyRole=()=>{const role=form.querySelector('input[name=role]:checked')?.value;form.querySelectorAll('[data-role]').forEach(el=>{const show=el.dataset.role===role;el.hidden=!show;el.querySelectorAll('input,select').forEach(x=>x.disabled=!show)})};
 const render=()=>{applyRole();steps.forEach((s,n)=>s.hidden=n!==i);back.hidden=i===0;next.hidden=i===steps.length-1;finish.hidden=i!==steps.length-1;const label=scope.querySelector('[data-step-label]'),bar=scope.querySelector('[data-progress]');if(label)label.textContent=(i+1)+' / '+steps.length;if(bar){bar.max=steps.length;bar.value=i+1}};
 const valid=()=>Array.from(steps[i].querySelectorAll('input,select')).filter(e=>!e.disabled).every(e=>e.reportValidity());
 next.addEventListener('click',()=>{if(valid()){i++;render()}});back.addEventListener('click',()=>{i--;render()});form.addEventListener('change',applyRole);
 form.addEventListener('submit',e=>{if(i!==steps.length-1){e.preventDefault();if(valid()){i++;render()}}});
 form.addEventListener('keydown',e=>{if(e.key==='Enter'&&i<steps.length-1&&e.target.tagName==='INPUT'){e.preventDefault();if(valid()){i++;render()}}});render();
});
