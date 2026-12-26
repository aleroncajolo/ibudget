// Tasa del día de bolívares por dólar o euro (BCV y paralela). Fuente: DolarApi.com, gratis y sin clave.
// Solo se pide la lista de tasas: no se envía ningún dato de la persona.
import {rateAt, ymd} from './core.js';
const KEY = 'mio.tasas', URL = {USD:'dolares', EUR:'euros'}; let T = null, busy = null;
try { T = JSON.parse(localStorage.getItem(KEY)); } catch {}
export const ready = cur => T?.cur === cur;
export const at = (src, f) => rateAt(T?.[src], f);
export const covers = cur => cur in URL;
export function load(cur) {
  if (ready(cur) && Date.now() - T.at < 3*36e5 && T.day === ymd()) return Promise.resolve(true);
  return busy ??= (async () => {
    try {
      const c = new AbortController(), t = setTimeout(() => c.abort(), 9000), r = await fetch(`https://ve.dolarapi.com/v1/historicos/${URL[cur]}`, {signal:c.signal}).finally(() => clearTimeout(t)); if (!r.ok) throw 0;
      const o = {cur, at:Date.now(), day:ymd(), oficial:[], paralelo:[]};
      for (const x of await r.json()) if (o[x.fuente]?.push && /^\d{4}-\d\d-\d\d$/.test(x.fecha) && x.promedio > 0) o[x.fuente].push([x.fecha, Math.round(x.promedio*1e4)/1e4]);
      if (!o.oficial.length) throw 0;
      for (const k of ['oficial','paralelo']) o[k].sort((a,b) => a[0] < b[0] ? -1 : 1);
      T = o; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch {}
      return true;
    } catch { return ready(cur); } finally { busy = null; }
  })();
}
