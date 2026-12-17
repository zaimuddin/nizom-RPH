<#
.SYNOPSIS
    Skrip Sejagat Pemasangan, Kemas Kini & Pemulihan nizom RPH Menggunakan Portable Bun + CLASP.
.DESCRIPTION
    Menyokong 3 mod operasi:
      - Install  : Pemasangan baharu (push kod dari GitHub Release + cipta 2 deployment Owner Relay & UI Web App).
      - Update   : Kemas kini daripada GitHub Release terkini dengan sandaran automatik & semakan SHA-256.
      - Rollback : Pulihkan kod dan kedua-dua deployment daripada folder sandaran terdahulu.
    NOTA: Skrip ini menggunakan bun.exe mudah alih (tanpa memerlukan Node.js/npm global atau hak Administrator)
          dan tidak mengubah deploy-ustaz.ps1.
#>
[CmdletBinding()]
param(
    [ValidateSet("Install", "Update", "Rollback")]
    [string]$Mode = "Update",

    [string]$ConfigPath = "",
    [string]$Tag = "latest",
    [string]$ScriptId = "",
    [string]$OwnerRelayId = "",
    [string]$UiDeploymentId = "",
    [string]$GithubRepo = "",
    [string]$ClaspUser = "",

    [ValidateSet("DOMAIN", "ANYONE")]
    [string]$UiAccess = "",

    [switch]$SkipBackup
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$PSDefaultParameterValues['Out-File:Encoding'] = 'utf8'
try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 -bor [Net.SecurityProtocolType]::Tls13
} catch {
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
}

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoRoot = Split-Path -Parent $scriptDir
if ([string]::IsNullOrWhiteSpace($ConfigPath)) {
    $ConfigPath = Join-Path $scriptDir "nizom-deploy.config.json"
}
$logDir = Join-Path $scriptDir "logs"
if (-not (Test-Path $logDir)) {
    New-Item -ItemType Directory -Path $logDir -Force | Out-Null
}
$logFile = Join-Path $logDir ("deploy-log-" + (Get-Date -Format "yyyyMMdd-HHmmss") + ".txt")

function Write-Log {
    param(
        [string]$Message,
        [ValidateSet("Info", "Success", "Warning", "Error")]
        [string]$Level = "Info"
    )
    $ts = Get-Date -Format "HH:mm:ss"
    $line = "[$ts] [$Level] $Message"
    switch ($Level) {
        "Success" { Write-Host $line -ForegroundColor Green }
        "Warning" { Write-Host $line -ForegroundColor Yellow }
        "Error"   { Write-Host $line -ForegroundColor Red }
        default   { Write-Host $line -ForegroundColor Cyan }
    }
    Add-Content -Path $logFile -Value $line -Encoding UTF8
}

function Get-ObjProp {
    param($Obj, [string]$PropName, $DefaultVal = $null)
    if ($null -eq $Obj) { return $DefaultVal }
    $prop = $Obj.PSObject.Properties[$PropName]
    if ($null -ne $prop) { return $prop.Value }
    return $DefaultVal
}

function Load-DeployConfig {
    param([string]$Path)
    $cfg = [ordered]@{
        githubRepo             = "zaimuddin/nizom-RPH"
        scriptId               = ""
        ownerRelayDeploymentId = ""
        uiDeploymentId         = ""
        claspUser              = ""
        uiAccess               = "DOMAIN"
        autoBackup             = $true
    }
    if (Test-Path $Path) {
        try {
            $raw = Get-Content -Path $Path -Raw -Encoding UTF8 | ConvertFrom-Json
            $vRepo = Get-ObjProp $raw "githubRepo" ""; if ($vRepo) { $cfg.githubRepo = [string]$vRepo }
            $vSid  = Get-ObjProp $raw "scriptId" ""; if ($vSid) { $cfg.scriptId = [string]$vSid }
            $vRel  = Get-ObjProp $raw "ownerRelayDeploymentId" ""; if ($vRel) { $cfg.ownerRelayDeploymentId = [string]$vRel }
            $vUi   = Get-ObjProp $raw "uiDeploymentId" ""; if ($vUi) { $cfg.uiDeploymentId = [string]$vUi }
            $vUsr  = Get-ObjProp $raw "claspUser" $null; if ($null -ne $vUsr) { $cfg.claspUser = [string]$vUsr }
            $vAcc  = Get-ObjProp $raw "uiAccess" ""; if ($vAcc) { $cfg.uiAccess = [string]$vAcc }
            $vBak  = Get-ObjProp $raw "autoBackup" $null; if ($null -ne $vBak) { $cfg.autoBackup = [bool]$vBak }
        } catch {
            Write-Log "Amaran: Gagal membaca fail konfigurasi ($Path): $($_.Exception.Message)" "Warning"
        }
    }
    return $cfg
}

function Save-DeployConfig {
    param([System.Collections.IDictionary]$Config, [string]$Path)
    $json = $Config | ConvertTo-Json -Depth 4
    Set-Content -Path $Path -Value $json -Encoding UTF8
    Write-Log "Konfigurasi disimpan ke: $Path" "Success"
}

function Ensure-BunExecutable {
    $cmd = Get-Command bun -ErrorAction SilentlyContinue
    if ($cmd) {
        Write-Log "Bun ditemui dalam PATH: $($cmd.Source)" "Info"
        return $cmd.Source
    }

    $localDir = Join-Path $env:LOCALAPPDATA "nizom-rph\bin"
    $localBun = Join-Path $localDir "bun.exe"
    if (Test-Path $localBun) {
        Write-Log "Bun mudah alih ditemui: $localBun" "Info"
        return $localBun
    }

    Write-Log "bun.exe belum dipasang. Memuat turun Bun Windows x64 mudah alih..." "Warning"
    New-Item -ItemType Directory -Path $localDir -Force | Out-Null
    $zipPath = Join-Path $env:TEMP ("bun-win-x64-" + (Get-Date -Format "yyyyMMddHHmmss") + ".zip")
    $extractPath = Join-Path $env:TEMP ("bun-extract-" + (Get-Date -Format "yyyyMMddHHmmss"))

    try {
        Invoke-WebRequest -Uri "https://github.com/oven-sh/bun/releases/latest/download/bun-windows-x64.zip" -OutFile $zipPath -UseBasicParsing
        Expand-Archive -Path $zipPath -DestinationPath $extractPath -Force
        $foundExe = Get-ChildItem -Path $extractPath -Recurse -Filter "bun.exe" | Select-Object -First 1
        if (-not $foundExe) {
            throw "bun.exe tidak dijumpai dalam arkib muat turun."
        }
        Copy-Item -Path $foundExe.FullName -Destination $localBun -Force
        Write-Log "Bun mudah alih berjaya disediakan di: $localBun" "Success"
        return $localBun
    } finally {
        Remove-Item -Path $zipPath -Force -ErrorAction SilentlyContinue
        Remove-Item -Path $extractPath -Recurse -Force -ErrorAction SilentlyContinue
    }
}

function Invoke-ClaspCommand {
    param(
        [string]$BunPath,
        [string[]]$ClaspArgs,
        [string]$UserProfile = "",
        [switch]$AllowFailure
    )
    $fullArgs = @("x", "--bun", "@google/clasp")
    if (-not [string]::IsNullOrWhiteSpace($UserProfile)) {
        $fullArgs += @("--user", $UserProfile)
    }
    $fullArgs += $ClaspArgs

    Write-Log ("Menjalankan: bun " + ($fullArgs -join " ")) "Info"
    $outputLines = @()
    & $BunPath @fullArgs 2>&1 | ForEach-Object {
        $txt = [string]$_
        $outputLines += $txt
        Write-Log ("  " + $txt) "Info"
    }
    $exitCode = $LASTEXITCODE
    if (($exitCode -ne 0) -and (-not $AllowFailure)) {
        throw "Perintah CLASP gagal (Exit Code $exitCode): $($ClaspArgs -join ' ')"
    }
    return @{
        ExitCode = $exitCode
        Lines    = $outputLines
        Text     = ($outputLines -join "`n")
    }
}

function Ensure-ClaspAuthenticated {
    param([string]$BunPath, [string]$UserProfile)
    $rcPath = Join-Path $env:USERPROFILE ".clasprc.json"
    if (-not [string]::IsNullOrWhiteSpace($UserProfile)) {
        $rcPath = Join-Path $env:USERPROFILE (".clasprc-" + $UserProfile + ".json")
    }
    if (-not (Test-Path $rcPath)) {
        Write-Log "Sesi CLASP belum ditemui ($rcPath). Memulakan 'clasp login'..." "Warning"
        Invoke-ClaspCommand -BunPath $BunPath -ClaspArgs @("login") -UserProfile $UserProfile | Out-Null
    }
}

function Get-ReleaseManifestData {
    param([string]$Repo, [string]$ReleaseTag)
    $cleanRepo = $Repo.Trim().Trim('/')
    if ([string]::IsNullOrWhiteSpace($ReleaseTag) -or $ReleaseTag -eq "latest") {
        $manifestUrl = "https://github.com/$cleanRepo/releases/latest/download/release-manifest.json"
    } else {
        $manifestUrl = "https://github.com/$cleanRepo/releases/download/$ReleaseTag/release-manifest.json"
    }
    Write-Log "Memuat turun release-manifest.json dari: $manifestUrl" "Info"
    $resp = Invoke-WebRequest -Uri $manifestUrl -UseBasicParsing -Headers @{ "User-Agent" = "nizom-rph-deployer/2.0" }
    $manifest = $resp.Content | ConvertFrom-Json
    if (-not $manifest.version -or -not $manifest.bundleUrl) {
        throw "release-manifest.json tidak lengkap (tiada medan version atau bundleUrl)."
    }
    Write-Log "Release ditemui: v$($manifest.version) ($($manifest.tag))" "Success"
    return $manifest
}

function Download-VerifiedReleaseBundle {
    param($Manifest, [string]$TargetStagingDir)
    $zipFile = Join-Path $env:TEMP ("nizom-bundle-" + (Get-Date -Format "yyyyMMddHHmmss") + ".zip")
    try {
        Write-Log "Memuat turun arkib kod GAS: $($Manifest.bundleUrl)" "Info"
        Invoke-WebRequest -Uri $Manifest.bundleUrl -OutFile $zipFile -UseBasicParsing -Headers @{ "User-Agent" = "nizom-rph-deployer/2.0" }

        $actualHash = (Get-FileHash -Path $zipFile -Algorithm SHA256).Hash.ToLower()
        $expectedHash = ([string]$Manifest.bundleSha256).Trim().ToLower()
        if ([string]::IsNullOrWhiteSpace($expectedHash)) {
            throw "bundleSha256 tiada dalam release-manifest.json — dibatalkan atas sebab keselamatan."
        }
        if ($actualHash -ne $expectedHash) {
            throw "Semakan integriti SHA-256 GAGAL! Dijangka: $expectedHash | Diterima: $actualHash"
        }
        Write-Log "Pengesahan integriti SHA-256 LULUS ($actualHash)." "Success"

        if (Test-Path $TargetStagingDir) {
            Remove-Item -Path $TargetStagingDir -Recurse -Force
        }
        New-Item -ItemType Directory -Path $TargetStagingDir -Force | Out-Null
        Expand-Archive -Path $zipFile -DestinationPath $TargetStagingDir -Force
    } finally {
        Remove-Item -Path $zipFile -Force -ErrorAction SilentlyContinue
    }
}

function Write-ClaspJsonInStaging {
    param([string]$StagingDir, [string]$TargetScriptId)
    $claspObj = [ordered]@{
        scriptId         = $TargetScriptId
        rootDir          = ""
        scriptExtensions = @(".js", ".gs")
        htmlExtensions   = @(".html")
        jsonExtensions   = @(".json")
        filePushOrder    = @()
    }
    $claspPath = Join-Path $StagingDir ".clasp.json"
    Set-Content -Path $claspPath -Value ($claspObj | ConvertTo-Json -Depth 4) -Encoding UTF8
}

function Backup-CurrentGasProject {
    param([string]$BunPath, [string]$TargetScriptId, [string]$UserProfile)
    $backupRoot = Join-Path $scriptDir "backups"
    $stamp = Get-Date -Format "yyyyMMdd-HHmmss"
    $backupDir = Join-Path $backupRoot $stamp
    New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
    Write-ClaspJsonInStaging -StagingDir $backupDir -TargetScriptId $TargetScriptId

    Write-Log "Mengambil sandaran kod GAS semasa (clasp pull) ke: $backupDir" "Info"
    Push-Location $backupDir
    try {
        Invoke-ClaspCommand -BunPath $BunPath -ClaspArgs @("pull") -UserProfile $UserProfile | Out-Null
    } finally {
        Pop-Location
    }
    Write-Log "Sandaran selesai disimpan di: $backupDir" "Success"
    return $backupDir
}

function Set-ManifestVariantInStaging {
    param(
        [string]$StagingDir,
        [ValidateSet("OwnerRelay", "UiWebApp")]
        [string]$Variant,
        [string]$UiAccessMode = "DOMAIN"
    )
    $srcName = if ($Variant -eq "OwnerRelay") { "appsscript-ownerrelay.json" } else { "appsscript-uideployment.json" }
    $srcPath = Join-Path $StagingDir $srcName
    $dstPath = Join-Path $StagingDir "appsscript.json"
    if (-not (Test-Path $srcPath)) {
        throw "Fail varian manifest tidak ditemui dalam bundle: $srcName"
    }

    if ($Variant -eq "UiWebApp" -and $UiAccessMode -eq "ANYONE") {
        $manifestObj = Get-Content -Path $srcPath -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($manifestObj.webapp) {
            $manifestObj.webapp.access = "ANYONE"
        }
        Set-Content -Path $dstPath -Value ($manifestObj | ConvertTo-Json -Depth 6) -Encoding UTF8
    } else {
        Copy-Item -Path $srcPath -Destination $dstPath -Force
    }
}

function Extract-DeploymentIdFromOutput {
    param([string]$Text)
    $m = [regex]::Match($Text, "-\s+(AKfycb[A-Za-z0-9_-]+)\s+@")
    if ($m.Success) { return $m.Groups[1].Value }
    $m2 = [regex]::Match($Text, "(AKfycb[A-Za-z0-9_-]{20,})")
    if ($m2.Success) { return $m2.Groups[1].Value }
    return ""
}

function Deploy-DualPhaseFromStaging {
    param(
        [string]$BunPath,
        [string]$StagingDir,
        [string]$VersionLabel,
        [string]$OwnerRelayDepId,
        [string]$UiDepId,
        [string]$UiAccessMode,
        [string]$UserProfile,
        [bool]$CreateNewDeployments = $false
    )
    $outOwnerId = $OwnerRelayDepId
    $outUiId = $UiDepId

    Push-Location $StagingDir
    try {
        # FASA 1: Owner Relay (USER_DEPLOYING + ANYONE_ANONYMOUS)
        Write-Log "========== FASA 1: OWNER RELAY ==========" "Info"
        Set-ManifestVariantInStaging -StagingDir $StagingDir -Variant "OwnerRelay"
        Invoke-ClaspCommand -BunPath $BunPath -ClaspArgs @("push", "--force") -UserProfile $UserProfile | Out-Null

        if ($CreateNewDeployments -or [string]::IsNullOrWhiteSpace($outOwnerId)) {
            $dep1 = Invoke-ClaspCommand -BunPath $BunPath -ClaspArgs @("deploy", "--description", "Owner Relay $VersionLabel") -UserProfile $UserProfile
            $outOwnerId = Extract-DeploymentIdFromOutput -Text $dep1.Text
            if ([string]::IsNullOrWhiteSpace($outOwnerId)) {
                throw "Gagal mengekstrak Owner Relay Deployment ID daripada output clasp deploy."
            }
            Write-Log "Owner Relay Deployment ID baharu: $outOwnerId" "Success"
        } else {
            Invoke-ClaspCommand -BunPath $BunPath -ClaspArgs @("deploy", "--deploymentId", $outOwnerId, "--description", "Owner Relay $VersionLabel") -UserProfile $UserProfile | Out-Null
            Write-Log "Owner Relay dikemaskini ($outOwnerId)." "Success"
        }

        # FASA 2: UI Web App (USER_ACCESSING + DOMAIN/ANYONE)
        Write-Log "========== FASA 2: UI WEB APP ==========" "Info"
        Set-ManifestVariantInStaging -StagingDir $StagingDir -Variant "UiWebApp" -UiAccessMode $UiAccessMode
        Invoke-ClaspCommand -BunPath $BunPath -ClaspArgs @("push", "--force") -UserProfile $UserProfile | Out-Null

        if ($CreateNewDeployments -or [string]::IsNullOrWhiteSpace($outUiId)) {
            $dep2 = Invoke-ClaspCommand -BunPath $BunPath -ClaspArgs @("deploy", "--description", "UI Web App $VersionLabel") -UserProfile $UserProfile
            $outUiId = Extract-DeploymentIdFromOutput -Text $dep2.Text
            if ([string]::IsNullOrWhiteSpace($outUiId)) {
                throw "Gagal mengekstrak UI Web App Deployment ID daripada output clasp deploy."
            }
            Write-Log "UI Web App Deployment ID baharu: $outUiId" "Success"
        } else {
            Invoke-ClaspCommand -BunPath $BunPath -ClaspArgs @("deploy", "--deploymentId", $outUiId, "--description", "UI Web App $VersionLabel") -UserProfile $UserProfile | Out-Null
            Write-Log "UI Web App dikemaskini ($outUiId)." "Success"
        }
    } finally {
        Pop-Location
    }

    return @{
        OwnerRelayDeploymentId = $outOwnerId
        UiDeploymentId         = $outUiId
        OwnerRelayExecUrl      = "https://script.google.com/macros/s/$outOwnerId/exec"
        UiExecUrl              = "https://script.google.com/macros/s/$outUiId/exec"
    }
}

# ========================================
# PELAKSANAAN UTAMA
# ========================================

Write-Log "Memulakan nizom RPH Deployer (Mod: $Mode)" "Info"
$cfg = Load-DeployConfig -Path $ConfigPath

if (-not [string]::IsNullOrWhiteSpace($GithubRepo))     { $cfg.githubRepo = $GithubRepo.Trim() }
if (-not [string]::IsNullOrWhiteSpace($ScriptId))       { $cfg.scriptId = $ScriptId.Trim() }
if (-not [string]::IsNullOrWhiteSpace($OwnerRelayId))   { $cfg.ownerRelayDeploymentId = $OwnerRelayId.Trim() }
if (-not [string]::IsNullOrWhiteSpace($UiDeploymentId)) { $cfg.uiDeploymentId = $UiDeploymentId.Trim() }
if (-not [string]::IsNullOrWhiteSpace($ClaspUser))      { $cfg.claspUser = $ClaspUser.Trim() }
if (-not [string]::IsNullOrWhiteSpace($UiAccess))       { $cfg.uiAccess = $UiAccess.Trim() }

if ([string]::IsNullOrWhiteSpace($cfg.scriptId)) {
    $cfg.scriptId = (Read-Host "Masukkan GAS Script ID projek Sheet Sistem sekolah").Trim()
}
if ([string]::IsNullOrWhiteSpace($cfg.scriptId)) {
    throw "Script ID wajib diisi."
}

$bunExe = Ensure-BunExecutable
Ensure-ClaspAuthenticated -BunPath $bunExe -UserProfile $cfg.claspUser

$stagingDir = Join-Path $env:TEMP ("nizom-staging-" + (Get-Date -Format "yyyyMMddHHmmss"))

try {
    if ($Mode -eq "Rollback") {
        $backupRoot = Join-Path $scriptDir "backups"
        if (-not (Test-Path $backupRoot)) {
            throw "Tiada folder sandaran ditemui di $backupRoot."
        }
        $backupList = @(Get-ChildItem -Path $backupRoot -Directory | Sort-Object Name -Descending)
        if ($backupList.Count -eq 0) {
            throw "Tiada versi sandaran ditemui dalam $backupRoot."
        }
        Write-Host "`nSenarai Sandaran Tersedia:" -ForegroundColor Yellow
        for ($i = 0; $i -lt $backupList.Count; $i++) {
            Write-Host ("  [{0}] {1}" -f ($i + 1), $backupList[$i].Name)
        }
        $pickRaw = Read-Host "Pilih nombor sandaran untuk dipulihkan (Enter untuk #1 terkini)"
        $pickIdx = if ([string]::IsNullOrWhiteSpace($pickRaw)) { 0 } else { ([int]$pickRaw) - 1 }
        if ($pickIdx -lt 0 -or $pickIdx -ge $backupList.Count) {
            throw "Pilihan sandaran tidak sah."
        }
        $chosenBackup = $backupList[$pickIdx].FullName
        New-Item -ItemType Directory -Path $stagingDir -Force | Out-Null
        Copy-Item -Path (Join-Path $chosenBackup "*") -Destination $stagingDir -Recurse -Force
        Write-ClaspJsonInStaging -StagingDir $stagingDir -TargetScriptId $cfg.scriptId

        # Pastikan fail varian manifest tersedia dalam staging jika sandaran lama tidak lengkap
        foreach ($vFile in @("appsscript-ownerrelay.json", "appsscript-uideployment.json")) {
            $dstV = Join-Path $stagingDir $vFile
            $rootV = Join-Path $repoRoot $vFile
            if ((-not (Test-Path $dstV)) -and (Test-Path $rootV)) {
                Copy-Item -Path $rootV -Destination $dstV -Force
            }
        }

        $res = Deploy-DualPhaseFromStaging `
            -BunPath $bunExe `
            -StagingDir $stagingDir `
            -VersionLabel ("Rollback-" + $backupList[$pickIdx].Name) `
            -OwnerRelayDepId $cfg.ownerRelayDeploymentId `
            -UiDepId $cfg.uiDeploymentId `
            -UiAccessMode $cfg.uiAccess `
            -UserProfile $cfg.claspUser `
            -CreateNewDeployments $false

        Write-Log "PEMULIHAN (ROLLBACK) SELESAI!" "Success"
        Write-Log "UI Web App URL: $($res.UiExecUrl)" "Info"
    }
    elseif ($Mode -eq "Install") {
        $manifest = Get-ReleaseManifestData -Repo $cfg.githubRepo -ReleaseTag $Tag
        Download-VerifiedReleaseBundle -Manifest $manifest -TargetStagingDir $stagingDir
        Write-ClaspJsonInStaging -StagingDir $stagingDir -TargetScriptId $cfg.scriptId

        $res = Deploy-DualPhaseFromStaging `
            -BunPath $bunExe `
            -StagingDir $stagingDir `
            -VersionLabel $manifest.tag `
            -OwnerRelayDepId "" `
            -UiDepId "" `
            -UiAccessMode $cfg.uiAccess `
            -UserProfile $cfg.claspUser `
            -CreateNewDeployments $true

        $cfg.ownerRelayDeploymentId = $res.OwnerRelayDeploymentId
        $cfg.uiDeploymentId = $res.UiDeploymentId
        Save-DeployConfig -Config $cfg -Path $ConfigPath

        Write-Host "`n================================================================" -ForegroundColor Green
        Write-Host " PEMASANGAN DUAL DEPLOYMENT BERJAYA ($($manifest.tag))" -ForegroundColor Green
        Write-Host " Tampal maklumat ini ke Langkah 3 Bestari Pemasangan:" -ForegroundColor White
        Write-Host "  - Owner Relay URL (B12) : $($res.OwnerRelayExecUrl)" -ForegroundColor Cyan
        Write-Host "  - Owner Relay ID  (B19) : $($res.OwnerRelayDeploymentId)" -ForegroundColor Cyan
        Write-Host "  - UI Web App URL  (B11) : $($res.UiExecUrl)" -ForegroundColor Cyan
        Write-Host "  - UI Deploy ID    (B10) : $($res.UiDeploymentId)" -ForegroundColor Cyan
        Write-Host "================================================================`n" -ForegroundColor Green
    }
    else {
        # Mod Update
        if ([string]::IsNullOrWhiteSpace($cfg.ownerRelayDeploymentId)) {
            $cfg.ownerRelayDeploymentId = (Read-Host "Masukkan Owner Relay Deployment ID (sel B19)").Trim()
        }
        if ([string]::IsNullOrWhiteSpace($cfg.uiDeploymentId)) {
            $cfg.uiDeploymentId = (Read-Host "Masukkan UI Web App Deployment ID (sel B10)").Trim()
        }

        $manifest = Get-ReleaseManifestData -Repo $cfg.githubRepo -ReleaseTag $Tag
        if ($cfg.autoBackup -and (-not $SkipBackup)) {
            Backup-CurrentGasProject -BunPath $bunExe -TargetScriptId $cfg.scriptId -UserProfile $cfg.claspUser | Out-Null
        }

        Download-VerifiedReleaseBundle -Manifest $manifest -TargetStagingDir $stagingDir
        Write-ClaspJsonInStaging -StagingDir $stagingDir -TargetScriptId $cfg.scriptId

        $res = Deploy-DualPhaseFromStaging `
            -BunPath $bunExe `
            -StagingDir $stagingDir `
            -VersionLabel $manifest.tag `
            -OwnerRelayDepId $cfg.ownerRelayDeploymentId `
            -UiDepId $cfg.uiDeploymentId `
            -UiAccessMode $cfg.uiAccess `
            -UserProfile $cfg.claspUser `
            -CreateNewDeployments $false

        Save-DeployConfig -Config $cfg -Path $ConfigPath
        Write-Host "`n================================================================" -ForegroundColor Green
        Write-Host " KEMAS KINI KE $($manifest.tag) SELESAI!" -ForegroundColor Green
        Write-Host " Sila buka Urusnizom dan jalankan 'Pasca Redeploy Penuh':" -ForegroundColor White
        Write-Host "   $($res.UiExecUrl)?page=urusnizom" -ForegroundColor Cyan
        Write-Host "================================================================`n" -ForegroundColor Green
    }

    Write-Log "Log lengkap disimpan di: $logFile" "Info"
} finally {
    Remove-Item -Path $stagingDir -Recurse -Force -ErrorAction SilentlyContinue
}
