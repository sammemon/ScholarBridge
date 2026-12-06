param(
    [Parameter(Mandatory)][string]$Apk,
    [Parameter(Mandatory)][string]$Serial,
    [string]$Adb = "adb",
    [string]$Screenshot
)
$ErrorActionPreference = "Stop"
$resolvedApk = (Resolve-Path -LiteralPath $Apk).Path
if ((& $Adb -s $Serial shell getprop sys.boot_completed) -ne "1") {
    throw "Wait for the Android home screen before launching the preview."
}

# Match the emulator's primary ABI. Translated arm64 code alone does not
# provide the x86_64 libraries that the React Native loader requests.
$abi = (& $Adb -s $Serial shell getprop ro.product.cpu.abi).Trim()
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::OpenRead($resolvedApk)
try {
    if ($null -eq $archive.GetEntry("lib/$abi/libreactnative.so")) {
        throw "This device needs an APK containing lib/$abi/libreactnative.so."
    }
} finally { $archive.Dispose() }

& $Adb -s $Serial install -r $resolvedApk
if ($LASTEXITCODE) { throw "Android could not install the APK." }
& $Adb -s $Serial shell input keyevent KEYCODE_WAKEUP
& $Adb -s $Serial shell wm dismiss-keyguard
& $Adb -s $Serial shell am start -W -n pk.edu.muet.scholarbridge/.MainActivity
if ($LASTEXITCODE) { throw "Android could not start ScholarBridge." }

$deadline = (Get-Date).AddMinutes(2)
do {
    Start-Sleep 3
    & $Adb -s $Serial shell uiautomator dump /sdcard/scholarbridge-preview.xml | Out-Null
    if ($LASTEXITCODE) { continue }
    $xml = (& $Adb -s $Serial shell cat /sdcard/scholarbridge-preview.xml) -join ""
    if ($xml -match 'package="pk.edu.muet.scholarbridge"' -and
        $xml -match 'Get started|Sign in|Welcome,|Register') {
        if ($Screenshot) {
            & $Adb -s $Serial shell screencap -p /sdcard/scholarbridge-preview.png
            & $Adb -s $Serial pull /sdcard/scholarbridge-preview.png $Screenshot
            if ($LASTEXITCODE) { throw "Could not retrieve the native screenshot." }
        }
        Write-Output "Verified ScholarBridge rendered its native controls on $Serial."
        return
    }
} while ((Get-Date) -lt $deadline)
throw "The native screen did not render. Inspect adb logcat for AndroidRuntime and ReactNativeJS errors."

