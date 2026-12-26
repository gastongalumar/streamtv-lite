# StreamTV Lite

Version minima de StreamTV para el navegador del televisor **Philips Saphi** (43PFG5813/77, Chromium/Opera 49 / HbbTV), sin Angular y sin librerias externas.

## Como funciona
- **Un solo archivo** `dist/index.html` (~15 KB) con HTML, CSS y JavaScript ES5 embebidos (Saphi no carga `<script src>` externos, pero si ejecuta scripts inline y XHR).
- **Login** contra `POST /api/auth/login` (JWT en `localStorage`). Textos en ASCII para evitar problemas de codificacion en el navegador del TV.
- **Favoritos** (`GET /api/favorites`) y **busqueda** en todos los canales (`GET /api/channels?search=...`).
- **Reproductor**: usa el `<video>` nativo del televisor (el navegador Saphi soporta HLS nativo) con `/api/stream/{id}?access_token=...&keep=2`. El parametro `keep=2` hace que el proxy deje solo los ultimos 2 segmentos del vivo, para que el reproductor nativo arranque desde el borde en vivo y no pida segmentos expirados. Sin `hls.js` ni MSE: bajo consumo de CPU/RAM.
- Pantalla completa automatica al abrir un canal (`webkitRequestFullscreen`), boton de pantalla completa, reintento automatico y mensajes de error claros.

## Build y deploy

```bash
node build.js
bash deploy.sh /ruta/a/STREAM-TV/frontend/public/tv-lite
```

Luego reconstruir el frontend de StreamTV (`docker compose build frontend && docker compose up -d --no-deps frontend`).

Abrir en el Philips Saphi:
```bash
curl -s -X POST -H 'Content-Type: application/json' \
  -d '{"url":"https://stream.programandos.site/tv-lite/"}' \
  http://192.168.1.37:1925/6/activities/browser
```
