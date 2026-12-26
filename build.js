// Genera dist/index.html con app.js embebido (un solo archivo, sin dependencias).
// El navegador del TV Philips Saphi (Chromium/Opera 49 / HbbTV) no carga <script src>
// externos, pero si ejecuta scripts inline y XHR. El video usa el reproductor HLS nativo del TV.
const fs = require('fs');
const path = require('path');

const root = __dirname;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

if (app.indexOf('</script') !== -1) {
  throw new Error('app.js contiene </script> y no se puede embeber directo');
}

const out = html.replace('<script src="app.js"></script>', '<script>\n' + app + '\n</script>');
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'index.html'), out, 'utf8');
console.log('dist/index.html generado (' + Buffer.byteLength(out) + ' bytes)');
