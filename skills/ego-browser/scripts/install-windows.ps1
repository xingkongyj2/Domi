$ErrorActionPreference = 'Stop'

if ($env:OS -ne 'Windows_NT') {
    throw 'Ego Lite needs a local Windows desktop for this installer.'
}

function Find-EgoBrowser {
    $command = Get-Command ego-browser.exe -CommandType Application -ErrorAction SilentlyContinue
    if ($command) { return $command.Source }

    foreach ($root in @($env:LOCALAPPDATA, $env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:ProgramW6432)) {
        if (-not $root) { continue }
        $application = Join-Path $root 'Citro Labs\ego lite\Application'
        $browser = Join-Path $application 'ego.exe'
        if (-not (Test-Path -LiteralPath $browser -PathType Leaf)) { continue }
        $info = [Diagnostics.FileVersionInfo]::GetVersionInfo($browser)
        $version = '{0}.{1}.{2}.{3}' -f $info.FileMajorPart, $info.FileMinorPart, $info.FileBuildPart, $info.FilePrivatePart
        $cli = Join-Path $application "$version\ego-browser.exe"
        if (Test-Path -LiteralPath $cli -PathType Leaf) { return $cli }
    }
}

$existing = Find-EgoBrowser
if ($existing) {
    $existing
    exit 0
}

$staging = Join-Path ([IO.Path]::GetTempPath()) "ego-lite-install-$([Guid]::NewGuid())"
New-Item -ItemType Directory -Path $staging | Out-Null
try {
    $installer = Join-Path $staging 'egoliteSetup.exe'
    Invoke-WebRequest -UseBasicParsing -Uri 'https://cdn.ego.app/setup/windows/x64/egoliteSetup.exe' `
        -OutFile $installer -TimeoutSec 600
    $signature = Get-AuthenticodeSignature -LiteralPath $installer
    if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch '(?:^|,\s*)O="?CITRO LABS PTE\. LIMITED"?(?:,|$)') {
        throw 'The Ego Lite installer signature could not be verified.'
    }

    $process = Start-Process -FilePath $installer -ArgumentList '--silent=allow-uac' -PassThru
    try {
        $process.WaitForExit()
        if ($process.ExitCode -ne 0) { throw "Ego Lite setup exited with code $($process.ExitCode)." }
    } finally {
        $process.Dispose()
    }
    $cli = Find-EgoBrowser
    if (-not $cli) { throw 'Setup finished, but ego-browser.exe was not found.' }
    Start-Process -FilePath $cli -ArgumentList 'onboarding'
    $cli
} finally {
    Remove-Item -LiteralPath $staging -Recurse -Force
}
