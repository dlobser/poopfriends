@echo off
rem Pooraoke song helper: downloads the karaoke songs of ONE Internet Archive page into a folder on this computer.
rem Double-click it. It asks for the page's address and where the songs should go. It uses ia-get when that is installed
rem (https://github.com/wimpysworld/ia-get) and its own plain downloader when not. It installs nothing and changes no settings.
setlocal
set "POORAOKE_SELF=%~f0"
powershell -NoProfile -Command "$s = Get-Content -Raw -LiteralPath $env:POORAOKE_SELF; Invoke-Expression $s.Substring($s.IndexOf([char]35 + ':PS:'))"
echo.
if not defined POORAOKE_ANSWERS pause
exit /b
#:PS: everything below is PowerShell
$ErrorActionPreference = 'Stop'; $ProgressPreference = 'SilentlyContinue'
try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch { }
$agent = 'Pooraoke song helper'
# the two lines below are for testing this file against a stand-in for the Archive; nobody needs them
$base = if ($env:POORAOKE_ARCHIVE) { $env:POORAOKE_ARCHIVE.TrimEnd('/') } else { 'https://archive.org' }
$answers = if ($env:POORAOKE_ANSWERS) { New-Object Collections.Queue (, ($env:POORAOKE_ANSWERS -split '\|')) } else { $null }
function Ask($q) { if ($answers) { $a = if ($answers.Count) { [string]$answers.Dequeue() } else { '' }; Write-Host "$q $a"; return $a }; return (Read-Host $q) }
function Size($n) { if ($n -ge 1GB) { '{0:N1} GB' -f ($n / 1GB) } elseif ($n -ge 1MB) { '{0:N0} MB' -f ($n / 1MB) } else { '{0:N0} KB' -f ($n / 1KB) } }
$wanted = '\.(mp3|cdg|lrc|zip)$'; $song = '\.(mp3|cdg|lrc|m4a|ogg|flac|wav)$'

Write-Host ''
Write-Host '  POORAOKE SONG HELPER'
Write-Host '  Downloads the karaoke songs (.mp3 with .cdg) of one Internet Archive page.'
Write-Host '  Take only what you are allowed to have: much on the Archive is free to share, and some is not.'
Write-Host ''
$in = (Ask '  Paste the address of the page (like https://archive.org/details/its-name) and press Enter:').Trim().Trim('"')
$id = $null
if ($in -match 'archive\.org/(?:details|download)/([^/?#\s]+)') { $id = [uri]::UnescapeDataString($Matches[1]) } elseif ($in -match '^[A-Za-z0-9][A-Za-z0-9._-]*$') { $id = $in }
if (-not $id -or $id -notmatch '^[A-Za-z0-9][A-Za-z0-9._-]*$') { Write-Host '  That is not the address of an Internet Archive page. Nothing was downloaded.'; return }

$music = [Environment]::GetFolderPath('MyMusic'); if (-not $music) { $music = $env:USERPROFILE }
$home1 = Join-Path $music 'Karaoke'
$where = (Ask "  Where should the songs go? Press Enter for $home1, or type another folder:").Trim().Trim('"'); if (-not $where) { $where = $home1 }
try { $target = [IO.Path]::GetFullPath((Join-Path $where $id)) } catch { Write-Host '  That folder name cannot be used. Nothing was downloaded.'; return }
$root = $target.TrimEnd('\') + '\'

Write-Host ''; Write-Host '  Asking the Archive what is on that page ...'
$files = @()
try {
  $web = New-Object Net.WebClient; $web.Headers['User-Agent'] = $agent; $web.Encoding = [Text.Encoding]::UTF8
  $xml = [xml]$web.DownloadString("$base/download/$id/${id}_files.xml")
  foreach ($f in $xml.files.file) { if ($f.name -match $wanted) { $files += [pscustomobject]@{ name = [string]$f.name; size = [int64]$(if ($f.size) { $f.size } else { 0 }); made = ($f.source -eq 'derivative') } } }
} catch { Write-Host "  The Archive did not answer for '$id'. Is the address right, and is the page open to everybody?"; Write-Host "  ($($_.Exception.Message))"; return }
# the Archive makes smaller copies of some sound: the songs as they were sent in are the ones to have
if (@($files | Where-Object { -not $_.made -and $_.name -match '\.mp3$' }).Count) { $files = @($files | Where-Object { -not $_.made }) }
if (-not $files.Count) { Write-Host '  That page has no .mp3, .cdg, .lrc or .zip files. Nothing was downloaded.'; return }
$total = ($files | Measure-Object size -Sum).Sum
$mp3 = @($files | Where-Object { $_.name -match '\.mp3$' }).Count; $cdg = @($files | Where-Object { $_.name -match '\.cdg$' }).Count; $zip = @($files | Where-Object { $_.name -match '\.zip$' }).Count
Write-Host "  $($files.Count) files, $(Size $total): $mp3 .mp3, $cdg .cdg, $zip .zip"
try { $free = (New-Object IO.DriveInfo ([IO.Path]::GetPathRoot($target))).AvailableFreeSpace; if ($free -lt $total * 1.1) { Write-Host "  Only $(Size $free) is free on that drive: not enough. Nothing was downloaded."; return } } catch { }
$yes = (Ask "  Download them into $target ? Type Y and press Enter:").Trim()
if ($yes -notmatch '^[Yy]') { Write-Host '  Nothing was downloaded.'; return }
[IO.Directory]::CreateDirectory($target) | Out-Null

# where a file of the page goes on this computer; nothing may land outside the chosen folder
function Place($name) {
  $parts = @($name -split '/' | ForEach-Object { ($_ -replace '[<>:"|?*\\\x00-\x1f]', '_').TrimEnd(' ', '.') })
  if (-not $parts.Count -or ($parts | Where-Object { -not $_ -or $_ -eq '..' -or $_ -eq '.' })) { return $null }
  $to = [IO.Path]::GetFullPath((Join-Path $target ($parts -join '\')))
  if (-not $to.StartsWith($root, [StringComparison]::OrdinalIgnoreCase)) { return $null }
  return $to
}
$doneFile = Join-Path $target 'pooraoke-unpacked.txt'; $unpacked = @{}
if (Test-Path -LiteralPath $doneFile) { Get-Content -LiteralPath $doneFile | ForEach-Object { $unpacked[$_] = $true } }

$ia = if ($base -eq 'https://archive.org') { Get-Command ia-get -ErrorAction SilentlyContinue } else { $null }
$failed = 0; $got = 0; $had = 0
if ($ia) {
  Write-Host ''; Write-Host '  ia-get is installed: it does the downloading.'
  $exts = @($files | ForEach-Object { [IO.Path]::GetExtension($_.name) } | Sort-Object -Unique -CaseSensitive)      # a filter that matches nothing stops ia-get
  $filter = @(); foreach ($e in $exts) { $filter += '-f'; $filter += "*$e" }
  & $ia.Source -o $target @filter "https://archive.org/details/$id"
  if ($LASTEXITCODE -ne 0) { $failed = 1; Write-Host '  ia-get stopped before the end. Run this helper again: it carries on where it was.' }
} else {
  $curl = Get-Command curl.exe -ErrorAction SilentlyContinue; $i = 0
  Write-Host ''
  foreach ($f in $files) {
    $i++; $to = Place $f.name
    if (-not $to) { Write-Host "  [$i/$($files.Count)] skipped, its name cannot be used: $($f.name)"; $failed++; continue }
    if ($unpacked[$f.name]) { $had++; continue }
    if ((Test-Path -LiteralPath $to) -and ($f.size -eq 0 -or (Get-Item -LiteralPath $to).Length -eq $f.size)) { $had++; continue }
    if ((Test-Path -LiteralPath $to) -and $f.size -gt 0 -and (Get-Item -LiteralPath $to).Length -gt $f.size) { Remove-Item -LiteralPath $to -Force }
    Write-Host "  [$i/$($files.Count)] $($f.name) ($(Size $f.size))"
    $url = "$base/download/$id/" + (($f.name -split '/' | ForEach-Object { [uri]::EscapeDataString($_) }) -join '/')
    try {
      [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($to)) | Out-Null
      if ($curl) {
        $part = Test-Path -LiteralPath $to
        if ($part) { & $curl.Source -L --fail --silent --retry 4 --retry-delay 3 -C - -A $agent -o $to $url }      # carry on with a file that was cut off
        if (-not $part -or $LASTEXITCODE -ne 0) { if ($part) { Remove-Item -LiteralPath $to -Force -ErrorAction SilentlyContinue }; & $curl.Source -L --fail --silent --show-error --retry 4 --retry-delay 3 -A $agent -o $to $url }      # or from its start, where the server cannot carry on
        if ($LASTEXITCODE -ne 0) { throw "curl said $LASTEXITCODE" }
      }
      else { Invoke-WebRequest -Uri $url -OutFile $to -UserAgent $agent -UseBasicParsing }
      if ($f.size -gt 0 -and (Get-Item -LiteralPath $to).Length -ne $f.size) { throw 'it came out the wrong size' }
      $got++
    } catch { $failed++; Write-Host "      not downloaded: $($_.Exception.Message)" }
  }
}

# songs that came packed in .zip files are taken out (only song files, and only into the chosen folder), and the .zip is removed
Add-Type -AssemblyName System.IO.Compression.FileSystem
$opened = 0
foreach ($f in @($files | Where-Object { $_.name -match '\.zip$' })) {
  $zipAt = Place $f.name; if (-not $zipAt -or -not (Test-Path -LiteralPath $zipAt)) { continue }
  if ($f.size -gt 0 -and (Get-Item -LiteralPath $zipAt).Length -ne $f.size) { continue }      # not all of it is here yet
  $dir = [IO.Path]::GetDirectoryName($zipAt); $n = 0
  try {
    $z = [IO.Compression.ZipFile]::OpenRead($zipAt)
    try {
      foreach ($e in $z.Entries) {
        if (-not $e.Name -or $e.FullName -notmatch $song) { continue }
        $inside = @($e.FullName -split '[\\/]' | ForEach-Object { ($_ -replace '[<>:"|?*\x00-\x1f]', '_').TrimEnd(' ', '.') })
        if ($inside | Where-Object { -not $_ -or $_ -eq '..' -or $_ -eq '.' }) { continue }
        $to = [IO.Path]::GetFullPath((Join-Path $dir ($inside -join '\')))
        if (-not $to.StartsWith($root, [StringComparison]::OrdinalIgnoreCase)) { continue }
        [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($to)) | Out-Null
        [IO.Compression.ZipFileExtensions]::ExtractToFile($e, $to, $true); $n++
      }
    } finally { $z.Dispose() }
    if ($n) { Remove-Item -LiteralPath $zipAt -Force; Add-Content -LiteralPath $doneFile -Value $f.name; $opened++ }
  } catch { Write-Host "  could not unpack $($f.name): $($_.Exception.Message)" }
}

Write-Host ''
if (-not $ia) { Write-Host "  $got downloaded, $had were here already$(if ($failed) { ", $failed NOT downloaded (run this again to try those)" })." }
if ($opened) { Write-Host "  $opened .zip files unpacked." }
Write-Host "  The songs are in: $target"
Write-Host '  In Pooraoke press Add songs and choose that folder.'
if (-not $answers) { try { Start-Process explorer.exe $target } catch { } }
