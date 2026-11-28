#!/usr/bin/env node
/**
 * Static-only extraction checks: safe to run on Windows and offline.
 * Not a substitute for npm install, Angular production build or hardware QA.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [], warnings = [];
const full = (p) => join(root, p);
const parse = (p) => {
  try { return JSON.parse(readFileSync(full(p), 'utf8')); }
  catch (err) { errors.push('Cannot parse ' + p + ': ' + err.message); return {}; }
};
const required = [
  'frontend/src/main.ts',
  'frontend/src/app/app.routes.ts',
  'frontend/src/environments/environment.ts',
  'frontend/src/environments/environment.prod.ts',
  'frontend/proxy.conf.json',
  'public/assets/css/main-light.css',
  'backend/package.json',
  'backend/server.js',
  'backend/scripts/crea-bundle-rpi.sh'
];
for (const f of required) if (!existsSync(full(f))) errors.push('Missing required path: ' + f);

const angular = parse('angular.json');
const project = angular.projects?.['astrolabio-frontend'];
if (!project) errors.push('Angular project astrolabio-frontend missing');
else {
  const build = project.architect?.build?.options;
  if (project.root !== 'frontend') errors.push('Angular root is not frontend/');
  for (const key of ['index','browser','tsConfig']) {
    if (!build?.[key] || !existsSync(full(build[key])))
      errors.push('Invalid Angular build.' + key + ': ' + build?.[key]);
  }
  for (const style of build?.styles || []) {
    if (typeof style === 'string' && !style.startsWith('node_modules/') &&
        !style.startsWith('@angular/') && !existsSync(full(style))) {
      errors.push('Missing local CSS/Sass: ' + style);
    }
  }
  for (const entry of project.architect?.build?.configurations?.production?.fileReplacements || []) {
    if (!existsSync(full(entry.replace)) || !existsSync(full(entry.with)))
      errors.push('Invalid Angular file replacement: ' + entry.replace);
  }
}

const tsconfig = parse('tsconfig.json');
const alias = tsconfig.compilerOptions?.paths?.['grafici-astrologici'];
if (!Array.isArray(alias) || alias.length !== 1) errors.push('Missing explicit charts dependency boundary');
else {
  const chartsFile = resolve(root, alias[0]);
  if (chartsFile.includes('virgo-stars/')) errors.push('Charts alias still points to the website monorepo');
  if (!existsSync(chartsFile)) {
    const msg = 'Charts dependency not checked out at ' + chartsFile +
      ' (clone sibling Cesare-ml/astrological-charts)';
    if (process.argv.includes('--strict-charts')) errors.push(msg);
    else warnings.push(msg);
  }
}
const bundle = existsSync(full('backend/scripts/crea-bundle-rpi.sh'))
  ? readFileSync(full('backend/scripts/crea-bundle-rpi.sh'), 'utf8') : '';
if (bundle.includes('$APP_DIR/../../dist/')) errors.push('Bundle UI path still depends on parent monorepo');
if (!bundle.includes('$APP_DIR/../dist/astrolabio-frontend/browser'))
  errors.push('Standalone UI bundle output path not configured');

function walk(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const target = join(dir, item.name);
    if (item.isDirectory()) walk(target, out);
    else if (item.isFile() && target.endsWith('.ts')) out.push(target);
  }
  return out;
}
let importsChecked = 0;
for (const file of walk(full('frontend/src'))) {
  const content = readFileSync(file, 'utf8');
  const matches = content.matchAll(/(?:from\s+|import\s*\(\s*)['"](\.[^'"]+)['"]/g);
  for (const match of matches) {
    const spec = match[1];
    importsChecked++;
    const abs = resolve(dirname(file), spec);
    const options = [abs, abs+'.ts', abs+'.tsx', abs+'.js', abs+'.json',
      join(abs,'index.ts'), join(abs,'index.js')];
    if (!options.some(existsSync)) errors.push('Unresolved relative import in ' +
      file.slice(root.length+1) + ': ' + spec);
  }
}
const result={ok:errors.length===0,filesChecked:walk(full('frontend/src')).length,
  importsChecked,errors,warnings};
console.log(JSON.stringify(result,null,2));
if (errors.length) process.exitCode=1;
