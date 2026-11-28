#!/usr/bin/env node
/**
 * Migrazione incrementale dei sorgenti Astrolabio dal checkout storico.
 * Dry-run predefinito; --apply copia SOLO i file assenti, senza modifiche o rimozioni.
 * Compatibile con Node 20+ su Windows/macOS/Linux.
 */
import { existsSync, lstatSync, readdirSync, mkdirSync, copyFileSync, readFileSync, constants as fsConstants } from 'node:fs';
import { resolve, join, dirname, basename, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const destination = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const option = (key) => {
  const at = args.indexOf(key);
  return at >= 0 ? args[at + 1] : null;
};
if (args.includes('--help') || !option('--source')) {
  console.log('Uso: node scripts/import-from-virgo-stars.mjs --source ../virgo-stars [--apply]');
  console.log('Predefinito: dry-run. --apply aggiunge solo i file mancanti.');
  process.exit(args.includes('--help') ? 0 : 2);
}
const source = resolve(option('--source'));
const apply = args.includes('--apply');
if (source === destination) {
  console.error('Errore: sorgente e destinazione coincidono.');
  process.exit(2);
}
const sourceAstrolabio = join(source, 'astrolabio');
if (!existsSync(join(sourceAstrolabio, 'backend', 'package.json')) ||
    !existsSync(join(sourceAstrolabio, 'frontend', 'src'))) {
  console.error('Sorgente non valida: atteso un checkout completo di virgo-stars/astrolabio.');
  process.exit(2);
}
const skipDirs = [
  'backend/exports/',
  'backend/routines/exports/',
  'backend/node-cache/',
  'backend/pre-builds-rpi/',
  'backend/scripts/old/',
  'backend/scripts/old-to-install-in-rpi/',
  'backend/scripts/e-ink-updater/6p-7_8p/pic/',
  'backend/scripts/e-ink-updater/13.3p/pic/',
  'backend/scripts/wifi/utils/qrcodes/',
  'frontend/.vscode/',
  'backend/scripts/e-ink-updater/6p-7_8p/bin/',
  'backend/scripts/e-ink-updater/13.3p/lib/__pycache__/'
];
const skipFiles = new Set([
  'backend/controllers/_old_wifi.controller.js',
  'backend/routines/_old_astrolabio.js',
  'backend/routines/genera-carta-astrale_old_codes.js',
  'libretto/imgs/qr_astrolabio_local.png'
]);
const status = { equal: 0, missing: 0, divergent: 0, copied: 0, skipped: 0, symlinks: 0 };
const samples = [];
const normalized = (value) => value.split(sep).join('/');
const sha = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');
function ignored(rel) {
  const name = basename(rel);
  return skipDirs.some((prefix) => rel.startsWith(prefix)) ||
    skipFiles.has(rel) ||
    name === '.env' || name.startsWith('.env.') ||
    ['.git', '.npmrc', '.aws', '.ssh', 'node_modules', 'dist', 'bin', '__pycache__'].includes(name) ||
    ['credentials.json', 'id_rsa', 'id_ed25519', 'known_hosts'].includes(name) ||
    /\.(pem|p12|pfx|key|crt|so|o|a|db|sqlite|sqlite3|bmp|png|jpe?g|webp|gif|pdf|zip|tar|gz|woff2?|ttf|otf)$/i.test(name);
}
function inspectTree(fromRoot, toRoot, prefix) {
  function walk(relativePath) {
    const current = join(fromRoot, relativePath);
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const nativeRel = join(relativePath, entry.name);
      const rel = prefix + normalized(nativeRel);
      if (ignored(rel + (entry.isDirectory() ? '/' : ''))) {
        status.skipped++;
        continue;
      }
      if (entry.isSymbolicLink() || lstatSync(join(fromRoot, nativeRel)).isSymbolicLink()) {
        status.symlinks++;
        continue;
      }
      if (entry.isDirectory()) {
        walk(nativeRel);
        continue;
      }
      if (!entry.isFile()) continue;
      const target = join(toRoot, nativeRel);
      const origin = join(fromRoot, nativeRel);
      if (existsSync(target)) {
        if (sha(origin) === sha(target)) status.equal++;
        else {
          status.divergent++;
          if (samples.length < 30) samples.push('DIVERGENTE: ' + rel);
        }
        continue;
      }
      status.missing++;
      if (samples.length < 30) samples.push((apply ? 'COPIA: ' : 'MANCA: ') + rel);
      if (apply) {
        mkdirSync(dirname(target), { recursive: true });
        copyFileSync(origin, target, fsConstants.COPYFILE_EXCL);
        status.copied++;
      }
    }
  }
  walk('');
}
for (const dir of ['backend', 'frontend', 'libretto']) {
  const from = join(sourceAstrolabio, dir);
  if (existsSync(from)) inspectTree(from, join(destination, dir), dir + '/');
}
const docDir = join(source, 'docs', 'astrolabio');
if (existsSync(docDir)) inspectTree(docDir, join(destination, 'docs', 'astrolabio'), 'docs/astrolabio/');
console.log(JSON.stringify({ source, destination, mode: apply ? 'apply' : 'dry-run', ...status }, null, 2));
for (const line of samples) console.log(line);
if (status.symlinks) console.warn('Link simbolici ignorati: richiedono revisione manuale.');
if (status.divergent) {
  console.warn('File divergenti non sovrascritti: confrontarli manualmente prima del cutover.');
  process.exitCode = 1;
}
