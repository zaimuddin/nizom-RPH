# .SMKPPA_push.ps1
# Copies files listed in .clasp.json into .SMKPPA and runs clasp push
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Definition
$root = $scriptDir
$target = Join-Path $root '.SMKPPA'
if (-not (Test-Path $target)) { New-Item -ItemType Directory -Path $target | Out-Null }

# Read .clasp.json to get extension lists
$jsonPath = Join-Path $root '.clasp.json'
if (-not (Test-Path $jsonPath)) { Write-Error ".clasp.json not found at $jsonPath"; exit 1 }
$json = Get-Content $jsonPath -Raw | ConvertFrom-Json
$exts = @()
if ($json.scriptExtensions) { $exts += $json.scriptExtensions }
if ($json.htmlExtensions) { $exts += $json.htmlExtensions }
if ($json.jsonExtensions) { $exts += $json.jsonExtensions }
$patterns = $exts | ForEach-Object { '*' + $_ }


# Copy files in the root folder only if their extension is listed in .clasp.json
# Exclude the .clasp.json file itself
Get-ChildItem -Path $root -File -Force | Where-Object {
  ($_.Name -ne '.clasp.json') -and ($patterns -contains ('*' + $_.Extension))
} | ForEach-Object {
  $dest = Join-Path $target $_.Name
  try {
    Copy-Item -Path $_.FullName -Destination $dest -Force -ErrorAction Stop
  } catch {
    Write-Warning "Failed to copy file $($_.FullName): $_"
  }
}

Set-Location -Path $target
try {
  & clasp --user smkppa push
  if ($LASTEXITCODE -ne 0) { throw "clasp push failed with exit code $LASTEXITCODE" }
  Write-Output "Push completed successfully"
} catch {
  Write-Error "clasp push failed: $_"
  exit 1
}

# Update the deployment after a successful push
$deploymentId = 'AKfycbxg4XYF742ecYXmmULTMNsTXALxPnzdW0C98q41v6pGiNcBirEBAEjjry1Lq2ARwFunPg'
Write-Output "Running clasp update-deployment $deploymentId"
try {
  & clasp --user smkppa update-deployment $deploymentId
  if ($LASTEXITCODE -ne 0) { throw "clasp update-deployment failed with exit code $LASTEXITCODE" }
  Write-Output "Deployment update completed successfully"
} catch {
  Write-Error "clasp update-deployment failed: $_"
  exit 1
}
