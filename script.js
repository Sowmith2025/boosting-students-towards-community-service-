// --- Data Layer (localStorage) ---
const store = {
  key: 'nss-portal-v1',
  data: { events: [], signups: [], hours: [], notifs: [], checkins: [] },
  load(){
    try{ const raw = localStorage.getItem(this.key); if(raw){ this.data = JSON.parse(raw) } }catch(e){ console.warn(e) }
    renderAll()
  },
  save(){ localStorage.setItem(this.key, JSON.stringify(this.data)); renderAll() }
}

// --- Helpers ---
const $ = sel => document.querySelector(sel)
const $$ = sel => Array.from(document.querySelectorAll(sel))
const fmtDate = d => new Date(d).toLocaleDateString()

function toast(msg){
  const t=$('#toast'); t.textContent=msg; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),2200)
}

// --- Events CRUD ---
$('#addEvent').onclick = () => {
  const title = $('#e_title').value.trim();
  const date = $('#e_date').value; const loc = $('#e_loc').value.trim();
  const cap = Math.max(1, Number($('#e_cap').value||0));
  if(!title||!date){ return toast('Please add a title and date') }
  store.data.events.push({ id: crypto.randomUUID(), title, date, loc, cap, desc: $('#e_desc').value.trim(), attendees: [] })
  store.save();
  $('#e_title').value=''; $('#e_date').value=''; $('#e_loc').value=''; $('#e_cap').value='50'; $('#e_desc').value='';
  toast('Event created')
}

function renderEvents(){
  const q = $('#search').value.toLowerCase();
  const tb = $('#eventsTable tbody'); tb.innerHTML='';
  store.data.events
    .filter(e => !q || e.title.toLowerCase().includes(q) || e.loc.toLowerCase().includes(q))
    .sort((a,b)=>new Date(a.date)-new Date(b.date))
    .forEach(ev => {
      const tr = document.createElement('tr');
      tr.innerHTML = `<td><strong>${ev.title}</strong><div class="muted" style="font-size:12px">${ev.desc||''}</div></td>
        <td>${fmtDate(ev.date)}</td>
        <td>${ev.loc||'-'}</td>
        <td>${ev.attendees.length}/${ev.cap}</td>
        <td>
          <div class="center" style="justify-content:flex-start; gap:6px">
            <input placeholder="Your name" id="n_${ev.id}" style="max-width:160px">
            <button onclick="signup('${ev.id}')">Sign up</button>
            <button class="secondary" onclick="removeEvent('${ev.id}')">Delete</button>
          </div>
        </td>`
      tb.appendChild(tr)
    })
  const hsel = $('#h_event'); hsel.innerHTML = store.data.events.map(e=>`<option value="${e.id}">${e.title}</option>`).join('')
  const msel = $('#m_event'); msel.innerHTML = hsel.innerHTML
}

function signup(id){
  const name = $(`#n_${id}`).value.trim(); if(!name) return toast('Enter your name to sign up')
  const ev = store.data.events.find(e=>e.id===id); if(!ev) return
  if(ev.attendees.includes(name)) return toast('Already signed up')
  if(ev.attendees.length >= ev.cap) return toast('Event is full')
  ev.attendees.push(name)
  store.data.signups.push({event:id,name,ts:Date.now()})
  store.save(); toast('Signed up!')
}

function removeEvent(id){
  store.data.events = store.data.events.filter(e=>e.id!==id)
  store.data.signups = store.data.signups.filter(s=>s.event!==id)
  store.data.hours = store.data.hours.filter(h=>h.event!==id)
  store.save(); toast('Event removed')
}

// --- Hours ---
$('#addHours').onclick = () => {
  const name=$('#h_name').value.trim(); const evId=$('#h_event').value; const hrs=Number($('#h_hours').value||0); const notes=$('#h_notes').value.trim();
  if(!name||!evId||!hrs) return toast('Fill name, event & hours')
  store.data.hours.push({id:crypto.randomUUID(),name,event:evId,hrs,notes})
  store.save(); $('#h_name').value=''; $('#h_notes').value=''; $('#h_hours').value='1'; toast('Hours logged')
}
function renderHours(){
  const tb=$('#hoursTable tbody'); tb.innerHTML='';
  store.data.hours.forEach(h=>{
    const ev=store.data.events.find(e=>e.id===h.event); const tr=document.createElement('tr');
    tr.innerHTML=`<td>${h.name}</td><td>${ev?ev.title:'-'}</td><td>${h.hrs}</td><td>${h.notes||''}</td>
    <td><button class="secondary" onclick="delHour('${h.id}')">x</button></td>`
    tb.appendChild(tr)
  })
}
function delHour(id){ store.data.hours=store.data.hours.filter(h=>h.id!==id); store.save() }

// --- Notifications ---
$('#sendNotif').onclick = () => {
  const msg=$('#n_msg').value.trim(); const aud=$('#n_aud').value; if(!msg) return toast('Enter message')
  store.data.notifs.unshift({id:crypto.randomUUID(),msg,aud,ts:Date.now()}); store.save(); $('#n_msg').value=''; toast('Notification sent')
}
function renderNotifs(){
  const ul=$('#notifFeed'); ul.innerHTML=store.data.notifs.map(n=>`<li>${n.msg} <span class="muted" style="font-size:11px">${new Date(n.ts).toLocaleString()}</span></li>`).join('')
}

// --- Check-in (Mobile) ---
$('#openMobile').onclick=()=>$('#sheet').classList.add('open')
$('#closeMobile').onclick=()=>$('#sheet').classList.remove('open')
$('#checkIn').onclick=()=>{
  const evId=$('#m_event').value; const nm=$('#m_name').value.trim(); if(!nm) return toast('Enter your name')
  store.data.checkins.push({id:crypto.randomUUID(),event:evId,name:nm,ts:Date.now()}); store.save(); $('#m_name').value=''; toast('Checked in!')
}

// --- KPIs & Chart ---
function renderKPIs(){
  $('#k_totalEvents').textContent = store.data.events.length
  $('#k_totalVolunteers').textContent = new Set(store.data.hours.map(h=>h.name)).size
  $('#k_totalHours').textContent = store.data.hours.reduce((a,b)=>a+b.hrs,0)
  $('#k_checkins').textContent = store.data.checkins.length
}

function renderChart(){
  const ctx=$('#chart').getContext('2d'); ctx.clearRect(0,0,900,320);
  const map={}; store.data.hours.forEach(h=>{const ev=store.data.events.find(e=>e.id===h.event); if(ev) map[ev.title]=(map[ev.title]||0)+h.hrs})
  const labels=Object.keys(map), vals=Object.values(map); const max=Math.max(...vals,1)
  const bw=700/Math.max(labels.length,1); ctx.fillStyle='#22c55e'; vals.forEach((v,i)=>{const x=60+i*bw; const h=(v/max)*200; ctx.fillRect(x,280-h,bw-10,h)})
  ctx.fillStyle='#e5e7eb'; ctx.textAlign='center'; labels.forEach((l,i)=>ctx.fillText(l,60+i*bw+bw/2,300))
}

// --- Export/Import ---
$('#exportJSON').onclick=()=>{
  const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify(store.data)],{type:'application/json'}));
  a.download='portal-data.json'; a.click()
}
$('#importJSON').onclick=()=>$('#importFile').click()
$('#importFile').onchange=e=>{
  const f=e.target.files[0]; if(!f) return
  const r=new FileReader(); r.onload=ev=>{ try{store.data=JSON.parse(ev.target.result); store.save(); toast('Data imported')}catch(e){toast('Invalid file')} }
  r.readAsText(f)
}

// --- Main render cycle ---
function renderAll(){ renderEvents(); renderHours(); renderNotifs(); renderKPIs(); renderChart() }
$('#search').oninput=renderEvents
store.load()
