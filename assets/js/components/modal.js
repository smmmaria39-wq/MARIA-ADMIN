// Modal component with delegated triggers and accessible close behavior.
import { $, $$, on } from '../utils/helpers.js';
export function initModals(){if(document.body.dataset.modalInitialized)return;document.body.dataset.modalInitialized='1';const body=document.body;
 const open=modal=>{if(!modal)return;modal.classList.add('active');modal.setAttribute('aria-hidden','false');body.style.overflow='hidden';const focus=modal.querySelector('input,select,textarea,button,[tabindex]:not([tabindex="-1"])');focus?.focus();};
 const close=modal=>{if(!modal)return;modal.classList.remove('active');modal.setAttribute('aria-hidden','true');if(!$$('.modal-overlay.active').length)body.style.overflow='';};
 on(body,'click','[data-modal-target]',e=>{const trigger=e.target.closest('[data-modal-target]');let id=trigger?.getAttribute('data-modal-target');if(id?.startsWith('#'))id=id.slice(1);open(id?document.getElementById(id):null);});
 on(body,'click','.modal-overlay',e=>{const modal=e.target.closest('.modal-overlay');if(e.target===modal||e.target.closest('[data-modal-close]'))close(modal);});
 document.addEventListener('keydown',e=>{if(e.key==='Escape')$$('.modal-overlay.active').forEach(close);});
}
