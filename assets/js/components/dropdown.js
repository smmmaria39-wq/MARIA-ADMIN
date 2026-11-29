// Dropdown component: supports data-dropdown-toggle="menu-id".
export function initDropdowns(){
 if(document.documentElement.dataset.dropdownInitialized)return; document.documentElement.dataset.dropdownInitialized='1';
 const closeAll=except=>document.querySelectorAll('[data-dropdown-menu],.dropdown-menu,.dropdown__menu').forEach(menu=>{if(menu!==except)menu.classList.remove('active');});
 document.addEventListener('click',e=>{const toggle=e.target.closest('[data-dropdown-toggle]'); if(toggle){const id=toggle.getAttribute('data-dropdown-toggle');const menu=document.getElementById(id);if(!menu)return;const opening=!menu.classList.contains('active');closeAll(menu);menu.classList.toggle('active',opening);toggle.setAttribute('aria-expanded',String(opening));e.preventDefault();return;} const active=document.querySelector('.dropdown-menu.active,.dropdown__menu.active,[data-dropdown-menu].active');if(active&&!active.contains(e.target))closeAll();});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeAll();document.querySelectorAll('[data-dropdown-toggle][aria-expanded="true"]').forEach(t=>t.setAttribute('aria-expanded','false'));}});
}
