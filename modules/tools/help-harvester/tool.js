/*
 * The Help harvester (from v7.3's tools.js). Its page: index.html; the helpers it
 * uses: ../_kit/tools-common.js.
 */
;(() => {
  const { el, labelled, input, tool, output, fail, copyToClipboard, copyButton } = window.SpellBookTools
  const grid = document.getElementById('tools-grid')
  // ── Help harvester ─────────────────────────────────────────────────
  {
    const card = tool(
      'Help harvester',
      'Makes a script that dumps the help of a command and every subcommand it lists (net → net computer → …) into one text file. Paste that file into the Man page importer and pick a section to make it a command.',
    )
    const shell = el('select')
    ;[
      ['cmd', 'CMD-style tool (run in PowerShell): net, netsh, wmic, sc…'],
      ['powershell', 'PowerShell cmdlets: Get-Help -Full for a name, wildcard or module'],
      ['bash', 'Bash: --help, -h or the man page for a command and its subcommands'],
    ].forEach(([value, label]) => {
      const o = el('option', '', label)
      o.value = value
      shell.append(o)
    })
    const base = input('base command, e.g. net', 'net')
    const depth = input('levels deep (1-3)', '2')
    const row = el('div', 'tool-row')
    row.append(labelled('Shell', shell), labelled('Command', base), labelled('Depth', depth))
    card.append(row)
    const actions = el('div', 'tool-row')
    const pre = el('pre', 'cmd')
    const code = el('code')
    pre.append(code)
    actions.append(copyButton(() => code.textContent))
    card.append(actions, pre)
    const q = (s) => `'${String(s).replace(/'/g, "''")}'` // PowerShell single-quoted
    const bq = (s) => `'${String(s).replace(/'/g, "'\\''")}'` // Bash single-quoted
    const scripts = {
      cmd: (b, d) =>
        [
          '# Spell Book help harvester: CMD-style tools (run this in PowerShell)',
          '# Dumps "<cmd> /?" (or help / -h / --help) for the base command and every',
          '# subcommand its help lists, the given number of levels deep.',
          `$Base  = ${q(b)}`,
          `$Depth = ${d}`,
          '$Out   = "$env:TEMP\\spellbook-help.txt"',
          '$Seen  = @{}',
          "$Skip  = '^(usage|syntax|options?|examples?|commands?|where|note|notes|the|for|and|or|to|is|are|with|this|that)$'",
          "Set-Content -Path $Out -Value '' -Encoding UTF8",
          'function Get-HelpText([string]$Command) {',
          "  foreach ($suffix in @(' /?', ' help', ' -h', ' --help')) {",
          '    try { $text = (cmd /c "$Command$suffix 2>&1" | Out-String) } catch { $text = \'\' }',
          '    if ($text.Trim().Length -gt 40) { return $text }',
          '  }',
          "  return ''",
          '}',
          'function Dump([string]$Command, [int]$Level) {',
          '  if ($Seen.ContainsKey($Command) -or $Level -gt $Depth) { return }',
          '  $Seen[$Command] = $true',
          '  $text = Get-HelpText $Command',
          '  if (-not $text) { return }',
          '  Add-Content -Path $Out -Encoding UTF8 -Value "##### SPELLBOOK: CMD | $Command #####`r`n$text"',
          "  $last = ($Command -split ' ')[-1]",
          '  $subs = @()',
          '  # "NET ACCOUNTS" style: the base word followed by a subcommand',
          '  foreach ($m in [regex]::Matches($text, "(?im)\\b$([regex]::Escape($last))\\s+([A-Za-z][A-Za-z0-9-]{1,30})\\b")) { $subs += $m.Groups[1].Value }',
          '  # "  computer     Lists…" style: a word at the line start, then two spaces',
          "  foreach ($m in [regex]::Matches($text, '(?m)^\\s{1,12}([A-Za-z][A-Za-z0-9-]{1,30})\\s{2,}\\S')) { $subs += $m.Groups[1].Value }",
          '  $subs = $subs | ForEach-Object { $_.ToLower() } | Where-Object { $_ -notmatch $Skip -and $_ -ne $last.ToLower() } | Select-Object -Unique | Select-Object -First 40',
          '  foreach ($s in $subs) { Dump "$Command $s" ($Level + 1) }',
          '}',
          'Dump $Base 0',
          'Write-Host "Wrote $Out ($($Seen.Count) sections). Open it, copy everything, and paste it into Spell Book > Tools > Man page importer."',
        ].join('\n'),
      powershell: (b) =>
        [
          '# Spell Book help harvester: PowerShell cmdlets',
          '# Dumps Get-Help -Full for every command matching $Name (a cmdlet, a wildcard',
          '# such as Get-Net*) or, when $Module is set, every command of that module.',
          `$Name   = ${q(b)}`,
          "$Module = ''",
          '$Out    = "$env:TEMP\\spellbook-help.txt"',
          "Set-Content -Path $Out -Value '' -Encoding UTF8",
          '$cmds = if ($Module) { Get-Command -Module $Module } else { Get-Command -Name $Name -ErrorAction SilentlyContinue }',
          '$count = 0',
          'foreach ($c in $cmds | Sort-Object Name -Unique) {',
          "  try { $text = (Get-Help $c.Name -Full -ErrorAction Stop | Out-String -Width 200) } catch { $text = '' }",
          '  if ($text.Trim().Length -lt 40) { continue }',
          '  Add-Content -Path $Out -Encoding UTF8 -Value "##### SPELLBOOK: PowerShell | $($c.Name) #####`r`n$text"',
          '  $count++',
          '}',
          'Write-Host "Wrote $Out ($count sections). Open it, copy everything, and paste it into Spell Book > Tools > Man page importer."',
        ].join('\n'),
      bash: (b, d) =>
        [
          '#!/bin/bash',
          '# Spell Book help harvester: Bash',
          '# Dumps "<cmd> --help" (or -h, or the man page) for the base command and every',
          '# subcommand its help lists, the given number of levels deep.',
          `BASE=${bq(b)}`,
          `DEPTH=${d}`,
          'OUT="${TMPDIR:-/tmp}/spellbook-help.txt"',
          'declare -A SEEN',
          ': > "$OUT"',
          'help_text() {',
          '  local text',
          '  text=$($1 --help 2>&1); [ ${#text} -gt 40 ] && { printf \'%s\' "$text"; return; }',
          '  text=$($1 -h 2>&1); [ ${#text} -gt 40 ] && { printf \'%s\' "$text"; return; }',
          '  man ${1%% *} 2>/dev/null | col -b',
          '}',
          'dump() {',
          '  local cmd="$1" level=$2 text subs s',
          '  [[ -n "${SEEN[$cmd]}" || $level -gt $DEPTH ]] && return',
          '  SEEN[$cmd]=1',
          '  text=$(help_text "$cmd")',
          '  [ -z "$text" ] && return',
          "  printf '##### SPELLBOOK: Bash | %s #####\\n%s\\n' \"$cmd\" \"$text\" >> \"$OUT\"",
          "  subs=$(printf '%s\\n' \"$text\" | grep -oE '^ {1,12}[a-z][a-z0-9-]{1,30} {2,}' | tr -d ' ' | grep -vxE 'usage|options?|examples?|commands?|where|note|notes' | sort -u | head -40)",
          '  for s in $subs; do dump "$cmd $s" $((level + 1)); done',
          '}',
          'dump "$BASE" 0',
          'echo "wrote $OUT (${#SEEN[@]} sections). Paste its contents into Spell Book > Tools > Man page importer."',
        ].join('\n'),
    }
    const render = () => {
      const d = Math.min(3, Math.max(1, Number(depth.value) || 1))
      const b = base.value.trim() || (shell.value === 'powershell' ? 'Get-Process' : shell.value === 'bash' ? 'git' : 'net')
      code.textContent = scripts[shell.value](b, d)
    }
    ;[shell, base, depth].forEach((c) => {
      c.addEventListener('input', render)
      c.addEventListener('change', render)
    })
    render()
  }
})()
