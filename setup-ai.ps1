# Explicit local CPU AI installation. No organizational media is sent to Hugging Face.
# -DownloadModels requires prior review of repository licenses and approval to download weights.
param([switch]$DownloadModels, [switch]$RepairDependencies, [switch]$CheckInference)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
function Run-Checked { param([string]$Exe, [string[]]$Arguments)
    & $Exe @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Exe exited with code $LASTEXITCODE. Resolve the error before continuing." }
}
$py = Join-Path $PSScriptRoot '.ai-venv\Scripts\python.exe'
if (-not (Test-Path -LiteralPath $py -PathType Leaf)) {
    if (-not (Get-Command py -ErrorAction SilentlyContinue)) { throw 'Install the Python launcher / Python Install Manager and Python 3.12 first.' }
    & py -3.12 --version
    if ($LASTEXITCODE -ne 0) { throw 'Python 3.12 is missing. Run py install 3.12 (Python Install Manager), then retry.' }
    Run-Checked 'py' @('-3.12','-m','venv','.ai-venv')
}
& $py -c "import torch, open_clip, faster_whisper, huggingface_hub; print('MediaVault AI environment ready')"
if (($LASTEXITCODE -ne 0) -or $RepairDependencies) {
    Run-Checked $py @('-m','pip','install','--upgrade','pip')
    Run-Checked $py @('-m','pip','install','torch','torchvision','--index-url','https://download.pytorch.org/whl/cpu')
    Run-Checked $py @('-m','pip','install','-r','ai/requirements.txt')
    Run-Checked $py @('-c',"import torch, open_clip, faster_whisper, huggingface_hub; print('MediaVault AI environment ready')")
}
if ($DownloadModels) {
    Write-Host 'Downloading public model files only. Existing completed files are reused by the Hub library.'
    Run-Checked $py @('ai/download-models.py')
}
Write-Host "OpenCLIP checkpoint: $(Test-Path 'ai/models/clip/open_clip_pytorch_model.bin' -PathType Leaf)"
Write-Host "Whisper checkpoint: $(Test-Path 'ai/models/whisper/model.bin' -PathType Leaf)"
$tess = Join-Path $env:ProgramFiles 'Tesseract-OCR\tesseract.exe'
if (Test-Path -LiteralPath $tess) { Run-Checked $tess @('--list-langs') } elseif (Get-Command tesseract -ErrorAction SilentlyContinue) { Run-Checked 'tesseract' @('--list-langs') } else { Write-Warning 'Tesseract not found. Install approved build for OCR.' }
if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) { Write-Warning 'FFmpeg not found in PATH; install it or set MV_FFMPEG and MV_FFPROBE in .env.local.' }
Write-Host 'Run npm.cmd start to auto-discover installed local engines. Verify inference on non-sensitive test media.'

if ($CheckInference) { Run-Checked "node" @('scripts/check-ai.mjs') }
