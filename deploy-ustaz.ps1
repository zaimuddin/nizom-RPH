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

# ========================================
# FUNGSI PEMBANTU
# ========================================

# Log ke konsol dan file
function Log-Message {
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

    Log-Message "========== FASA: $PhaseName ==========" "Info"

    # 1. Semak sama ada fail manifest sumber wujud
    if (-not (Test-Path $SourceManifest)) {
        Log-Message "Fail $SourceManifest tidak ditemui!" "Error"
        return @{
            Phase = $PhaseName
            Success = $false
            Error = "Fail sumber tidak ditemui"
        }
    }

    # 2. Backup fail asal appsscript.json
    if ((Test-Path "appsscript.json") -and (-not (Test-Path $backupFile))) {
        Copy-Item -Path "appsscript.json" -Destination $backupFile -Force
        Log-Message "Backup asal disimpan: $backupFile" "Info"
    }

    # 3. Salin fail sumber ke appsscript.json
    Log-Message "Menyalin $SourceManifest ke appsscript.json..." "Info"
    Copy-Item -Path $SourceManifest -Destination "appsscript.json" -Force
    Log-Message "Fail manifest berjaya disalin" "Success"

    # 4. Lakukan clasp push dengan --force flag (mengelakkan prompt)
    Log-Message "Menjalankan 'clasp push' (dengan --force untuk mengelakkan prompt)..." "Info"

    $pushArgs = @("--user", "ustaz", "push", "--force")
    if ($IsUiDeployment) {
        # UI deployment boleh memerlukan prompt tambahan
        Log-Message "✓ Ini adalah UI Deployment - jika prompt muncul, beri respons Y atau Force" "Warning"
    }

    & clasp @pushArgs 2>&1 | ForEach-Object {
        Log-Message "  $($_)" "Info"
    }

    if ($LASTEXITCODE -ne 0) {
        Log-Message "Ralat semasa 'clasp push': Exit Code $LASTEXITCODE" "Error"
        return @{
            Phase = $PhaseName
            Success = $false
            Error = "clasp push gagal dengan exit code $LASTEXITCODE"
        }
    }

    Log-Message "Push berjaya" "Success"

    # 5. Lakukan kemas kini deployment
    Log-Message "Mengemaskini deployment ID: $DeploymentId..." "Info"
    $deploymentType = if ($IsUiDeployment) { "UI Redeployment" } else { "Owner Relay Redeployment" }
    $deployDescription = "$deploymentType pada $timestamp"

    & clasp --user ustaz deploy --deploymentId $DeploymentId --description $deployDescription 2>&1 | ForEach-Object {
        Log-Message "  $($_)" "Info"
    }

    if ($LASTEXITCODE -ne 0) {
        Log-Message "Ralat semasa 'clasp deploy': Exit Code $LASTEXITCODE" "Error"
        return @{
            Phase = $PhaseName
            Success = $false
            Error = "clasp deploy gagal dengan exit code $LASTEXITCODE"
        }
    }

    Log-Message "Fasa $PhaseName berjaya diselesaikan!" "Success"
    return @{
        Phase = $PhaseName
        Success = $true
        Error = $null
    }
}


# ========================================
# PROSES UTAMA
# ========================================

Log-Message "Memulai deployment nizom RPH ke akaun USTAZ..." "Info"
Log-Message "Log disimpan dalam: $logFile" "Info"

# Semak direktori semasa
$currentDir = Get-Location
Log-Message "Direktori semasa: $currentDir" "Info"

# Fasa 1 & 2: Owner Relay Deployment (ANYONE_ANONYMOUS)
Log-Message "`n>>> Memulai Fasa 1 dan 2: Owner Relay Deployment" "Info"
$result1 = Update-GasDeployment `
    -SourceManifest "appsscript-ownerrelay.json" `
    -DeploymentId $ownerRelayId `
    -PhaseName "Owner Relay Deployment" `
    -IsUiDeployment $false

$deploymentResults += $result1

if ($result1.Success) {
    # Fasa 3 & 4: UI Deployment (DOMAIN)
    Log-Message "`n>>> Memulai Fasa 3 dan 4: UI Deployment" "Info"
    $result2 = Update-GasDeployment `
        -SourceManifest "appsscript-uideployment.json" `
        -DeploymentId $uiDeploymentId `
        -PhaseName "UI Deployment" `
        -IsUiDeployment $true

    $deploymentResults += $result2
} else {
    Log-Message "UI Deployment dibatalkan kerana Owner Relay Deployment gagal" "Warning"
}

# ========================================
# RINGKASAN PENYELESAIAN
# ========================================

Log-Message "`n========== RINGKASAN PENYELESAIAN ==========" "Info"

$successCount = ($deploymentResults | Where-Object { $_.Success -eq $true }).Count
$failureCount = ($deploymentResults | Where-Object { $_.Success -ne $true }).Count

foreach ($result in $deploymentResults) {
    if ($result.Success) {
        Log-Message "✓ $($result.Phase) - BERJAYA" "Success"
    } else {
        Log-Message "✗ $($result.Phase) - GAGAL: $($result.Error)" "Error"
    }
}

Log-Message "`nJumlah berjaya: $successCount | Jumlah gagal: $failureCount" "Info"
Log-Message "Log penuh tersimpan dalam: $logFile" "Info"

if ($failureCount -eq 0) {
    Log-Message "`n🎉 SEMUA DEPLOYMENT nizom RPH ke akaun USTAZ telah BERJAYA!" "Success"
    exit 0
} else {
    Log-Message "`n❌ DEPLOYMENT GAGAL - Sila semak log di atas" "Error"
    exit 1
}
