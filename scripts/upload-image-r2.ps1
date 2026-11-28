# Upload a candidate .img.xz to a PRIVATE Cloudflare R2 staging bucket.
# Safe default: dry run. No credentials are stored in this script or repository.
[CmdletBinding()]
param(
  [Parameter(Mandatory=$true)][string]$ImagePath,
  [Parameter(Mandatory=$true)][string]$RemoteBucket,
  [string]$Prefix = 'astrolabio/images/candidates',
  [switch]$Upload
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if (-not (Get-Command rclone -ErrorAction SilentlyContinue)) {
  throw 'rclone non trovato. Installalo e configura un remote S3/R2 con rclone config.'
}
if ($RemoteBucket -notmatch '^[A-Za-z0-9_-]+:[A-Za-z0-9][A-Za-z0-9._-]*$') {
  throw 'Usa un bucket remoto in formato nome-remote:nome-bucket, ad es. r2:astrolabio-private-staging.'
}
if ($Prefix -notmatch '^[A-Za-z0-9._/-]+$' -or $Prefix.Contains('..')) {
  throw 'Prefisso R2 non valido.'
}
$resolved = (Resolve-Path -LiteralPath $ImagePath -ErrorAction Stop).ProviderPath
$file = Get-Item -LiteralPath $resolved -ErrorAction Stop
if (-not $file.Name.EndsWith('.img.xz', [System.StringComparison]::OrdinalIgnoreCase) -or $file.Length -lt 1) {
  throw 'Serve un file immagine .img.xz esistente e non vuoto, NON una ISO da PC.'
}
$objectKey = $Prefix.Trim('/') + '/' + $file.Name
$destination = $RemoteBucket + '/' + $objectKey
$sha256 = (Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
Write-Host "File: $($file.FullName)"
Write-Host "Dimensione: $($file.Length) byte"
Write-Host "SHA-256: $sha256"
Write-Host "Destinazione PRIVATA attesa: $destination"

$argsForRclone = @(
  'copyto', $file.FullName, $destination,
  '--s3-upload-cutoff=128M', '--s3-chunk-size=128M', '--immutable',
  '--progress'
)
if (-not $Upload) {
  Write-Host 'DRY-RUN: nessun file verra caricato. Per un bucket privato gia configurato, aggiungi -Upload.'
  $argsForRclone += '--dry-run'
} else {
  Write-Warning 'UPLOAD: verifica che il bucket sia PRIVATO e che il filesystem dell immagine sia sanificato.'
}
& rclone @argsForRclone
if ($LASTEXITCODE -ne 0) { throw "rclone ha restituito codice $LASTEXITCODE." }
if ($Upload) {
  Write-Host 'Caricamento terminato. Verifica la presenza del file remoto e confronta SHA-256 su una copia riscaricata prima di pubblicare.'
  Write-Host 'Non usare ETag multipart come sostituto di SHA-256.'
}
