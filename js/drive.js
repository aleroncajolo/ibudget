// Copia en la carpeta privada de la app dentro del Google Drive de cada persona.
// La app solo puede ver su propio archivo, nada más del Drive.
import {GOOGLE_CLIENT_ID} from './config.js';
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata', T = 'mio.token', ON = 'mio.drive', FILE = 'ibudget-datos.json';
export const available = !!GOOGLE_CLIENT_ID;
export const enabled = () => available && localStorage.getItem(ON) === '1';
const token = () => { try { const t = JSON.parse(sessionStorage.getItem(T)); return t && t.exp > Date.now() + 60000 ? t.v : ''; } catch { return ''; } };
export const ready = () => enabled() && !!token();
const home = () => location.origin + location.pathname.replace(/index\.html$/,'');

export function connect() {
  const state = crypto.randomUUID(); sessionStorage.setItem('mio.state', state);
  location.href = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({client_id:GOOGLE_CLIENT_ID, redirect_uri:home(), response_type:'token', scope:SCOPE, state, include_granted_scopes:'true'});
}
// Al volver de Google, la respuesta viene después del # y se borra de la dirección enseguida.
export function comeBack() {
  if (!/access_token=|error=/.test(location.hash)) return '';
  const h = new URLSearchParams(location.hash.slice(1)), st = sessionStorage.getItem('mio.state');
  history.replaceState(null, '', home()); sessionStorage.removeItem('mio.state');
  if (!st || h.get('state') !== st) return 'No se pudo confirmar la conexión. Intenta otra vez.';
  if (h.get('error')) return 'No se conectó Google Drive.';
  if (!(h.get('scope') || '').includes('drive.appdata')) return 'Falta el permiso de Drive: marca la casilla cuando Google pregunte.';
  sessionStorage.setItem(T, JSON.stringify({v:h.get('access_token'), exp:Date.now() + (+h.get('expires_in') || 3600)*1000}));
  localStorage.setItem(ON, '1'); return 'ok';
}
export function disconnect() { localStorage.removeItem(ON); sessionStorage.removeItem(T); }

async function api(url, o = {}) {
  const r = await fetch('https://www.googleapis.com/' + url, {...o, headers:{...o.headers, Authorization:'Bearer ' + token()}});
  if (r.status === 401) sessionStorage.removeItem(T);
  if (!r.ok) throw new Error('Drive ' + r.status);
  return r;
}
// Lee lo que hay, combina y sube. onRemote recibe lo de Drive y devuelve el resultado combinado.
export async function sync(onRemote) {
  const q = await (await api('drive/v3/files?spaces=appDataFolder&orderBy=createdTime&fields=files(id)&q=' + encodeURIComponent(`name='${FILE}'`))).json();
  let id = q.files?.[0]?.id, remote = {};
  if (id) remote = (await (await api(`drive/v3/files/${id}?alt=media`)).json()).R || {};
  const all = JSON.stringify({app:'ibudget', v:1, R:onRemote(remote)});
  if (!id) id = (await (await api('drive/v3/files', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({name:FILE, parents:['appDataFolder']})})).json()).id;
  await api(`upload/drive/v3/files/${id}?uploadType=media`, {method:'PATCH', headers:{'Content-Type':'application/json'}, body:all});
}
