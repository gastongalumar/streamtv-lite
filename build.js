// Genera dist/index.html con hls.min.js y app.js embebidos.
// El navegador del TV Philips Saphi (Chromium/Opera 49) no carga <script src> externos,
// pero si ejecuta scripts inline y XHR. Por eso todo va en un solo HTML.
const fs = require('fs');
const path = require('path');

const root = __dirname;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const hls = fs.readFileSync(path.join(root, 'hls.min.js'), 'utf8');
const app = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

if (hls.indexOf('</script') !== -1 || app.indexOf('</script') !== -1) {
  throw new Error('El JS contiene </script> y no se puede embeber directo');
}

const out = html
  .replace('<script src="hls.min.js"></script>', '<script>\n' + hls + '\n</script>')
  .replace('<script src="app.js"></script>', '<script>\n' + app + '\n</script>');

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'index.html'), out, 'utf8');
console.log('dist/index.html generado (' + Buffer.byteLength(out) + ' bytes)');
