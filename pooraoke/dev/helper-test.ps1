# The download helper (tools/get-karaoke-songs.cmd) against a STAND-IN for the Internet Archive on the home test server: made-up files,
# nothing from the real Archive. Builds the stand-in under dev/fake-archive, runs the helper twice, checks, and removes everything.
#   powershell -NoProfile -File dev\helper-test.ps1 <a scratch folder>
param([string]$Scratch)
$ErrorActionPreference = 'Stop'; $here = Split-Path -Parent $MyInvocation.MyCommand.Path; $bad = 0
function Check($name, $ok, $more = '') { if (-not $ok) { $script:bad++ }; Write-Host ("{0} {1}  {2}" -f $(if ($ok) { 'ok  ' } else { 'FAIL' }), $name, $more) }
$fake = Join-Path $here 'fake-archive'; $item = Join-Path $fake 'download\made-up-songs'; $out = Join-Path $Scratch 'helper-out'
Remove-Item -Recurse -Force $fake, $out -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force (Join-Path $item 'Disc 1') | Out-Null
function Put($rel, $n) { $p = Join-Path $item $rel; [IO.File]::WriteAllBytes($p, (New-Object byte[] $n)); return $n }
$a = Put 'Disc 1\Aunt Mo - Soggy Bicycle.mp3' 2000; $b = Put 'Disc 1\Aunt Mo - Soggy Bicycle.cdg' 500; $c = Put "Salt & Vinegar - What's Up #1.mp3" 1000; $d = Put "Salt & Vinegar - What's Up #1.cdg" 300
Put 'Disc 1\Aunt Mo - Soggy Bicycle_64kb.mp3' 700 | Out-Null; Put 'notes.txt' 10 | Out-Null
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
$zipAt = Join-Path $item 'Big Trev - Damp Towel.zip'; $z = [IO.Compression.ZipFile]::Open($zipAt, 'Create')
foreach ($n in 'Big Trev - Damp Towel.mp3', 'Big Trev - Damp Towel.cdg', 'readme.exe', '../escaped.mp3', 'sub/inner.mp3') { $e = $z.CreateEntry($n); $s = $e.Open(); $s.Write((New-Object byte[] 64), 0, 64); $s.Dispose() }
$z.Dispose(); $zs = (Get-Item $zipAt).Length
$x = "<files>`n" +
  "<file name=`"Disc 1/Aunt Mo - Soggy Bicycle.mp3`" source=`"original`"><size>$a</size></file>`n<file name=`"Disc 1/Aunt Mo - Soggy Bicycle.cdg`" source=`"original`"><size>$b</size></file>`n" +
  "<file name=`"Disc 1/Aunt Mo - Soggy Bicycle_64kb.mp3`" source=`"derivative`"><size>700</size></file>`n" +
  "<file name=`"Salt &amp; Vinegar - What's Up #1.mp3`" source=`"original`"><size>$c</size></file>`n<file name=`"Salt &amp; Vinegar - What's Up #1.cdg`" source=`"original`"><size>$d</size></file>`n" +
  "<file name=`"Big Trev - Damp Towel.zip`" source=`"original`"><size>$zs</size></file>`n<file name=`"notes.txt`" source=`"original`"><size>10</size></file>`n" +
  "<file name=`"../outside.mp3`" source=`"original`"><size>5</size></file>`n<file name=`"Gone - Missing.mp3`" source=`"original`"><size>5</size></file>`n</files>"
[IO.File]::WriteAllText((Join-Path $item 'made-up-songs_files.xml'), $x)
try {
  $env:POORAOKE_ARCHIVE = 'http://127.0.0.1:8377/pooraoke/dev/fake-archive'; $cmd = Join-Path $here '..\tools\get-karaoke-songs.cmd'
  $env:POORAOKE_ANSWERS = "https://archive.org/details/made-up-songs|$out|Y"
  $one = (& cmd.exe /c "`"$cmd`" 2>&1" | Out-String); $t = Join-Path $out 'made-up-songs'
  Check 'it says what is there' ($one -match '7 files' -and $one -match '4 \.mp3, 2 \.cdg, 1 \.zip') (($one -split "`n" | Where-Object { $_ -match 'files,' }) -join '').Trim()
  Check 'first run: five downloaded, two not' ($one -match '5 downloaded, 0 were here already, 2 NOT downloaded') (($one -split "`n" | Where-Object { $_ -match 'downloaded,' }) -join '').Trim()
  Check 'the songs are there at their sizes' ((Get-Item -LiteralPath "$t\Disc 1\Aunt Mo - Soggy Bicycle.mp3").Length -eq $a -and (Get-Item -LiteralPath "$t\Salt & Vinegar - What's Up #1.mp3").Length -eq $c -and (Get-Item -LiteralPath "$t\Salt & Vinegar - What's Up #1.cdg").Length -eq $d)
  Check 'the smaller copy and the text file were left' (-not (Test-Path -LiteralPath "$t\Disc 1\Aunt Mo - Soggy Bicycle_64kb.mp3") -and -not (Test-Path -LiteralPath "$t\notes.txt"))
  Check 'the zip was unpacked: songs only, and it is gone' ((Test-Path -LiteralPath "$t\Big Trev - Damp Towel.mp3") -and (Test-Path -LiteralPath "$t\Big Trev - Damp Towel.cdg") -and (Test-Path -LiteralPath "$t\sub\inner.mp3") -and -not (Test-Path -LiteralPath "$t\readme.exe") -and -not (Test-Path -LiteralPath "$t\Big Trev - Damp Towel.zip"))
  Check 'nothing landed outside the folder' (-not (Test-Path -LiteralPath "$out\escaped.mp3") -and -not (Test-Path -LiteralPath "$out\outside.mp3") -and @(Get-ChildItem -LiteralPath $out).Count -eq 1)
  $two = (& cmd.exe /c "`"$cmd`" 2>&1" | Out-String)
  Check 'second run: nothing fetched again' ($two -match '0 downloaded, 5 were here already, 2 NOT downloaded') (($two -split "`n" | Where-Object { $_ -match 'downloaded,' }) -join '').Trim()
  [IO.File]::WriteAllBytes("$t\Disc 1\Aunt Mo - Soggy Bicycle.mp3", (New-Object byte[] 900))      # a download that was cut off
  $three = (& cmd.exe /c "`"$cmd`" 2>&1" | Out-String)
  Check 'a cut-off file is finished' ($three -match '1 downloaded, 4 were here already' -and (Get-Item -LiteralPath "$t\Disc 1\Aunt Mo - Soggy Bicycle.mp3").Length -eq $a) (($three -split "`n" | Where-Object { $_ -match 'downloaded,' }) -join '').Trim()
  $env:POORAOKE_ANSWERS = "not an address at all|$out|Y"; $four = (& cmd.exe /c "`"$cmd`" 2>&1" | Out-String); Check 'a wrong address is refused' ($four -match 'not the address of an Internet Archive page')
  $env:POORAOKE_ANSWERS = "https://archive.org/details/no-such-item|$out|Y"; $five = (& cmd.exe /c "`"$cmd`" 2>&1" | Out-String); Check 'a page that is not there says so' ($five -match 'did not answer' -and -not (Test-Path -LiteralPath "$out\no-such-item"))
  $env:POORAOKE_ANSWERS = "https://archive.org/details/made-up-songs|$out\other|N"; $six = (& cmd.exe /c "`"$cmd`" 2>&1" | Out-String); Check 'No means nothing is downloaded' ($six -match 'Nothing was downloaded' -and -not (Test-Path -LiteralPath "$out\other"))
} finally { Remove-Item -Recurse -Force $fake, $out -ErrorAction SilentlyContinue; $env:POORAOKE_ARCHIVE = $null; $env:POORAOKE_ANSWERS = $null }
Write-Host $(if ($bad) { "$bad FAILED" } else { 'all good' }); exit $bad
