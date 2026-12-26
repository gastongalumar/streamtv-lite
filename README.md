# StreamTV Lite

> **Build de despliegue:** `node build.js` genera `dist/index.html` con `hls.min.js` y `app.js` embebidos. Es necesario porque el navegador del Philips Saphi (Chromium/Opera 49) no carga `<script src>` externos, pero sí ejecuta scripts inline y XHR. `deploy.sh` compila y copia `dist/index.html` a StreamTV `frontend/public/tv-lite/`.

Versión liviana de StreamTV pensada para el **navegador del televisor Philips Saphi** (Chromium/Opera 49, 2016), que no puede ejecutar la app Angular principal.

- **Sin build ni dependencias de Node**: HTML + CSS + JavaScript ES5 + `hls.js` 0.14.17 (vendorizado en `hls.min.js`).
- **Login** con JWT (`POST /api/auth/login`), token guardado en `localStorage`.
- **Favoritos** (`GET /api/favorites`) y **Todos** (`GET /api/channels` con búsqueda y paginación).
- **Reproductor HLS** usando `hls.js` sobre el proxy de StreamTV (`/api/stream/{id}?access_token=...`), con reintentos, botón de play grande y pantalla completa (`webkitRequestFullscreen`).
- Logos vía `/api/stream/logo?u=...&access_token=...`.

## Uso

Se sirve como archivos estáticos bajo el mismo dominio que la API, por ejemplo:

- Producción: https://stream.programandos.site/tv-lite/

Para desplegar en StreamTV (repo principal), copiar `index.html`, `app.js` y `hls.min.js` a `frontend/public/tv-lite/` y reconstruir el frontend:

```bash
bash deploy.sh /ruta/a/STREAM-TV/frontend/public/tv-lite
```

En el Philips Saphi se abre con JointSpace:

```bash
curl -s -X POST -H 'Content-Type: application/json' \
  -d '{"url":"https://stream.programandos.site/tv-lite/"}' \
  http://192.168.1.37:1925/6/activities/browser
```

## Limitaciones

- Depende del soporte MSE H.264 del televisor (Chrome 49); si el TV no puede decodificar el stream, mostrará el aviso de error.
- Los canales deben ser HLS (los favoritos curados lo son). Para streams `FILE` (mp4) usa el `<video>` nativo.
- Sin service worker ni instalación: Saphi no permite instalar PWAs.

