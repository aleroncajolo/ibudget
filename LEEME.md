# ibudget

App de finanzas personales: gastos, deudas, ahorros e inversiones. Es una página web instalable, sin servidor y sin costos. Los datos de cada persona se quedan en su aparato y, si quiere, en su propio Google Drive.

## Verla en esta compu

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

Luego abre http://localhost:4173

## Instalarla (cuando ya tenga un enlace)

- **iPhone:** abre el enlace en Safari → Compartir → Agregar a inicio.
- **Android:** Chrome → menú ⋮ → Instalar app.
- **Compu:** Chrome → ícono de instalar en la barra de dirección. En Safari: Archivo → Agregar al Dock.

## Conectar Google Drive (una sola vez, lo hace quien administra la app)

Necesita que la app ya tenga su enlace publicado.

1. Entra a https://console.cloud.google.com y crea un proyecto llamado "ibudget".
2. Busca **Google Drive API** y toca **Habilitar**.
3. En **Google Auth Platform**, configura la app: nombre "ibudget", tu correo, público **Externo**.
4. En **Acceso a los datos**, agrega el permiso `.../auth/drive.file`.
5. En **Clientes**, crea uno de tipo **Aplicación web**:
   - Orígenes de JavaScript: `https://TU-USUARIO.github.io`
   - URI de redireccionamiento: el enlace completo de la app, con la barra final.
6. Copia el **ID de cliente** (no el secreto) y pégalo en `js/config.js`.
7. En **Público**, publica la app para que la use cualquiera. Mientras esté "En prueba", solo entran los correos que agregues ahí. Google puede pedir una verificación básica.

Desde ahí, cada persona solo toca **Conectar con Google**. En su Drive aparece la carpeta "ibudget" con la hoja "Mis finanzas" y el archivo de datos. La app solo ve lo que ella misma creó.

## Fotos y archivos

- **Qué se puede subir:** fotos, PDF, Excel (.xlsx), CSV, Word (.docx), texto y OFX/QFX del banco. Hasta 14 MB y 500 líneas a la vez (`js/files.js`). Todo menos el PDF se abre sin IA; el PDF la necesita.
- **Saldo de tarjeta o inversión:** si lo que se sube trae el saldo, la app pregunta si actualiza Deudas o Inversiones (`acctMatch`, `acctSave`). Ese saldo manda desde su fecha; lo anterior no se suma otra vez.
- **Entró o salió:** se decide con lo impreso (saldo, columna, signo y palabras; `orient` en `js/core.js`), no con la opinión de la IA. En Excel y CSV, montos, fechas y signo salen de la tabla. Si falta una prueba, la app pregunta; al revisar se ve y se cambia con un toque.
- **Pegar screenshot:** lee la imagen copiada, sin pasar por la galería. Solo mira imágenes, nunca texto copiado. En la compu también sirve Cmd/Ctrl + V.
- **Compartir en Android:** con la app instalada, ibudget sale en el menú Compartir para imágenes, PDF y archivos del banco. Lo recibido se guarda solo mientras la app lo abre. iPhone no lo permite en apps web.
- **Sin activar nada:** lee facturas claras en el propio aparato. Las fotos no salen de ahí.
- **Con IA:** cada persona crea su clave gratis en https://aistudio.google.com/apikey y la pega en Ajustes una sola vez. Con Drive conectado llega a sus demás aparatos (va en `ibudget-datos.json`, privado de cada persona). Lo que se sube se envía a Google.
- **Poner en Deudas:** al abrir un movimiento se puede pasar a Deudas como pago, compra con tarjeta o algo que aún se debe. Si es de antes del último saldo, pregunta si ya estaba incluido, para no contarlo dos veces. Lo que pagaste por alguien con una tarjeta sube la deuda aunque se compense. Un pago o cargo ya anotado se abre desde el historial para editarlo o cambiar qué fue.
- **Fijos:** lo que se repite se anota una vez. Cuando toca, aparece en Inicio para confirmarlo; si ya se anotó a mano o por foto cerca de esa fecha, no se propone de nuevo. Se puede pausar un mes o cancelar de un mes en adelante.
- **En todas las secciones:** gastos, ingresos, deudas, pagos, ahorros e inversiones se pueden llenar con una foto, un archivo o a mano. Siempre se revisa antes de guardar.
- **Metas:** ahorrar, invertir o pagar deudas en 1, 3, 6 o 12 meses. Cada mes se recalcula cuánto toca y se sugieren ajustes; las sugerencias se pueden ocultar.
- **Bolívares:** cada gasto o ingreso puede ir en USD, en Bs o mixto (una parte en cada moneda), y los pagos de deudas o aportes en USD o Bs, con la tasa de su fecha (BCV, paralela o escrita a mano; fuente: DolarApi.com). Se guarda el monto original y la tasa, así lo viejo no cambia. Los resúmenes se ven juntos o por moneda.
- **Dinero que se compensa:** lo que te devuelven, lo que pagas por alguien o lo que cambia de cuenta se anota sin contar como ingreso ni gasto. Al subir capturas del banco, la app pregunta qué fue cada transferencia, avisa si dos montos se compensan, permite dividir un monto en dos y recuerda la respuesta.
- **Primeros pasos:** quien empieza ve todo en cero y una guía de cinco pasos (conectar Drive y la IA, ingreso, gasto, fijos, deudas o ahorros). Se puede ocultar y desaparece sola.
- **Tarjetas de crédito:** al marcar una deuda como tarjeta, cada gasto puede decir con qué se pagó. La compra cuenta como gasto y sube la deuda; el pago la baja sin restarse otra vez.
- **Idioma:** inglés de entrada; español desde Ajustes o la bienvenida. Cada texto lleva los dos: `L('español','english')` en `js/lang.js`. Los datos se guardan igual en ambos.
- **Colores:** azul, morado, verde o amarillo, en Ajustes.
- **Repetidos:** lo que ya está registrado no se guarda dos veces. Si coincide el monto pero cambia un poco el nombre o la fecha, la app pregunta.

## Archivos

- `js/core.js` datos, cálculos, categorías y recomendaciones
- `js/xlsx.js` la hoja de cálculo
- `js/ai.js` lectura con IA · `js/files.js` archivos · `js/drive.js` sincronización · `js/app.js` pantallas
- `style.css` diseño, del teléfono hacia la compu
- Al publicar cambios grandes, sube el número `V` en `sw.js`.

## Regla fija: actualizar no borra nada
Los datos de cada persona viven en su aparato y en su Drive, aparte del código. Para que siga así:
- No cambiar el lugar donde se guardan (`mio.datos`, `ibudget-datos.json`) ni quitar o renombrar campos existentes. Los campos nuevos son opcionales.
- `tests/versiones/` tiene datos hechos con cada versión publicada. `tests/run.sh` comprueba que se abren completos y con los mismos totales. Si falla, no se publica.

## Categorías propias, forma de pago y chat

- **Categorías:** al agregar un gasto, toca *Other / Otros* y escribe el nombre. Se cambia o se borra desde la categoría o desde Ajustes.
- **Paid with / Pagado con:** opcional. Zelle, tarjeta, bolívares, efectivo u otro. Con una tarjeta anotada en Deudas, la compra se suma a esa deuda.
- **Chat:** botón junto a Ajustes. Usa la clave de Gemini de cada persona y manda solo un resumen (`brief` en `js/core.js`), nunca el nombre, el correo ni la lista de movimientos.
