// Carpeta "ibudget" en el Google Drive de cada persona, con dos archivos:
//   "Mis finanzas"        hoja de cálculo para leer
//   "ibudget-datos.json"  los datos que usa la app
// El permiso (drive.file) solo deja ver lo que la propia app creó, nada más del Drive.
import {GOOGLE_CLIENT_ID} from './config.js';
import {L} from './lang.js';
const SCOPE = 'https://www.googleapis.com/auth/drive.file', T = 'mio.token', ON = 'mio.drive', INFO = 'mio.drive.info';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
export const available = !!GOOGLE_CLIENT_ID;
export const enabled = () => available && localStorage.getItem(ON) === '1';
export const info = () => read(INFO) || {};
const token = () => { const t = read(T); return t && t.exp > Date.now() + 60000 ? t.v : ''; };
export const ready = () => enabled() && !!token();
const home = () => location.origin + location.pathname.replace(/index\.html$/,'');

export function connect(silent) {
  const state = crypto.randomUUID(), q = {client_id:GOOGLE_CLIENT_ID, redirect_uri:home(), response_type:'token', scope:SCOPE, state};
  sessionStorage.setItem('mio.state', state);
  if (info().email) q.login_hint = info().email;
  if (silent) { q.prompt = 'none'; sessionStorage.setItem('mio.silent', '1'); }
  location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams(q);
}
// El permiso de Google dura una hora. Al abrir la app se renueva solo, una vez por visita.
// En iPhone instalada no: saldría de la app, así que ahí se toca el botón.
export function renew() {
  if (!enabled() || ready() || !navigator.onLine || navigator.standalone || !info().email || sessionStorage.getItem('mio.tried')) return false;
  sessionStorage.setItem('mio.tried', '1'); connect(true); return true;
}
// Al volver de Google, la respuesta viene después del # y se borra de la dirección enseguida.
export function comeBack() {
  if (!/access_token=|error=/.test(location.hash)) return '';
  const h = new URLSearchParams(location.hash.slice(1)), st = sessionStorage.getItem('mio.state'), silent = sessionStorage.getItem('mio.silent');
  history.replaceState(null, '', home()); sessionStorage.removeItem('mio.state'); sessionStorage.removeItem('mio.silent');
  if (!st || h.get('state') !== st) return L('No se pudo confirmar la conexión. Intenta otra vez.','Couldn’t confirm the connection. Please try again.');
  if (h.get('error')) return silent ? '' : L('No se conectó Google Drive.','Google Drive wasn’t connected.');
  if (!(h.get('scope') || '').includes('drive.file')) return L('Falta el permiso de Drive: marca la casilla cuando Google pregunte.','Drive permission is missing: tick the box when Google asks.');
  const first = !enabled();
  localStorage.setItem(T, JSON.stringify({v:h.get('access_token'), exp:Date.now() + (+h.get('expires_in') || 3600)*1000}));
  localStorage.setItem(ON, '1'); return first ? 'nuevo' : 'ok';
}
export function disconnect() { for (const k of [ON,T,INFO]) localStorage.removeItem(k); }

async function api(url, o = {}) {
  const r = await fetch('https://www.googleapis.com/' + url, {...o, headers:{...o.headers, Authorization:'Bearer ' + token()}});
  if (r.status === 401) localStorage.removeItem(T);
  if (!r.ok) throw new Error('Drive ' + r.status);
  return r;
}
const FIELDS = 'fields=id,webViewLink';
async function create(meta, body, type) {
  meta.appProperties = {app:'ibudget', tipo:meta.tipo}; delete meta.tipo;
  if (!body) return (await api('drive/v3/files?' + FIELDS, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(meta)})).json();
  const b = 'ib' + crypto.randomUUID(), form = new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${type}\r\n\r\n`, body, `\r\n--${b}--`]);
  return (await api('upload/drive/v3/files?uploadType=multipart&' + FIELDS, {method:'POST', headers:{'Content-Type':'multipart/related; boundary=' + b}, body:form})).json();
}
const put = (id, body, type) => api(`upload/drive/v3/files/${id}?uploadType=media`, {method:'PATCH', headers:{'Content-Type':type}, body});

// Lee lo que hay, combina y sube. onRemote recibe lo de Drive y devuelve el resultado combinado;
// makeSheet arma la hoja. Los archivos se reconocen por una marca interna, así que se pueden renombrar o mover.
// extra() devuelve lo que va fuera de los datos (la clave de la IA).
export async function sync(onRemote, makeSheet, extra) {
  const q = "appProperties has { key='app' and value='ibudget' } and trashed=false";
  const {files = []} = await (await api('drive/v3/files?pageSize=50&orderBy=createdTime&fields=files(id,name,webViewLink,appProperties)&q=' + encodeURIComponent(q))).json();
  const get = t => files.find(f => f.appProperties?.tipo === t);
  let folder = get('carpeta'), data = get('datos'), sheet = get('hoja'), remote = {}, ia;
  if (data) { const d = await (await api(`drive/v3/files/${data.id}?alt=media`)).json(); remote = d.R || {}; ia = d.ia; }
  const R = onRemote(remote, ia), json = JSON.stringify({app:'ibudget', v:1, nota:L('Archivo de la app ibudget. No lo edites, borres ni compartas.','ibudget app file. Don’t edit, delete or share it.'), ia:extra?.(), R});
  if (!folder) folder = await create({tipo:'carpeta', name:'ibudget', mimeType:'application/vnd.google-apps.folder', folderColorRgb:'#4986e7', description:L('Tus finanzas de ibudget','Your ibudget finances')});
  if (data) await put(data.id, json, 'application/json'); else data = await create({tipo:'datos', name:'ibudget-datos.json', parents:[folder.id]}, json, 'application/json');
  // La hoja es un extra: si falla, los datos ya están a salvo.
  let sheetOk = true;
  const title = L('Mis finanzas','My finances');
  try { const x = makeSheet(R); if (sheet) { await put(sheet.id, x, XLSX); if (sheet.name !== title && ['Mis finanzas','My finances'].includes(sheet.name)) await api('drive/v3/files/' + sheet.id, {method:'PATCH', headers:{'Content-Type':'application/json'}, body:JSON.stringify({name:title})}); } else sheet = await create({tipo:'hoja', name:title, mimeType:'application/vnd.google-apps.spreadsheet', parents:[folder.id]}, x, XLSX); } catch { sheetOk = false; }
  const old = info(); let {email, name} = old;
  if (!email) try { const u = (await (await api('drive/v3/about?fields=user(emailAddress,displayName)')).json()).user; email = u?.emailAddress; name = u?.displayName; } catch {}
  localStorage.setItem(INFO, JSON.stringify({email, name, folder:folder.webViewLink || old.folder, sheet:sheet?.webViewLink || old.sheet, sheetOk, at:Date.now()}));
}
