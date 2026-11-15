import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync, mkdirSync, writeFileSync, readFileSync, copyFileSync,
  existsSync, rmSync
} from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const originalScript = fileURLToPath(new URL('../scripts/import-from-virgo-stars.mjs', import.meta.url));

function createFile(file, content) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
}

test('importer is dry-run by default, copies only missing files and never overwrites', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'astrolabio-extract-'));
  const source = join(tmp, 'virgo-stars');
  const target = join(tmp, 'standalone');
  const runner = join(target, 'scripts', 'import-from-virgo-stars.mjs');
  try {
    mkdirSync(dirname(runner), { recursive: true });
    copyFileSync(originalScript, runner);
    createFile(join(source, 'astrolabio', 'backend', 'package.json'), '{"version":"1.0.26"}');
    createFile(join(source, 'astrolabio', 'frontend', 'src', 'main.ts'), 'console.log("astro");');
    createFile(join(source, 'docs', 'astrolabio', 'README.md'), '# Source documentation');
    createFile(join(source, 'astrolabio', 'backend', '.env'), 'TOKEN=must-not-copy');
    createFile(join(source, 'astrolabio', 'backend', 'exports', 'private.png'), 'generated');
    createFile(join(source, 'astrolabio', 'backend', 'scripts', 'wifi', 'utils', 'qrcodes', 'wifi.png'), 'secret QR');
    createFile(join(source, 'astrolabio', 'backend', 'scripts', 'e-ink-updater', '13.3p', 'lib', 'vendor.so'), 'compiled');
    createFile(join(source, 'astrolabio', 'backend', 'scripts', 'e-ink-updater', '13.3p', 'pic', 'personal.png'), 'private image');
    createFile(join(source, 'astrolabio', 'backend', '.npmrc'), '//registry.npmjs.org/:_authToken=private');
    const run = (...extra) => spawnSync(process.execPath, [runner, '--source', source, ...extra], { encoding: 'utf8' });

    const dryRun = run();
    assert.equal(dryRun.status, 0, dryRun.stderr);
    assert.match(dryRun.stdout, /"mode": "dry-run"/);
    assert.match(dryRun.stdout, /"missing": 3/);
    assert.equal(existsSync(join(target, 'backend', 'package.json')), false);

    const apply = run('--apply');
    assert.equal(apply.status, 0, apply.stderr);
    assert.match(apply.stdout, /"copied": 3/);
    assert.equal(readFileSync(join(target, 'backend', 'package.json'), 'utf8'), '{"version":"1.0.26"}');
    assert.equal(existsSync(join(target, 'frontend', 'src', 'main.ts')), true);
    assert.equal(existsSync(join(target, 'docs', 'astrolabio', 'README.md')), true);
    assert.equal(existsSync(join(target, 'backend', '.env')), false);
    assert.equal(existsSync(join(target, 'backend', '.npmrc')), false);
    assert.equal(existsSync(join(target, 'backend', 'scripts', 'e-ink-updater', '13.3p', 'lib', 'vendor.so')), false);
    assert.equal(existsSync(join(target, 'backend', 'scripts', 'e-ink-updater', '13.3p', 'pic', 'personal.png')), false);
    assert.equal(existsSync(join(target, 'backend', 'exports', 'private.png')), false);
    assert.equal(existsSync(join(target, 'backend', 'scripts', 'wifi', 'utils', 'qrcodes', 'wifi.png')), false);

    createFile(join(source, 'astrolabio', 'backend', 'package.json'), '{"version":"2.0.0"}');
    const divergent = run('--apply');
    assert.equal(divergent.status, 1);
    assert.match(divergent.stdout, /"divergent": 1/);
    assert.equal(readFileSync(join(target, 'backend', 'package.json'), 'utf8'), '{"version":"1.0.26"}');
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
