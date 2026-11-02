param(
    [switch]$NoBrowser,
    [int]$StartupTimeoutSeconds = 35
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$apiUrl = 'http://127.0.0.1:8765'
$webUrl = 'http://127.0.0.1:5173'
$logDir = Join-Path $repoRoot 'tmp'
$apiLog = Join-Path $logDir 'api-start.log'
$apiErrorLog = Join-Path $logDir 'api-start-error.log'
$webLog = Join-Path $logDir 'web-start.log'
$webErrorLog = Join-Path $logDir 'web-start-error.log'

function Get-Listener([int]$Port) {
    Get-NetTCPConnection -State Listen -LocalPort $Port -ErrorAction SilentlyContinue |
        Select-Object -First 1 -ExpandProperty OwningProcess
}

function Test-Service([string]$Url) {
    try {
        if ($Url.EndsWith('/api/health')) {
            return (Invoke-RestMethod -Uri $Url -TimeoutSec 2).ok -eq $true
        }
        return (Invoke-WebRequest -Uri $Url -TimeoutSec 2 -UseBasicParsing).StatusCode -eq 200
    } catch {
        return $false
    }
}

function Wait-Service([string]$Url, [int]$TimeoutSeconds, [string]$Label) {
    $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
    while ((Get-Date) -lt $deadline) {
        if (Test-Service $Url) { return }
        Start-Sleep -Milliseconds 500
    }
    throw "$Label 启动超时。请查看 tmp 日志：$apiErrorLog 或 $webErrorLog"
}

New-Item -ItemType Directory -Force -Path $logDir | Out-Null

$apiHealth = "$apiUrl/api/health"
$apiListener = Get-Listener 8765
if ($apiListener) {
    if (-not (Test-Service $apiHealth)) {
        throw "端口 8765 已被进程 $apiListener 占用，但不是可用的 PerfPilot API。请先关闭占用进程后重试。"
    }
    Write-Host "API 已运行：$apiUrl"
} else {
    $python = Get-Command python.exe -ErrorAction SilentlyContinue
    $pythonArgs = '"apps/api/main.py"'
    if (-not $python) {
        $python = Get-Command py.exe -ErrorAction SilentlyContinue
        $pythonArgs = '-3 "apps/api/main.py"'
    }
    if (-not $python) { throw '未找到 Python。请安装 Python 3 并加入 PATH。' }

    $apiStart = @{
        FilePath = $python.Source
        ArgumentList = $pythonArgs
        WorkingDirectory = $repoRoot
        WindowStyle = 'Hidden'
        RedirectStandardOutput = $apiLog
        RedirectStandardError = $apiErrorLog
    }
    Start-Process @apiStart | Out-Null
    Wait-Service $apiHealth $StartupTimeoutSeconds 'PerfPilot API'
    Write-Host "API 已就绪：$apiUrl"
}

$webListener = Get-Listener 5173
if ($webListener) {
    if (-not (Test-Service $webUrl)) {
        throw "端口 5173 已被进程 $webListener 占用，但页面无法访问。请先关闭占用进程后重试。"
    }
    Write-Host "前端已运行：$webUrl"
} else {
    $viteEntry = Join-Path $repoRoot 'apps/web/node_modules/vite/bin/vite.js'
    if (-not (Test-Path $viteEntry)) {
        throw '前端依赖未安装。请先在项目目录执行：pnpm --dir apps/web install'
    }
    $node = Get-Command node.exe -ErrorAction SilentlyContinue
    if (-not $node) { throw '未找到 Node.js。请安装 Node.js 并加入 PATH。' }

    $viteArgs = "`"$viteEntry`" --host 127.0.0.1 --strictPort"
    $webStart = @{
        FilePath = $node.Source
        ArgumentList = $viteArgs
        WorkingDirectory = (Join-Path $repoRoot 'apps/web')
        WindowStyle = 'Hidden'
        RedirectStandardOutput = $webLog
        RedirectStandardError = $webErrorLog
    }
    Start-Process @webStart | Out-Null
    Wait-Service $webUrl $StartupTimeoutSeconds 'PerfPilot 前端'
    Write-Host "前端已就绪：$webUrl"
}

Write-Host ''
Write-Host 'PerfPilot 已启动。API 与前端日志保存在项目 tmp 目录。'
if (-not $NoBrowser) { Start-Process $webUrl }
