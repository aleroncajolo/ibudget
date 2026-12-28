// Idioma de la app: inglés de entrada, español desde Ajustes. Cada texto lleva los dos: L('español','english').
// Los datos guardados siempre usan las mismas claves (en español); tr() solo cambia cómo se ven.
const KEY = 'mio.lang';
const read = () => { try { return localStorage.getItem(KEY); } catch { return globalThis.IDIOMA || 'es'; } };
export const lang = read() === 'es' ? 'es' : 'en', EN = lang === 'en';
export const L = (es, en) => EN ? en : es;
export function setLang(v) { try { localStorage.setItem(KEY, v); return true; } catch { return false; } }
const NAMES = {
  'Mercado':'Groceries','Restaurantes':'Restaurants','Transporte':'Transport','Casa':'Home','Servicios':'Utilities','Salud':'Health','Compras':'Shopping','Entretenimiento':'Entertainment','Suscripciones':'Subscriptions','Educación':'Education','Otros':'Other',
  'Sueldo':'Salary','Trabajos extra':'Side work','Ventas':'Sales','Regalos':'Gifts','Otros ingresos':'Other income',
  'Me devolvieron':'Paid back to me','Era para otra persona':'It was for someone else','Pagué por alguien':'Paid for someone else','Compra devuelta':'Returned purchase','Entre mis cuentas':'Between my accounts','Me prestaron':'Lent to me',
  'Fondo':'Fund','Acciones':'Stocks','Cripto':'Crypto','Plazo fijo':'Fixed deposit','Bonos':'Bonds','Inmueble':'Property','Negocio':'Business','Otra':'Other'
};
export const tr = k => EN && Object.hasOwn(NAMES, k) ? NAMES[k] : k;
