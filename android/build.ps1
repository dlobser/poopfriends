# Builds an app out of the site:  the files are copied in, the debug APK is made and put in android\out.
#
#   powershell -ExecutionPolicy Bypass -File android\build.ps1 -Flavour flushed     ->  android\out\Flushed-debug.apk
#   powershell -ExecutionPolicy Bypass -File android\build.ps1 -Flavour arcade      ->  android\out\PoopFriends-debug.apk
#
# Run it again whenever the site has changed: the app holds a copy of the files as they are on disk at that moment.
#
# ON A PHONE
#   Over a cable: in the phone's Settings > About phone, tap "Build number" seven times; in Developer options turn on "USB debugging"; plug it in, say yes on the phone, then
#       adb install -r android\out\Flushed-debug.apk
#   (adb is in platform-tools of any Android SDK.) -r replaces an earlier copy and keeps its saved games.
#   Without a cable: get the .apk onto the phone, open it there, and allow that app to install unknown apps when Android asks.
#   What the app has to say:   adb logcat -s PoopFriends         (a file it misses is a line "404 /...")
#   Look inside it while it runs: chrome://inspect in Chrome on the computer (debug builds only).
#
# WHAT IT NEEDS: node, and Unity's Android support for its JDK 17, SDK and Gradle 9.3.1 (-Unity: another editor's AndroidPlayer folder). They are only read.
# The first build fetches the Android Gradle plugin's parts and androidx.webkit from Google's Maven repository and Maven Central; later ones work offline.
# These are debug builds, signed with this computer's debug key. A store needs a release build signed with a key of the owner's.
param(
    [Parameter(Mandatory = $true)][ValidateSet('flushed', 'arcade')][string]$Flavour,
    [string]$Unity = 'C:\Program Files\Unity\Hub\Editor\6000.6.6f1\Editor\Data\PlaybackEngines\AndroidPlayer',
    [switch]$Test          # also run the tests of the rules by which the app finds its files
)
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot
$names = @{ flushed = 'Flushed'; arcade = 'PoopFriends' }
$jdk = Join-Path $Unity 'OpenJDK'; $sdk = Join-Path $Unity 'SDK'; $gradle = Join-Path $Unity 'Tools\gradle'
$launcher = Get-ChildItem (Join-Path $gradle 'lib\gradle-launcher-*.jar') -ErrorAction SilentlyContinue | Select-Object -First 1
foreach ($p in @("$jdk\bin\java.exe", "$sdk\platforms\android-36\android.jar", "$sdk\build-tools\36.0.0")) { if (-not (Test-Path $p)) { throw "Not found: $p" } }
if (-not $launcher) { throw "Not found: Gradle in $gradle" }

& node (Join-Path $here 'bundle.mjs') $Flavour
if ($LASTEXITCODE) { throw 'The site could not be copied.' }

"sdk.dir=$($sdk.Replace('\', '\\').Replace(':', '\:'))" | Set-Content (Join-Path $here 'local.properties') -Encoding ascii
$cap = $Flavour.Substring(0, 1).ToUpper() + $Flavour.Substring(1)
$tasks = @(":app:assemble${cap}Debug"); if ($Test) { $tasks += ":app:test${cap}DebugUnitTest" }
$old = @{}; foreach ($v in 'JAVA_HOME', 'ANDROID_HOME', 'ANDROID_SDK_ROOT') { $old[$v] = [Environment]::GetEnvironmentVariable($v, 'Process') }
try {      # for this process only
    $env:JAVA_HOME = $jdk; $env:ANDROID_HOME = $sdk; $env:ANDROID_SDK_ROOT = $sdk
    & "$jdk\bin\java.exe" '-Xmx64m' '-classpath' $launcher.FullName 'org.gradle.launcher.GradleMain' '-p' $here '--no-daemon' '--max-workers=2' '--console=plain' @tasks
    $code = $LASTEXITCODE
} finally { foreach ($v in $old.Keys) { [Environment]::SetEnvironmentVariable($v, $old[$v], 'Process') } }
if ($code) { throw "Gradle failed ($code)." }

$out = Join-Path $here 'out'; New-Item -ItemType Directory -Force $out | Out-Null
$apk = Join-Path $out "$($names[$Flavour])-debug.apk"
Copy-Item (Join-Path $here "app\build\outputs\apk\$Flavour\debug\app-$Flavour-debug.apk") $apk -Force
'{0}  {1:N2} MB' -f $apk, ((Get-Item $apk).Length / 1MB)
