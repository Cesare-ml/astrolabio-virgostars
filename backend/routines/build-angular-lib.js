const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');
const chokidar = require('chokidar');
const esbuild = require("esbuild");

const src = path.resolve(__dirname, '../../../shared/grafici-astrologici');
const out = path.resolve(__dirname, '../node-cache/grafici-astrologici');

function compileBundle() {
  esbuild.buildSync({
    entryPoints: [path.join(out, "public-api.js")],
    bundle: true,
    format: "esm",
    platform: "browser",
    target: ["es2020"],
    outfile: path.join(out, "public-api.bundle.js"),
    minify: false,         // puoi attivare true dopo i test
    sourcemap: true,
  });
}

// 🔧 Compilazione TypeScript → JavaScript
function compile() {
  console.log('🔧 Compilazione libreria astrologica TS → JS...');
  execSync(
    `npx tsc --project ${src}/tsconfig.lib.json --outDir ${out} --skipLibCheck --noEmitOnError false --module ESNext --moduleResolution bundler`,
    { stdio: 'inherit' }
  );
  console.log('✅ Libreria aggiornata.');

  console.log('🧩 Correzione import senza estensione e alias...');
  fixImports(out);
  console.log('✅ Import corretti.');
}

// 🔍 Controllo se serve ricompilare
function shouldCompile() {
  if (!fs.existsSync(out)) return true;
  const srcTime = fs.statSync(src).mtimeMs;
  const outTime = fs.statSync(out).mtimeMs;
  return srcTime > outTime;
}

// 🪄 Aggiunge ".js" agli import relativi mancanti e converte alias "grafici-astrologici/" in relativi
function fixImports(dir) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const full = path.join(dir, file);
    const stat = fs.statSync(full);

    if (stat.isDirectory()) {
      fixImports(full);
      continue;
    }

    if (file.endsWith('.js')) {
      let code = fs.readFileSync(full, 'utf8');

      // 1️⃣ converte gli alias "grafici-astrologici/..." in percorsi relativi
      code = code.replace(
        /from\s+['"]grafici-astrologici\/(.*?)['"]/g,
        (m, rel) => {
          const newPath = path
            .relative(path.dirname(full), path.join(out, rel))
            .replace(/\\/g, '/');
          return `from './${newPath}.js'`;
        }
      );

      // 2️⃣ aggiunge .js agli import relativi senza estensione
      code = code.replace(
        /(from\s+['"])(\..*?)(['"])/g,
        (m, p1, p2, p3) => {
          if (p2.endsWith('.js')) return m;
          return `${p1}${p2}.js${p3}`;
        }
      );

      fs.writeFileSync(full, code);
    }
  }
}

// 🚀 Avvia build o watch
if (shouldCompile() || process.env.RICOMPILA) {
  compile();
  compileBundle();
}
if (process.env.WATCH_LIB === 'true') {
  chokidar.watch(src, { ignoreInitial: true }).on('all', ()=>{compile(); compileBundle()});
}
