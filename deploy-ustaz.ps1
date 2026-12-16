# ========================================
# TETAPAN DEPLOYMENT NIZOM RPH
# ========================================

$ownerRelayId = "AKfycby7RPQ1ytNLEtY4mz_8YBnf9uBUb1Dz0L-4649xajq41yQr6z92YSe8jye35q5mWS3K"
$uiDeploymentId = "AKfycbzJN1QHd3tvfdzBIobPpjyna58G2zL12UT80EZtF9PzxRmjiHBkRzpo24XnVWTSZ-YT"

# Konfigurasi
$timestamp = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
$logFile = "deploy-log-$(Get-Date -Format 'yyyyMMdd-HHmmss').txt"
$backupFile = "appsscript.json.backup"
$deploymentResults = @()

# Set UTF-8 encoding untuk output yang sempurna
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$PSDefaultParameterValues['Out-File:Encoding'] = 'utf8'

# ========================================
# FUNGSI PEMBANTU
# ========================================

# Log ke konsol dan file
function Write-LogMessage {
    param (
        [string]$Message,
        [ValidateSet("Info", "Success", "Warning", "Error")]
        [string]$Level = "Info"
    )

    $timestamp = Get-Date -Format "HH:mm:ss"
    $logEntry = "[$timestamp] [$Level] $Message"

    switch ($Level) {
        "Success" { Write-Host $logEntry -ForegroundColor Green }
        "Warning" { Write-Host $logEntry -ForegroundColor Yellow }
        "Error" { Write-Host $logEntry -ForegroundColor Red }
        default { Write-Host $logEntry -ForegroundColor Cyan }
    }

    Add-Content -Path $logFile -Value $logEntry
}



# Fungsi pembantu untuk menyalin manifest dan melakukan push/deploy
function Update-GasDeployment {
    param (
        [string]$SourceManifest,
        [string]$DeploymentId,
        [string]$PhaseName,
        [bool]$IsUiDeployment = $false
    )

    Write-LogMessage "========== FASA: $PhaseName ==========" "Info"

    # 1. Semak sama ada fail manifest sumber wujud
    if (-not (Test-Path $SourceManifest)) {
        Write-LogMessage "Fail $SourceManifest tidak ditemui!" "Error"
        return @{
            Phase   = $PhaseName
            Success = $false
            Error   = "Fail sumber tidak ditemui"
        }
    }

    # 2. Backup fail asal appsscript.json
    if ((Test-Path "appsscript.json") -and (-not (Test-Path $backupFile))) {
        Copy-Item -Path "appsscript.json" -Destination $backupFile -Force
        Write-LogMessage "Backup asal disimpan: $backupFile" "Info"
    }

    # 3. Salin fail sumber ke appsscript.json
    Write-LogMessage "Menyalin $SourceManifest ke appsscript.json..." "Info"
    Copy-Item -Path $SourceManifest -Destination "appsscript.json" -Force
    Write-LogMessage "Fail manifest berjaya disalin" "Success"

    # 4. Lakukan clasp push dengan --force flag (mengelakkan prompt)
    Write-LogMessage "Menjalankan 'clasp push' (dengan --force untuk mengelakkan prompt)..." "Info"

    $pushArgs = @("--user", "ustaz", "push", "--force")
    if ($IsUiDeployment) {
        # UI deployment boleh memerlukan prompt tambahan
        Write-LogMessage "✓ Ini adalah UI Deployment - jika prompt muncul, beri respons Y atau Force" "Warning"
    }

    & clasp @pushArgs 2>&1 | ForEach-Object {
        Write-LogMessage "  $($_)" "Info"
    }

    if ($LASTEXITCODE -ne 0) {
        Write-LogMessage "Ralat semasa 'clasp push': Exit Code $LASTEXITCODE" "Error"
        return @{
            Phase   = $PhaseName
            Success = $false
            Error   = "clasp push gagal dengan exit code $LASTEXITCODE"
        }
    }

    Write-LogMessage "Push berjaya" "Success"

    # 5. Lakukan kemas kini deployment
    Write-LogMessage "Mengemaskini deployment ID: $DeploymentId..." "Info"
    $deploymentType = if ($IsUiDeployment) { "UI Redeployment" } else { "Owner Relay Redeployment" }
    $deployDescription = "$deploymentType pada $timestamp"

    & clasp --user ustaz deploy --deploymentId $DeploymentId --description $deployDescription 2>&1 | ForEach-Object {
        Write-LogMessage "  $($_)" "Info"
    }

    if ($LASTEXITCODE -ne 0) {
        Write-LogMessage "Ralat semasa 'clasp deploy': Exit Code $LASTEXITCODE" "Error"
        return @{
            Phase   = $PhaseName
            Success = $false
            Error   = "clasp deploy gagal dengan exit code $LASTEXITCODE"
        }
    }

    Write-LogMessage "Fasa $PhaseName berjaya diselesaikan!" "Success"
    return @{
        Phase   = $PhaseName
        Success = $true
        Error   = $null
    }
}


# ========================================
# PROSES UTAMA
# ========================================

Write-LogMessage "Memulai deployment nizom RPH ke akaun USTAZ..." "Info"
Write-LogMessage "Log disimpan dalam: $logFile" "Info"

# Semak direktori semasa
$currentDir = Get-Location
Write-LogMessage "Direktori semasa: $currentDir" "Info"

# Fasa 1 & 2: Owner Relay Deployment (ANYONE_ANONYMOUS)
Write-LogMessage "`n>>> Memulai Fasa 1 dan 2: Owner Relay Deployment" "Info"
$result1 = Update-GasDeployment `
    -SourceManifest "appsscript-ownerrelay.json" `
    -DeploymentId $ownerRelayId `
    -PhaseName "Owner Relay Deployment" `
    -IsUiDeployment $false

$deploymentResults += $result1

if ($result1.Success) {
    # Fasa 3 & 4: UI Deployment (DOMAIN)
    Write-LogMessage "`n>>> Memulai Fasa 3 dan 4: UI Deployment" "Info"
    $result2 = Update-GasDeployment `
        -SourceManifest "appsscript-uideployment.json" `
        -DeploymentId $uiDeploymentId `
        -PhaseName "UI Deployment" `
        -IsUiDeployment $true

    $deploymentResults += $result2
}
else {
    Write-LogMessage "UI Deployment dibatalkan kerana Owner Relay Deployment gagal" "Warning"
}

# ========================================
# RINGKASAN PENYELESAIAN
# ========================================

Write-LogMessage "`n========== RINGKASAN PENYELESAIAN ==========" "Info"

$successCount = ($deploymentResults | Where-Object { $_.Success -eq $true }).Count
$failureCount = ($deploymentResults | Where-Object { $_.Success -ne $true }).Count

foreach ($result in $deploymentResults) {
    if ($result.Success) {
        Write-LogMessage "✓ $($result.Phase) - BERJAYA" "Success"
    }
    else {
        Write-LogMessage "✗ $($result.Phase) - GAGAL: $($result.Error)" "Error"
    }
}

Write-LogMessage "`nJumlah berjaya: $successCount | Jumlah gagal: $failureCount" "Info"
Write-LogMessage "Log penuh tersimpan dalam: $logFile" "Info"

if ($failureCount -eq 0) {
    Write-LogMessage "`n🎉 SEMUA DEPLOYMENT nizom RPH ke akaun USTAZ telah BERJAYA!" "Success"
    exit 0
}
else {
    Write-LogMessage "`n❌ DEPLOYMENT GAGAL - Sila semak log di atas" "Error"
    exit 1
}
