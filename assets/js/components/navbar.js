// Navbar component
import { $ } from '../utils/helpers.js';
import { toggleTheme } from '../utils/storage.js';
export function initNavbar(){
 const theme=$('#theme-toggle'); if(theme&&!theme.dataset.themeBound){theme.dataset.themeBound='1';theme.addEventListener('click',()=>{toggleTheme();theme.setAttribute('aria-pressed',String(document.documentElement.getAttribute('data-theme')==='dark'));});}
 // Search submits to a matching search field/page filter if present; no forced navigation.
 const globalSearch=$('#global-search')||$('input[placeholder*="Search users, orders" i]');
 if(globalSearch&&!globalSearch.dataset.navSearchBound){globalSearch.dataset.navSearchBound='1';globalSearch.addEventListener('keydown',e=>{if(e.key==='Enter'){const term=globalSearch.value.trim();if(!term)return;const local=document.querySelector('[data-global-search-target]');if(local){local.value=term;local.dispatchEvent(new Event('input',{bubbles:true}));}else{globalSearch.blur();}});}
}
