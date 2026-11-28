#!/usr/bin/env node
// Verify source inventory only; never execute drivers or touch actual hardware.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const driver = join(root, 'backend/scripts/e-ink-updater');
const required = [
  '6p-7_8p/Makefile',
  '6p-7_8p/src/epd6.c',
  '6p-7_8p/src/epd7_8.c',
  '6p-7_8p/lib/Config/DEV_Config.c',
  '6p-7_8p/lib/Config/DEV_Config.h',
  '6p-7_8p/lib/e-Paper/EPD_IT8951.c',
  '6p-7_8p/lib/e-Paper/EPD_IT8951.h',
  '6p-7_8p/lib/Fonts/fonts.h',
  '13.3p/invia-immagine.py',
  '13.3p/lib/epd13in3E.py',
  '13.3p/lib/epdconfig.py'
];
const errors = [];
for (const file of required) if (!existsSync(join(driver, file))) errors.push('Missing driver source: ' + file);
function walk(dir) {
  if (!existsSync(dir)) return;
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, item.name);
    const relative = full.slice(driver.length + 1).replaceAll('\\', '/');
    if (item.isDirectory()) {
      if (['bin', 'pic', '__pycache__'].includes(item.name)) errors.push('Forbidden generated directory: ' + relative);
      else walk(full);
    } else if (item.isFile()) {
      if (item.name === '.env' || item.name.startsWith('.env.') || ['.so', '.o', '.bmp', '.png', '.a'].includes(extname(item.name)) || ['epd6', 'epd7_8'].includes(item.name)) {
        errors.push('Forbidden local/native file: ' + relative);
      }
    } else {
      errors.push('Non-regular driver item: ' + relative);
    }
  }
}
walk(driver);
for (const [file, marker] of [
  ['6p-7_8p/lib/Config/DEV_Config.c', 'Permission is hereby granted'],
  ['6p-7_8p/lib/Fonts/font12.c', 'STMicroelectronics'],
  ['13.3p/lib/epd13in3E.py', 'Permission is hereby granted']
]) {
  const path = join(driver, file);
  if (existsSync(path) && !readFileSync(path, 'utf8').includes(marker)) errors.push('Expected vendor attribution missing: ' + file);
}
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log('Driver source check: OK (' + required.length + ' required paths). Hardware/build/licensing not verified.');
}
