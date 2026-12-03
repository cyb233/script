[CmdletBinding()]
param(
    [ValidateSet("7z", "7zzs")]
    [string]$Edition = "7z",

    [ValidateSet("exe", "msi")]
    [string]$InstallerType = "exe",

    [switch]$Silent,

    [string]$InstallPath,

    [switch]$CheckOnly,

    [string]$ExecutablePath,

    [string]$Proxy
)

$ErrorActionPreference = "Stop"

$GitHubHeaders = @{
    "Accept" = "application/vnd.github+json"
    "User-Agent" = "7zip-auto-update-powershell"
}

function Get-Architecture {
    $architecture = $env:PROCESSOR_ARCHITEW6432
    if ([string]::IsNullOrWhiteSpace($architecture)) {
        $architecture = $env:PROCESSOR_ARCHITECTURE
    }
    if ([string]::IsNullOrWhiteSpace($architecture)) {
        $architecture = [System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString()
    }

    switch ($architecture.ToUpperInvariant()) {
        "ARM64" { return "arm64" }
        "AMD64" { return "x64" }
        "X64" { return "x64" }
        default { return "x86" }
    }
}

function Get-DefaultInstallPath {
    param([string]$SelectedEdition)

    if ($SelectedEdition -eq "7zzs") {
        return (Join-Path $env:ProgramFiles "7-Zip-Zstandard")
    }

    return (Join-Path $env:ProgramFiles "7-Zip")
}

function Get-CandidateExecutablePaths {
    param(
        [string]$SelectedEdition,
        [string]$SelectedInstallPath
    )

    $fileNames = if ($SelectedEdition -eq "7zzs") {
        @("7z.exe", "7zzs.exe", "7zz.exe")
    } else {
        @("7z.exe")
    }

    $paths = [System.Collections.Generic.List[string]]::new()
    if ($SelectedInstallPath) {
        foreach ($fileName in $fileNames) {
            $paths.Add((Join-Path $SelectedInstallPath $fileName))
        }
    }

    $defaultPath = Get-DefaultInstallPath -SelectedEdition $SelectedEdition
    if ($defaultPath -ne $SelectedInstallPath) {
        foreach ($fileName in $fileNames) {
            $paths.Add((Join-Path $defaultPath $fileName))
        }
    }

    foreach ($fileName in $fileNames) {
        $command = Get-Command $fileName -ErrorAction SilentlyContinue
        if ($command -and $command.Source) {
            $paths.Add($command.Source)
        }
    }

    return @($paths | Select-Object -Unique)
}

function Get-LocalExecutable {
    param(
        [string]$SelectedEdition,
        [string]$SelectedInstallPath,
        [string]$ExplicitPath
    )

    if ($ExplicitPath) {
        if (-not (Test-Path -LiteralPath $ExplicitPath -PathType Leaf)) {
            throw "找不到指定的 7-Zip 可执行文件: $ExplicitPath"
        }

        return (Resolve-Path -LiteralPath $ExplicitPath).Path
    }

    foreach ($path in (Get-CandidateExecutablePaths -SelectedEdition $SelectedEdition -SelectedInstallPath $SelectedInstallPath)) {
        if (Test-Path -LiteralPath $path -PathType Leaf) {
            return (Resolve-Path -LiteralPath $path).Path
        }
    }

    return $null
}

function Get-ProductVersion {
    param([string]$Path)

    if (-not $Path) {
        return $null
    }

    $versionInfo = (Get-Item -LiteralPath $Path).VersionInfo
    $versionText = $versionInfo.ProductVersion
    if ([string]::IsNullOrWhiteSpace($versionText)) {
        $versionText = $versionInfo.FileVersion
    }

    $match = [regex]::Match($versionText, "\d+(?:\.\d+)+")
    if ($match.Success) {
        return [version]$match.Value
    }

    return $null
}

function Invoke-GitHubRequest {
    param([string]$Uri)

    $requestParams = @{
        Uri = $Uri
        Headers = $GitHubHeaders
        Method = "Get"
    }
    if ($Proxy) {
        $requestParams.Proxy = $Proxy
    }

    return Invoke-RestMethod @requestParams
}

function Get-ReleaseInfo {
    param([string]$SelectedEdition)

    $repository = if ($SelectedEdition -eq "7zzs") {
        "mcmilk/7-Zip-zstd"
    } else {
        "ip7z/7zip"
    }

    $release = Invoke-GitHubRequest -Uri "https://api.github.com/repos/$repository/releases/latest"
    if (-not $release.tag_name) {
        throw "GitHub API 未返回最新版本信息。"
    }

    $versionMatch = [regex]::Match($release.tag_name, "\d+(?:\.\d+)+")
    if (-not $versionMatch.Success) {
        throw "无法从 release 标签解析版本号: $($release.tag_name)"
    }

    $architecture = Get-Architecture
    $assetName = $null
    if ($SelectedEdition -eq "7zzs") {
        if ($InstallerType -ne "exe") {
            throw "7-Zip ZS 目前只发布 EXE 安装包，不支持 -InstallerType msi。"
        }

        $assetName = "7z$($versionMatch.Value)-zstd-$architecture.exe"
    } elseif ($architecture -eq "arm64" -and $InstallerType -eq "msi") {
        throw "官方 7-Zip 目前没有 ARM64 MSI 安装包，请使用 -InstallerType exe。"
    } elseif ($architecture -eq "x64") {
        $assetName = "7z$($versionMatch.Value.Replace('.', '') )-x64.$InstallerType"
    } elseif ($architecture -eq "arm64") {
        $assetName = "7z$($versionMatch.Value.Replace('.', '') )-arm64.exe"
    } else {
        $assetName = "7z$($versionMatch.Value.Replace('.', '')).$InstallerType"
    }

    $asset = @($release.assets) | Where-Object { $_.name -eq $assetName } | Select-Object -First 1
    if (-not $asset) {
        throw "最新 release 中找不到适用于 $architecture 的 $InstallerType 资产: $assetName"
    }

    return [pscustomobject]@{
        Repository = $repository
        Tag = $release.tag_name
        Version = [version]$versionMatch.Value
        AssetName = $asset.name
        DownloadUrl = $asset.browser_download_url
    }
}

function Get-StatePath {
    param([string]$SelectedInstallPath)

    if (-not $SelectedInstallPath) {
        return $null
    }

    $normalizedPath = [System.IO.Path]::GetFullPath($SelectedInstallPath).TrimEnd('\').ToUpperInvariant()
    $sha256 = [System.Security.Cryptography.SHA256]::Create()
    try {
        $bytes = [System.Text.Encoding]::UTF8.GetBytes($normalizedPath)
        $pathHash = [System.BitConverter]::ToString($sha256.ComputeHash($bytes)).Replace('-', '').Substring(0, 16).ToLowerInvariant()
    } finally {
        $sha256.Dispose()
    }

    return (Join-Path (Join-Path $env:LOCALAPPDATA "7zip-auto-update") "$Edition-$pathHash.json")
}

function Get-LocalState {
    param([string]$Path)

    if (-not $Path -or -not (Test-Path -LiteralPath $Path -PathType Leaf)) {
        return $null
    }

    try {
        return Get-Content -LiteralPath $Path -Raw -Encoding UTF8 | ConvertFrom-Json
    } catch {
        Write-Warning "状态文件读取失败，将重新记录版本: $($_.Exception.Message)"
        return $null
    }
}

function Save-LocalState {
    param(
        [string]$Path,
        [psobject]$Release
    )

    if (-not $Path) {
        return
    }

    $parent = Split-Path -Parent $Path
    if (-not (Test-Path -LiteralPath $parent)) {
        New-Item -ItemType Directory -Path $parent -Force | Out-Null
    }

    [ordered]@{
        edition = $Edition
        release_tag = $Release.Tag
        asset_name = $Release.AssetName
        updated_at = (Get-Date).ToString("o")
    } | ConvertTo-Json | Set-Content -LiteralPath $Path -Encoding UTF8
}

function Install-Release {
    param(
        [string]$InstallerPath,
        [string]$SelectedInstallPath
    )

    $quote = [char]34
    $arguments = [System.Collections.Generic.List[string]]::new()
    if ($InstallerType -eq "exe") {
        if ($Silent) {
            $arguments.Add("/S")
        }
        if ($SelectedInstallPath) {
            $arguments.Add("/D=$quote$SelectedInstallPath$quote")
        }

        $process = Start-Process -FilePath $InstallerPath -ArgumentList @($arguments) -Wait -PassThru
    } else {
        $arguments.Add("/i")
        $arguments.Add("$quote$InstallerPath$quote")
        if ($Silent) {
            $arguments.Add("/q")
        }
        if ($SelectedInstallPath) {
            $arguments.Add("INSTALLDIR=$quote$SelectedInstallPath$quote")
        }

        $process = Start-Process -FilePath "msiexec.exe" -ArgumentList @($arguments) -Wait -PassThru
    }

    if ($process.ExitCode -ne 0) {
        throw "安装程序退出码为 $($process.ExitCode)。"
    }
}

try {
    if (-not $InstallPath) {
        $InstallPath = Get-DefaultInstallPath -SelectedEdition $Edition
    }

    $localExecutable = Get-LocalExecutable -SelectedEdition $Edition -SelectedInstallPath $InstallPath -ExplicitPath $ExecutablePath
    $localVersion = Get-ProductVersion -Path $localExecutable
    $statePath = Get-StatePath -SelectedInstallPath $InstallPath
    $localState = Get-LocalState -Path $statePath
    if (-not $localState) {
        $localState = Get-LocalState -Path (Join-Path $InstallPath ".7zip-auto-update.json")
    }

    Write-Host "检查 $Edition ($InstallerType) 更新，架构: $(Get-Architecture)"
    if ($localExecutable) {
        Write-Host "本地程序: $localExecutable"
        if ($localVersion) {
            Write-Host "本地版本: $localVersion"
        }
    } else {
        Write-Host "未找到本地安装，将按首次安装处理。"
    }

    $release = Get-ReleaseInfo -SelectedEdition $Edition
    Write-Host "远程版本: $($release.Version) ($($release.Tag))"

    $isCurrent = $false
    if ($Edition -eq "7zzs" -and $localState -and $localState.release_tag) {
        $isCurrent = $localState.release_tag -eq $release.Tag
    } elseif ($localVersion) {
        $isCurrent = $localVersion -ge $release.Version
    }

    if ($isCurrent) {
        Write-Host "已是最新版本，无需更新。"
        exit 0
    }

    if ($CheckOnly) {
        Write-Host "发现新版本。使用不带 -CheckOnly 的命令可下载并安装。"
        exit 10
    }

    $downloadPath = Join-Path $env:TEMP $release.AssetName
    if (Test-Path -LiteralPath $downloadPath) {
        Remove-Item -LiteralPath $downloadPath -Force
    }

    Write-Host "下载 $($release.AssetName)"
    $downloadParams = @{
        Uri = $release.DownloadUrl
        OutFile = $downloadPath
        Headers = $GitHubHeaders
    }
    if ($Proxy) {
        $downloadParams.Proxy = $Proxy
    }
    Invoke-WebRequest @downloadParams

    Write-Host "安装 $Edition"
    Install-Release -InstallerPath $downloadPath -SelectedInstallPath $InstallPath

    Save-LocalState -Path $statePath -Release $release
    Write-Host "更新完成。"
    Remove-Item -LiteralPath $downloadPath -Force -ErrorAction SilentlyContinue
} catch {
    Write-Error ("更新失败: " + $_.Exception.Message + "`n" + $_.ScriptStackTrace) -ErrorAction Continue
    exit 1
}
