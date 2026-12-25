JRL='https://hvynhmfawdrtyyfafavv.supabase.co'
app.js -> Github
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
const SUPABASE_KEY='sb_publishable_BPMeXjsM8hBvoN9OL9kvsQ_HLbxzadx'
