// Breadcrumb initializer. Uses text nodes for page label.
import { $ } from '../utils/helpers.js';
export function initBreadcrumb(pageName){const c=$('.breadcrumb');if(!c)return;c.replaceChildren();const a=document.createElement('a');a.href='dashboard.html';a.textContent='Admin';c.append(a,document.createTextNode(' / '));const span=document.createElement('span');span.textContent=String(pageName??document.title??'');c.append(span);}
