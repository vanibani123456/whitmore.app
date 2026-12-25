JRL='https://hvynhmfawdrtyyfafavv.supabase.co'
const SUPABASE_KEY='sb_publishable_BPMeXjsM8hBvoN9OL9kvsQ_HLbxzadx'
const SUPABASE_URL = 'https://DEIN-PROJEKT.supabase.co';
const SUPABASE_KEY = 'sb_publishable_DEIN-SCHLUESSEL';

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const js = n => Number(n || 0).toLocaleString('de-DE') + ' JS';
const day = d => d ? new Date(d.length === 10 ? d + 'T12:00' : d).toLocaleDateString('de-DE') : '–';
const time = d => d ? new Date(d).toLocaleString('de-DE', {dateStyle:'short', timeStyle:'short'}) : '–';
const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const localInput = d => { const x = new Date(d); return iso(x) + 'T' + x.toTimeString().slice(0,5); };

const ROLES = {leitung:'Gestütsleitung', stellvertretung:'Stellv. Gestütsleitung',
  mitarbeiter:'Mitarbeiter', reitlehrer:'Reitlehrer', einsteller:'Einsteller',
  reitschueler:'Reitschüler', gast:'Gast (nicht freigeschaltet)'};
const RIGHTS = {pferde:'Pferde', finanzen:'Finanzen', reitstunden:'Reitstunden', boxen:'Boxen',
  pflege:'Pflege', aufgaben:'Aufgaben', termine:'Termine', news:'News',
  bewerbungen:'Bewerbungen', dokumente:'Dokumente'};
const DISC = ['Dressur','Springen','Gelände','Vielseitigkeit','Western','Rennen','Freizeit'];
const CATS = ['Gehalt','Reitstunde','Boxenmiete','Pflegebeteiligung','Pferdekauf','Pferdeverkauf','Sonstiges'];
const CARE = ['Selbstversorgung','Halbe Pflege','Volle Pflege'];
const NAV = [['dashboard','🏠','Dashboard'],['news','📰','Neuigkeiten'],['kalender','📅','Kalender'],
  ['pferde','🐎','Pferde'],['stall','🏡','Stallplätze'],['pflege','🤎','Pflegebeteiligung'],
  ['markt','🏷️','Pferdemarkt'],['reitstunden','🏇','Reitstunden'],['aufgaben','✅','Aufgaben'],
  ['jobs','💼','Jobs'],['abwesenheit','🌴','Abwesenheit'],['dokumente','📄','Dokumente'],
  ['finanzen','💰','Finanzen'],['profil','👤','Mein Profil'],['admin','⚙️','Verwaltung']];

let db, me, D = {}, F = {}, renderNo = 0, month = new Date();
month.setDate(1);

const boss = () => ['leitung','stellvertretung'].includes(me.role);
const can = r => boss() || (me.role !== 'gast' && me.rights.includes(r));
const staff = () => boss() || ['mitarbeiter','reitlehrer'].includes(me.role);
const user = id => (D.profiles || []).find(u => u.id === id);
const uname = id => { const u = user(id); return u ? u.rp_name || u.discord_name : '–'; };
const horse = id => (D.horses || []).find(h => h.id === id);
const hname = id => horse(id)?.name || '–';
const find = (t, id) => D[t].find(x => String(x.id) === String(id));
const users = () => D.profiles.filter(u => u.role !== 'gast').map(u => [u.id, uname(u.id)]);
const trainers = () => D.profiles.filter(u => ['reitlehrer','leitung','stellvertretung'].includes(u.role))
  .map(u => [u.id, uname(u.id)]);
const horses = () => D.horses.map(h => [h.id, h.name]);

// Formularfelder: [Name, Beschriftung, Typ, Auswahl, Pflicht]
const FIELDS = {
  horses: () => [['name','Pferdename','text',0,1],['stable_name','Stallname'],['passname','Passname'],
    ...(can('pferde') ? [['owner_id','Besitzer','select',users(),1]] : []),
    ['age','Alter','number'],['birth_date','Geburtstag','date'],
    ['sex','Geschlecht','select',['Stute','Hengst','Wallach']],['breed','Rasse'],['color','Fellfarbe'],
    ['character','Charakter','area'],['description','Beschreibung','area'],
    ['training_level','Ausbildungsstand'],['disciplines','Disziplinen (mit Komma trennen)'],
    ['current_class','Aktuelle Klasse'],['purchase_date','Kaufdatum','date'],
    ['purchase_price','Kaufpreis (JS)','number'],['health','Gesundheitszustand im RP'],
    ['specials','Besonderheiten','area'],['image_url','Pferdebild','image'],
    ['is_school','Schulpferd','check'],['for_sale','Steht zum Verkauf','check'],
    ['sale_price','Verkaufspreis (JS)','number']],
  boxes: () => [['number','Boxennummer','text',0,1],
    ['type','Haltungsform','select',['Box','Offenstall','Paddockbox','Weidehaltung'],1],
    ['horse_id','Pferd (leer = freigeben)','select',horses()],['price','Monatspreis (JS)','number',0,1],
    ['status','Status ohne Pferd','select',['frei','belegt','reserviert','gesperrt'],1]],
  lessons: () => [['title','Titel','text',0,1],['description','Beschreibung','area'],
    ['discipline','Disziplin','select',DISC],['trainer_id','Reitlehrer','select',trainers()],
    ['price','Preis (JS)','number',0,1],['duration','Dauer (Minuten)','number',0,1],
    ['active','Buchbar','check']],
  jobs: () => [['title','Stelle','text',0,1],['description','Beschreibung','area'],
    ['tasks','Aufgaben','area'],['requirements','Anforderungen','area'],['open','Stelle offen','check']],
  events: () => [['title','Titel','text',0,1],['type','Art','select',
    ['Turnier','Trainingstag','Veranstaltung','Mitarbeiterbesprechung','Wichtiger Termin'],1],
    ['starts_at','Beginn','datetime-local',0,1],['place','Ort'],['description','Beschreibung','area']],
  news: () => [['title','Titel','text',0,1],['category','Kategorie','select',
    ['Gestütsnachricht','Neues Pferd','Mitarbeiterinformation','Veranstaltung','Umbau','Ankündigung'],1],
    ['body','Text','area',0,1],['image_url','Bild','image']],
  care_offers: () => [['horse_id','Pferd','select',horses(),1],['description','Beschreibung','area'],
    ['price_self','Preis Selbstversorgung','number',0,1],['price_half','Preis halbe Pflege','number',0,1],
    ['price_full','Preis volle Pflege','number',0,1],['caregiver_id','Pflegeperson','select',users()],
    ['care_type','Pflegeart','select',CARE],['monthly_cost','Aktuelle Monatskosten','number',0,1]],
  tasks: () => [['title','Aufgabe','text',0,1],['description','Beschreibung','area'],
    ['assignee_id','Zuständig','select',D.profiles.filter(u =>
      ['leitung','stellvertretung','mitarbeiter','reitlehrer'].includes(u.role)).map(u => [u.id,uname(u.id)])],
    ['priority','Priorität','select',['Normal','Niedrig','Hoch','Dringend'],1],['due','Frist','date'],
    ['status','Status','select',['offen','in Arbeit','erledigt'],1]],
  documents: () => [['title','Titel','text',0,1],['category','Art','select',
    ['Internes Dokument','Einstellervertrag','Hofordnung','Ausbildungsnachweis'],1],
    ['user_id','Nur für diese Person (leer = alle)','select',users()],['body','Inhalt','area',0,1]],
  salaries: () => [['user_id','Person','select',users(),1],['amount','Monatsgehalt (JS)','number',0,1]],
  absences: () => [['from_date','Von','date',0,1],['to_date','Bis','date',0,1],['reason','Grund','area']],
  horse_records: () => [['kind','Art','select',['Tagebuch','Tierarzt','Hufschmied','Futter',
    'Ausrüstung','Turnierergebnis','Ausbildungsnachweis'],1],['title','Titel','text',0,1],
    ['date','Datum','date',0,1],['body','Details','area']]
};
const DEFAULTS = {boxes:{price:0}, lessons:{price:0,duration:45,active:true}, jobs:{open:true},
  care_offers:{price_self:0,price_half:0,price_full:0,monthly_cost:0}};

async function run(q) {
  const {data, error} = await q;
  if (error) {
    const m = error.message || '';
    if (m.includes('row-level security')) throw Error('Dafür fehlt dir die Berechtigung.');
    if (error.code === '23505') throw Error('Dieser Eintrag existiert bereits.');
    if (error.code === '23503') throw Error('Der Eintrag wird noch an anderer Stelle verwendet.');
    throw Error(m || 'Verbindung fehlgeschlagen.');
  }
  return data;
}
const get = async (t, order = 'id', asc = true, limit = 1000) =>
  D[t] = await run(db.from(t).select('*').order(order, {ascending:asc}).limit(limit));
const rpc = (name, args) => run(db.rpc(name, args));

let toastTimer;
function toast(t) {
  $('#toast').textContent = t; $('#toast').classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').classList.remove('on'), 4000);
}

const btn = (label, a, x = '', y = '', cls = '') =>
  `<button type="button" class="${cls}" data-a="${a}" data-x="${esc(x)}" data-y="${esc(y)}">${label}</button>`;
const edit = (t, id) => btn('Bearbeiten','edit',t,id) + btn('Löschen','del',t,id,'d');
const chip = s => `<span class="chip ${['angenommen','abgeschlossen','erledigt','frei'].includes(s) ? 'g' :
  ['abgelehnt','Dringend','gesperrt','storniert'].includes(s) ? 'r' : ''}">${esc(s)}</span>`;
const head = (t, actions = '') => `<div class="head"><h1>${t}</h1><div class="acts">${actions}</div></div>`;
const card = (html, img) => `<article class="card">${img === undefined ? '' : img ?
  `<img class="pic" src="${esc(img)}" alt="" loading="lazy">` : '<div class="noimg">🐎</div>'}${html}</article>`;
const grid = a => a.length ? `<div class="grid">${a.join('')}</div>` : '<p class="muted">Noch keine Einträge.</p>';
const list = a => card(a.length ? a.map(x => `<div class="row">${x}</div>`).join('') :
  '<p class="muted">Noch keine Einträge.</p>');

async function upload(file) {
  const bmp = await createImageBitmap(file);
  const f = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * f); c.height = Math.round(bmp.height * f);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .84));
  const path = `${me.id}/${crypto.randomUUID()}.jpg`;
  await run(db.storage.from('bilder').upload(path, blob, {contentType:'image/jpeg'}));
  return db.storage.from('bilder').getPublicUrl(path).data.publicUrl;
}

function openForm(title, fields, v = {}, save, pre = '') {
  const dlg = $('#dlg');
  const inputs = fields.map(([k, label, type = 'text', opts, req]) => {
    const r = req ? 'required' : '', val = v[k];
    if (type === 'check') return `<label class="c"><input type="checkbox" name="${k}" ${val ? 'checked' : ''}>${label}</label>`;
    let el;
    if (type === 'area') el = `<textarea name="${k}" ${r}>${esc(val)}</textarea>`;
    else if (type === 'select') el = `<select name="${k}" ${r}><option value="">– bitte wählen –</option>${
      opts.map(o => { const [ov, ol] = Array.isArray(o) ? o : [o, o];
        return `<option value="${esc(ov)}" ${String(val) === String(ov) ? 'selected' : ''}>${esc(ol)}</option>`; })
      .join('')}</select>`;
    else if (type === 'image') el = `<input type="file" name="${k}" accept="image/*">${
      val ? `<img class="pic" src="${esc(val)}" alt="" style="height:120px;margin:.6rem 0 0">` : ''}`;
    else el = `<input type="${type}" name="${k}" value="${esc(val)}" ${r}
      ${type === 'number' ? 'step="0.01" min="0"' : ''}>`;
    return `<label>${label}${el}</label>`;
  }).join('');
  dlg.innerHTML = `<h2>${esc(title)}</h2>${pre}<form id="frm">${inputs}
    <p class="err" id="frmErr"></p>
    <div class="acts"><button type="submit" class="p">Speichern</button>
    <button type="button" data-close>Abbrechen</button></div></form>`;
  dlg.showModal();
  dlg.querySelector('[data-close]').onclick = () => dlg.close();
  dlg.querySelector('#frm').onsubmit = async e => {
    e.preventDefault();
    const err = dlg.querySelector('#frmErr');
    err.textContent = '';
    const btnSave = e.target.querySelector('[type=submit]');
    btnSave.disabled = true;
    try {
      const data = {};
      for (const f of fields) {
        const input = e.target.elements[f[0]];
        if (!input) continue;
        if (f[2] === 'check') data[f[0]] = input.checked;
        else if (f[2] === 'image') {
          const file = input.files[0];
          if (file) data[f[0]] = await upload(file);
          else if (v[f[0]]) data[f[0]] = v[f[0]];
        } else if (f[2] === 'number') {
          data[f[0]] = input.value === '' ? null : Number(input.value);
        } else if (f[2] === 'datetime-local') {
          data[f[0]] = input.value ? new Date(input.value).toISOString() : null;
        } else data[f[0]] = input.value.trim() === '' ? null : input.value.trim();
      }
      await save(data);
      dlg.close();
    } catch (ex) { err.textContent = ex.message; btnSave.disabled = false; }
  };
  dlg.oncancel = () => {};
}

function confirmDelete(table, id) {
  const dlg = $('#dlg');
  dlg.innerHTML = `<h2>Wirklich löschen?</h2><p>Dieser Eintrag wird dauerhaft entfernt.</p>
    <div class="acts"><button class="d" id="yes">Ja, löschen</button>
    <button data-close>Abbrechen</button></div>`;
  dlg.showModal();
  dlg.querySelector('[data-close]').onclick = () => dlg.close();
  dlg.querySelector('#yes').onclick = async () => {
    try { await run(db.from(table).delete().eq('id', id)); dlg.close(); await refresh(table);
      toast('Gelöscht.'); } catch (e) { toast(e.message); }
  };
}

async function saveRow(table, id, data, msg = 'Gespeichert.') {
  const withDefaults = {...(DEFAULTS[table] || {}), ...data};
  if (id) await run(db.from(table).update(withDefaults).eq('id', id));
  else await run(db.from(table).insert(withDefaults));
  await refresh(table);
  toast(msg);
}

async function refresh(table) {
  const order = {bookings:'created_at', notifications:'created_at', activity_log:'created_at',
    news:'created_at', applications:'created_at', care_requests:'created_at',
    inquiries:'created_at', lesson_requests:'created_at', events:'starts_at',
    billing_runs:'month', horse_transfers:'created_at', horse_records:'date',
    task_comments:'created_at', documents:'created_at'}[table] || (table === 'profiles' ? 'member_no' : 'id');
  await get(table, order, order !== 'member_no');
  if (['horses','boxes','hor
 await get(table, order, order !== 'member_no');

  if (['horses','boxes','hor' /* deine abgebrochene Zeile oben lösche */]) {}
  if (table === 'profiles') D.profiles = D.profiles || [];
  renderNo++;
}

/* ---------- ANMELDUNG ---------- */

async function login() {
  await db.auth.signInWithOAuth({
    provider: 'discord',
    options: {redirectTo: location.href.split('#')[0]}
  });
}

function loginScreen(msg) {
  $('#app').innerHTML = `<div class="login"><div class="card">
    <h1>Whitmore Estate Stables</h1>
    <p class="muted">Digitales Gestütsmanagement</p>
    ${msg ? `<p class="err">${esc(msg)}</p>` : ''}
    <div class="acts" style="justify-content:center">
      <button class="p" id="go">Mit Discord anmelden</button>
    </div></div></div>`;
  $('#go').onclick = login;
}

/* ---------- GERÜST ---------- */

let page = 'dashboard';

function shell() {
  const menu = NAV.filter(([k]) => {
    if (k === 'admin') return boss();
    return true;
  }).map(([k, i, t]) => `<a href="#${k}" data-p="${k}" class="${page === k ? 'on' : ''}">
    <span>${i}</span>${t}</a>`).join('');
  const bottom = NAV.filter(([k]) => ['dashboard','pferde','reitstunden','kalender','profil'].includes(k))
    .map(([k, i, t]) => `<a href="#${k}" data-p="${k}" class="${page === k ? 'on' : ''}">
      <span>${i}</span>${t}</a>`).join('');

  $('#app').innerHTML = `
    <aside class="side" id="side">
      <div class="brand">Whitmore Estate<small>STABLES</small></div>
      <nav>${menu}</nav>
      <div style="margin-top:1rem;border-top:1px solid #ffffff22;padding-top:.8rem">
        <a href="#" id="logout">🚪 Abmelden</a>
      </div>
    </aside>
    <main class="main"><div id="view"></div></main>
    <nav class="bottom">${bottom}</nav>`;

  document.querySelectorAll('[data-p]').forEach(a => a.onclick = () => {
    page = a.dataset.p;
    location.hash = page;
    renderPage();
  });
  $('#logout').onclick = async () => { await db.auth.signOut(); location.reload(); };
}

/* ---------- HILFEN FÜR LISTEN ---------- */

function search(list, keys, val) {
  if (!val) return list;
  const v = val.toLowerCase();
  return list.filter(x => keys.some(k => String(x[k] ?? '').toLowerCase().includes(v)));
}

function pick(list, x) {
  return list.length ? `<select data-pick="${x}" class="pick">${
    list.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('')}</select>` : '';
}

/* ---------- SEITEN ---------- */

async function renderPage() {
  const v = $('#view');
  v.innerHTML = '<p class="muted">Lädt …</p>';
  try {
    const r = PAGES[page] || PAGES.dashboard;
    v.innerHTML = await r();
    wire(page);
  } catch (e) {
    v.innerHTML = `<div class="card"><h2>Fehler</h2><p class="err">${esc(e.message)}</p></div>`;
  }
  document.querySelectorAll('[data-p]').forEach(a =>
    a.classList.toggle('on', a.dataset.p === page));
  window.scrollTo(0, 0);
}

const PAGES = {};

const actions = () => boss() || staff() ? '' : '';

/* Dashboard */

PAGES.dashboard = async () => {
  const own = D.horses.filter(h => h.owner_id === me.id);
  const myBoxes = D.boxes.filter(b => own.some(h => h.id === b.horse_id));
  const lesson = D.lesson_requests.filter(r => r.user_id === me.id && r.status === 'angenommen');
  const tasks = D.tasks.filter(t => t.assignee_id === me.id && t.status !== 'erledigt');
  const news = D.news.slice(0, 3);
  const notes = D.notifications.filter(n => !n.read).slice(0, 5);
  const sum = D.bookings.filter(b => b.account === me.id)
    .reduce((s, b) => s + (b.kind === 'ein' ? Number(b.amount) : -Number(b.amount)), 0);

  const stats = boss() ? `<div class="grid">
    ${card(`<h3>${js(sum)}</h3><p class="muted">Mein Kontostand</p>`)}
    ${card(`<h3>${D.horses.length}</h3><p class="muted">Pferde im Gestüt</p>`)}
    ${card(`<h3>${D.boxes.filter(b => !b.horse_id).length}</h3><p class="muted">Freie Plätze</p>`)}
    ${card(`<h3>${D.applications.filter(a => a.status === 'offen').length}</h3><p class="muted">Offene Bewerbungen</p>`)}
    ${card(`<h3>${D.tasks.filter(t => t.status !== 'erledigt').length}</h3><p class="muted">Offene Aufgaben</p>`)}
    ${card(`<h3>${D.profiles.filter(u => u.role !== 'gast').length}</h3><p class="muted">Mitglieder</p>`)}
  </div>` : '';

  return `
    ${head('Mein Dashboard')}
    <div class="hero">
      ${me.avatar_url ? `<img class="avatar" src="${esc(me.avatar_url)}" alt="">` : ''}
      <div>
        <h1>Willkommen, ${esc(me.rp_name || me.discord_name)}</h1>
        <p>${esc(ROLES[me.role] || me.role)}</p>
      </div>
    </div>
    ${notes.length ? `<h2>Benachrichtigungen</h2>${list(notes.map(n =>
      `<div><div>${esc(n.body)}</div><div class="muted">${time(n.created_at)}</div></div>
       <div>${btn('Gelesen','read',n.id)}</div>`))}` : ''}
    ${stats}
    <h2>Meine Pferde</h2>
    ${grid(own.map(h => card(
      `<h3>${esc(h.name)}</h3><p class="muted">${esc(h.breed || '–')}</p>
       <p>${esc(h.training_level || '')}</p>
       ${h.for_sale ? chip('Zum Verkauf') : ''}
       <div class="acts">${btn('Profil öffnen','horse',h.id)}</div>`, h.image_url)))}
    <h2>Meine Boxen</h2>
    ${list(myBoxes.map(b => `<div><b>${esc(b.number)}</b> · ${esc(b.type)}</div>
      <div>${js(b.price)} / Monat</div>`))}
    <h2>Anstehende Reitstunden</h2>
    ${list(lesson.map(r => `<div>${esc((D.lessons.find(l => l.id === r.lesson_id) || {}).title || '')}</div>
      <div>${time(r.wish_at)}</div>`))}
    <h2>Meine offenen Aufgaben</h2>
    ${list(tasks.map(t => `<div>${esc(t.title)} ${chip(t.priority)}</div>
      <div class="muted">${t.due ? 'bis ' + day(t.due) : ''}</div>`))}
    <h2>Neuigkeiten</h2>
    ${grid(news.map(n => card(`<h3>${esc(n.title)}</h3>
      <p class="muted">${esc(n.category)} · ${day(n.created_at)}</p>
      <div class="pre">${esc((n.body || '').slice(0, 200))}</div>`, n.image_url)))}`;
};

/* Neuigkeiten */

PAGES.news = async () => `
  ${head('Neuigkeiten', can('news') ? btn('Beitrag schreiben','add','news','','p') : '')}
  ${grid(D.news.map(n => card(`<h3>${esc(n.title)}</h3>
    <p class="muted">${esc(n.category)} · ${day(n.created_at)} · ${esc(uname(n.created_by))}</p>
    <div class="pre">${esc(n.body)}</div>
    ${can('news') ? `<div class="acts">${edit('news', n.id)}</div>` : ''}`, n.image_url)))}`;

/* Kalender */

PAGES.kalender = async () => {
  const first = new Date(month), start = new Date(first);
  start.setDate(1 - ((first.getDay() + 6) % 7));
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = new Date(start); d.setDate(start.getDate() + i);
    const key = iso(d);
    const evs = D.events.filter(e => iso(new Date(e.starts_at)) === key);
    const lessons = D.lesson_requests.filter(r => r.status === 'angenommen' && iso(new Date(r.wish_at)) === key);
    const bd = D.horses.filter(h => h.birth_date &&
      h.birth_date.slice(5) === key.slice(5));
    cells += `<div class="day ${key === iso(new Date()) ? 'today' : ''}">
      <b>${d.getDate()}</b>
      ${evs.map(e => `<div class="ev" title="${esc(e.title)}">${esc(e.title)}</div>`).join('')}
      ${lessons.map(r => `<div class="ev" title="Reitstunde">🏇 Reitstunde</div>`).join('')}
      ${bd.map(h => `<div class="ev" title="Geburtstag">🎂 ${esc(h.name)}</div>`).join('')}
    </div>`;
  }
  return `${head('Kalender', can('termine') ? btn('Termin anlegen','add','events','','p') : '')}
    <div class="acts" style="margin-bottom:1rem">
      ${btn('◀','cal',-1)} <b style="align-self:center">${month.toLocaleDateString('de-DE',{month:'long',year:'numeric'})}</b> ${btn('▶','cal',1)}
    </div>
    <div class="cal">${cells}</div>`;
};

/* Pferde */

PAGES.pferde = async () => {
  let l = D.horses.slice();
  const f = F.pferde || {};
  if (f.q) l = search(l, ['name','breed','passname','stable_name'], f.q);
  if (f.owner) l = l.filter(h => h.owner_id === f.owner);
  if (f.breed) l = l.filter(h => h.breed === f.breed);
  if (f.disc) l = l.filter(h => (h.disciplines || '').toLowerCase().includes(f.disc.toLowerCase()));
  const breeds = [...new Set(D.horses.map(h => h.breed).filter(Boolean))];
  return `${head('Pferde', (staff() ? btn('Alle Rassen filtern','noop') : '') + btn('Pferd eintragen','add','horses','','p'))}
    <div class="filters">
      <input placeholder="Suchen …" data-f="q" value="${esc(f.q || '')}">
      <select data-f="owner"><option value="">Alle Besitzer</option>${
        users().map(([v,x]) => `<option value="${esc(v)}" ${f.owner === v ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
      <select data-f="breed"><option value="">Alle Rassen</option>${
        breeds.map(b => `<option value="${esc(b)}" ${f.breed === b ? 'selected' : ''}>${esc(b)}</option>`).join('')}</select>
      <select data-f="disc"><option value="">Alle Disziplinen</option>${
        DISC.map(d => `<option value="${esc(d)}" ${f.disc === d ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select>
    </div>
    ${grid(l.map(h => card(`
      <h3>${esc(h.name)}</h3>
      <p class="muted">${esc(h.breed || '–')} · ${esc(h.color || '–')} · ${esc(uname(h.owner_id))}</p>
      ${h.is_school ? chip('Schulpferd') : ''}${h.for_sale ? chip('Zum Verkauf') : ''}
      <p class="muted">Box: ${esc(D.boxes.find(b => b.horse_id === h.id)?.number || 'keine')}</p>
      <div class="acts">
        ${btn('Profil','horse',h.id)}
        ${(can('pferde') || h.owner_id === me.id) ? edit('horses', h.id) : ''}
        ${h.for_sale && h.owner_id !== me.id ? btn('Anfrage senden','inquiry',h.id,'','p') : ''}
      </div>`, h.image_url)))}
    <h2>Verkaufshistorie</h2>
    ${list(D.horse_transfers.map(t => `<div><b>${esc(t.horse_name)}</b> von ${esc(uname(t.from_id))} an ${esc(uname(t.to_id))}</div>
      <div>${t.price ? js(t.price) : ''} · ${day(t.created_at)}</div>`))}`;
};

/* Pferdeprofil mit Tagebuch */

async function horseProfile(id) {
  const h = horse(id); if (!h) return;
  await get('horse_records');
  const recs = D.horse_records.filter(r => r.horse_id === id);
  const box = D.boxes.find(b => b.horse_id === h.id);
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
  openForm(`Pferd: ${h.name}`, [], {}, async () => {}, '');
  $('#dlg').innerHTML = `<h2>${esc(h.name)}</h2>
    ${h.image_url ? `<img class="pic" src="${esc(h.image_url)}" alt="">` : ''}
    <div>${rows.filter(r => r[1]).map(r =>
      `<div class="row"><b>${esc(r[0])}</b><span>${esc(r[1])}</span></div>`).join('')}</div>
    ${h.description ? `<h3>Beschreibung</h3><div class="pre">${esc(h.description)}</div>` : ''}
    <h3>Tagebuch & Behandlungen</h3>
    ${recs.length ? recs.map(r => `<div class="row"><div><b>${esc(r.title)}</b>
      <div class="muted">${esc(r.kind)} · ${day(r.date)}</div></div>
      <div>${own ? btn('Löschen','del','horse_records',r.id,'d') : ''}</div></div>`).join('')
      : '<p class="muted">Noch keine Einträge.</p>'}
    ${own ? `<div class="acts">${btn('Eintrag hinzufügen','add','horse_records','','p')}</div>` : ''}
    <div class="acts"><button type="button" data-close>Schließen</button></div>`;
  $('#dlg').querySelector('[data-close]').onclick = () => $('#dlg').close();
}

/* Stallplätze */

PAGES.stall = async () => {
  const groups = ['Box','Offenstall','Paddockbox','Weidehaltung'];
  return `${head('Stallplätze', can('boxen') ? btn('Platz anlegen','add','boxes','','p') : '')}
    ${groups.map(g => {
      const bs = D.boxes.filter(b => b.type === g);
      if (!bs.length) return '';
      return `<h2>${g}</h2>${grid(bs.map(b => card(`
        <h3>${esc(b.number)}</h3>
        <p>${b.horse_id ? `🐎 ${esc(hname(b.horse_id))}` : '<span class="muted">frei</span>'}</p>
        <p class="muted">${b.horse_id ? esc(uname(horse(b.horse_id).owner_id)) : ''}</p>
        <p>${js(b.price)} / Monat ${chip(b.status)}</p>
        ${can('boxen') ? `<div class="acts">${edit('boxes', b.id)}</div>` : ''}`)))}`;
    }).join('')}`;
};

/* Pflegebeteiligung */

PAGES.pflege = async () => {
  await get('care_requests');
  const mine = D.care_requests.filter(r => r.user_id === me.id);
  const open = D.care_requests.filter(r => r.status === 'offen');
  return `${head('Pflegebeteiligungen', can('pflege') ? btn('Angebot anlegen','add','care_offers','','p') : '')}
    ${can('pflege') && open.length ? `<h2>Offene Anfragen</h2>${list(open.map(r => {
      const o = D.care_offers.find(x => x.id === r.offer_id);
      return `<div><b>${esc(uname(r.user_id))}</b> für ${esc(hname(o?.horse_id))} · ${esc(r.care_type)}
        <div class="muted pre">${esc(r.message)}</div></div>
        <div class="acts">${btn('Annehmen','care',r.id,'ja','p')}${btn('Ablehnen','care',r.id,'nein','d')}</div>`;
    }))}` : ''}
    <h2>Angebote</h2>
    ${grid(D.care_offers.map(o => card(`
      <h3>${esc(hname(o.horse_id))}</h3>
      <p>${o.caregiver_id ? `Pflegeperson: ${esc(uname(o.caregiver_id))} (${esc(o.care_type || '')})` : '<span class="muted">noch frei</span>'}</p>
      <p class="muted">Selbst ${js(o.price_self)} · Halb ${js(o.price_half)} · Voll ${js(o.price_full)}</p>
      ${o.monthly_cost ? `<p>Aktuell: <b>${js(o.monthly_cost)}</b> / Monat</p>` : ''}
      ${o.description ? `<p class="muted pre">${esc(o.description)}</p>` : ''}
      <div class="acts">
        ${!o.caregiver_id && o.horse_owner_id !== me.id ? btn('Bewerben','applyCare',o.id,'','p') : ''}
        ${can('pflege') ? edit('care_offers', o.id) : ''}
      </div>`, horse(o.horse_id)?.image_url)))}
    ${mine.length ? `<h2>Meine Anfragen</h2>${list(mine.map(r =>
      `<div>${esc(hname((D.care_offers.find(x => x.id === r.offer_id) || {}).horse_id))} · ${esc(r.care_type)}</div>
       <div>${chip(r.status)}</div>`))}` : ''}`;
};

/* Pferdemarkt */

PAGES.markt = async () => {
  await get('inquiries');
  const forSale = D.horses.filter(h => h.for_sale);
  const mine = D.inquiries.filter(i => i.user_id === me.id);
  const open = D.inquiries.filter(i => i.status === 'offen');
  return `${head('Pferdemarkt')}
    ${grid(forSale.map(h => card(`
      <h3>${esc(h.name)}</h3>
      <p class="muted">${esc(h.breed || '–')} · ${esc(uname(h.owner_id))}</p>
      <p class="big">${js(h.sale_price)}</p>
      <p class="muted pre">${esc((h.character || '').slice(0, 160))}</p>
      <div class="acts">
        ${h.owner_id !== me.id ? btn('Anfrage senden','inquiry',h.id,'','p') : ''}
        ${can('pferde') ? btn('Verkauf dokumentieren','sell',h.id) : ''}
      </div>`, h.image_url)))}
    ${can('pferde') && open.length ? `<h2>Offene Anfragen</h2>${list(open.map(i =>
      `<div><b>${esc(uname(i.user_id))}</b> wegen ${esc(hname(i.horse_id))}
       <div class="muted pre">${esc(i.message)}</div></div>
       <div class="acts">${btn('Antworten','answer',i.id,'','p')}</div>`))}` : ''}
    <h2>Meine Anfragen</h2>
    ${list(mine.map(i => `<div>${esc(hname(i.horse_id))} <span class="muted pre">${esc(i.message)}</span>
      ${i.answer ? `<div class="muted">Antwort: ${esc(i.answer)}</div>` : ''}</div>
      <div>${chip(i.status)} ${day(i.created_at)}</div>`))}`;
};

/* Reitstunden */

PAGES.reitstunden = async () => {
  await get('lesson_requests');
  const mine = D.lesson_requests.filter(r => r.user_id === me.id);
  const open = D.lesson_requests.filter(r => r.status === 'offen');
  const done = D.lesson_requests.filter(r => r.status === 'abgeschlossen');
  const myTrain = D.lesson_requests.filter(r => r.trainer_id === me.id && r.status !== 'storniert');
  const canDecide = r => can('reitstunden') ||
    (me.role === 'reitlehrer' && (!r.trainer_id || r.trainer_id === me.id));
  const acts = r => canDecide(r) ? `<div class="acts">
      ${r.status === 'offen' ? btn('Annehmen','lesson',r.id,'angenommen','p') + btn('Ablehnen','lesson',r.id,'abgelehnt','d') : ''}
      ${r.status === 'angenommen' ? btn('Abschließen','lesson',r.id,'abgeschlossen') + btn('Stornieren','lesson',r.id,'storniert','d') : ''}
    </div>` : '';

  return `${head('Reitstunden', (can('reitstunden') ? btn('Reitstunde anlegen','add','lessons','','p') : ''))}
    <h2>Katalog</h2>
    ${grid(D.lessons.filter(l => l.active).map(l => card(`
      <h3>${esc(l.title)}</h3>
      <p class="muted">${esc(l.discipline || '')} · ${l.duration} Min · Reitlehrer: ${esc(uname(l.trainer_id))}</p>
      <p class="big">${js(l.price)}</p>
      <p class="muted pre">${esc(l.description || '')}</p>
      <div class="acts">
        ${btn('Anmelden','book',l.id,'','p')}
        ${can('reitstunden') ? edit('lessons', l.id) : ''}
      </div>`)))}
    ${can('reitstunden') ? `<h2>Nicht buchbare Stunden</h2>
      ${list(D.lessons.filter(l => !l.active).map(l =>
        `<div>${esc(l.title)}</div><div class="acts">${edit('lessons', l.id)}</div>`))}` : ''}
    ${can('reitstunden') || me.role === 'reitlehrer' ? `<h2>Offene Anmeldungen</h2>
      ${list(open.map(r => `<div><b>${esc(uname(r.user_id))}</b> · ${esc((D.lessons.find(l => l.id === r.lesson_id) || {}).title || '')}
        <div class="muted">${time(r.wish_at)} · Pferd: ${r.horse_id ? esc(hname(r.horse_id)) : '–'}</div>
        ${r.note ? `<div class="muted pre">${esc(r.note)}</div>` : ''}</div>${acts(r)}`))}
      <h2>Meine Unterrichts-Anmeldungen</h2>
      ${list(myTrain.map(r => `<div>${esc(uname(r.user_id))} · ${time(r.wish_at)}</div>
        <div>${chip(r.status)}</div>`))}` : ''}
    <h2>Meine Anmeldungen</h2>
    ${list(mine.map(r => `<div>${esc((D.lessons.find(l => l.id === r.lesson_id) || {}).title || '')}
      <span class="muted">${time(r.wish_at)}</span></div>
      <div>${chip(r.status)} ${r.price ? js(r.price) : ''} ${r.status === 'offen' ? btn('Zurückziehen','del','lesson_requests',r.id,'d') : ''}
      ${r.status === 'abgeschlossen' && !r.rating ? btn('Bewerten','rate',r.id,'','p') : ''}</div>`))}
    <h2>Vergangene Stunden & Bewertungen</h2>
    ${list(done.map(r => `<div>${esc((D.lessons.find(l => l.id === r.lesson_id) || {}).title || '')}
      <div class="muted">${esc(uname(r.user_id))} · ${time(r.wish_at)}</div></div>
      <div>${r.rating ? '★'.repeat(r.rating) : '–'} <span class="muted">${esc(r.feedback || '')}</span></div>`))}`;
};

/* Aufgaben */

PAGES.aufgaben = async () => {
  await get('task_comments');
  const l = D.tasks.slice();
  const mine = l.filter(t => t.assignee_id === me.id);
  const rest = staff() ? l : [];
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
  return `${head('Aufgaben', can('aufgaben') ? btn('Aufgabe erstellen','add','tasks','','p') : '')}
    <h2>Meine Aufgaben</h2>${list(mine.map(row))}
    ${staff() && rest.length ? `<h2>Alle Aufgaben</h2>${list(rest.map(row))}` : ''}`;
};

/* Jobs */

PAGES.jobs = async () => {
  await get('applications');
  const mine = D.applications.filter(a => a.user_id === me.id);
  const all = can('bewerbungen') ? D.applications : [];
  const row = a => `<div><b>${esc(uname(a.user_id))}</b> · ${esc((D.jobs.find(j => j.id === a.job_id) || {}).title || '')}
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
    <h2>Meine Bewerbungen</h2>${list(mine.map(a =>
      `<div>${esc((D.jobs.find(j => j.id === a.job_id) || {}).title || '')}</div>
       <div>${chip(a.status)} <span class="muted">${day(a.created_at)}</span></div>`))}`;
};

/* Abwesenheit */

PAGES.abwesenheit = async () => {
  const mine = D.absences.filter(a => a.user_id === me.id);
  const all = can('aufgaben') ? D.absences : [];
  const row = a => `<div><b>${esc(uname(a.user_id))}</b> · ${day(a.from_date)} bis ${day(a.to_date)}
      ${a.reason ? `<div class="muted pre">${esc(a.reason)}</div>` : ''}</div>
    <div class="acts">${chip(a.status)}
      ${can('aufgaben') && a.status === 'offen' ? btn('Annehmen','absence',a.id,'ja','p') + btn('Ablehnen','absence',a.id,'nein','d') : ''}
      ${a.user_id === me.id && a.status === 'offen' ? btn('Löschen','del','absences',a.id,'d') : ''}</div>`;
  return `${head('Abwesenheit', btn('Abwesenheit melden','add','absences','','p'))}
    <h2>Meine Meldungen</h2>${list(mine.map(row))}
    ${can('aufgaben') && all.length ? `<h2>Alle Meldungen</h2>${list(all.map(row))}` : ''}`;
};

/* Dokumente */

PAGES.dokumente = async () => `${head('Interne Dokumente', can('dokumente') ? btn('Dokument anlegen','add','documents','','p') : '')}
  ${grid(D.documents.map(d => card(`<h3>${esc(d.title)}</h3>
    <p class="muted">${esc(d.category)} · ${day(d.created_at)}</p>
    <div class="pre">${esc(d.body)}</div>
    ${can('dokumente') ? `<div class="acts">${edit('documents', d.id)}</div>` : ''}`)))}`;

/* Finanzen */

PAGES.finanzen = async () => {
  await get('bookings');
  const f = F.finanzen || {};
  const accounts = [['', 'Gestütskonto'], ...users()];
  const acc = f.acc ?? me.id;
  const sum = a => D.bookings.filter(b => (b.account || '') === a)
    .reduce((s, b) => s + (b.kind === 'ein' ? Number(b.amount) : -Number(b.amount)), 0);
  let l = D.bookings.filter(b => f.all ? true : (b.account || '') === acc);
  if (f.kind) l = l.filter(b => b.kind === f.kind);
  if (f.cat) l = l.filter(b => b.category === f.cat);
  const ein = l.filter(b => b.kind === 'ein').reduce((s, b) => s + Number(b.amount), 0);
  const aus = l.filter(b => b.kind === 'aus').reduce((s, b) => s + Number(b.amount), 0);
  const cats = [...new Set(D.bookings.map(b => b.category))];

  return `${head('Finanzen', can('finanzen') ? btn('Buchung erfassen','add','bookings','','p') + btn('Kontostand korrigieren','fix',acc,'','') : '')}
    <div class="grid">
      ${card(`<h3 class="big">${js(sum(acc))}</h3><p class="muted">Kontostand ${acc === '' ? 'Gestütskonto' : esc(uname(acc))}</p>`)}
      ${card(`<h3 class="pos">+ ${js(ein)}</h3><p class="muted">Einnahmen (Auswahl)</p>`)}
      ${card(`<h3 class="neg">− ${js(aus)}</h3><p class="muted">Ausgaben (Auswahl)</p>`)}
      ${card(`<h3 class="big">${js(sum(''))}</h3><p class="muted">Gestütskonto gesamt</p>`)}
    </div>
    ${can('finanzen') ? `<div class="acts" style="margin:1rem 0">
      ${btn('Monatsabrechnung starten','runMonth')} ${btn('Gehälter verwalten','salaries')}
      ${btn('Kontostände aller Mitglieder','showSums')}</div>` : ''}
    <div class="filters">
      <select data-f="acc">${accounts.map(([v, x]) =>
        `<option value="${esc(v)}" ${String(acc) === String(v) ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
      <select data-f="kind"><option value="">Einnahmen & Ausgaben</option>
        <option value="ein" ${f.kind === 'ein' ? 'selected' : ''}>Nur Einnahmen</option>
        <option value="aus" ${f.kind === 'aus' ? 'selected' : ''}>Nur Ausgaben</option></select>
      <select data-f="cat"><option value="">Alle Kategorien</option>${cats.map(c =>
        `<option value="${esc(c)}" ${f.cat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
    </div>
    ${list(l.slice(0, 200).map(b => `<div><b class="${b.kind === 'ein' ? 'pos' : 'neg'}">${b.kind === 'ein' ? '+' : '−'} ${js(b.amount)}</b>
        · ${esc(b.category)} <span class="muted">${esc(b.description)}</span>
        <div class="muted">${day(b.date)} · ${b.account ? esc(uname(b.account)) : 'Gestütskonto'}</div></div>
      <div>${can('finanzen') && !b.storno_of ? btn('Storno','storno',b.id,'','d') : ''}</div>`))}`;
};

/* Profil */

PAGES.profil = async () => `
  ${head('Mein Profil')}
  <div class="grid">
    ${card(`<div class="row"><b>Discord-Name</b><span>${esc(me.discord_name)}</span></div>
      <div class="row"><b>Discord-ID</b><span>${esc(me.discord_id || '–')}</span></div>
      <div class="row"><b>Rolle</b><span>${esc(ROLES[me.role] || me.role)}</span></div>
      <div class="row"><b>Mitgliedsnummer</b><span>${esc(me.member_no)}</span></div>
      <div class="row"><b>Rechte</b><span>${me.rights.length ? me.rights.map(r => chip(RIGHTS[r] || r)).join(' ') : '–'}</span></div>
      <div class="acts">${btn('Profil bearbeiten','me','','','p')}</div>`)}
    ${card(`<h3>Mitgliedsausweis</h3>
      <div class="member" style="border-radius:14px;padding:1rem;margin-top:.6rem">
        <div class="muted" style="font-size:.7rem;letter-spacing:.15em">WHITMORE ESTATE STABLES</div>
        <h3 style="margin:.4rem 0">${esc(me.rp_name || me.discord_name)}</h3>
        <div>${esc(ROLES[me.role] || me.role)}</div>
        <div class="muted">Nr. ${esc(me.member_no)}</div>
      </div>`)}
  </div>
  <h2>Meine Abwesenheiten</h2>
  ${list(D.absences.filter(a => a.user_id === me.id).map(a =>
    `<div>${day(a.from_date)} bis ${day(a.to_date)}</div><div>${chip(a.status)}</div>`))}
  <h2>Meine Buchungen</h2>
  ${list(D.bookings.filter(b => b.account === me.id).slice(0, 30).map(b =>
    `<div>${esc(b.description)} <span class="muted">${esc(b.category)}</span></div>
     <div class="${b.kind === 'ein' ? 'pos' : 'neg'}">${b.kind === 'ein' ? '+' : '−'} ${js(b.amount)}</div>`))}`;

/* Verwaltung */

PAGES.admin = async () => {
  await get('activity_log');
  await get('salaries');
  return `${head('Verwaltung')}
    <h2>Benutzer & Rollen</h2>
    ${list(D.profiles.map(u => `<div><b>${esc(u.rp_name || u.discord_name)}</b>
        <span class="muted">${esc(u.discord_name)} · Nr. ${esc(u.member_no)}</span></div>
      <div class="acts">${chip(ROLES[u.role] || u.role)} ${btn('Rolle & Rechte','user',u.id,'','p')}</div>`))}
    <h2>Gehälter</h2>
    ${list(D.salaries.map(s => `<div>${esc(uname(s.user_id))}</div><div>${js(s.amount)}</div>`))}
    <div class="acts">${btn('Gehalt festlegen','add','salaries','','p')}</div>
    <h2>Statistiken</h2>
    <div class="grid">
      ${card(`<h3>${D.horses.length}</h3><p class="muted">Pferde</p>`)}
      ${card(`<h3>${D.profiles.length}</h3><p class="muted">Konten</p>`)}
      ${card(`<h3>${juice(D)}</h3><p class="muted">Buchungen</p>`)}
      ${card(`<h3>${D.lesson_requests.length}</h3><p class="muted">Reitstunden-Anmeldungen</p>`)}
      ${card(`<h3>${D.applications.length}</h3><p class="muted">Bewerbungen</p>`)}
      ${card(`<h3>${D.tasks.filter(t => t.status !== 'erledigt').length}</h3><p class="muted">Offene Aufgaben</p>`)}
    </div>
    <h2>Aktivitätsprotokoll</h2>
    ${list(D.activity_log.slice(0, 100).map(a => `<div>${esc(a.action)} · ${esc(a.area)} 
        <span class="muted">${esc(a.label || '')}</span>
        <div class="muted">${esc(uname(a.actor))} · ${time(a.created_at)}</div></div><div></div>`))}`;
};

function juice() { return D.bookings ? D.bookings.length : 0; }
