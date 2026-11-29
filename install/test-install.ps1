# Tests for install.ps1. Each case runs the installer against a fake home (USERPROFILE) in a temp folder,
# using a copy of the kit with test local/ files, so your real home and local/ are never touched.
# Usage (from the kit folder):
#   powershell -ExecutionPolicy Bypass -File install\test-install.ps1
# Exit code: 0 when every check passes, 1 otherwise.
$ErrorActionPreference = 'Stop'
$Repo = Split-Path $PSScriptRoot -Parent
$Root = Join-Path ([IO.Path]::GetTempPath()) ("agent-kit-test-" + [guid]::NewGuid().ToString('N').Substring(0, 8))
New-Item -ItemType Directory -Force $Root | Out-Null
$realHome = $env:USERPROFILE
$realT3Home = $env:T3CODE_HOME
$realT3NoirHome = $env:T3NOIR_HOME
$script:pass = 0
$script:fail = 0

function Check([string]$Name, [bool]$Ok, $Out = $null) {
  if ($Ok) { $script:pass++; Write-Host "PASS $Name" }
  else {
    $script:fail++; Write-Host "FAIL $Name"
    if ($Out) { $Out | ForEach-Object { Write-Host "       $_" } }
  }
}
function Run-Installer([string]$KitDir, [string]$HomeDir, [string[]]$More = @(), [string]$T3Home = '', [string]$T3NoirHome = '') {
  $env:USERPROFILE = $HomeDir
  $env:T3CODE_HOME = $T3Home
  $env:T3NOIR_HOME = $T3NoirHome
  try {
    $out = & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $KitDir 'install\install.ps1') @More 2>&1 | ForEach-Object { "$_" }
    return @{ Out = @($out); Code = $LASTEXITCODE; Text = ($out -join "`n") }
  } finally {
    $env:USERPROFILE = $realHome
    $env:T3CODE_HOME = $realT3Home
    $env:T3NOIR_HOME = $realT3NoirHome
  }
}
function New-Kit([string]$Dir, [switch]$NoLocal) {
  foreach ($d in 'install', 'rules', 'skills', 'templates', 'tools') { Copy-Item (Join-Path $Repo $d) (Join-Path $Dir $d) -Recurse }
  if (-not $NoLocal) {
    New-Item -ItemType Directory (Join-Path $Dir 'local') | Out-Null
    [IO.File]::WriteAllText((Join-Path $Dir 'local\MODELS.md'), "# Model routing (test)`n")
    [IO.File]::WriteAllText((Join-Path $Dir 'local\PREFS.md'), "# Personal preferences (test)`n")
  }
  return $Dir
}
function New-Home([string]$Name) {
  $h = Join-Path $Root $Name; New-Item -ItemType Directory $h | Out-Null; return $h
}
# powershell.exe creates AppData under USERPROFILE at start-up; ignore it when checking that a home is untouched.
function Get-HomeItems([string]$HomeDir) {
  return @(Get-ChildItem $HomeDir -Recurse -Force | Where-Object { $_.FullName -notlike "$HomeDir\AppData*" })
}
function Test-Junction([string]$Path) {
  $i = Get-Item $Path -Force -ErrorAction SilentlyContinue
  return ($i -and ($i.Attributes -band [IO.FileAttributes]::ReparsePoint))
}

try {
  Write-Host "PowerShell $($PSVersionTable.PSVersion) on $([Environment]::OSVersion.VersionString)"
  $kit = New-Kit (Join-Path $Root 'kit')
  $skills = @(Get-ChildItem (Join-Path $kit 'skills') -Directory | Where-Object { Test-Path (Join-Path $_.FullName 'SKILL.md') } | ForEach-Object { $_.Name })

  # Missing local/ files
  $bare = New-Kit (Join-Path $Root 'kit-bare') -NoLocal
  $h = New-Home 'h-nolocal'
  $r = Run-Installer $bare $h
  Check 'no local/: exit 1' ($r.Code -eq 1) $r.Out
  Check 'no local/: names both files' ($r.Text -match 'Missing: local\\MODELS\.md, local\\PREFS\.md') $r.Out
  Check 'no local/: home untouched' ((Get-HomeItems $h).Count -eq 0)
  $r = Run-Installer $bare $h @('-Uninstall')
  Check 'no local/: uninstall still runs' ($r.Code -eq 0) $r.Out

  # Dry run
  $h = New-Home 'h-dry'
  $r = Run-Installer $kit $h @('-DryRun')
  Check 'dry run: exit 0' ($r.Code -eq 0) $r.Out
  Check 'dry run: home untouched' ((Get-HomeItems $h).Count -eq 0)
  Check 'dry run: says changes would be made' ($r.Text -match 'Dry run: \d+ change') $r.Out

  # Install twice
  $h = New-Home 'h-main'
  $r = Run-Installer $kit $h
  Check 'install: exit 0' ($r.Code -eq 0) $r.Out
  $r = Run-Installer $kit $h
  Check 'install again: Nothing to change' ($r.Text -match 'Nothing to change') $r.Out
  $cm = [IO.File]::ReadAllText((Join-Path $h '.claude\CLAUDE.md'))
  $imports = @([regex]::Matches($cm, '(?m)^@.+$') | ForEach-Object { $_.Value })
  Check 'claude: 3 imports in order' ($imports.Count -eq 3 -and (($imports -join ' ') -match 'rules/GLOBAL\.md.*local/MODELS\.md.*local/PREFS\.md')) $imports
  foreach ($f in '.gemini\GEMINI.md', '.codex\AGENTS.md') {
    $t = [IO.File]::ReadAllText((Join-Path $h $f))
    Check "$f holds all three rule files" ($t.Contains('# Global rules') -and $t.Contains('# Model routing (test)') -and $t.Contains('# Personal preferences (test)'))
  }
  $linked = @($skills | Where-Object { (Test-Junction (Join-Path $h ".claude\skills\$_")) -and (Test-Junction (Join-Path $h ".agents\skills\$_")) })
  Check 'claude + codex skills are junctions' ($linked.Count -eq $skills.Count) $linked
  $copied = @($skills | Where-Object { (Test-Path (Join-Path $h ".gemini\config\skills\$_\.agent-kit-copy")) -and -not (Test-Junction (Join-Path $h ".gemini\config\skills\$_")) })
  Check 'gemini skills are marked copies' ($copied.Count -eq $skills.Count) $copied

  # User text around the block and a CRLF file are kept
  $g = Join-Path $h '.gemini\GEMINI.md'
  [IO.File]::WriteAllText($g, "# My top rule`n`n" + [IO.File]::ReadAllText($g) + "`n# My bottom rule`n")
  $c = Join-Path $h '.codex\AGENTS.md'
  [IO.File]::WriteAllText($c, [IO.File]::ReadAllText($c).Replace("`n", "`r`n"))
  $gBefore = [IO.File]::ReadAllBytes($g); $cBefore = [IO.File]::ReadAllBytes($c)
  $r = Run-Installer $kit $h
  Check 'user text + CRLF: Nothing to change' ($r.Text -match 'Nothing to change') $r.Out
  Check 'user text + CRLF: files byte-identical' ((Compare-Object $gBefore ([IO.File]::ReadAllBytes($g))) -eq $null -and (Compare-Object $cBefore ([IO.File]::ReadAllBytes($c))) -eq $null)

  # New, then removed kit skill
  $tmp = Join-Path $kit 'skills\zz-temp'
  New-Item -ItemType Directory $tmp | Out-Null
  [IO.File]::WriteAllText((Join-Path $tmp 'SKILL.md'), "---`nname: zz-temp`ndescription: test`n---`n")
  $r = Run-Installer $kit $h
  Check 'new skill: 2 links + 1 copy' ((@($r.Out | Where-Object { $_ -match '^link .*zz-temp' }).Count -eq 2) -and (@($r.Out | Where-Object { $_ -match '^copy .*zz-temp' }).Count -eq 1)) $r.Out
  Remove-Item $tmp -Recurse -Force
  $r = Run-Installer $kit $h
  Check 'removed skill: pruned' (-not (Test-Path (Join-Path $h '.claude\skills\zz-temp')) -and -not (Test-Path (Join-Path $h '.gemini\config\skills\zz-temp')) -and -not (Test-Path (Join-Path $h '.agents\skills\zz-temp'))) $r.Out

  # Broken markers are skipped
  $cmPath = Join-Path $h '.claude\CLAUDE.md'
  $before = [IO.File]::ReadAllText($cmPath)
  [IO.File]::WriteAllText($cmPath, $before + "<!-- agent-kit:start stray -->`n")
  $r = Run-Installer $kit $h @('-Harness', 'claude')
  Check 'broken markers: skipped with a warning' ($r.Text -match 'broken or\s+duplicate') $r.Out
  [IO.File]::WriteAllText($cmPath, $before)

  # Old block in a CRLF file is replaced in place
  $h6 = New-Home 'h-old'
  New-Item -ItemType Directory (Join-Path $h6 '.claude') | Out-Null
  $old = "# My top rule`r`n`r`n<!-- agent-kit:start (managed by Agent-kit install.ps1; edits inside are overwritten) -->`r`n@~/Desktop/Agent-kit/rules/GLOBAL.md`r`n@~/Desktop/Agent-kit/rules/MODELS.md`r`n<!-- agent-kit:end -->`r`n`r`n# My bottom rule`r`n"
  [IO.File]::WriteAllText((Join-Path $h6 '.claude\CLAUDE.md'), $old)
  $r = Run-Installer $kit $h6 @('-Harness', 'claude')
  $new = [IO.File]::ReadAllText((Join-Path $h6 '.claude\CLAUDE.md'))
  Check 'old block: replaced in place, outside text kept' ($new.StartsWith("# My top rule`r`n") -and $new.TrimEnd().EndsWith('# My bottom rule') -and ([regex]::Matches($new, 'agent-kit:start')).Count -eq 1 -and $new.Contains('local/PREFS.md')) ($new -split "`r?`n")
  Check 'old block: CRLF kept' (-not ($new -match '[^\r]\n'))

  # Harness list
  $hh = New-Home 'h-harness'
  $r = Run-Installer $kit $hh @('-Harness', 'claude,gemini')
  Check 'harness list: only claude + gemini' ($r.Code -eq 0 -and (Test-Path (Join-Path $hh '.claude\CLAUDE.md')) -and (Test-Path (Join-Path $hh '.gemini\GEMINI.md')) -and -not (Test-Path (Join-Path $hh '.codex')) -and -not (Test-Path (Join-Path $hh '.agents'))) $r.Out
  $r = Run-Installer $kit $hh @('-Harness', 'claude, Gemini')
  Check 'harness list: spaces and case ignored' ($r.Code -eq 0 -and $r.Text -match 'Nothing to change') $r.Out
  $hb = New-Home 'h-bad'
  $r = Run-Installer $kit $hb @('-Harness', 'claude,cursor')
  Check 'harness list: bad value exits 1 and names it' ($r.Code -eq 1 -and $r.Text -match 'Unknown -Harness value: cursor') $r.Out
  Check 'harness list: bad value leaves home untouched' ((Get-HomeItems $hb).Count -eq 0)

  # Uninstall
  $kitFiles = @(Get-ChildItem $kit -Recurse -File).Count
  $r = Run-Installer $kit $h @('-Uninstall')
  Check 'uninstall: exit 0' ($r.Code -eq 0) $r.Out
  $left = @($skills | Where-Object { (Test-Path (Join-Path $h ".claude\skills\$_")) -or (Test-Path (Join-Path $h ".agents\skills\$_")) -or (Test-Path (Join-Path $h ".gemini\config\skills\$_")) })
  Check 'uninstall: no skill links or copies left' ($left.Count -eq 0) $left
  Check 'uninstall: block-only files deleted' (-not (Test-Path (Join-Path $h '.claude\CLAUDE.md')) -and -not (Test-Path (Join-Path $h '.codex\AGENTS.md')))
  $gAfter = [IO.File]::ReadAllText($g)
  Check 'uninstall: user text kept' ($gAfter.Contains('# My top rule') -and $gAfter.Contains('# My bottom rule') -and -not $gAfter.Contains('agent-kit:start'))
  Check 'uninstall: kit untouched' (@(Get-ChildItem $kit -Recurse -File).Count -eq $kitFiles)
  $r = Run-Installer $kit $h @('-Uninstall')
  Check 'uninstall again: Nothing to change' ($r.Text -match 'Nothing to change') $r.Out

  # Bot templates (both T3CODE_HOME and T3NOIR_HOME, live bots untouched, crew.json rendering)
  $ht3 = New-Home 'h-t3'
  $t3Existing = Join-Path $ht3 't3'
  $t3NoirExisting = Join-Path $ht3 't3noir'
  $otherBotDir = Join-Path $t3Existing 'bots\other-bot'
  $liveCodeSoul = Join-Path $ht3 't3-bots\x\SOUL.md'
  $liveNoirSoul = Join-Path $ht3 't3noir-bots\x\SOUL.md'
  New-Item -ItemType Directory -Force $otherBotDir | Out-Null
  New-Item -ItemType Directory -Force $t3NoirExisting | Out-Null
  New-Item -ItemType Directory -Force (Split-Path $liveCodeSoul) | Out-Null
  New-Item -ItemType Directory -Force (Split-Path $liveNoirSoul) | Out-Null
  [IO.File]::WriteAllText((Join-Path $otherBotDir 'SOUL.md'), "keep`n")
  [IO.File]::WriteAllText($liveCodeSoul, "live code soul`n")
  [IO.File]::WriteAllText($liveNoirSoul, "live noir soul`n")

  $r = Run-Installer $kit $ht3 @('-Harness', 'claude', '-DryRun') -T3Home $t3Existing -T3NoirHome $t3NoirExisting
  Check 't3 dry run: exit 0, lists both homes and writes nothing' ($r.Code -eq 0 -and $r.Text -match 'Dry run: ' -and $r.Text.Contains((Join-Path $t3Existing 'bots\templates\kit-saver\template.json')) -and $r.Text.Contains((Join-Path $t3NoirExisting 'bots\templates\kit-saver\template.json')) -and -not (Test-Path (Join-Path $t3Existing 'bots\templates')) -and -not (Test-Path (Join-Path $t3NoirExisting 'bots\templates'))) $r.Out

  $kitCrew = New-Kit (Join-Path $Root 'kit-crew')
  [IO.File]::WriteAllText((Join-Path $kitCrew 'templates\bots\bots-core.md'), "# Core`nCORE_RULE_MARKER`n")
  [IO.File]::WriteAllText((Join-Path $kitCrew 'templates\bots\dod.md'), "# DoD`nDOD_RULE_MARKER`n")
  $crewJson = @'
{
  "version": 1,
  "defaults": { "replyLanguage": "en", "paused": true, "fullAccess": false, "autoMerge": false },
  "bots": [
    {
      "template": "kit-saver",
      "name": "Night Saver",
      "projects": ["~/Dev/app-one"],
      "schedules": { "Nightly state save": { "timeOfDay": "23:15" } },
      "picture": { "kind": "emoji", "emoji": "S", "tile": "slate" },
      "soulExtra": "SOUL_EXTRA_MARKER"
    },
    {
      "template": "kit-reviewer",
      "name": "Reviewer",
      "projects": ["~/Dev/app-one"],
      "schedules": { "Diff and PR review": { "everyMinutes": 45 } }
    },
    {
      "template": "kit-client-update",
      "name": "Client update",
      "projects": ["~/Dev/app-one"],
      "schedules": { "Weekday client update": { "off": true } }
    }
  ],
  "crews": []
}
'@
  [IO.File]::WriteAllText((Join-Path $kitCrew 'local\crew.json'), $crewJson)

  $r = Run-Installer $kitCrew $ht3 @('-Harness', 'claude') -T3Home $t3Existing -T3NoirHome $t3NoirExisting
  Check 't3 both homes install: exit 0' ($r.Code -eq 0) $r.Out
  $starters = @(Get-ChildItem (Join-Path $kitCrew 'templates\bots\starters') -Directory | Where-Object { Test-Path (Join-Path $_.FullName 'template.json') } | ForEach-Object { $_.Name })
  $bothOk = $true
  foreach ($b in $starters) {
    $d1 = Join-Path $t3Existing "bots\templates\kit-$b\template.json"
    $d2 = Join-Path $t3NoirExisting "bots\templates\kit-$b\template.json"
    if (-not (Test-Path $d1) -or -not (Test-Path $d2) -or (Compare-Object ([IO.File]::ReadAllBytes($d1)) ([IO.File]::ReadAllBytes($d2))) -ne $null) {
      $bothOk = $false
    }
  }
  Check 't3 both homes: all starters written identically to both' $bothOk $r.Out

  $saverBytes = [IO.File]::ReadAllBytes((Join-Path $t3NoirExisting 'bots\templates\kit-saver\template.json'))
  $saverRaw = [IO.File]::ReadAllText((Join-Path $t3NoirExisting 'bots\templates\kit-saver\template.json'))
  $saverObj = $saverRaw | ConvertFrom-Json
  $revObj = ([IO.File]::ReadAllText((Join-Path $t3NoirExisting 'bots\templates\kit-reviewer\template.json'))) | ConvertFrom-Json
  $shipObj = ([IO.File]::ReadAllText((Join-Path $t3NoirExisting 'bots\templates\kit-shipper\template.json'))) | ConvertFrom-Json
  $cuObj = ([IO.File]::ReadAllText((Join-Path $t3NoirExisting 'bots\templates\kit-client-update\template.json'))) | ConvertFrom-Json
  $noBomLf = -not ($saverBytes.Length -ge 3 -and $saverBytes[0] -eq 0xEF -and $saverBytes[1] -eq 0xBB -and $saverBytes[2] -eq 0xBF) -and -not $saverRaw.Contains("`r")
  $saverNightly = @($saverObj.schedules | Where-Object { $_.title -eq 'Nightly state save' }) | Select-Object -First 1
  Check 't3 render: UTF-8 without BOM and LF only' $noBomLf
  Check 't3 render: crew name, timeOfDay, picture, soulExtra applied without unknown keys' ($saverObj.name -eq 'Night Saver' -and $saverNightly -and $saverNightly.schedule.type -eq 'fixed_time' -and $saverNightly.schedule.timeOfDay -eq '23:15' -and $saverObj.picture.kind -eq 'emoji' -and $saverObj.picture.emoji -eq 'S' -and $saverObj.soul.Contains('SOUL_EXTRA_MARKER') -and -not ($saverObj.PSObject.Properties.Name -contains 'projects') -and -not ($saverObj.PSObject.Properties.Name -contains 'soulExtra'))
  Check 't3 render: crew everyMinutes -> interval everyMs' ($revObj.schedules[0].schedule.type -eq 'interval' -and $revObj.schedules[0].schedule.everyMs -eq 2700000)
  Check 't3 render: crew off:true drops schedule' (@($cuObj.schedules).Count -eq 0)
  Check 't3 render: bots-core in all, dod in reviewer/shipper only' ($saverObj.agents.Contains('CORE_RULE_MARKER') -and -not $saverObj.agents.Contains('DOD_RULE_MARKER') -and $cuObj.agents.Contains('CORE_RULE_MARKER') -and -not $cuObj.agents.Contains('DOD_RULE_MARKER') -and $revObj.agents.Contains('CORE_RULE_MARKER') -and $revObj.agents.Contains('DOD_RULE_MARKER') -and $shipObj.agents.Contains('CORE_RULE_MARKER') -and $shipObj.agents.Contains('DOD_RULE_MARKER'))
  Check 't3 live bot folders unchanged after install' (([IO.File]::ReadAllText($liveCodeSoul).Trim() -eq 'live code soul') -and ([IO.File]::ReadAllText($liveNoirSoul).Trim() -eq 'live noir soul'))

  $r = Run-Installer $kitCrew $ht3 @('-Harness', 'claude') -T3Home $t3Existing -T3NoirHome $t3NoirExisting
  Check 't3 second run: Nothing to change' ($r.Code -eq 0 -and $r.Text -match 'Nothing to change') $r.Out

  $saverDst = Join-Path $t3Existing 'bots\templates\kit-saver\template.json'
  [IO.File]::WriteAllText($saverDst, "{`"bad`":true}`n")
  $r = Run-Installer $kitCrew $ht3 @('-Harness', 'claude') -T3Home $t3Existing -T3NoirHome $t3NoirExisting
  Check 't3 overwrite: updated and backed up' ($r.Code -eq 0 -and $r.Text -match 'update\s+.*kit-saver' -and (([IO.File]::ReadAllText($saverDst) | ConvertFrom-Json).name -eq 'Night Saver')) $r.Out

  $r = Run-Installer $kitCrew $ht3 @('-Harness', 'claude', '-Uninstall') -T3Home $t3Existing -T3NoirHome $t3NoirExisting
  Check 't3 uninstall: removes kit-* from both homes' ($r.Code -eq 0 -and -not (Test-Path (Join-Path $t3Existing 'bots\templates')) -and -not (Test-Path (Join-Path $t3NoirExisting 'bots\templates'))) $r.Out
  Check 't3 uninstall: leaves unrelated and live bots alone' ((Test-Path (Join-Path $otherBotDir 'SOUL.md')) -and [IO.File]::ReadAllText((Join-Path $otherBotDir 'SOUL.md')).Trim() -eq 'keep' -and [IO.File]::ReadAllText($liveCodeSoul).Trim() -eq 'live code soul' -and [IO.File]::ReadAllText($liveNoirSoul).Trim() -eq 'live noir soul')

  # Only one home when T3NOIR_HOME is missing
  $ht3One = New-Home 'h-t3-one'
  $t3One = Join-Path $Root 't3-one-only'
  $t3NoirMissing = Join-Path $Root 't3-noir-missing'
  New-Item -ItemType Directory -Force $t3One | Out-Null
  $r = Run-Installer $kitCrew $ht3One @('-Harness', 'claude') -T3Home $t3One -T3NoirHome $t3NoirMissing
  Check 't3noir missing: installs to T3CODE_HOME only and creates nothing for T3NOIR' ($r.Code -eq 0 -and (Test-Path (Join-Path $t3One 'bots\templates\kit-saver\template.json')) -and -not (Test-Path $t3NoirMissing) -and $r.Text -match 'T3 Noir not found') $r.Out

  # Missing bots-core.md and dod.md emit one-line notes and still install
  $kitNoNotes = New-Kit (Join-Path $Root 'kit-no-notes')
  foreach ($nf in 'templates\bots\bots-core.md', 'templates\bots\dod.md') {
    $np = Join-Path $kitNoNotes $nf
    if (Test-Path $np) { Remove-Item $np -Force }
  }
  $ht3NoNotes = New-Home 'h-t3-nonotes'
  $t3NoNotes = Join-Path $Root 't3-nonotes'
  New-Item -ItemType Directory -Force $t3NoNotes | Out-Null
  $r = Run-Installer $kitNoNotes $ht3NoNotes @('-Harness', 'claude') -T3Home $t3NoNotes -T3NoirHome $t3NoirMissing
  Check 't3 missing core/dod: prints notes and installs' ($r.Code -eq 0 -and $r.Text -match 'bots-core\.md not found' -and $r.Text -match 'dod\.md not found' -and (Test-Path (Join-Path $t3NoNotes 'bots\templates\kit-saver\template.json'))) $r.Out

  $ht3Missing = New-Home 'h-t3-missing'
  $t3Missing = Join-Path $Root 't3-missing'
  $r = Run-Installer $kit $ht3Missing @('-Harness', 'claude') -T3Home $t3Missing -T3NoirHome $t3NoirMissing
  Check 't3 missing both homes: exit 0, skipped and creates nothing' ($r.Code -eq 0 -and $r.Text -match 'bot templates skipped' -and -not (Test-Path $t3Missing) -and -not (Test-Path $t3NoirMissing)) $r.Out
} finally {
  $env:USERPROFILE = $realHome
  $env:T3CODE_HOME = $realT3Home
  $env:T3NOIR_HOME = $realT3NoirHome
  cmd /c rmdir /s /q "$Root" 2>$null
}
Write-Host ""
Write-Host "PASS: $($script:pass)  FAIL: $($script:fail)"
if ($script:fail -gt 0) { exit 1 } else { exit 0 }
