$envFile = Join-Path $PSScriptRoot "..\.env.local"
$secureKey = Read-Host "Enter AI_GATEWAY_API_KEY (input is hidden)" -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureKey)

try {
  $key = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
  if (-not $key) {
    throw "AI_GATEWAY_API_KEY cannot be empty."
  }

  Set-Content -Path $envFile -Value "AI_GATEWAY_API_KEY=$key" -Encoding utf8
  Write-Host "AI_GATEWAY_API_KEY was saved locally to .env.local."
}
finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
  if (Test-Path variable:key) {
    Remove-Variable key
  }
}
