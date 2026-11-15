import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/create-image-release-metadata.mjs', import.meta.url));
const run = args => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });
const sha = 'a'.repeat(40);

test('generates candidate metadata and checksum without publishing or modifying image', () => {
  const dir = mkdtempSync(join(tmpdir(), 'astro-image-meta-'));
  try {
    const img = join(dir, 'sample.img.xz');
    const out = join(dir, 'out');
    const original = Buffer.from('TEST-FIXTURE-NOT-A-REAL-IMAGE');
    writeFileSync(img, original);
    const argv = ['--image', img, '--model', 'rpi5', '--display', '6p', '--version', '0.0.0-candidate', '--commit', sha, '--base-os', 'raspberry-pi-os-64-trixie', '--out', out];
    const result = run(argv);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(readFileSync(img), original);
    const digest = createHash('sha256').update(original).digest('hex');
    assert.equal(readFileSync(join(out, 'SHA256SUMS'), 'utf8'), digest + '  sample.img.xz\n');
    const manifest = JSON.parse(readFileSync(join(out, 'image-manifest.json'), 'utf8'));
    assert.equal(manifest.publishStatus, 'candidate-only');
    assert.equal(manifest.bootVerified, false);
    assert.equal(manifest.hardwareVerified, false);
    assert.equal(manifest.imageSha256, digest);
    assert.equal(manifest.sourceCommit, sha);
    assert.equal(run(argv).status, 2, 'must not overwrite metadata');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('rejects ISO input or invalid image identifier', () => {
  const dir = mkdtempSync(join(tmpdir(), 'astro-image-invalid-'));
  try {
    const iso = join(dir, 'sample.iso');
    writeFileSync(iso, 'fixture');
    const result = run(['--image', iso, '--model', 'rpi5', '--display', '6p', '--version', '1', '--commit', sha, '--base-os', 'raspberry-pi-os', '--out', join(dir, 'out')]);
    assert.equal(result.status, 2);
    assert.equal(existsSync(join(dir, 'out', 'image-manifest.json')), false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
