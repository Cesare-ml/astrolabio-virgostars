#!/usr/bin/env node
/**
 * Release metadata generator; DOES NOT build, inspect, certify or publish any OS image.
 * Operates only on an existing local .img.xz file and writes release notes/checksums.
 */
import { createHash } from 'node:crypto';
import { createReadStream, existsSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

const args = process.argv.slice(2);
if (args.includes('--help')) {
  console.log([
    'Usage: node scripts/create-image-release-metadata.mjs',
    ' --image /path/to/astrolabio.img.xz --model rpi5 --display 6p',
    ' --version 0.0.0-candidate --commit <40-hex-git-sha>',
    ' --base-os raspberry-pi-os-64-trixie --out /path/to/metadata',
    '',
    'Only generates SHA256SUMS and image-manifest.json marked candidate/unverified.'
  ].join('\n'));
  process.exit(0);
}
const options = {};
for (let i = 0; i < args.length; i += 2) {
  const key = args[i];
  if (!key?.startsWith('--') || !args[i + 1] || args[i + 1].startsWith('--')) {
    console.error('Invalid/missing option near ' + (key || '<end>'));
    process.exit(2);
  }
  if (Object.hasOwn(options, key)) {
    console.error('Duplicate option: ' + key);
    process.exit(2);
  }
  options[key] = args[i + 1];
}
const allowed = ['--image','--model','--display','--version','--commit','--base-os','--out'];
if (Object.keys(options).some(k => !allowed.includes(k)) ||
    allowed.some(k => !options[k])) {
  console.error('Missing required options or unknown option. Use --help.');
  process.exit(2);
}
const imagePath = resolve(options['--image']);
const filename = basename(imagePath);
const outDir = resolve(options['--out']);
const model = options['--model'];
const display = options['--display'];
const version = options['--version'];
const sourceCommit = options['--commit'].toLowerCase();
const baseOs = options['--base-os'];
if (!filename.endsWith('.img.xz') || !/^[A-Za-z0-9][A-Za-z0-9._-]*\.img\.xz$/.test(filename)) {
  console.error('Image must be a local .img.xz file with a safe name.');
  process.exit(2);
}
if (!['rpi5','rpi4'].includes(model) ||
    !['6p','7.8p','13.3p'].includes(display) ||
    !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(version) ||
    !/^[a-f0-9]{40}$/.test(sourceCommit) ||
    !/^[A-Za-z0-9][A-Za-z0-9._-]{0,95}$/.test(baseOs)) {
  console.error('Invalid model/display/version/commit/base OS identifier.');
  process.exit(2);
}
if (!existsSync(imagePath) || !statSync(imagePath).isFile() || statSync(imagePath).size === 0) {
  console.error('Missing or empty image file.');
  process.exit(2);
}
for (const f of ['SHA256SUMS','image-manifest.json']) {
  if (existsSync(join(outDir, f))) {
    console.error('Will not overwrite existing ' + join(outDir, f));
    process.exit(2);
  }
}
const hash = createHash('sha256');
for await (const chunk of createReadStream(imagePath)) hash.update(chunk);
const sha256 = hash.digest('hex');
const manifest = {
  schemaVersion: 1,
  product: 'Astrolabio VirgoStars',
  imageFile: filename,
  imageFormat: 'raw-disk-image-xz',
  imageSha256: sha256,
  imageBytes: statSync(imagePath).size,
  raspberryPiModel: model,
  displayModel: display,
  version,
  sourceCommit,
  baseOs,
  createdAtUtc: new Date().toISOString(),
  publishStatus: 'candidate-only',
  bootVerified: false,
  hardwareVerified: false,
  licenseReviewApproved: false,
  securityReviewApproved: false,
  firstBootSanitizationVerified: false,
  note: 'Metadata generated from file bytes only. No bootability, image-content or licensing checks performed.'
};
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'SHA256SUMS'), sha256 + '  ' + filename + '\n', { flag: 'wx' });
writeFileSync(join(outDir, 'image-manifest.json'), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' });
console.log(JSON.stringify({ sha256, imageFile: filename, metadataDir: outDir, status: manifest.publishStatus }, null, 2));
