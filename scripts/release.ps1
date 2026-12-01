# Starts a release of the Bond Theme on GitHub (the VS Code task "Bond: Release on GitHub", or run it in a terminal
# without arguments and it asks the same four questions). The task asks four things, each a picker filled by this
# script, then runs it to tag and push:
#
#   1. type      -Label latest | prerelease | none           (how GitHub labels the release)
#   2. version   -Suggest -Label <type>                       the versions in bond.config.json on pushed commits that
#                                                             have no published release yet; any other can be typed
#   3. commit    -Commits -Version <x.y.z>                    the newest pushed commits whose bond.config.json has
#                                                             that version
#   4. confirm   -Summary -Label -Version -Commit             the release spelled out, or why it can't be made
#
# Then:  release.ps1 -Label <type> -Version <x.y.z> -Commit <sha> -Confirm yes
# checks everything again, tags the commit vX.Y.Z (an annotated tag whose message carries "Release-Label: <type>") and
# pushes only the tag. GitHub (.github/workflows/release.yml) then verifies the commit (lint, build, validate, C# check,
# integration and browser tests), builds the install ZIP, and publishes the release only when all of that passed -
# nothing built on this PC is uploaded. See docs/upgrading.md#releasing.
#
# The version is bond.config.json "version" (plain X.Y.Z: DNN has no pre-release versions), so a release is always
# made from a commit that has that version, and its notes are src/package/release-notes/vX.Y.Z.md at that commit.
# A version counts as released only when GitHub has a published release for it. A tag without one (a failed or
# cancelled run) is free again: releasing that version moves the tag to the commit picked.
param(
    [ValidateSet("latest", "prerelease", "none")][string]$Label = "latest",
    [string]$Version = "",
    [string]$Commit = "",
    [string]$Confirm = "",
    [switch]$Suggest,
    [switch]$Commits,
    [switch]$Summary
)

$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)

$labelNames = @{ latest = "Latest"; prerelease = "Pre-release"; none = "None" }
$configFile = "bond.config.json"
$notesDir = "src/package/release-notes"
$notesFile = "$notesDir/v<version>.md"
function Notes-File([string]$version) { return "$notesDir/v$version.md" }

# git for a call that may fail (its exit code is the answer): Windows PowerShell would stop on its stderr otherwise.
function Git-Quiet {
    $ErrorActionPreference = "Continue"
    & git @args 2>$null
}

function Repo-Slug {
    $url = (git remote get-url origin).Trim()
    if ($url -match "github\.com[:/](.+?)(\.git)?$") { return $Matches[1] }
    throw "origin isn't a GitHub repository: $url"
}

# The branch's remote (origin/<branch>), else origin/main: a release is made from a pushed commit only.
function Upstream {
    $u = Git-Quiet rev-parse --abbrev-ref --symbolic-full-name "@{u}"
    if ($LASTEXITCODE -eq 0 -and $u) { return $u.Trim() }
    return "origin/main"
}

# X.Y.Z -> @{ Major; Minor; Patch; Text }; $null when it isn't one DNN can express (no suffix, each part <= 99).
function Parse-Version([string]$text) {
    $t = "$text".Trim().TrimStart("v", "V")
    if ($t -notmatch "^(\d+)\.(\d+)\.(\d+)$") { return $null }
    $v = @{ Major = [int]$Matches[1]; Minor = [int]$Matches[2]; Patch = [int]$Matches[3]; Text = $t }
    if ($v.Major -gt 99 -or $v.Minor -gt 99 -or $v.Patch -gt 99) { return $null }
    return $v
}

function Base-Key($v) { return ($v.Major * 1000000) + ($v.Minor * 1000) + $v.Patch }
function Dnn-Version($v) { return "{0:D2}.{1:D2}.{2:D2}" -f $v.Major, $v.Minor, $v.Patch }

# bond.config.json "version" at a commit; "" when it has none.
function Config-Version([string]$commit) {
    $json = Git-Quiet show "${commit}:$configFile"
    if ($LASTEXITCODE -ne 0 -or -not $json) { return "" }
    try { return "$((($json -join "`n") | ConvertFrom-Json).version)" } catch { return "" }
}

# The first line of a version's release notes at a commit (e.g. "# Bond Theme 1.1.0"); "" when the file is missing.
function Notes-Title([string]$commit, [string]$version) {
    $text = Git-Quiet show "${commit}:$(Notes-File $version)"
    if ($LASTEXITCODE -ne 0 -or -not $text) { return "" }
    return "$(@($text)[0])".Trim()
}

# The version tags on GitHub (origin) - not this PC's: a tag made here and never pushed isn't a release.
function Tags {
    $names = @(Git-Quiet ls-remote --tags --refs origin "v*") | ForEach-Object { ($_ -split "refs/tags/")[1] }
    return $names | ForEach-Object { Parse-Version $_ } | Where-Object { $_ }
}

# The published releases on GitHub as versions; $null when GitHub can't be asked. Drafts aren't listed without a
# token, and a tag whose run failed has no release - neither counts as released.
$script:releasedCache = $null
function Released {
    # The comma keeps an empty list a list: PowerShell would hand the caller $null ("can't be reached") otherwise.
    if ($null -ne $script:releasedCache) { return ,$script:releasedCache }
    try {
        $list = Invoke-RestMethod "https://api.github.com/repos/$(Repo-Slug)/releases?per_page=100" `
            -Headers @{ "User-Agent" = "bond-release" }
    } catch {
        return $null
    }
    $script:releasedCache = @($list | Where-Object { -not $_.draft } | ForEach-Object { Parse-Version $_.tag_name } | Where-Object { $_ })
    return ,$script:releasedCache
}

# Whether the tag exists here or on GitHub.
function Tag-Exists([string]$tag) {
    $local = git tag --list $tag
    $remote = Git-Quiet ls-remote --tags origin "refs/tags/$tag"
    return [bool]($local -or $remote)
}

function Newest($versions) {
    return $versions | Sort-Object { Base-Key $_ } | Select-Object -Last 1
}

# Everything that would make the release wrong - empty when it can be made.
function Problems([string]$label, [string]$version, [string]$commit) {
    $issues = @()
    if ($version -eq "none-ready") {
        return @("No unreleased version in $configFile on a pushed commit: bump `"version`", update $notesFile, push - or type a version.")
    }
    $v = Parse-Version $version
    if (-not $v) {
        return @("'$version' isn't a version DNN can install: use X.Y.Z (no suffix, each part 0-99).")
    }
    $released = Released
    if ($null -eq $released) {
        return @("GitHub can't be reached to see what is released - try again in a minute.")
    }
    $newest = Newest $released
    if (@($released | ForEach-Object { $_.Text }) -contains $v.Text) {
        $issues += "v$($v.Text) is published already: a published release is never redone - bump the version."
    } elseif ($newest -and (Base-Key $v) -le (Base-Key $newest)) {
        $issues += "v$($newest.Text) is released already: the version must be newer (DNN only upgrades upwards)."
    }
    if (-not $commit -or $commit -eq "none-found") {
        $issues += "No commit picked: push a commit whose $configFile has version $($v.Text)."
        return $issues
    }
    Git-Quiet cat-file -e "$commit^{commit}" | Out-Null
    if ($LASTEXITCODE -ne 0) {
        $issues += "Commit $commit isn't in this repository - fetch first."
        return $issues
    }
    $upstream = Upstream
    Git-Quiet merge-base --is-ancestor $commit $upstream | Out-Null
    if ($LASTEXITCODE -ne 0) {
        $issues += "Commit $commit isn't on $upstream - push it first."
    }
    $configVersion = Config-Version $commit
    if ($configVersion -ne $v.Text) {
        $issues += "$configFile on that commit says version '$configVersion', not $($v.Text): the package would install as the wrong version."
    }
    $title = Notes-Title $commit $v.Text
    if ($title -notmatch "(^|\s)v?$([regex]::Escape($v.Text))(\s|$)") {
        if (-not $title) { $issues += "$(Notes-File $v.Text) is missing on that commit: write this release's notes first." }
        else { $issues += "$(Notes-File $v.Text) on that commit starts with '$title', not the version $($v.Text)." }
    }
    return $issues
}

# What to know that doesn't stop the release.
function Notes([string]$version, [string]$commit) {
    $v = Parse-Version $version
    $lines = @()
    $previous = Newest (Released)
    if ($previous) {
        $snap = "releases/$(Dnn-Version $previous).files.json"
        Git-Quiet cat-file -e "${commit}:$snap" | Out-Null
        if ($LASTEXITCODE -ne 0) {
            $lines += "No $snap on this commit: files v$($previous.Text) shipped and this one doesn't won't be cleaned up on upgrade."
        }
    }
    Git-Quiet merge-base --is-ancestor $commit "origin/main" | Out-Null
    if ($LASTEXITCODE -ne 0) { $lines += "The commit isn't on origin/main (yet)." }
    if (Tag-Exists "v$($v.Text)") { $lines += "The tag v$($v.Text) (no release) moves to this commit." }
    return $lines
}

# -- 2. version: unreleased versions in bond.config.json on pushed commits --
function Suggest-Versions {
    Git-Quiet fetch origin --tags --quiet | Out-Null
    $upstream = Upstream
    $released = Released
    if ($null -eq $released) { $released = @(Tags) }
    $newest = Newest $released
    $releasedText = @($released | ForEach-Object { $_.Text })

    # The commits that changed bond.config.json, and the branch head: every version the branch has had.
    $shas = @(git log $upstream -n 50 "--format=%H" -- $configFile) + @((git rev-parse $upstream).Trim())
    $found = @{}
    foreach ($sha in $shas) {
        $v = Parse-Version (Config-Version $sha)
        if (-not $v -or $found.ContainsKey($v.Text)) { continue }
        if ($releasedText -contains $v.Text) { continue }
        if ($newest -and (Base-Key $v) -le (Base-Key $newest)) { continue }
        $found[$v.Text] = $v
    }
    $newestText = if ($newest) { "v$($newest.Text)" } else { "nothing" }
    return @{ Versions = @($found.Values | Sort-Object { Base-Key $_ }); Upstream = $upstream; Newest = $newestText }
}

# -- 3. commit: the newest pushed commits with that version --
function Version-Commits([string]$version) {
    $upstream = Upstream
    $sep = [char]9
    $rows = @()
    foreach ($line in @(git log $upstream -n 40 "--format=%H%x09%h%x09%s%x09%an%x09%ar%x09%D")) {
        $f = $line -split $sep
        if ($version -and (Config-Version $f[0]) -ne $version) { continue }
        $subject = ($f[2] -replace "\|", "/")
        if ($subject.Length -gt 72) { $subject = $subject.Substring(0, 71) + "..." }
        $tags = @(($f[5] -split ",\s*") | Where-Object { $_ -match "^tag: (v\S+)" } | ForEach-Object { $_ -replace "^tag: ", "" })
        $detail = if ($tags.Count) { "Tagged $($tags -join ', ')" } elseif ($f[5]) { $f[5] -replace "\|", "/" } else { "" }
        $rows += @{ Sha = $f[0]; Short = $f[1]; Subject = $subject; Who = "$($f[3]), $($f[4])"; Detail = $detail }
    }
    return @{ Rows = $rows; Upstream = $upstream }
}

if ($Suggest) {
    $s = Suggest-Versions
    if ($s.Versions.Count) {
        foreach ($v in $s.Versions) {
            $detail = "$configFile on $($s.Upstream) - newest release: $($s.Newest)"
            if (Tag-Exists "v$($v.Text)") { $detail = "Its tag exists without a release: it moves to the commit you pick" }
            Write-Output "$($v.Text)|`$(tag) $($v.Text)|DNN $(Dnn-Version $v)|$detail"
        }
        exit 0
    }
    Write-Output "none-ready|`$(info) No unreleased version on $($s.Upstream)|newest release: $($s.Newest)|Bump `"version`" in $configFile, update $notesFile and push first - or type a version here"
    exit 0
}

if ($Commits) {
    Git-Quiet fetch origin --quiet | Out-Null
    $c = Version-Commits $Version
    if (-not $c.Rows.Count) {
        Write-Output "none-found|`$(error) No pushed commit has version $Version|in $configFile on $($c.Upstream)|Push the version bump first"
        exit 0
    }
    foreach ($r in $c.Rows) { Write-Output "$($r.Sha)|`$(git-commit) $($r.Short) $($r.Subject)|$($r.Who)|$($r.Detail)" }
    exit 0
}

function Summary-Lines([string]$label, [string]$version, [string]$commit) {
    $issues = @(Problems $label $version $commit)
    if ($issues.Count) { return @{ Ok = $false; Issues = $issues } }
    $short = (git log -1 "--format=%h %s" $commit) -replace "\|", "/"
    return @{ Ok = $true; Short = $short; Notes = @(Notes $version $commit) }
}

# -- 4. confirm: the release, or why it can't be made --
if ($Summary) {
    $s = Summary-Lines $Label $Version $Commit
    if (-not $s.Ok) {
        Write-Output "no|`$(error) Can't release - pick this to stop|$($s.Issues[0])|$(($s.Issues | Select-Object -Skip 1) -join ' ')"
        exit 0
    }
    $v = Parse-Version $Version
    $warn = if ($s.Notes.Count) { "$($s.Notes -join ' ') " } else { "" }
    Write-Output "yes|`$(rocket) Release v$($v.Text)|$($labelNames[$Label]) - $($s.Short)|${warn}GitHub verifies the commit, builds Bond.Theme_$(Dnn-Version $v)_Install.zip and publishes it with $(Notes-File $v.Text)."
    Write-Output "no|`$(close) Cancel|nothing is tagged or pushed|"
    exit 0
}

# -- In a terminal without arguments: the same four questions --
function Ask([string]$question, [string[]]$options, [string]$default) {
    for ($i = 0; $i -lt $options.Count; $i++) { Write-Host ("  {0}) {1}" -f ($i + 1), $options[$i]) }
    $answer = (Read-Host "$question [$default]").Trim()
    if (-not $answer) { $answer = $default }
    $n = 0
    if ([int]::TryParse($answer, [ref]$n) -and $n -ge 1 -and $n -le $options.Count) { return "#$n" }
    return $answer
}

if (-not $Confirm -and -not $Version) {
    Write-Host "Release the Bond Theme on GitHub" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "1/4 Release type"
    $types = @("latest", "prerelease", "none")
    $a = Ask "Type" @("Latest - what sites should install", "Pre-release - published, marked not ready", "None - published, not marked latest") "1"
    $Label = if ($a -match "^#?(\d)$") { $types[[int]$Matches[1] - 1] } elseif ($types -contains $a) { $a } else { throw "'$a' isn't a release type." }

    Write-Host ""
    Write-Host "2/4 Version"
    $s = Suggest-Versions
    $list = @($s.Versions | ForEach-Object { $_.Text })
    if (-not $list.Count) { Write-Host "  No unreleased version in $configFile on $($s.Upstream) (newest release: $($s.Newest))." -ForegroundColor Yellow }
    $a = Ask "Version (number or X.Y.Z)" $list $(if ($list.Count) { "1" } else { "" })
    $Version = if ($a -match "^#(\d+)$") { $list[[int]$Matches[1] - 1] } else { $a }
    if (-not $Version) { Write-Host "Cancelled - nothing was tagged or pushed."; exit 0 }

    Write-Host ""
    Write-Host "3/4 Commit"
    $c = Version-Commits $Version
    $labels = @($c.Rows | ForEach-Object { "$($_.Short) $($_.Subject)  ($($_.Who))" })
    if (-not $labels.Count) { throw "No pushed commit on $($c.Upstream) has version $Version in $configFile - push the version bump first." }
    $a = Ask "Commit (number or sha)" $labels "1"
    $Commit = if ($a -match "^#(\d+)$") { $c.Rows[[int]$Matches[1] - 1].Sha } else { $a }

    Write-Host ""
    Write-Host "4/4 Confirm"
    $s = Summary-Lines $Label $Version $Commit
    if (-not $s.Ok) {
        $s.Issues | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
        throw "The release can't be made - nothing was tagged or pushed."
    }
    Write-Host "  Release v$Version ($($labelNames[$Label])) from $($s.Short)"
    $s.Notes | ForEach-Object { Write-Host "  ! $_" -ForegroundColor Yellow }
    $Confirm = if ((Read-Host "Tag and push v$Version? (yes/no)").Trim() -eq "yes") { "yes" } else { "no" }
}

# -- Release --
if ($Confirm -ne "yes") {
    Write-Host "Cancelled - nothing was tagged or pushed."
    exit 0
}
$issues = @(Problems $Label $Version $Commit)
if ($issues.Count) {
    $issues | ForEach-Object { Write-Host "  - $_" -ForegroundColor Red }
    throw "The release can't be made - nothing was tagged or pushed."
}
$v = Parse-Version $Version
$tag = "v$($v.Text)"
$slug = Repo-Slug

# A tag without a published release (Problems refused a published one): move it to the commit picked.
if (Tag-Exists $tag) {
    Write-Host "$tag exists without a published release - moving it to the commit picked."
    Git-Quiet tag -d $tag | Out-Null
    Git-Quiet push origin ":refs/tags/$tag" | Out-Null
    if (Git-Quiet ls-remote --tags origin "refs/tags/$tag") { throw "Removing the old $tag from GitHub failed - nothing was released." }
}

Write-Host "Release $tag ($($labelNames[$Label])) from $(git log -1 '--format=%h %s' $Commit)"
git tag -a $tag $Commit -m "Bond Theme $($v.Text)" -m "Release-Label: $Label"
if ($LASTEXITCODE -ne 0) { throw "Tagging $tag failed." }
git push origin "refs/tags/$tag"
if ($LASTEXITCODE -ne 0) {
    git tag -d $tag | Out-Null
    throw "Pushing $tag failed - the local tag was removed again; nothing was released."
}
Write-Host ""
Write-Host "Pushed $tag. GitHub verifies the commit, builds the install ZIP and publishes the release:" -ForegroundColor Green
Write-Host "  https://github.com/$slug/actions/workflows/release.yml"
Write-Host "Approve the 'release' environment there if it asks. If anything fails, nothing is published."
