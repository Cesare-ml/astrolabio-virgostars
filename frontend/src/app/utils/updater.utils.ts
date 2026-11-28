export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let v = bytes;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(i === 0 ? 0 : 2)} ${units[i]}`;
}

export function formatSpeed(speedBps: number | null | undefined): string {
  if (!speedBps || speedBps <= 0) return '—';
  return `${(speedBps / (1024 * 1024)).toFixed(2)} MB/s`;
}

export function calcEtaSeconds(
  downloadedBytes: number | null | undefined,
  totalBytes: number | null | undefined,
  speedBps: number | null | undefined
): number | null {
  if (!downloadedBytes || !totalBytes || !speedBps || speedBps <= 0) return null;
  const remaining = totalBytes - downloadedBytes;
  if (remaining <= 0) return 0;
  return Math.ceil(remaining / speedBps);
}

export function formatEta(seconds: number | null): string {
  if (seconds === null || seconds === undefined) return '—';
  if (seconds <= 0) return '0s';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}