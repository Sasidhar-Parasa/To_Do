/* ─────────────────────────────────────────────
   ML ROADMAP — app.js v4
   New features:
   • Open uploaded HTML in new tab (via Blob URL)
   • Open special notes in new tab (rendered HTML page)
   • Scroll-triggered reveal animations
   • All prior fixes retained
───────────────────────────────────────────── */

const STORAGE_KEY = 'mlroadmap_v3';
const NOTES_KEY   = 'mlroadmap_notes_v3';
const FILES_KEY   = 'mlroadmap_files_v3';
const THEME_KEY   = 'mlroadmap_theme';

let state      = { checked:{}, lastActiveDate:null, streak:0 };
let notes      = {};
let fileStore  = {};
let currentModalDay = null;

/* ── Storage ── */
function loadAll() {
  try { const r=localStorage.getItem(STORAGE_KEY); if(r) state=JSON.parse(r); } catch(e){}
  try { const n=localStorage.getItem(NOTES_KEY);   if(n) notes=JSON.parse(n); } catch(e){}
  try { const f=localStorage.getItem(FILES_KEY);   if(f) fileStore=JSON.parse(f); } catch(e){}
}
function saveState() { localStorage.setItem(STORAGE_KEY,JSON.stringify(state)); }
function saveNotes() { localStorage.setItem(NOTES_KEY,JSON.stringify(notes)); }
function saveFiles() {
  try { localStorage.setItem(FILES_KEY,JSON.stringify(fileStore)); }
  catch(e){ showToast('File too large for browser storage','error'); }
}

/* ── Theme ── */
function initTheme() { applyTheme(localStorage.getItem(THEME_KEY)||'dark'); }
function setTheme(t) { localStorage.setItem(THEME_KEY,t); applyTheme(t); }
function applyTheme(t) {
  document.documentElement.setAttribute('data-theme',t);
  document.querySelectorAll('.theme-btn').forEach(b=>b.classList.toggle('active',b.dataset.t===t));
}

/* ── Streak ── */
function getTodayStr(){ return new Date().toISOString().split('T')[0]; }
function updateStreak(){
  const today=getTodayStr();
  if(!state.lastActiveDate){state.lastActiveDate=today;state.streak=1;return;}
  const diff=Math.round((new Date(today)-new Date(state.lastActiveDate))/86400000);
  if(diff===0)return;
  state.streak=diff===1?state.streak+1:1;
  state.lastActiveDate=today;
}

/* ── Checkboxes ── */
function getTaskId(cb){
  const sec=cb.closest('.phase-section')?.id||'x';
  const day=cb.closest('.day-block')?.querySelector('.day-tag')?.textContent?.trim()||'';
  const txt=cb.closest('.task-item')?.querySelector('span')?.textContent?.trim().slice(0,40)||'';
  return `${sec}__${day}__${txt}`;
}
function initCheckboxes(){
  document.querySelectorAll('.task-item input[type="checkbox"]').forEach(cb=>{
    const id=getTaskId(cb);
    if(state.checked[id]){cb.checked=true;cb.closest('.task-item').classList.add('done');}
    cb.addEventListener('change',()=>{
      state.checked[id]=cb.checked;
      cb.closest('.task-item').classList.toggle('done',cb.checked);
      if(cb.checked) updateStreak();
      saveState(); updateProgress();
      animateCheckmark(cb);
    });
  });
}

function animateCheckmark(cb){
  if(!cb.checked) return;
  const item=cb.closest('.task-item');
  item.style.transition='transform 0.15s ease';
  item.style.transform='scale(1.01)';
  setTimeout(()=>{ item.style.transform=''; },150);
}

/* ── Progress ── */
function updateProgress(){
  const counts={ml:[0,0],dsa:[0,0],proj:[0,0],sd:[0,0]};
  document.querySelectorAll('.task-item input[type="checkbox"]').forEach(cb=>{
    const cat=cb.closest('.task-item')?.dataset?.cat;
    if(!cat||!counts[cat])return;
    counts[cat][1]++;
    if(cb.checked)counts[cat][0]++;
  });
  let done=0,all=0;
  Object.entries(counts).forEach(([cat,[d,t]])=>{
    const pct=t>0?Math.round(d/t*100):0;
    const b=document.getElementById('bar-'+cat);
    const p=document.getElementById('pct-'+cat);
    if(b)b.style.width=pct+'%';
    if(p)p.textContent=pct+'%';
    done+=d;all+=t;
  });
  const ov=all>0?Math.round(done/all*100):0;
  const pe=document.getElementById('overallPct');
  if(pe)pe.textContent=ov+'%';
  const ring=document.getElementById('mainRing');
  if(ring)ring.style.strokeDashoffset=213.6-213.6*ov/100;
  const de=document.getElementById('stat-done');
  const le=document.getElementById('stat-left');
  const se=document.getElementById('stat-streak');
  if(de)de.textContent=done;
  if(le)le.textContent=all-done;
  if(se)se.textContent=state.streak||0;
}

/* ── Navigation ── */
function switchPhase(n){
  document.querySelectorAll('.phase-section').forEach(s=>s.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(b=>b.classList.remove('active'));
  const sec=document.getElementById('phase-'+n);
  if(sec){
    sec.classList.add('active');
    // Re-trigger reveal for new phase content
    setTimeout(()=>triggerReveal(sec),50);
  }
  const btn=document.querySelector(`.nav-item[data-phase="${n}"]`);
  if(btn)btn.classList.add('active');
  window.scrollTo({top:0,behavior:'smooth'});
  if(window.innerWidth<=768)document.getElementById('sidebar').classList.remove('open');
}
function toggleSidebar(){ document.getElementById('sidebar').classList.toggle('open'); }
function resetAll(){
  if(!confirm('Reset all task progress? Notes and uploaded files are kept.'))return;
  state={checked:{},lastActiveDate:null,streak:0};
  saveState();
  document.querySelectorAll('.task-item input[type="checkbox"]').forEach(cb=>{
    cb.checked=false;
    cb.closest('.task-item').classList.remove('done');
  });
  updateProgress();
  showToast('Progress reset','info');
}

/* ════════════════════════════════════════════
   SCROLL REVEAL ANIMATIONS
════════════════════════════════════════════ */
function initReveal(){
  const observer=new IntersectionObserver((entries)=>{
    entries.forEach(e=>{
      if(e.isIntersecting){ e.target.classList.add('in'); observer.unobserve(e.target); }
    });
  },{threshold:0.06,rootMargin:'0px 0px -30px 0px'});

  document.querySelectorAll('.week-card').forEach((el,i)=>{
    el.classList.add('reveal');
    el.classList.add(['reveal-delay-1','reveal-delay-2','reveal-delay-3','reveal-delay-4'][i%4]||'');
    observer.observe(el);
  });
}

function triggerReveal(section){
  const observer=new IntersectionObserver((entries)=>{
    entries.forEach(e=>{
      if(e.isIntersecting){e.target.classList.add('in');observer.unobserve(e.target);}
    });
  },{threshold:0.05});
  section.querySelectorAll('.week-card').forEach((el,i)=>{
    el.classList.remove('in');
    el.classList.add('reveal');
    el.style.transitionDelay=(i*0.07)+'s';
    observer.observe(el);
  });
}

/* ════════════════════════════════════════════
   SPECIAL NOTES (text panel + open in new tab)
════════════════════════════════════════════ */
function toggleNotes(btn){
  const dayId=btn.dataset.notebtn;
  if(!dayId){console.warn('toggleNotes: no data-notebtn');return;}

  // Close others
  document.querySelectorAll('.notes-panel.open').forEach(p=>{
    if(p.dataset.panelFor!==dayId){
      p.classList.remove('open');
      const ob=document.querySelector(`.btn-day[data-notebtn="${p.dataset.panelFor}"]`);
      if(ob)ob.classList.remove('note-active');
    }
  });

  let panel=document.querySelector(`.notes-panel[data-panel-for="${dayId}"]`);
  if(!panel){
    panel=buildNotesPanel(dayId);
    btn.closest('.day-actions').after(panel);
  }

  const isOpen=panel.classList.contains('open');
  panel.classList.toggle('open',!isOpen);
  btn.classList.toggle('note-active',!isOpen);

  if(!isOpen){
    const ta=panel.querySelector('.notes-textarea');
    if(ta){ta.value=notes[dayId]||'';updateCharCount(ta,dayId);ta.focus();}
  }
}

function buildNotesPanel(dayId){
  const panel=document.createElement('div');
  panel.className='notes-panel';
  panel.dataset.panelFor=dayId;

  const dayBlock=document.querySelector(`.day-block[data-dayid="${dayId}"]`);
  const dayTag=dayBlock?.querySelector('.day-tag')?.textContent?.trim()||dayId;
  const weekCard=dayBlock?.closest('.week-card');
  const weekTitle=weekCard?.querySelector('.week-title-text')?.textContent?.trim()||'';
  const headerLabel=weekTitle?`${dayTag} · ${weekTitle}`:dayTag;

  panel.innerHTML=`
    <div class="notes-panel-header">
      <span class="notes-panel-title">&#9998; Notes — ${headerLabel}</span>
      <div class="notes-panel-actions">
        <span class="note-saved-indicator" id="autosaved-${dayId}">&#10003; saved</span>
        <button class="note-open-tab-btn" onclick="openNotesInNewTab('${dayId}')" title="Open in new tab">
          <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M5 2H2v8h8V7M7 1h4v4M10 2L6 6" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
          New tab
        </button>
        <button class="note-close-btn" onclick="closeNote('${dayId}')">Close</button>
      </div>
    </div>
    <textarea class="notes-textarea"
      placeholder="Write key insights, formulas, things to remember, interview Q&A for this day..."
    >${escHtml(notes[dayId]||'')}</textarea>
    <div class="notes-footer">
      <span class="notes-char-count" id="cc-${dayId}">0 chars</span>
    </div>`;

  const ta=panel.querySelector('.notes-textarea');
  updateCharCount(ta,dayId);

  ta.addEventListener('input',()=>{
    notes[dayId]=ta.value;
    saveNotes();
    updateCharCount(ta,dayId);
    const ind=document.getElementById('autosaved-'+dayId);
    if(ind){ind.classList.add('show');clearTimeout(ind._t);ind._t=setTimeout(()=>ind.classList.remove('show'),1800);}
    refreshNoteBtn(dayId);
  });

  return panel;
}

/* ── Open special notes in new browser tab ── */
function openNotesInNewTab(dayId){
  const content=notes[dayId]||'';
  const dayBlock=document.querySelector(`.day-block[data-dayid="${dayId}"]`);
  const dayTag=dayBlock?.querySelector('.day-tag')?.textContent?.trim()||dayId;
  const weekCard=dayBlock?.closest('.week-card');
  const weekTitle=weekCard?.querySelector('.week-title-text')?.textContent?.trim()||'';
  const phase=dayBlock?.closest('.phase-section')?.querySelector('.phase-title')?.textContent?.trim()||'';

  const isDark=document.documentElement.getAttribute('data-theme')==='dark';
  const bg=isDark?'#0b0b0d':'#f4f2ee';
  const text=isDark?'#eceae4':'#171614';
  const muted=isDark?'#8a8882':'#57554f';
  const dim=isDark?'#4a4845':'#a09d96';
  const card=isDark?'#18181c':'#ffffff';
  const border=isDark?'rgba(255,255,255,0.08)':'rgba(0,0,0,0.09)';
  const accent=isDark?'#ebb85c':'#9a560e';
  const accentBg=isDark?'rgba(235,184,92,0.1)':'rgba(154,86,14,0.09)';

  const html=`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Notes — ${dayTag} · ${weekTitle}</title>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Plus+Jakarta+Sans:wght@300;400;500;600&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0;}
body{background:${bg};color:${text};font-family:'Plus Jakarta Sans',sans-serif;font-size:15px;line-height:1.7;padding:48px 32px 80px;max-width:780px;margin:0 auto;}
.header{margin-bottom:36px;padding-bottom:20px;border-bottom:1px solid ${border};}
.breadcrumb{font-family:'JetBrains Mono',monospace;font-size:11px;color:${dim};letter-spacing:.06em;text-transform:uppercase;margin-bottom:12px;}
.title{font-family:'Instrument Serif',Georgia,serif;font-size:38px;font-weight:400;color:${text};line-height:1.1;margin-bottom:6px;}
.subtitle{font-size:14px;color:${muted};}
.badge{display:inline-block;font-family:'JetBrains Mono',monospace;font-size:9px;padding:3px 10px;border-radius:3px;background:${accentBg};color:${accent};letter-spacing:.08em;text-transform:uppercase;margin-bottom:10px;}
.content{background:${card};border:1px solid ${border};border-radius:12px;padding:28px 32px;white-space:pre-wrap;font-size:14.5px;line-height:1.8;color:${text};min-height:200px;}
.empty{color:${dim};font-style:italic;}
.meta{margin-top:20px;font-family:'JetBrains Mono',monospace;font-size:10px;color:${dim};}
</style>
</head>
<body>
<div class="header">
  <div class="breadcrumb">${phase}</div>
  <div class="badge">${dayTag}</div>
  <h1 class="title">${weekTitle||dayTag}</h1>
  <p class="subtitle">Special notes — written ${new Date().toLocaleDateString('en-IN',{weekday:'long',year:'numeric',month:'long',day:'numeric'})}</p>
</div>
<div class="content">${content.trim()?escHtml(content):'<span class="empty">No notes written for this day yet.</span>'}</div>
<div class="meta">Exported from ML Interview Roadmap · ${new Date().toLocaleString()}</div>
</body>
</html>`;

  openHtmlInNewTab(html,`notes-${dayId}.html`);
}

/* ════════════════════════════════════════════
   HTML FILE UPLOAD + VIEWER MODAL
════════════════════════════════════════════ */
function openNotesViewer(btn){
  const dayId=btn.dataset.filebtn;
  if(!dayId){console.warn('openNotesViewer: no data-filebtn');return;}

  currentModalDay=dayId;

  const dayBlock=document.querySelector(`.day-block[data-dayid="${dayId}"]`);
  const dayTag=dayBlock?.querySelector('.day-tag')?.textContent?.trim()||dayId;
  const weekCard=dayBlock?.closest('.week-card');
  const weekTitle=weekCard?.querySelector('.week-title-text')?.textContent?.trim()||'';

  const badge=document.getElementById('modalDayBadge');
  const title=document.getElementById('modalTitle');
  if(badge)badge.textContent=dayTag;
  if(title)title.textContent=weekTitle||'Study Notes';

  document.getElementById('notesModal').classList.add('open');
  renderModal(dayId);
}

function renderModal(dayId){
  const stored=fileStore[dayId];
  const iframe=document.getElementById('notesIframe');
  const empty=document.getElementById('notesEmpty');
  const uploadBtn=document.getElementById('modalUploadBtn');
  const openTabBtn=document.getElementById('modalOpenTabBtn');

  if(stored&&stored.html){
    iframe.srcdoc=stored.html;
    iframe.style.display='block';
    empty.style.display='none';
    if(uploadBtn)uploadBtn.textContent='Replace file';
    if(openTabBtn)openTabBtn.style.display='flex';
  } else {
    iframe.srcdoc='';
    iframe.style.display='none';
    empty.style.display='flex';
    if(uploadBtn)uploadBtn.textContent='Upload HTML file';
    if(openTabBtn)openTabBtn.style.display='none';
  }

  refreshFileBtn(dayId);
}

function closeModal(){
  document.getElementById('notesModal').classList.remove('open');
  const iframe=document.getElementById('notesIframe');
  if(iframe)iframe.srcdoc='';
  currentModalDay=null;
}

function triggerModalUpload(){ document.getElementById('modalFileInput').click(); }

function handleModalFileChange(input){
  const file=input.files[0];
  if(!file||!currentModalDay)return;
  if(!file.name.match(/\.html?$/i)){
    showToast('Please select an HTML file (.html or .htm)','error');
    input.value='';return;
  }
  const reader=new FileReader();
  reader.onload=(e)=>{
    fileStore[currentModalDay]={name:file.name,html:e.target.result};
    saveFiles();
    renderModal(currentModalDay);
    showToast(`"${file.name}" loaded successfully`,'success');
  };
  reader.readAsText(file);
  input.value='';
}

function handleDropUpload(e){
  e.preventDefault();
  e.currentTarget.classList.remove('drag-over');
  const file=e.dataTransfer?.files[0];
  if(!file||!currentModalDay)return;
  if(!file.name.match(/\.html?$/i)){showToast('Please drop an HTML file','error');return;}
  const reader=new FileReader();
  reader.onload=(ev)=>{
    fileStore[currentModalDay]={name:file.name,html:ev.target.result};
    saveFiles();
    renderModal(currentModalDay);
    showToast(`"${file.name}" loaded`,'success');
  };
  reader.readAsText(file);
}

/* ── Open uploaded HTML file in new tab ── */
function openUploadedInNewTab(){
  if(!currentModalDay)return;
  const stored=fileStore[currentModalDay];
  if(!stored?.html){showToast('No file uploaded yet','info');return;}
  openHtmlInNewTab(stored.html, stored.name||'notes.html');
}

/* ── Core: open any HTML string in a new browser tab ── */
function openHtmlInNewTab(htmlString, filename){
  try {
    const blob=new Blob([htmlString],{type:'text/html'});
    const url=URL.createObjectURL(blob);
    const tab=window.open(url,'_blank');
    if(!tab){
      showToast('Pop-up blocked — allow pop-ups for this site','error');
      URL.revokeObjectURL(url);
      return;
    }
    // Revoke blob URL after tab has loaded
    tab.addEventListener('load',()=>URL.revokeObjectURL(url),{once:true});
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    showToast('Opened in new tab','success');
  } catch(err){
    console.error('openHtmlInNewTab error:',err);
    showToast('Could not open in new tab','error');
  }
}

/* ── Button state helpers ── */
function refreshFileBtn(dayId){
  const btn=document.querySelector(`.btn-day[data-filebtn="${dayId}"]`);
  if(!btn)return;
  const stored=fileStore[dayId];
  btn.classList.toggle('has-file',!!stored);
  btn.title=stored?`View: ${stored.name}`:'Upload HTML notes file';
  const label=btn.querySelector('.file-btn-label');
  if(label)label.textContent=stored?'View notes':'Upload notes';

  // Show/hide the injected open-in-tab button
  const tabBtn=document.querySelector(`.btn-open-tab[data-tabfilebtn="${dayId}"]`);
  if(tabBtn){
    tabBtn.style.display=stored?'flex':'none';
    tabBtn.classList.toggle('visible',!!stored);
  }
  // Show/hide the modal open-in-tab button
  const modalTabBtn=document.getElementById('modalOpenTabBtn');
  if(modalTabBtn&&currentModalDay===dayId){
    modalTabBtn.style.display=stored?'flex':'none';
  }
}

function refreshNoteBtn(dayId){
  const btn=document.querySelector(`.btn-day[data-notebtn="${dayId}"]`);
  if(!btn)return;
  const hasContent=notes[dayId]&&notes[dayId].trim().length>0;
  btn.classList.toggle('has-notes',hasContent);
  btn.title=hasContent?'Edit special notes (has content)':'Add special notes';

  // Show/hide injected open-tab button for notes
  const tabBtn=document.querySelector(`.btn-open-tab[data-tabnote="${dayId}"]`);
  if(tabBtn){
    tabBtn.style.display=hasContent?'flex':'none';
    tabBtn.classList.toggle('visible',hasContent);
  }
}

/* ── Inject open-in-new-tab buttons next to every file/note button ── */
function injectTabButtons(){
  const tabSVG=`<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.5" style="width:10px;height:10px"><path d="M5 2H2v8h8V7M7 1h4v4M10 2L6 6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  // After every file-upload button — add "open file in new tab" button
  document.querySelectorAll('.btn-day[data-filebtn]').forEach(fileBtn=>{
    const dayId=fileBtn.dataset.filebtn;
    if(document.querySelector(`.btn-open-tab[data-tabfilebtn="${dayId}"]`))return; // already added
    const tabBtn=document.createElement('button');
    tabBtn.className='btn-open-tab';
    tabBtn.dataset.tabfilebtn=dayId;
    tabBtn.title='Open uploaded file in new tab';
    tabBtn.style.display='none';
    tabBtn.innerHTML=tabSVG+'&#8599;';
    tabBtn.addEventListener('click',()=>openFileInNewTabDirect(dayId));
    fileBtn.after(tabBtn);
  });

  // After every special-notes button — add "open notes in new tab" button
  document.querySelectorAll('.btn-day[data-notebtn]').forEach(noteBtn=>{
    const dayId=noteBtn.dataset.notebtn;
    if(document.querySelector(`.btn-open-tab[data-tabnote="${dayId}"]`))return;
    const tabBtn=document.createElement('button');
    tabBtn.className='btn-open-tab';
    tabBtn.dataset.tabnote=dayId;
    tabBtn.title='Open notes in new tab';
    tabBtn.style.display='none';
    tabBtn.innerHTML=tabSVG;
    tabBtn.addEventListener('click',()=>openNotesInNewTab(dayId));
    noteBtn.after(tabBtn);
  });
}

/* ── Open file directly from day-actions row ── */
function openFileInNewTabDirect(dayId){
  const stored=fileStore[dayId];
  if(!stored?.html){showToast('No file uploaded for this day yet','info');return;}
  openHtmlInNewTab(stored.html,stored.name||'notes.html');
}

/* ── Restore all states ── */
function restoreButtonStates(){
  document.querySelectorAll('.btn-day[data-filebtn]').forEach(btn=>refreshFileBtn(btn.dataset.filebtn));
  document.querySelectorAll('.btn-day[data-notebtn]').forEach(btn=>refreshNoteBtn(btn.dataset.notebtn));
  // Sync injected tab buttons
  document.querySelectorAll('.btn-open-tab[data-tabfilebtn]').forEach(btn=>{
    const has=!!fileStore[btn.dataset.tabfilebtn];
    btn.style.display=has?'flex':'none';
    btn.classList.toggle('visible',has);
  });
  document.querySelectorAll('.btn-open-tab[data-tabnote]').forEach(btn=>{
    const has=!!(notes[btn.dataset.tabnote]&&notes[btn.dataset.tabnote].trim());
    btn.style.display=has?'flex':'none';
    btn.classList.toggle('visible',has);
  });
}

/* ── Utility ── */
function escHtml(str){
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function updateCharCount(ta,dayId){
  if(!dayId)dayId=ta.closest('[data-panel-for]')?.dataset?.panelFor;
  if(!dayId)return;
  const el=document.getElementById('cc-'+dayId);
  if(el)el.textContent=ta.value.length+' chars';
}

function closeNote(dayId){
  const panel=document.querySelector(`.notes-panel[data-panel-for="${dayId}"]`);
  if(panel)panel.classList.remove('open');
  const btn=document.querySelector(`.btn-day[data-notebtn="${dayId}"]`);
  if(btn)btn.classList.remove('note-active');
}

function showToast(msg,type='info'){
  const t=document.getElementById('globalToast');
  if(!t)return;
  t.textContent=msg;
  t.className=`toast ${type} show`;
  clearTimeout(t._timer);
  t._timer=setTimeout(()=>t.classList.remove('show'),3200);
}

/* ── Init ── */
document.addEventListener('DOMContentLoaded',()=>{
  initTheme();
  loadAll();
  initCheckboxes();
  updateProgress();
  injectTabButtons();       // inject open-in-tab buttons next to each action button
  restoreButtonStates();    // then restore their visibility state
  initReveal();

  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal();});
  document.getElementById('notesModal')?.addEventListener('click',e=>{
    if(e.target===e.currentTarget)closeModal();
  });
});
