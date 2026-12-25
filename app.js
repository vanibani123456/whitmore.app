const SUPABASE_URL = 'https://hvynhmfawdrtyyfafavv.supabase.co';
const SUPABASE_KEY = 'sb_publishable_BPMeXjsM8hBvoN9OL9kvsQ_HLbxzadx';

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const js = n => Number(n || 0).toLocaleString('de-DE') + ' JS';
const day = d => d ? new Date(String(d).length === 10 ? d + 'T12:00' : d)
  .toLocaleDateString('de-DE') : '–';
const time = d => d ? new Date(d).toLocaleString('de-DE',
  {dateStyle:'short', timeStyle:'short'}) : '–';
const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

const ROLES = {leitung:'Gestütsleitung', stellvertretung:'Stellv. Gestütsleitung',
  mitarbeiter:'Mitarbeiter', reitlehrer:'Reitlehrer', einsteller:'Einsteller',
  reitschueler:'Reitschüler', gast:'Gast (nicht freigeschaltet)'};
const RIGHTS = {pferde:'Pferde', finanzen:'Finanzen', reitstunden:'Reitstunden', boxen:'Boxen',
  pflege:'Pflege', aufgaben:'Aufgaben', termine:'Termine', news:'News',
  bewerbungen:'Bewerbungen', dokumente:'Dokumente'};
const DISC = ['Dressur','Springen','Gelände','Vielseitigkeit','Western','Rennen','Freizeit'];
const CATS = ['Gehalt','Reitstunde','Boxenmiete','Pflegebeteiligung','Pferdekauf',
  'Pferdeverkauf','Kontokorrektur','Sonstiges'];
const CARE = ['Selbstversorgung','Halbe Pflege','Volle Pflege'];
const NAV = [['dashboard','🏠','Dashboard'],['news','📰','Neuigkeiten'],['kalender','📅','Kalender'],
  ['pferde','🐎','Pferde'],['stall','🏡','Stallplätze'],['pflege','🤎','Pflegebeteiligung'],
  ['markt','🏷️','Pferdemarkt'],['reitstunden','🏇','Reitstunden'],['aufgaben','✅','Aufgaben'],
  ['jobs','💼','Jobs'],['abwesenheit','🌴','Abwesenheit'],['dokumente','📄','Dokumente'],
  ['finanzen','💰','Finanzen'],['profil','👤','Mein Profil'],['admin','⚙️','Verwaltung']];

let db, me = null, D = {}, F = {}, page = 'dashboard', month = new Date();
month.setDate(1);

const boss = () => me && ['leitung','stellvertretung'].includes(me.role);
const can = r => boss() || (me && me.role !== 'gast' && me.rights.includes(r));
const staff = () => boss() || (me && ['mitarbeiter','reitlehrer'].includes(me.role));
const user = id => (D.profiles || []).find(u => u.id === id);
const uname = id => { const u = user(id); return u ? (u.rp_name || u.discord_name) : '–'; };
const horse = id => (D.horses || []).find(h => h.id === id);
const hname = id => (horse(id) || {}).name || '–';
const users = () => (D.profiles || []).filter(u => u.role !== 'gast').map(u => [u.id, uname(u.id)]);
const horses = () => (D.horses || []).map(h => [h.id, h.name]);
const trainers = () => (D.profiles || [])
  .filter(u => ['reitlehrer','leitung','stellvertretung'].includes(u.role)).map(u => [u.id, uname(u.id)]);

async function run(q) {
  const {data, error} = await q;
  if (error) {
    const m = error.message || '';
    if (m.includes('row-level security')) throw Error('Dafür fehlt dir die Berechtigung.');
    if (error.code === '23505') throw Error('Diesen Eintrag gibt es schon.');
    if (error.code === '23503') throw Error('Der Eintrag wird woanders noch verwendet.');
    throw Error(m || 'Verbindung fehlgeschlagen.');
  }
  return data;
}
const get = async (t, order = 'id', asc = true) => {
  D[t] = await run(db.from(t).select('*').order(order, {ascending:asc}).limit(1000));
  return D[t];
};
const rpc = (n, a) => run(db.rpc(n, a));

let toastTimer;
function toast(t) {
  $('#toast').textContent = t;
  $('#toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('on'), 4000);
}

const btn = (label, a, x = '', y = '', cls = '') =>
  `<button type="button" class="${cls}" data-a="${a}" data-x="${esc(x)}" data-y="${esc(y)}">${label}</button>`;
const edit = (t, id) => btn('Bearbeiten','edit',t,id) + btn('Löschen','del',t,id,'d');
const chip = s => `<span class="chip ${['angenommen','abgeschlossen','erledigt','frei'].includes(s)
  ? 'g' : ['abgelehnt','Dringend','gesperrt','storniert'].includes(s) ? 'r' : ''}">${esc(s)}</span>`;
const head = (t, a = '') => `<div class="head"><h1>${t}</h1><div class="acts">${a}</div></div>`;
const card = (html, img) => `<article class="card">${img === undefined ? '' : img
  ? `<img class="pic" src="${esc(img)}" alt="" loading="lazy">` : '<div class="noimg">🐎</div>'}${html}</article>`;
const grid = a => a.length ? `<div class="grid">${a.join('')}</div>`
  : '<p class="muted">Noch keine Einträge.</p>';
const list = a => card(a.length ? a.map(x => `<div class="row">${x}</div>`).join('')
  : '<p class="muted">Noch keine Einträge.</p>');

async function upload(file) {
  const bmp = await createImageBitmap(file);
  const f = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * f);
  c.height = Math.round(bmp.height * f);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .84));
  const path = `${me.id}/${crypto.randomUUID()}.jpg`;
  await run(db.storage.from('bilder').upload(path, blob, {contentType:'image/jpeg'}));
  return db.storage.from('bilder').getPublicUrl(path).data.publicUrl;
}

const FIELDS = {
  horses: () => [['name','Pferdename','text',0,1],['stable_name','Stallname'],['passname','Passname'],
    ...(can('pferde') ? [['owner_id','Besitzer','select',users(),1]] : []),
    ['age','Alter','number'],['birth_date','Geburtstag','date'],
    ['sex','Geschlecht','select',['Stute','Hengst','Wallach']],['breed','Rasse'],['color','Fellfarbe'],
    ['character','Charakter','area'],['description','Beschreibung','area'],
    ['training_level','Ausbildungsstand'],['disciplines','Disziplinen (Komma)'],
    ['current_class','Aktuelle Klasse'],['purchase_date','Kaufdatum','date'],
    ['purchase_price','Kaufpreis (JS)','number'],['health','Gesundheitszustand im RP'],
    ['specials','Besonderheiten','area'],['image_url','Pferdebild','image'],
    ['is_school','Schulpferd','check'],['for_sale','Steht zum Verkauf','check'],
    ['sale_price','Verkaufspreis (JS)','number']],
  boxes: () => [['number','Boxennummer','text',0,1],
    ['type','Haltungsform','select',['Box','Offenstall','Paddockbox','Weidehaltung'],1],
    ['horse_id','Pferd (leer = freigeben)','select',horses()],
    ['price','Monatspreis (JS)','number',0,1],
    ['status','Status ohne Pferd','select',['frei','reserviert','gesperrt'],1]],
  lessons: () => [['title','Titel','text',0,1],['description','Beschreibung','area'],
    ['discipline','Disziplin','select',DISC],['trainer_id','Reitlehrer','select',trainers()],
    ['price','Preis (JS)','number',0,1],['duration','Dauer (Minuten)','number',0,1],
    ['active','Buchbar','check']],
  jobs: () => [['title','Stelle','text',0,1],['description','Beschreibung','area'],
    ['tasks','Aufgaben','area'],['requirements','Anforderungen','area'],['open','Offen','check']],
  events: () => [['title','Titel','text',0,1],['type','Art','select',
    ['Turnier','Trainingstag','Veranstaltung','Mitarbeiterbesprechung','Wichtiger Termin'],1],
    ['starts_at','Beginn','datetime-local',0,1],['place','Ort'],['description','Beschreibung','area']],
  news: () => [['title','Titel','text',0,1],['category','Kategorie','select',
    ['Gestütsnachricht','Neues Pferd','Mitarbeiterinformation','Veranstaltung','Umbau','Ankündigung'],1],
    ['body','Text','area',0,1],['image_url','Bild','image']],
  care_offers: () => [['horse_id','Pferd','select',horses(),1],['description','Beschreibung','area'],
    ['price_self','Preis Selbstversorgung','number',0,1],['price_half','Preis halbe Pflege','number',0,1],
    ['price_full','Preis volle Pflege','number',0,1],['caregiver_id','Pflegeperson','select',users()],
    ['care_type','Pflegeart','select',CARE],['monthly_cost','Monatskosten','number',0,1]],
  tasks: () => [['title','Aufgabe','text',0,1],['description','Beschreibung','area'],
    ['assignee_id','Zuständig','select',(D.profiles || [])
      .filter(u => ['leitung','stellvertretung','mitarbeiter','reitlehrer'].includes(u.role))
      .map(u => [u.id, uname(u.id)])],
    ['priority','Priorität','select',['Normal','Niedrig','Hoch','Dringend'],1],
    ['due','Frist','date'],['status','Status','select',['offen','in Arbeit','erledigt'],1]],
  documents: () => [['title','Titel','text',0,1],['category','Art','select',
    ['Internes Dokument','Einstellervertrag','Hofordnung','Ausbildungsnachweis'],1],
    ['user_id','Nur für diese Person (leer = alle)','select',users()],['body','Inhalt','area',0,1]],
  salaries: () => [['user_id','Person','select',users(),1],['amount','Monatsgehalt (JS)','number',0,1]],
  horse_records: () => [['kind','Art','select',['Tagebuch','Tierarzt','Hufschmied','Futter',
    'Ausrüstung','Turnierergebnis','Ausbildungsnachweis'],1],['title','Titel','text',0,1],
    ['date','Datum','date',0,1],['body','Details','area']]
};
const DEFAULTS = {boxes:{price:0}, lessons:{price:0,duration:45,active:true}, jobs:{open:true},
  care_offers:{price_self:0,price_half:0,price_full:0,monthly_cost:0}};

function openForm(title, fields, v = {}, save, pre = '') {
  const dlg = $('#dlg');
  dlg.innerHTML = `<h2>${esc(title)}</h2>${pre}
    <form id="frm">${fields.map(([k, label, type = 'text', opts, req]) => {
      const r = req ? 'required' : '', val = v[k];
      if (type === 'check') return `<label class="c">
        <input type="checkbox" name="${k}" ${val ? 'checked' : ''}>${label}</label>`;
      let el;
      if (type === 'area') el = `<textarea name="${k}" ${r}>${esc(val || '')}</textarea>`;
      else if (type === 'select') el = `<select name="${k}" ${r}>
        <option value="">– bitte wählen –</option>${(opts || []).map(o => {
          const [ov, ol] = Array.isArray(o) ? o : [o, o];
          return `<option value="${esc(ov)}" ${String(val) === String(ov) ? 'selected' : ''}>${esc(ol)}</option>`;
        }).join('')}</select>`;
      else if (type === 'image') el = `<input type="file" name="${k}" accept="image/*">
        ${val ? `<img src="${esc(val)}" alt="" style="height:110px;border-radius:10px;margin-top:.5rem">` : ''}`;
      else el = `<input type="${type}" name="${k}" value="${esc(val ?? '')}" ${r}
        ${type === 'number' ? 'step="0.01" min="0"' : ''}>`;
      return `<label>${label}${el}</label>`;
    }).join('')}
    <p class="err" id="frmErr"></p>
    <div class="acts"><button type="submit" class="p">Speichern</button>
      <button type="button" data-close>Abbrechen</button></div></form>`;
  dlg.showModal();
  dlg.querySelector('[data-close]').onclick = () => dlg.close();
  dlg.querySelector('#frm').onsubmit = async e => {
    e.preventDefault();
    const err = dlg.querySelector('#frmErr');
    const sub = e.target.querySelector('[type=submit]');
    err.textContent = ''; sub.disabled = true;
    try {
      const data = {};
      for (const f of fields) {
        const input = e.target.elements[f[0]];
        if (!input) continue;
        if (f[2] === 'check') data[f[0]] = input.checked;
        else if (f[2] === 'image') {
          if (input.files[0]) data[f[0]] = await upload(input.files[0]);
          else if (v[f[0]]) data[f[0]] = v[f[0]];
        } else if (f[2] === 'number') data[f[0]] = input.value === '' ? null : Number(input.value);
        else if (f[2] === 'datetime-local')
          data[f[0]] = input.value ? new Date(input.value).toISOString() : null;
        else data[f[0]] = input.value.trim() === '' ? null : input.value.trim();
      }
      await save(data);
      dlg.close();
    } catch (ex) { err.textContent = ex.message; sub.disabled = false; }
  };
}

async function saveRow(table, id, data, msg = 'Gespeichert.') {
  const values = {...(DEFAULTS[table] || {}), ...data};
  if (id) await run(db.from(table).update(values).eq('id', id));
  else await run(db.from(table).insert(values));
  await loadAll();
  toast(msg);
  renderPage();
}

function askDelete(table, id) {
  const dlg = $('#dlg');
  dlg.innerHTML = `<h2>Wirklich löschen?</h2>
    <p>Der Eintrag wird dauerhaft entfernt.</p>
    <div class="acts"><button class="d" id="yes">Ja, löschen</button>
      <button type="button" data-close>Abbrechen</button></div>`;
  dlg.showModal();
  dlg.querySelector('[data-close]').onclick = () => dlg.close();
  dlg.querySelector('#yes').onclick = async () => {
    try {
      await run(db.from(table).delete().eq('id', id));
      dlg.close(); toast('Gelöscht.');
      await loadAll(); renderPage();
    } catch (e) { toast(e.message); }
  };
}
/* ---------- ANMELDUNG ---------- */

async function init() {
  db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  const {data} = await db.auth.getSession();
  if (!data.session) { loginScreen(); return; }
  db.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') location.reload(); });
  try {
    await loadAll();
    if (!me || me.role === 'gast') { gate(); return; }
  } catch (e) {
    $('#app').innerHTML = `<div class="login"><div class="card">
      <h1>Verbindung fehlgeschlagen</h1>
      <p class="err">${esc(e.message)}</p>
      <p class="muted">Prüf, ob Project URL und Schlüssel in app.js stimmen.</p>
      <div class="acts" style="justify-content:center"><button id="out">Abmelden</button></div>
    </div></div>`;
    $('#out').onclick = async () => { await db.auth.signOut(); location.reload(); };
    return;
  }
  shell();
  renderPage();
}

function loginScreen(msg) {
  $('#app').innerHTML = `<div class="login"><div class="card">
    <h1>Whitmore Estate Stables</h1>
    <p class="muted">Digitales Gestütsmanagement</p>
    ${msg ? `<p class="err">${esc(msg)}</p>` : ''}
    <div class="acts" style="justify-content:center">
      <button class="p" id="go">Mit Discord anmelden</button></div>
  </div></div>`;
  $('#go').onclick = async () => {
    $('#go').disabled = true;
    await db.auth.signInWithOAuth({provider:'discord',
      options:{redirectTo: location.href.split('#')[0]}});
  };
}

function gate() {
  $('#app').innerHTML = `<div class="login"><div class="card">
    <h1>Fast geschafft</h1>
    <p>Hallo ${esc(me.discord_name)}! Dein Konto ist angelegt, aber noch nicht freigeschaltet.
    Die Gestütsleitung muss dir zuerst eine Rolle geben.</p>
    ${me.avatar_url ? `<img class="avatar" src="${esc(me.avatar_url)}" alt="">` : ''}
    <div class="acts" style="justify-content:center">
      <button id="re">Neu laden</button><button id="out">Abmelden</button></div>
  </div></div>`;
  $('#re').onclick = () => location.reload();
  $('#out').onclick = async () => { await db.auth.signOut(); location.reload(); };
}

async function loadAll() {
  const {data} = await db.auth.getUser();
  if (data.user) {
    const {data: rows} = await db.from('profiles').select('*').eq('id', data.user.id);
    me = (rows && rows[0]) || null;
  }
  if (!me) return;
  if (me.role === 'gast') return;
  await Promise.all(['profiles','horses','boxes','lessons','jobs','news','events',
    'tasks','documents','care_offers','horse_transfers','horse_records','salaries',
    'billing_runs'].map(t => get(t, t === 'events' ? 'starts_at' : 'id')));
  await Promise.all(['bookings','lesson_requests','applications','care_requests',
    'inquiries','absences','notifications','task_comments'].map(t => get(t, 'created_at')));
}

/* ---------- GERÜST ---------- */

function shell() {
  const menu = NAV.filter(([k]) => k !== 'admin' || boss())
    .map(([k,i,t]) => `<a href="#${k}" data-p="${k}"><span>${i}</span>${t}</a>`).join('');
  const mobile = ['dashboard','pferde','reitstunden','kalender','profil']
    .map(k => NAV.find(n => n[0] === k))
    .map(([k,i,t]) => `<a href="#${k}" data-p="${k}"><span>${i}</span>${t}</a>`).join('');
  $('#app').innerHTML = `
    <aside class="side" id="side">
      <div class="brand">Whitmore Estate<small>STABLES</small></div>
      <nav>${menu}</nav>
      <div style="margin-top:1rem;border-top:1px solid #ffffff22;padding-top:.8rem">
        <a href="#" id="logout"><span>🚪</span>Abmelden</a></div>
    </aside>
    <main class="main"><div id="view"><p class="muted">Lädt …</p></div></main>
    <nav class="bottom">${mobile}</nav>`;
  document.querySelectorAll('[data-p]').forEach(a => a.onclick = e => {
    e.preventDefault();
    page = a.dataset.p;
    location.hash = page;
    $('#side').classList.remove('open');
    renderPage();
  });
  $('#logout').onclick = async e => {
    e.preventDefault();
    await db.auth.signOut();
    location.reload();
  };
  const h = location.hash.slice(1);
  if (NAV.some(n => n[0] === h)) page = h;
  if (page === 'admin' && !boss()) page = 'dashboard';
}

async function renderPage() {
  const v = $('#view');
  v.innerHTML = '<p class="muted">Lädt …</p>';
  try {
    v.innerHTML = await (PAGES[page] || PAGES.dashboard)();
    wire();
  } catch (e) {
    v.innerHTML = `<div class="card"><h2>Das hat nicht geklappt</h2>
      <p class="err">${esc(e.message)}</p></div>`;
  }
  document.querySelectorAll('[data-p]').forEach(a =>
    a.classList.toggle('on', a.dataset.p === page));
  window.scrollTo(0, 0);
}

/* Klick-Aktionen verteilen */

function wire() {
  document.querySelectorAll('[data-a]').forEach(el => el.onclick = () => {
    const a = el.dataset.a, x = el.dataset.x, y = el.dataset.y;
    const f = ACTIONS[a];
    if (f) f(x, y).catch(e => toast(e.message));
  });
}

/* ---------- DASHBOARD ---------- */

const PAGES = {};

PAGES.dashboard = async () => {
  const own = D.horses.filter(h => h.owner_id === me.id);
  const myBoxes = D.boxes.filter(b => own.some(h => h.id === b.horse_id));
  const lessons = D.lesson_requests.filter(r => r.user_id === me.id && r.status === 'angenommen');
  const tasks = D.tasks.filter(t => t.assignee_id === me.id && t.status !== 'erledigt');
  const notes = D.notifications.filter(n => !n.read).slice(0, 5);
  const sum = D.bookings.filter(b => b.account === me.id)
    .reduce((s,b) => s + (b.kind === 'ein' ? Number(b.amount) : -Number(b.amount)), 0);

  const stats = boss() ? `<div class="grid">
    ${card(`<h3 class="big">${js(sum)}</h3><p class="muted">Mein Kontostand</p>`)}
    ${card(`<h3 class="big">${D.horses.length}</h3><p class="muted">Pferde im Gestüt</p>`)}
    ${card(`<h3 class="big">${D.boxes.filter(b => !b.horse_id).length}</h3><p class="muted">Freie Plätze</p>`)}
    ${card(`<h3 class="big">${D.applications.filter(a => a.status === 'offen').length}</h3><p class="muted">Offene Bewerbungen</p>`)}
    ${card(`<h3 class="big">${D.tasks.filter(t => t.status !== 'erledigt').length}</h3><p class="muted">Offene Aufgaben</p>`)}
    ${card(`<h3 class="big">${D.profiles.filter(u => u.role !== 'gast').length}</h3><p class="muted">Mitglieder</p>`)}
  </div>` : '';

  return `${head('Mein Dashboard', btn('Neu laden','reload'))}
    <div class="hero">
      ${me.avatar_url ? `<img class="avatar" src="${esc(me.avatar_url)}" alt="">` : ''}
      <div><h1>Willkommen, ${esc(me.rp_name || me.discord_name)}</h1>
        <p>${esc(ROLES[me.role] || me.role)}</p></div>
    </div>
    ${notes.length ? `<h2>Benachrichtigungen</h2>${list(notes.map(n =>
      `<div><div>${esc(n.body)}</div><div class="muted">${time(n.created_at)}</div></div>
       <div>${btn('Gelesen','read',n.id)}</div>`))}` : ''}
    ${stats}
    <h2>Meine Pferde</h2>
    ${grid(own.map(h => card(`
      <h3>${esc(h.name)}</h3>
      <p class="muted">${esc(h.breed || '–')} · ${esc(h.color || '–')}</p>
      <p>${esc(h.training_level || '')}</p>
      ${h.for_sale ? chip('Zum Verkauf') : ''}
      <div class="acts">${btn('Profil','horse',h.id)}</div>`, h.image_url)))}
    <h2>Meine Boxen</h2>
    ${list(myBoxes.map(b => `<div><b>${esc(b.number)}</b> · ${esc(b.type)}</div>
      <div>${js(b.price)} / Monat</div>`))}
    <h2>Anstehende Reitstunden</h2>
    ${list(lessons.map(r => `<div>${esc((D.lessons.find(l => l.id === r.lesson_id) || {}).title || '')}</div>
      <div>${time(r.wish_at)}</div>`))}
    <h2>Meine offenen Aufgaben</h2>
    ${list(tasks.map(t => `<div>${esc(t.title)} ${chip(t.priority)}</div>
      <div class="muted">${t.due ? 'bis ' + day(t.due) : ''}</div>`))}
    <h2>Neuigkeiten</h2>
    ${grid(D.news.slice(0,3).map(n => card(`<h3>${esc(n.title)}</h3>
      <p class="muted">${esc(n.category)} · ${day(n.created_at)}</p>
      <div class="pre">${esc((n.body || '').slice(0,200))}</div>`, n.image_url)))}`;
};

/* ---------- NEUIGKEITEN ---------- */

PAGES.news = async () => `${head('Neuigkeiten',
    can('news') ? btn('Beitrag schreiben','add','news','','p') : '')}
  ${grid(D.news.map(n => card(`<h3>${esc(n.title)}</h3>
    <p class="muted">${esc(n.category)} · ${day(n.created_at)} · ${esc(uname(n.created_by))}</p>
    <div class="pre">${esc(n.body)}</div>
    ${can('news') ? `<div class="acts">${edit('news', n.id)}</div>` : ''}`, n.image_url)))}`;

/* ---------- KALENDER ---------- */

PAGES.kalender = async () => {
  const first = new Date(month);
  const start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7));
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = iso(d);
    const evs = D.events.filter(e => iso(new Date(e.starts_at)) === key);
    const les = D.lesson_requests.filter(r => r.status === 'angenommen'
      && iso(new Date(r.wish_at)) === key);
    const bd = D.horses.filter(h => h.birth_date && h.birth_date.slice(5) === key.slice(5));
    cells += `<div class="day ${key === iso(new Date()) ? 'today' : ''}">
      <b>${d.getDate()}.</b>
      ${evs.map(e => `<div class="ev" title="${esc(e.title)} ${esc(e.place || '')}">${esc(e.title)}</div>`).join('')}
      ${les.length ? `<div class="ev" title="${les.length} Reitstunde(n)">🏇 ${les.length} Reitstunde(n)</div>` : ''}
      ${bd.map(h => `<div class="ev" title="Geburtstag von ${esc(h.name)}">🎂 ${esc(h.name)}</div>`).join('')}
    </div>`;
  }
  return `${head('Kalender', can('termine') ? btn('Termin anlegen','add','events','','p') : '')}
    <div class="acts" style="margin-bottom:1rem">
      ${btn('◀ Zurück','cal',-1)}
      <b style="align-self:center">${month.toLocaleDateString('de-DE',{month:'long',year:'numeric'})}</b>
      ${btn('Weiter ▶','cal',1)}
    </div>
    <div class="cal">${cells}</div>
    <h2>Kommende Termine</h2>
    ${list(D.events.filter(e => new Date(e.starts_at) >= new Date()).slice(0,10).map(e =>
      `<div><b>${esc(e.title)}</b> ${chip(e.type)}
        <div class="muted">${time(e.starts_at)} ${e.place ? '· ' + esc(e.place) : ''}</div>
        ${e.description ? `<div class="muted pre">${esc(e.description)}</div>` : ''}</div>
      <div>${can('termine') ? edit('events', e.id) : ''}</div>`))}`;
};

/* ---------- PFERDE ---------- */

PAGES.pferde = async () => {
  let l = D.horses.slice();
  const f = F.pferde || {};
  if (f.q) {
    const q = f.q.toLowerCase();
    l = l.filter(h => ['name','breed','passname','stable_name','color']
      .some(k => String(h[k] || '').toLowerCase().includes(q)));
  }
  if (f.owner) l = l.filter(h => h.owner_id === f.owner);
  if (f.breed) l = l.filter(h => h.breed === f.breed);
  if (f.disc) l = l.filter(h => String(h.disciplines || '').toLowerCase().includes(f.disc.toLowerCase()));
  const breeds = [...new Set(D.horses.map(h => h.breed).filter(Boolean))];
  return `${head('Pferde', btn('Pferd eintragen','add','horses','','p'))}
    <div class="filters">
      <input placeholder="Name, Rasse, Passname …" data-f="q" value="${esc(f.q || '')}">
      <select data-f="owner"><option value="">Alle Besitzer</option>${users().map(([v,x]) =>
        `<option value="${esc(v)}" ${f.owner === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
      <select data-f="breed"><option value="">Alle Rassen</option>${breeds.map(b =>
        `<option value="${esc(b)}" ${f.breed === b ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>
      <select data-f="disc"><option value="">Alle Disziplinen</option>${DISC.map(d =>
        `<option value="${esc(d)}" ${f.disc === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select>
    </div>
    <p class="muted">${l.length} von ${D.horses.length} Pferden</p>
    ${grid(l.map(h => card(`
      <h3>${esc(h.name)}</h3>
      <p class="muted">${esc(h.breed || '–')} · ${esc(h.color || '–')} · ${esc(uname(h.owner_id))}</p>
      ${h.is_school ? chip('Schulpferd') : ''}${h.for_sale ? chip('Zum Verkauf') : ''}
      <p class="muted">Box: ${esc((D.boxes.find(b => b.horse_id === h.id) || {}).number || 'keine')}</p>
      ${h.training_level ? `<p>${esc(h.training_level)}</p>` : ''}
      <div class="acts">
        ${btn('Profil','horse',h.id,'','p')}
        ${(can('pferde') || h.owner_id === me.id) ? edit('horses', h.id) : ''}
        ${h.for_sale && h.owner_id !== me.id ? btn('Kaufanfrage','inquiry',h.id) : ''}
      </div>`, h.image_url)))}
    <h2>Verkaufshistorie</h2>
    ${list(D.horse_transfers.map(t => `<div><b>${esc(t.horse_name)}</b> von ${esc(uname(t.from_id))} an ${esc(uname(t.to_id))}</div>
      <div>${t.price ? js(t.price) + ' · ' : ''}${day(t.created_at)}</div>`))}`;
};

/* ---------- STALLPLÄTZE ---------- */

PAGES.stall = async () => {
  const groups = ['Box','Offenstall','Paddockbox','Weidehaltung'];
  const belegt = D.boxes.filter(b => b.horse_id).length;
  return `${head('Stallplätze', can('boxen') ? btn('Platz anlegen','add','boxes','','p') : '')}
    <p class="muted">${belegt} von ${D.boxes.length} Plätzen belegt</p>
    ${groups.map(g => {
      const bs = D.boxes.filter(b => b.type === g);
      if (!bs.length) return '';
      return `<h2>${g}</h2>${grid(bs.map(b => {
        const h = horse(b.horse_id);
        return card(`
          <h3>${esc(b.number)}</h3>
          <p>${h ? `🐎 ${esc(h.name)}` : '<span class="muted">frei</span>'}</p>
          <p class="muted">${h ? esc(uname(h.owner_id)) : ''}</p>
          <p>${js(b.price)} / Monat ${chip(b.status)}</p>
          <div class="acts">${can('boxen') ? edit('boxes', b.id) : ''}</div>`);
      }))}`;
    }).join('')}`;
};

/* ---------- PFLEGEBETEILIGUNG ---------- */

PAGES.pflege = async () => {
  const mine = D.care_requests.filter(r => r.user_id === me.id);
  const open = D.care_requests.filter(r => r.status === 'offen');
  const offer = id => D.care_offers.find(o => o.id === id) || {};
  return `${head('Pflegebeteiligungen', can('pflege') ? btn('Angebot anlegen','add','care_offers','','p') : '')}
    ${can('pflege') && open.length ? `<h2>Offene Anfragen</h2>${list(open.map(r => {
      const o = offer(r.offer_id);
      return `<div><b>${esc(uname(r.user_id))}</b> für ${esc(hname(o.horse_id))} · ${esc(r.care_type)}
        <div class="muted pre">${esc(r.message)}</div></div>
        <div class="acts">${btn('Annehmen','care',r.id,'ja','p')}${btn('Ablehnen','care',r.id,'nein','d')}</div>`;
    }))}` : ''}
    <h2>Angebote</h2>
    ${grid(D.care_offers.map(o => card(`
      <h3>${esc(hname(o.horse_id))}</h3>
      <p>${o.caregiver_id ? `Pflegeperson: ${esc(uname(o.caregiver_id))} (${esc(o.care_type || '')})`
        : '<span class="muted">noch frei</span>'}</p>
      <p class="muted">Selbst ${js(o.price_self)} · Halb ${js(o.price_half)} · Voll ${js(o.price_full)}</p>
      ${o.monthly_cost ? `<p>Aktuell: <b>${js(o.monthly_cost)}</b> / Monat</p>` : ''}
      ${o.description ? `<p class="muted pre">${esc(o.description)}</p>` : ''}
      <div class="acts">
        ${!o.caregiver_id && (horse(o.horse_id) || {}).owner_id !== me.id
          ? btn('Bewerben','applyCare',o.id,'','p') : ''}
        ${can('pflege') ? edit('care_offers', o.id) : ''}
      </div>`, (horse(o.horse_id) || {}).image_url)))}
    ${mine.length ? `<h2>Meine Anfragen</h2>${list(mine.map(r =>
      `<div>${esc(hname(offer(r.offer_id).horse_id))} · ${esc(r.care_type)}
        ${r.answer ? `<div class="muted">Antwort: ${esc(r.answer)}</div>` : ''}</div>
       <div>${chip(r.status)}</div>`))}` : ''}`;
};

/* ---------- PFERDEMARKT ---------- */

PAGES.markt = async () => {
  const forSale = D.horses.filter(h => h.for_sale);
  const mine = D.inquiries.filter(i => i.user_id === me.id);
  const open = D.inquiries.filter(i => i.status === 'offen');
  return `${head('Pferdemarkt')}
    ${forSale.length ? grid(forSale.map(h => card(`
      <h3>${esc(h.name)}</h3>
      <p class="muted">${esc(h.breed || '–')} · ${esc(h.color || '–')} · ${esc(uname(h.owner_id))}</p>
      <p class="big">${js(h.sale_price)}</p>
      <p class="muted pre">${esc((h.character || h.description || '').slice(0, 180))}</p>
      <div class="acts">
        ${h.owner_id !== me.id ? btn('Kaufanfrage','inquiry',h.id,'','p') : ''}
        ${btn('Profil','horse',h.id)}
        ${can('pferde') ? btn('Verkauf dokumentieren','sell',h.id) : ''}
      </div>`, h.image_url)))
      : '<p class="muted">Zurzeit steht kein Pferd zum Verkauf.</p>'}
    ${can('pferde') && open.length ? `<h2>Offene Anfragen</h2>${list(open.map(i =>
      `<div><b>${esc(uname(i.user_id))}</b> wegen ${esc(hname(i.horse_id))}
        <div class="muted pre">${esc(i.message)}</div></div>
       <div class="acts">${btn('Antworten','answer',i.id,'','p')}</div>`))}` : ''}
    <h2>Meine Anfragen</h2>
    ${list(mine.map(i => `<div>${esc(hname(i.horse_id))}
        <span class="muted pre">${esc(i.message)}</span>
        ${i.answer ? `<div class="muted">Antwort: ${esc(i.answer)}</div>` : ''}</div>
      <div>${chip(i.status)} ${day(i.created_at)}</div>`))}`;
};

/* ---------- REITSTUNDEN ---------- */

PAGES.reitstunden = async () => {
  const mine = D.lesson_requests.filter(r => r.user_id === me.id);
  const open = D.lesson_requests.filter(r => r.status === 'offen');
  const done = D.lesson_requests.filter(r => r.status === 'abgeschlossen');
  const training = D.lesson_requests.filter(r => r.trainer_id === me.id && r.status !== 'storniert');
  const mayDecide = r => can('reitstunden')
    || (me.role === 'reitlehrer' && (!r.trainer_id || r.trainer_id === me.id));
  const acts = r => mayDecide(r) ? `<div class="acts">
      ${r.status === 'offen' ? btn('Annehmen','lesson',r.id,'angenommen','p')
        + btn('Ablehnen','lesson',r.id,'abgelehnt','d') : ''}
      ${r.status === 'angenommen' ? btn('Abschließen','lesson',r.id,'abgeschlossen')
        + btn('Absagen','lesson',r.id,'storniert','d') : ''}
    </div>` : '';
  const lessonRow = r => `<div><b>${esc(uname(r.user_id))}</b> ·
      ${esc((D.lessons.find(l => l.id === r.lesson_id) || {}).title || '')}
      <div class="muted">${time(r.wish_at)} · Pferd: ${r.horse_id ? esc(hname(r.horse_id)) : '–'}
        · ${esc(uname(r.trainer_id))}</div>
      ${r.note ? `<div class="muted pre">${esc(r.note)}</div>` : ''}</div>${acts(r)}`;

  return `${head('Reitstunden', can('reitstunden') ? btn('Reitstunde anlegen','add','lessons','','p') : '')}
    <h2>Katalog</h2>
    ${grid(D.lessons.filter(l => l.active).map(l => card(`
      <h3>${esc(l.title)}</h3>
      <p class="muted">${esc(l.discipline || '')} · ${l.duration} Min · ${esc(uname(l.trainer_id))}</p>
      <p class="big">${js(l.price)}</p>
      <p class="muted pre">${esc(l.description || '')}</p>
      <div class="acts">
        ${btn('Anmelden','book',l.id,'','p')}
        ${can('reitstunden') ? edit('lessons', l.id) : ''}
      </div>`)))}
    ${can('reitstunden') && D.lessons.some(l => !l.active) ? `<h2>Nicht buchbar</h2>
      ${list(D.lessons.filter(l => !l.active).map(l =>
        `<div>${esc(l.title)}</div><div class="acts">${edit('lessons', l.id)}</div>`))}` : ''}
    ${(can('reitstunden') || me.role === 'reitlehrer') ? `<h2>Offene Anmeldungen</h2>
      ${list(open.map(lessonRow))}
      ${training.length ? `<h2>Meine Unterrichts-Anmeldungen</h2>
        ${list(training.map(r => `<div>${esc(uname(r.user_id))} · ${time(r.wish_at)}</div>
          <div>${chip(r.status)}</div>`))}` : ''}` : ''}
    <h2>Meine Anmeldungen</h2>
    ${list(mine.map(r => `<div>${esc((D.lessons.find(l => l.id === r.lesson_id) || {}).title || '')}
        <span class="muted">${time(r.wish_at)}</span>
        ${r.trainer_note ? `<div class="muted">Notiz: ${esc(r.trainer_note)}</div>` : ''}</div>
      <div>${chip(r.status)}${r.price ? ' ' + js(r.price) : ''}
        ${r.status === 'offen' ? btn('Zurückziehen','del','lesson_requests',r.id,'d') : ''}
        ${r.status === 'abgeschlossen' && !r.rating ? btn('Bewerten','rate',r.id,'','p') : ''}</div>`))}
    <h2>Vergangene Stunden</h2>
    ${list(done.map(r => `<div>${esc((D.lessons.find(l => l.id === r.lesson_id) || {}).title || '')}
        <div class="muted">${esc(uname(r.user_id))} · ${time(r.wish_at)}</div></div>
      <div>${r.rating ? '★'.repeat(r.rating) : '–'}
        <span class="muted">${esc(r.feedback || '')}</span></div>`))}`;
};
/* ---------- AUFGABEN ---------- */

PAGES.aufgaben = async () => {
  const row = t => `<div><b>${esc(t.title)}</b> ${chip(t.priority)} ${chip(t.status)}
      <div class="muted">${t.assignee_id ? 'Für ' + esc(uname(t.assignee_id)) : 'Nicht zugewiesen'}
        ${t.due ? ' · bis ' + day(t.due) : ''}</div>
      ${t.description ? `<div class="muted pre">${esc(t.description)}</div>` : ''}
      <div>${D.task_comments.filter(c => c.task_id === t.id).map(c =>
        `<div class="muted">💬 ${esc(uname(c.user_id))}: ${esc(c.body)}</div>`).join('')}</div></div>
    <div class="acts">
      ${t.status !== 'erledigt' ? btn('Erledigt','task',t.id,'erledigt','p') : ''}
      ${t.status === 'offen' ? btn('In Arbeit','task',t.id,'in Arbeit') : ''}
      ${staff() ? btn('Kommentar','comment',t.id) : ''}
      ${can('aufgaben') ? edit('tasks', t.id) : ''}
    </div>`;
  const mine = D.tasks.filter(t => t.assignee_id === me.id);
  return `${head('Aufgaben', can('aufgaben') ? btn('Aufgabe erstellen','add','tasks','','p') : '')}
    <h2>Meine Aufgaben</h2>${list(mine.map(row))}
    ${staff() ? `<h2>Alle Aufgaben</h2>${list(D.tasks.map(row))}` : ''}`;
};

/* ---------- JOBS ---------- */

PAGES.jobs = async () => {
  const mine = D.applications.filter(a => a.user_id === me.id);
  const all = can('bewerbungen') ? D.applications : [];
  const row = a => `<div><b>${esc(uname(a.user_id))}</b> ·
      ${esc((D.jobs.find(j => j.id === a.job_id) || {}).title || '')}
      <div class="muted">Discord: ${esc(a.discord_name)} · RP-Alter: ${a.char_age}</div>
      <div class="muted pre">Erfahrung: ${esc(a.experience)}
Stärken: ${esc(a.strengths)}
Verfügbarkeit: ${esc(a.availability)}
Motivation: ${esc(a.motivation)}${a.extra ? '\nSonstiges: ' + esc(a.extra) : ''}</div>
      ${a.answer ? `<div class="muted">Antwort: ${esc(a.answer)}</div>` : ''}</div>
    <div class="acts">${can('bewerbungen') ? btn('Bearbeiten','app',a.id,'','p') : chip(a.status)}</div>`;
  return `${head('Jobkatalog', can('bewerbungen') ? btn('Stelle anlegen','add','jobs','','p') : '')}
    ${grid(D.jobs.map(j => card(`
      <h3>${esc(j.title)}</h3>${j.open ? chip('offen') : chip('besetzt')}
      <p class="muted pre">${esc(j.description || '')}</p>
      ${j.tasks ? `<p><b>Aufgaben:</b></p><div class="muted pre">${esc(j.tasks)}</div>` : ''}
      ${j.requirements ? `<p><b>Anforderungen:</b></p><div class="muted pre">${esc(j.requirements)}</div>` : ''}
      <div class="acts">
        ${j.open ? btn('Bewerben','applyJob',j.id,'','p') : ''}
        ${can('bewerbungen') ? edit('jobs', j.id) : ''}
      </div>`)))}
    ${can('bewerbungen') && all.length ? `<h2>Eingegangene Bewerbungen</h2>${list(all.map(row))}` : ''}
    <h2>Meine Bewerbungen</h2>
    ${list(mine.map(a => `<div>${esc((D.jobs.find(j => j.id === a.job_id) || {}).title || '')}
        ${a.answer ? `<div class="muted">Antwort: ${esc(a.answer)}</div>` : ''}</div>
      <div>${chip(a.status)} <span class="muted">${day(a.created_at)}</span></div>`))}`;
};

/* ---------- ABWESENHEIT ---------- */

PAGES.abwesenheit = async () => {
  const row = a => `<div><b>${esc(uname(a.user_id))}</b> · ${day(a.from_date)} bis ${day(a.to_date)}
      ${a.reason ? `<div class="muted pre">${esc(a.reason)}</div>` : ''}</div>
    <div class="acts">${chip(a.status)}
      ${can('aufgaben') && a.status === 'offen'
        ? btn('Annehmen','absence',a.id,'ja','p') + btn('Ablehnen','absence',a.id,'nein','d') : ''}
      ${a.user_id === me.id && a.status === 'offen'
        ? btn('Löschen','del','absences',a.id,'d') : ''}</div>`;
  return `${head('Abwesenheit', btn('Abwesenheit melden','add','absences','','p'))}
    <h2>Meine Meldungen</h2>${list(D.absences.filter(a => a.user_id === me.id).map(row))}
    ${can('aufgaben') ? `<h2>Alle Meldungen</h2>${list(D.absences.map(row))}` : ''}`;
};

/* ---------- DOKUMENTE ---------- */

PAGES.dokumente = async () => `${head('Interne Dokumente',
    can('dokumente') ? btn('Dokument anlegen','add','documents','','p') : '')}
  ${grid(D.documents.map(d => card(`<h3>${esc(d.title)}</h3>
    <p class="muted">${esc(d.category)} · ${day(d.created_at)}${d.user_id ? ' · nur ' + esc(uname(d.user_id)) : ''}</p>
    <div class="pre">${esc(d.body)}</div>
    ${can('dokumente') ? `<div class="acts">${edit('documents', d.id)}</div>` : ''}`)))}`;

/* ---------- FINANZEN ---------- */

PAGES.finanzen = async () => {
  const f = F.finanzen || {};
  const accounts = [['','Gestütskonto'], ...users()];
  const acc = f.acc === undefined ? me.id : f.acc;
  const balance = a => D.bookings.filter(b => (b.account || '') === a)
    .reduce((s,b) => s + (b.kind === 'ein' ? Number(b.amount) : -Number(b.amount)), 0);
  let l = can('finanzen') && f.all ? D.bookings.slice() : D.bookings.filter(b => (b.account || '') === acc);
  if (f.kind) l = l.filter(b => b.kind === f.kind);
  if (f.cat) l = l.filter(b => b.category === f.cat);
  const ein = l.filter(b => b.kind === 'ein').reduce((s,b) => s + Number(b.amount), 0);
  const aus = l.filter(b => b.kind === 'aus').reduce((s,b) => s + Number(b.amount), 0);
  const cats = [...new Set(D.bookings.map(b => b.category))];
  const label = a => a === '' ? 'Gestütskonto' : uname(a);

  return `${head('Finanzen', can('finanzen')
      ? btn('Buchung erfassen','addBooking',me.id,'' ','p')
        + btn('Kontostand korrigieren','fix',acc) + btn('Monatsabrechnung','runMonth')
        + btn('Gehälter','salaries') : '')}
    <div class="grid">
      ${card(`<h3 class="big">${js(balance(acc))}</h3><p class="muted">Kontostand ${esc(label(acc))}</p>`)}
      ${card(`<h3 class="pos">+ ${js(ein)}</h3><p class="muted">Einnahmen (Auswahl)</p>`)}
      ${card(`<h3 class="neg">− ${js(aus)}</h3><p class="muted">Ausgaben (Auswahl)</p>`)}
      ${card(`<h3 class="big">${js(balance(''))}</h3><p class="muted">Gestütskonto gesamt</p>`)}
    </div>
    ${can('finanzen') ? `<div class="filters" style="margin-top:1rem">
      <select data-f="acc">${accounts.map(([v,x]) =>
        `<option value="${esc(v)}" ${String(acc) === String(v) ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
      <label class="c" style="margin:0"><input type="checkbox" data-f="all" ${f.all ? 'checked' : ''}>
        Alle Konten zeigen</label>
      <select data-f="kind"><option value="">Einnahmen & Ausgaben</option>
        <option value="ein" ${f.kind === 'ein' ? 'selected' : ''}>Nur Einnahmen</option>
        <option value="aus" ${f.kind === 'aus' ? 'selected' : ''}>Nur Ausgaben</option></select>
      <select data-f="cat"><option value="">Alle Kategorien</option>${cats.map(c =>
        `<option value="${esc(c)}" ${f.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    </div>` : ''}
    <h2>Buchungen</h2>
    ${list(l.slice(0,200).map(b => `<div>
        <b class="${b.kind === 'ein' ? 'pos' : 'neg'}">${b.kind === 'ein' ? '+' : '−'} ${js(b.amount)}</b>
        · ${esc(b.category)} <span class="muted">${esc(b.description)}</span>
        <div class="muted">${day(b.date)} · ${esc(label(b.account || ''))}</div></div>
      <div>${can('finanzen') && !b.storno_of ? btn('Storno','storno',b.id,'','d') : ''}</div>`))}
    ${can('finanzen') ? `<h2>Abgerechnete Monate</h2>${list(D.billing_runs.map(r =>
      `<div>${esc(r.month)}</div><div class="muted">${day(r.created_at)}</div>`))}` : ''}`;
};

/* ---------- PROFIL ---------- */

PAGES.profil = async () => `
  ${head('Mein Profil', btn('Profil bearbeiten','me','','','p'))}
  <div class="grid">
    ${card(`<div class="row"><b>Discord-Name</b><span>${esc(me.discord_name)}</span></div>
      <div class="row"><b>Discord-ID</b><span>${esc(me.discord_id || '–')}</span></div>
      <div class="row"><b>RP-Name</b><span>${esc(me.rp_name || '–')}</span></div>
      <div class="row"><b>Rolle</b><span>${esc(ROLES[me.role] || me.role)}</span></div>
      <div class="row"><b>Mitgliedsnummer</b><span>${esc(me.member_no)}</span></div>
      <div class="row"><b>Rechte</b><span>${me.rights.length
        ? me.rights.map(r => chip(RIGHTS[r] || r)).join(' ') : '–'}</span></div>
      ${me.bio ? `<div><h3>Über mich</h3><div class="pre">${esc(me.bio)}</div></div>` : ''}`)}
    ${card(`<h3>Mitgliedsausweis</h3>
      <div class="member" style="border-radius:14px;padding:1.2rem;margin-top:.6rem">
        <div style="font-size:.68rem;letter-spacing:.16em;opacity:.85">WHITMORE ESTATE STABLES</div>
        <h3 style="margin:.5rem 0;color:#fff">${esc(me.rp_name || me.discord_name)}</h3>
        <div>${esc(ROLES[me.role] || me.role)}</div>
        <div style="font-size:.8rem;opacity:.85;margin-top:.3rem">Mitglied Nr. ${esc(me.member_no)}</div>
      </div>`)}
  </div>
  <h2>Meine Abwesenheiten</h2>
  ${list(D.absences.filter(a => a.user_id === me.id).map(a =>
    `<div>${day(a.from_date)} bis ${day(a.to_date)}</div><div>${chip(a.status)}</div>`))}
  <h2>Meine Buchungen</h2>
  ${list(D.bookings.filter(b => b.account === me.id).slice(0,30).map(b =>
    `<div>${esc(b.description)} <span class="muted">${esc(b.category)}</span></div>
     <div class="${b.kind === 'ein' ? 'pos' : 'neg'}">${b.kind === 'ein' ? '+' : '−'} ${js(b.amount)}</div>`))}`;

/* ---------- VERWALTUNG ---------- */

PAGES.admin = async () => `${head('Verwaltung')}
  <h2>Benutzer & Rollen</h2>
  ${list(D.profiles.map(u => `<div><b>${esc(u.rp_name || u.discord_name)}</b>
      <span class="muted">${esc(u.discord_name)} · Nr. ${esc(u.member_no)}</span></div>
    <div class="acts">${chip(ROLES[u.role] || u.role)}
      ${btn('Rolle & Rechte','user',u.id,'','p')}</div>`))}
  <h2>Statistiken</h2>
  <div class="grid">
    ${card(`<h3 class="big">${D.horses.length}</h3><p class="muted">Pferde</p>`)}
    ${card(`<h3 class="big">${D.profiles.filter(u => u.role !== 'gast').length}</h3><p class="muted">Mitglieder</p>`)}
    ${card(`<h3 class="big">${D.bookings.length}</h3><p class="muted">Buchungen</p>`)}
    ${card(`<h3 class="big">${D.lesson_requests.length}</h3><p class="muted">Reitstunden-Anmeldungen</p>`)}
    ${card(`<h3 class="big">${D.applications.length}</h3><p class="muted">Bewerbungen</p>`)}
    ${card(`<h3 class="big">${D.boxes.filter(b => b.horse_id).length}/${D.boxes.length}</h3><p class="muted">Belegte Plätze</p>`)}
  </div>
  <h2>Aktivitätsprotokoll</h2>
  ${list(D.activity_log.slice(0,100).map(a => `<div><b>${esc(a.action)}</b> · ${esc(a.area)}
      <span class="muted">${esc(a.label || '')}</span>
      <div class="muted">${esc(uname(a.actor))} · ${time(a.created_at)}</div></div><div></div>`))}`;

/* ---------- AKTIONEN (alle Knöpfe) ---------- */

const ACTIONS = {

  reload: async () => { await loadAll(); renderPage(); toast('Aktualisiert.'); },

  cal: async (x) => {
    month.setMonth(month.getMonth() + Number(x));
    renderPage();
  },

  read: async (id) => {
    await run(db.from('notifications').update({read:true}).eq('id', id));
    D.notifications.find(n => String(n.id) === String(id)).read = true;
    renderPage();
  },

  add: async (table) => {
    const fields = FIELDS[table]();
    const preset = {};
    if (table === 'horses') preset.owner_id = me.id;
    openForm('Neu anlegen', fields, preset, d => saveRow(table, null, d, 'Angelegt.'));
  },

  edit: async (table, id) => {
    const row = D[table].find(r => String(r.id) === String(id));
    openForm('Bearbeiten', FIELDS[table](), row, d => saveRow(table, id, d));
  },

  del: async (table, id) => askDelete(table, id),

  me: async () => openForm('Mein Profil', [
    ['rp_name','RP-Name','text'], ['bio','Über mich','area']
  ], me, async d => {
    await rpc('save_profile', {p_rp_name:d.rp_name, p_bio:d.bio});
    await loadAll(); renderPage(); toast('Profil gespeichert.');
  }),

  horse: async (id) => {
    const h = horse(id);
    const recs = D.horse_records.filter(r => r.horse_id === id);
    const box = D.boxes.find(b => b.horse_id === id);
    const own = can('pferde') || h.owner_id === me.id;
    const rows = [['Stallname', h.stable_name], ['Passname', h.passname], ['Alter', h.age],
      ['Geburtstag', h.birth_date ? day(h.birth_date) : null], ['Geschlecht', h.sex],
      ['Rasse', h.breed], ['Fellfarbe', h.color], ['Charakter', h.character],
      ['Ausbildungsstand', h.training_level], ['Disziplinen', h.disciplines],
      ['Klasse', h.current_class], ['Besitzer', uname(h.owner_id)],
      ['Kaufdatum', h.purchase_date ? day(h.purchase_date) : null],
      ['Kaufpreis', h.purchase_price ? js(h.purchase_price) : null],
      ['Box', box ? `${box.number} (${box.type})` : 'keine'],
      ['Gesundheit', h.health], ['Besonderheiten', h.specials]];
    F.horseId = id;
    const dlg = $('#dlg');
    dlg.innerHTML = `<h2>${esc(h.name)}</h2>
      ${h.image_url ? `<img src="${esc(h.image_url)}" alt=""
        style="width:100%;height:190px;object-fit:cover;border-radius:14px">`
        : '<div class="noimg" style="border-radius:14px;height:90px">🐎</div>'}
      <div style="margin-top:.8rem">${rows.filter(r => r[1]).map(r =>
        `<div class="row"><b>${esc(r[0])}</b><span>${esc(r[1])}</span></div>`).join('')}</div>
      ${h.description ? `<h3>Beschreibung</h3><div class="pre">${esc(h.description)}</div>` : ''}
      <h3>Tagebuch & Behandlungen</h3>
      ${recs.length ? recs.map(r => `<div class="row">
          <div><b>${esc(r.title)}</b><div class="muted">${esc(r.kind)} · ${day(r.date)}</div>
          ${r.body ? `<div class="muted pre">${esc(r.body)}</div>` : ''}</div>
          <div>${own ? btn('Löschen','del','horse_records',r.id,'d') : ''}</div></div>`).join('')
        : '<p class="muted">Noch keine Einträge.</p>'}
      ${h.for_sale ? `<p style="margin-top:1rem">Zum Verkauf für <b>${js(h.sale_price)}</b></p>` : ''}
      <div class="acts">
        ${own ? btn('Eintrag hinzufügen','rec',h.id,'','p') : ''}
        ${own ? btn('Pferd bearbeiten','edit','horses',h.id) : ''}
        ${h.for_sale && h.owner_id !== me.id ? btn('Kaufanfrage','inquiry',h.id) : ''}
        ${can('pferde') ? btn('Verkauf dokumentieren','sell',h.id) : ''}
        <button type="button" data-close>Schließen</button>
      </div>`;
    dlg.showModal();
    dlg.querySelector('[data-close]').onclick = () => dlg.close();
    dlg.querySelectorAll('[data-a]').forEach(el => el.onclick = () => {
      const f = ACTIONS[el.dataset.a];
      if (f) f(el.dataset.x, el.dataset.y).catch(e => toast(e.message));
    });
  },

  rec: async (horseId) => {
    openForm('Tagebucheintrag', FIELDS.horse_records(), {date: iso(new Date())},
      async d => {
        await run(db.from('horse_records').insert({...d, horse_id: horseId}));
        await get('horse_records', 'date');
        toast('Eintrag gespeichert.');
        ACTIONS.horse(horseId);
      });
  },

  book: async (lessonId) => {
    const lesson = D.lessons.find(l => l.id === lessonId);
    const own = D.horses.filter(h => h.owner_id === me.id || h.is_school);
    openForm(`Anmeldung: ${lesson.title}`, [
      ['horse_id','Mein Pferd', 'select', own.map(h => [h.id, h.name + (h.is_school ? ' (Schulpferd)' : '')]), 1],
      ['discipline','Disziplin','select', DISC],
      ['trainer_id','Wunsch-Reitlehrer','select', trainers()],
      ['wish_at','Wunschtermin','datetime-local',0,1],
      ['note','Anmerkungen','area']
    ], {}, async d => {
      await run(db.from('lesson_requests').insert({
        ...d, lesson_id: lessonId, user_id: me.id, status: 'offen'
      }));
      await loadAll(); renderPage();
      toast('Anmeldung abgeschickt. Die Kosten werden nach Bestätigung abgebucht.');
    }, `<p class="muted">Preis: ${js(lesson.price)} · ${lesson.duration} Minuten.
      Abgebucht wird erst, wenn die Reitstunde angenommen ist.</p>`);
  },

  lesson: async (id, status) => {
    const pre = status === 'abgeschlossen'
      ? `<p class="muted">Die Stunde war am ${time((D.lesson_requests
          .find(r => String(r.id) === String(id)) || {}).wish_at)}.</p>` : '';
    openForm('Anmeldung bearbeiten', [
      ['p_at','Termin','datetime-local'], ['p_note','Notiz an die Person','area']
    ], {}, async d => {
      await rpc('decide_lesson', {p_id:id, p_status:status,
        p_at: d.p_at ? new Date(d.p_at).toISOString() : null, p_note: d.p_note});
      await loadAll(); renderPage();
      toast(status === 'angenommen' ? 'Angenommen, Kosten wurden gebucht.'
        : 'Status geändert.');
    }, pre);
  },

  rate: async (id) => openForm('Stunde bewerten', [
    ['rating','Bewertung (1–5)','number',0,1], ['feedback','Feedback','area']
  ], {}, async d => {
    await rpc('rate_lesson', {p_id:id, p_rating:Number(d.rating), p_feedback:d.feedback});
    await loadAll(); renderPage(); toast('Danke für die Bewertung.');
  }),

  applyJob: async (jobId) => {
    const job = D.jobs.find(j => j.id === jobId);
    openForm(`Bewerbung: ${job.title}`, [
      ['discord_name','Discord-Name','text',0,1],
      ['char_age','Alter des RP-Charakters','number',0,1],
      ['experience','RP-Erfahrung','area',0,1],
      ['strengths','Stärken','area',0,1],
      ['availability','Verfügbarkeit','area',0,1],
      ['motivation','Motivation','area',0,1],
      ['extra','Weitere Informationen','area']
    ], {discord_name: me.discord_name}, async d => {
      await run(db.from('applications').insert({...d, job_id:jobId, user_id:me.id, status:'offen'}));
      await loadAll(); renderPage();
      toast('Bewerbung abgeschickt.');
    });
  },

  app: async (id) => openForm('Bewerbung bearbeiten', [
    ['status','Status','select',['offen','in Prüfung','angenommen','abgelehnt'],1],
    ['answer','Antwort an die Person','area']
  ], D.applications.find(a => String(a.id) === String(id)), async d => {
    await run(db.from('applications').update(d).eq('id', id));
    await loadAll(); renderPage(); toast('Bewerbung aktualisiert.');
  }),

  applyCare: async (offerId) => {
    const o = D.care_offers.find(x => x.id === offerId);
    openForm(`Pflegebeteiligung: ${hname(o.horse_id)}`, [
      ['care_type','Art der Pflege','select',CARE,1],
      ['message','Nachricht','area',0,1]
    ], {}, async d => {
      await run(db.from('care_requests').insert({...d, offer_id:offerId, user_id:me.id, status:'offen'}));
      await loadAll(); renderPage(); toast('Anfrage abgeschickt.');
    }, `<p class="muted">Selbstversorgung ${js(o.price_self)} · Halbe Pflege ${js(o.price_half)}
      · Volle Pflege ${js(o.price_full)} pro Monat</p>`);
  },

  care: async (id, ok) => openForm('Anfrage entscheiden', [
    ['answer','Antwort an die Person','area']
  ], {}, async d => {
    await rpc('decide_care', {p_id:id, p_ok: ok === 'ja', p_answer: d.answer});
    await loadAll(); renderPage();
    toast(ok === 'ja' ? 'Angenommen.' : 'Abgelehnt.');
  }),

  inquiry: async (horseId) => openForm('Kaufanfrage', [
    ['message','Nachricht','area',0,1]
  ], {}, async d => {
    await run(db.from('inquiries').insert({message:d.message, horse_id:horseId,
      user_id:me.id, status:'offen'}));
    await loadAll(); renderPage(); toast('Anfrage an den Besitzer geschickt.');
  }),

  answer: async (id) => openForm('Anfrage beantworten', [
    ['status','Status','select',['beantwortet','abgelehnt'],1],
    ['answer','Antwort','area',0,1]
  ], {}, async d => {
    await rpc('answer_inquiry', {p_id:id, p_status:d.status, p_answer:d.answer});
    await loadAll(); renderPage(); toast('Antwort gespeichert.');
  }),

  sell: async (horseId) => openForm(`Verkauf: ${hname(horseId)}`, [
    ['buyer','Käufer','select', users().filter(([id]) => id !== horse(horseId).owner_id), 1],
    ['price','Verkaufspreis (JS)','number',0,1]
  ], {price: horse(horseId).sale_price}, async d => {
    await rpc('sell_horse', {p_horse:horseId, p_buyer:d.buyer, p_price:Number(d.price)});
    await loadAll(); renderPage(); toast('Verkauf dokumentiert, Besitzer gewechselt.');
  }),

  task: async (id, status) => {
    await rpc('set_task_status', {p_id:id, p_status:status});
    await loadAll(); renderPage(); toast('Aufgabe aktualisiert.');
  },

  comment: async (id) => openForm('Kommentar', [
    ['body','Kommentar','area',0,1]
  ], {}, async d => {
    await run(db.from('task_comments').insert({body:d.body, task_id:id, user_id:me.id}));
    await loadAll(); renderPage(); toast('Kommentar gespeichert.');
  }),

  absence: async (id, ok) => {
    await run(db.from('absences').update({status: ok === 'ja' ? 'angenommen' : 'abgelehnt'})
      .eq('id', id));
    await loadAll(); renderPage();
    toast(ok === 'ja' ? 'Genehmigt.' : 'Abgelehnt.');
  },

  user: async (id) => {
    const u = D.profiles.find(p => String(p.id) === String(id));
    openForm(`Rolle von ${u.discord_name}`, [
      ['role','Rolle','select', Object.entries(ROLES).map(([k,v]) => [k,v]), 1]
    ], u, async d => {
      await run(db.from('profiles').update({role:d.role}).eq('id', id));
      await loadAll(); renderPage(); toast('Rolle geändert.');
    }, `<div class="acts" style="margin-bottom:1rem">${Object.entries(RIGHTS).map(([k,v]) =>
        btn(u.rights.includes(k) ? '✓ ' + v : '+ ' + v, 'right', id, k,
          u.rights.includes(k) ? 'p' : '')).join('')}</div>
       <p class="muted">Die Gestütsleitung und die stellvertretende Leitung haben immer alle Rechte.</p>`);
  },

  right: async (id, key) => {
    const u = D.profiles.find(p => String(p.id) === String(id));
    const list = u.rights.includes(key)
      ? u.rights.filter(r => r !== key) : [...u.rights, key];
    await run(db.from('profiles').update({rights:list}).eq('id', id));
    await loadAll(); ACTIONS.user(id); toast('Rechte angepasst.');
  },

  addBooking: async (acc) => {
    openForm('Buchung erfassen', [
      ['account','Konto','select',[['','Gestütskonto'], ...users()],1],
      ['amount','Betrag (JS)','number',0,1],
      ['kind','Art','select',[['ein','Einnahme'],['aus','Ausgabe']],1],
      ['category','Kategorie','select',CATS,1],
      ['description','Beschreibung','text',0,1],
      ['date','Datum','date'],
      ['mirror','Spiegelbuchung auf dem Gestütskonto','check']
    ], {account: acc, date: iso(new Date()), kind:'ein', category:'Sonstiges'}, async d => {
      await rpc('book', {p_account: d.account || null, p_amount: Number(d.amount),
        p_kind: d.kind, p_category: d.category, p_description: d.description,
        p_date: d.date, p_mirror: !!d.mirror});
      await loadAll(); renderPage(); toast('Buchung gespeichert.');
    });
  },

  fix: async (acc) => {
    const target = D.bookings.filter(b => (b.account || '') === acc)
      .reduce((s,b) => s + (b.kind === 'ein' ? Number(b.amount) : -Number(b.amount)), 0);
    openForm('Kontostand korrigieren', [
      ['target','Neuer Kontostand (JS)','number',0,1],
      ['reason','Grund','text',0,1]
    ], {target}, async d => {
      await rpc('correct_balance', {p_account: acc || null,
        p_target: Number(d.target), p_reason: d.reason});
      await loadAll(); renderPage(); toast('Kontostand korrigiert.');
    }, `<p class="muted">Aktuell: ${js(target)}. Die Differenz wird als Korrekturbuchung
        eingetragen und bleibt im Protokoll sichtbar.</p>`);
  },

  storno: async (id) => {
    await rpc('storno', {p_id: Number(id)});
    await loadAll(); renderPage(); toast('Storno gebucht.');
  },

  runMonth: async () => {
    const m = new Date();
    openForm('Monatsabrechnung', [['month','Monat (JJJJ-MM)','text',0,1]],
      {month: `${m.getFullYear()}-${String(m.getMonth()+1).padStart(2,'0')}`},
      async d => {
        await rpc('run_month', {p_month: d.month});
        await loadAll(); renderPage();
        toast('Abgerechnet: Boxenmiete, Pflege und Gehälter.');
      }, `<p class="muted">Es werden Boxenmiete und Pflegebeteiligungen abgebucht
        und Gehälter gutgeschrieben. Jeder Monat nur einmal möglich.</p>`);
  },

  salaries: async () => {
    const dlg = $('#dlg');
    dlg.innerHTML = `<h2>Gehälter</h2>
      ${list(D.salaries.map(s => `<div>${esc(uname(s.user_id))}</div><div>${js(s.amount)}
        ${btn('Löschen','del','salaries',s.id,'d')}</div>`))}
      <div class="acts"><button class="p" id="newSal">Gehalt festlegen</button>
        <button type="button" data-close>Schließen</button></div>`;
    dlg.showModal();
    dlg.querySelector('[data-close]').onclick = () => dlg.close();
    dlg.querySelector('#newSal').onclick = () => openForm('Gehalt festlegen',
      FIELDS.salaries(), {}, async d => {
        await saveRow('salaries', null, d, 'Gehalt gespeichert.');
        ACTIONS.salaries();
      });
  }
};

ACTIONS.addBooking = ACTIONS.addBooking;
ACTIONS.fix = ACTIONS.fix;

/* ---------- START ---------- */

document.addEventListener('DOMContentLoaded', () => {
  init().catch(e => {
    $('#app').innerHTML = `<div class="login"><div class="card">
      <h1>Da ist etwas schiefgelaufen</h1><p class="err">${esc(e.message)}</p></div></div>`;
  });
});
app: async (id) => openForm('Bewerbung bearbeiten', [
    ['status','Status','select',['offen','in Prüfung','angenommen','abgelehnt'],1],
    ['answer','Antwort an die Person','area']
  ], D.applications.find(a => String(a.id) === String(id)), async d => {
    await run(db.from('applications').update(d).eq('id', id));
    await loadAll(); renderPage(); toast('Bewerbung aktualisiert.');
  }),

  applyCare: async (offerId) => {
    const o = D.care_offers.find(x => x.id === offerId);
    openForm(`Pflegebeteiligung: ${hname(o.horse_id)}`, [
      ['care_type','Art der Pflege','select',CARE,1],
      ['message','Nachricht','area',0,1]
    ], {}, async d => {
      await run(db.from('care_requests').insert({...d, offer_id:offerId, user_id:me.id, status:'offen'}));
      await loadAll(); renderPage(); toast('Anfrage abgeschickt.');
    }, `<p class="muted">Selbstversorgung ${js(o.price_self)} · Halbe Pflege ${js(o.price_half)}
      · Volle Pflege ${js(o.price_full)} pro Monat</p>`);
  },

  care: async (id, ok) => openForm('Anfrage entscheiden', [
    ['answer','Antwort an die Person','area']
  ], {}, async d => {
    await rpc('decide_care', {p_id:id, p_ok: ok === 'ja', p_answer: d.answer});
    await loadAll(); renderPage();
    toast(ok === 'ja' ? 'Angenommen.' : 'Abgelehnt.');
  }),

  inquiry: async (horseId) => openForm('Kaufanfrage', [
    ['message','Nachricht','area',0,1]
  ], {}, async d => {
    await run(db.from('inquiries').insert({message:d.message, horse_id:horseId,
      user_id:me.id, status:'offen'}));
    await loadAll(); renderPage(); toast('Anfrage an den Besitzer geschickt.');
  }),

  answer: async (id) => openForm('Anfrage beantworten', [
    ['status','Status','select',['beantwortet','abgelehnt'],1],
    ['answer','Antwort','area',0,1]
  ], {}, async d => {
    await rpc('answer_inquiry', {p_id:id, p_status:d.status, p_answer:d.answer});
    await loadAll(); renderPage(); toast('Antwort gespeichert.');
  }),

  sell: async (horseId) => openForm(`Verkauf: ${hname(horseId)}`, [
    ['buyer','Käufer','select', users().filter(([id]) => id !== horse(horseId).owner_id), 1],
    ['price','Verkaufspreis (JS)','number',0,1]
  ], {price: horse(horseId).sale_price}, async d => {
    await rpc('sell_horse', {p_horse:horseId, p_buyer:d.buyer, p_price:Number(d.price)});
    await loadAll(); renderPage(); toast('Verkauf dokumentiert, Besitzer gewechselt.');
  }),

  task: async (id, status) => {
    await rpc('set_task_status', {p_id:id, p_status:status});
    await loadAll(); renderPage(); toast('Aufgabe aktualisiert.');
  },

  comment: async (id) => openForm('Kommentar', [
    ['body','Kommentar','area',0,1]
  ], {}, async d => {
    await run(db.from('task_comments').insert({body:d.body, task_id:id, user_id:me.id}));
    await loadAll(); renderPage(); toast('Kommentar gespeichert.');
  }),

  absence: async (id, ok) => {
    await run(db.from('absences').update({status: ok === 'ja' ? 'angenommen' : 'abgelehnt'})
      .eq('id', id));
    await loadAll(); renderPage();
    toast(ok === 'ja' ? 'Genehmigt.' : 'Abgelehnt.');
  },

  user: async (id) => {
    const u = D.profiles.find(p => String(p.id) === String(id));
    openForm(`Rolle von ${u.discord_name}`, [
      ['role','Rolle','select', Object.entries(ROLES).map(([k,v]) => [k,v]), 1]
    ], u, async d => {
      await run(db.from('profiles').update({role:d.role}).eq('id', id));
      await loadAll(); renderPage(); toast('Rolle geändert.');
    }, `<div class="acts" style="margin-bottom:1rem">${Object.entries(RIGHTS).map(([k,v]) =>
        btn(u.rights.includes(k) ? '✓ ' + v : '+ ' + v, 'right', id, k,
          u.rights.includes(k) ? 'p' : '')).join('')}</div>
       <p class="muted">Die Gestütsleitung und die stellvertretende Leitung haben immer alle Rechte.</p>`);
  },

  right: async (id, key) => {
    const u = D.profiles.find(p => String(p.id) === String(id));
    const list = u.rights.includes(key)
      ? u.rights.filter(r => r !== key) : [...u.rights, key];
    await run(db.from('profiles').update({rights:list}).eq('id', id));
    await loadAll(); ACTIONS.user(id); toast('Rechte angepasst.');
  },

  addBooking: async (acc) => {
    openForm('Buchung erfassen', [
      ['account','Konto','select',[['','Gestütskonto'], ...users()],1],
      ['amount','Betrag (JS)','number',0,1],
      ['kind','Art','select',[['ein','Einnahme'],['aus','Ausgabe']],1],
      ['category','Kategorie','select',CATS,1],
      ['description','Beschreibung','text',0,1],
      ['date','Datum','date'],
      ['mirror','Spiegelbuchung auf dem Gestütskonto','check']
    ], {account: acc, date: iso(new Date()), kind:'ein', category:'Sonstiges'}, async d => {
      await rpc('book', {p_account: d.account || null, p_amount: Number(d.amount),
        p_kind: d.kind, p_category: d.category, p_description: d.description,
        p_date: d.date, p_mirror: !!d.mirror});
      await loadAll(); renderPage(); toast('Buchung gespeichert.');
    });
  },

  fix: async (acc) => {
    const target = D.bookings.filter(b => (b.account || '') === acc)
      .reduce((s,b) => s + (b.kind === 'ein' ? Number(b.amount) : -Number(b.amount)), 0);
    openForm('Kontostand korrigieren', [
      ['target','Neuer Kontostand (JS)','number',0,1],
      ['reason','Grund','text',0,1]
    ], {target}, async d => {
      await rpc('correct_balance', {p_account: acc || null,
        p_target: Number(d.target), p_reason: d.reason});
      await loadAll(); renderPage(); toast('Kontostand korrigiert.');
    }, `<p class="muted">Aktuell: ${js(target)}. Die Differenz wird als Korrekturbuchung
        eingetragen und bleibt im Protokoll sichtbar.</p>`);
  },

  storno: async (id) => {
    await rpc('storno', {p_id: Number(id)});
    await loadAll(); renderPage(); toast('Storno gebucht.');
  },

  runMonth: async () => {
    const m = new Date();
    openForm('Monatsabrechnung', [['month','Monat (JJJJ-MM)','text',0,1]],
      {month: `${m.getFullYear()}-${String(m.getMonth()+1).padStart(2,'0')}`},
      async d => {
        await rpc('run_month', {p_month: d.month});
        await loadAll(); renderPage();
        toast('Abgerechnet: Boxenmiete, Pflege und Gehälter.');
      }, `<p class="muted">Es werden Boxenmiete und Pflegebeteiligungen abgebucht
        und Gehälter gutgeschrieben. Jeder Monat nur einmal möglich.</p>`);
  },

  salaries: async () => {
    const dlg = $('#dlg');
    dlg.innerHTML = `<h2>Gehälter</h2>
      ${list(D.salaries.map(s => `<div>${esc(uname(s.user_id))}</div><div>${js(s.amount)}
        ${btn('Löschen','del','salaries',s.id,'d')}</div>`))}
      <div class="acts"><button class="p" id="newSal">Gehalt festlegen</button>
        <button type="button" data-close>Schließen</button></div>`;
    dlg.showModal();
    dlg.querySelector('[data-close]').onclick = () => dlg.close();
    dlg.querySelector('#newSal').onclick = () => openForm('Gehalt festlegen',
      FIELDS.salaries(), {}, async d => {
        await saveRow('salaries', null, d, 'Gehalt gespeichert.');
        ACTIONS.salaries();
      });
  }
};

/* ---------- START ---------- */

document.addEventListener('DOMContentLoaded', () => {
  init().catch(e => {
    $('#app').innerHTML = `<div class="login"><div class="card">
      <h1>Da ist etwas schiefgelaufen</h1><p class="err">${esc(e.message)}</p></div></div>`;
  });
});
