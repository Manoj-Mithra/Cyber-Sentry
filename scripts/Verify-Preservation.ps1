param(
    [string]$Ref = 'HEAD'
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$repositoryRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$manifestPath = Join-Path $repositoryRoot 'docs/history-manifest.json'
$manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json

function Invoke-PreservationGit {
    param([string[]]$GitArguments)
    $result = & git -C $repositoryRoot @GitArguments
    if ($LASTEXITCODE -ne 0) {
        throw "Git failed: $($GitArguments -join ' ')"
    }
    return $result
}

$target = (Invoke-PreservationGit @('rev-parse', '--verify', "$Ref^{commit}")).Trim()
Invoke-PreservationGit @('fsck', '--full', '--no-dangling') | Out-Host

$reachable = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
foreach ($sha in (Invoke-PreservationGit @('rev-list', $target))) {
    [void]$reachable.Add($sha.Trim())
}

if (@($manifest.originalCommits).Count -ne $manifest.originalUniqueCommitCount) {
    throw 'Original commit inventory count is inconsistent.'
}

foreach ($commit in $manifest.originalCommits) {
    if (-not $reachable.Contains($commit.sha)) {
        throw "Original commit is not reachable from ${Ref}: $($commit.sha)"
    }
    $tree = (Invoke-PreservationGit @('rev-parse', "$($commit.sha)^{tree}")).Trim()
    if ($tree -ne $commit.tree) {
        throw "Original commit tree mismatch: $($commit.sha)"
    }
}

$preservedRefCount = 0
foreach ($source in $manifest.sources) {
    foreach ($sourceRef in $source.refs) {
        if (-not $sourceRef.preservedBranch) { continue }
        $refName = "refs/heads/$($sourceRef.preservedBranch)"
        & git -C $repositoryRoot show-ref --verify --quiet $refName
        if ($LASTEXITCODE -eq 1) {
            # A fresh clone normally has remote-tracking refs for these branches.
            $refName = "refs/remotes/origin/$($sourceRef.preservedBranch)"
        } elseif ($LASTEXITCODE -ne 0) {
            throw "Cannot inspect preserved branch: $refName"
        }
        $actual = (Invoke-PreservationGit @('rev-parse', '--verify', $refName)).Trim()
        if ($actual -ne $sourceRef.sha) {
            throw "Preserved branch changed: $refName"
        }
        $preservedRefCount++
    }
}

foreach ($snapshot in $manifest.snapshots) {
    if (-not $reachable.Contains($snapshot.importCommit)) {
        throw "Original import commit is not reachable: $($snapshot.importCommit)"
    }
    $importTree = (Invoke-PreservationGit @('rev-parse', "$($snapshot.importCommit):$($snapshot.importPath)")).Trim()
    if ($importTree -ne $snapshot.tree) {
        throw "Original import tree changed: $($snapshot.source)"
    }
    $files = @(Invoke-PreservationGit @('ls-tree', '-r', '--name-only', $importTree))
    if ($files.Count -ne $snapshot.fileCount) {
        throw "Original import file count mismatch: $($snapshot.source)"
    }
}

$layouts = @($manifest.snapshots) + @($manifest.workingVersions)
foreach ($snapshot in $layouts) {
    $layoutTree = (Invoke-PreservationGit @('rev-parse', "${target}:$($snapshot.path)")).Trim()
    if ($layoutTree -ne $snapshot.layoutTree) {
        throw "Version layout changed: $($snapshot.path)"
    }
    $layoutFiles = @(Invoke-PreservationGit @('ls-tree', '-r', '--name-only', $layoutTree))
    if ($layoutFiles.Count -ne $snapshot.layoutFileCount) {
        throw "Version layout file count mismatch: $($snapshot.path)"
    }
}

foreach ($merge in $manifest.consolidationMerges) {
    if (-not $reachable.Contains($merge.sha)) {
        throw "Consolidation merge is not reachable: $($merge.sha)"
    }
    $actualParents = (Invoke-PreservationGit @('show', '-s', '--format=%P', $merge.sha)).Trim()
    if ($actualParents -ne ($merge.parents -join ' ')) {
        throw "Consolidation merge parents changed: $($merge.sha)"
    }
}

Write-Output "PASS: $($manifest.originalUniqueCommitCount) original commits are reachable from $Ref."
Write-Output "PASS: $preservedRefCount preserved branch tips match their original IDs."
Write-Output "PASS: $(@($manifest.snapshots).Count) original import trees are preserved."
Write-Output "PASS: $($layouts.Count) organized version directories match the manifest."
Write-Output "PASS: $(@($manifest.consolidationMerges).Count) consolidation merge commits retain both parents."
Write-Output "PASS: Git object integrity and connectivity are valid."
Write-Output "Verified commit: $target"
