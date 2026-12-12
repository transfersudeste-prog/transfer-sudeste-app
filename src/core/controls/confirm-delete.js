
(function(){
const el=id=>document.getElementById(id);
const pw=el('authPassword'),toggle=el('tsTogglePassword');
if(toggle&&pw)toggle.addEventListener('click',()=>{const visible=pw.type==='password';pw.type=visible?'text':'password';toggle.textContent=visible?'Ocultar':'Mostrar';toggle.setAttribute('aria-pressed',String(visible));toggle.setAttribute('aria-label',visible?'Ocultar senha':'Mostrar senha')});
})();
