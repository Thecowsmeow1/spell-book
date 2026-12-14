/*
 * Vi Mode's vimrc: options and key mappings for the Compendium's Vi blocks
 * (notes-vi.js), from Settings → Compendium → Vi Mode, saved in the data file
 * under spellbook_vimrc_v1. The same lines typed as :set, :map … in a block
 * last until the vimrc changes or the page reloads, as in vim.
 *
 * Understood:
 *   "comments, blank lines, \ continuation lines
 *   set / setlocal / setglobal with these options (short names too; no…,
 *     inv…, !, &, ?, =, +=, -=, ^=):
 *     hlsearch incsearch ignorecase smartcase wrapscan autoindent expandtab
 *     shiftwidth tabstop softtabstop number relativenumber timeout timeoutlen
 *     clipboard (unnamed / unnamedplus: yanks and deletes also go to the
 *     clipboard)
 *   map noremap nmap nnoremap vmap vnoremap xmap xnoremap imap inoremap
 *     map! noremap! (and their short forms), with <silent> <buffer> <nowait>
 *     <unique>, and keys written <Esc> <CR> <Space> <Tab> <BS> <C-x> <leader>
 *     <Nop> …; unmap and mapclear forms
 *   let mapleader = "…" and let maplocalleader = "…"
 * Vim options that mean nothing in a code block (nocompatible, ruler, mouse…)
 * and syntax / filetype / colorscheme are accepted and named together.
 * Anything else (plugins, autocmd, functions, if-blocks…) is skipped and
 * listed under the box with its line number.
 */
;(() => {
  const RC_KEY = 'spellbook_vimrc_v1'

  // ─── Options ────────────────────────────────────────────────────────
  // Defaults differ from vim's where Spell Book already behaved that way:
  // search highlighting, autoindent, and 2-space shifts with spaces.
  const OPTIONS = {
    hlsearch: { short: 'hls', def: true },
    incsearch: { short: 'is', def: true },
    ignorecase: { short: 'ic', def: false },
    smartcase: { short: 'scs', def: false },
    wrapscan: { short: 'ws', def: true },
    autoindent: { short: 'ai', def: true },
    expandtab: { short: 'et', def: true },
    shiftwidth: { short: 'sw', def: 2 },
    tabstop: { short: 'ts', def: 4 },
    softtabstop: { short: 'sts', def: 0 },
    number: { short: 'nu', def: false },
    relativenumber: { short: 'rnu', def: false },
    timeout: { short: 'to', def: true },
    timeoutlen: { short: 'tm', def: 1000 },
    clipboard: { short: 'cb', def: '' },
  }
  const SHORT = Object.fromEntries(Object.entries(OPTIONS).map(([name, o]) => [o.short, name]))
  // Vim options with nothing to do in a code block.
  const NO_EFFECT = new Set(
    `compatible cp wrap scrolloff so sidescrolloff siso sidescroll ss cursorline cul cursorcolumn cuc ruler ru
     showcmd sc showmode smd laststatus ls mouse background bg encoding enc fileencoding fenc fileencodings fencs
     fileformat ff fileformats ffs backspace bs history hi undolevels ul undofile udf undodir udir backup bk
     writebackup wb swapfile swf directory dir backupdir bdir hidden hid belloff bo visualbell vb errorbells eb
     list listchars lcs termguicolors tgc ttyfast tf lazyredraw lz wildmenu wmnu wildmode wim wildignore wig
     showmatch sm matchtime mat smartindent si cindent cin smarttab sta textwidth tw colorcolumn cc signcolumn scl
     updatetime ut splitbelow sb splitright spr foldmethod fdm foldenable fen foldlevel fdl foldlevelstart fdls
     spell spelllang spl modeline ml modelines mls autoread ar title cmdheight ch shortmess shm completeopt cot
     linebreak lbr breakindent bri numberwidth nuw whichwrap ww virtualedit ve selection sel startofline sol
     magic gdefault gd ttimeout ttimeoutlen ttm nrformats nf autowrite aw confirm cf fixendofline fixeol
     endofline eol formatoptions fo joinspaces js shiftround sr infercase inf tagbsearch tags tag path pa
     guifont gfn guioptions go t_co t_vb vi viminfo vif viminfofile keymodel km mousemodel mousem sessionoptions
     ssop viewoptions vop secure exrc ex shell sh shellcmdflag shcf more report showtabline stal tabpagemax tpm
     cmdwinheight cwh helplang hlg langmenu lm statusline stl tabline tal rulerformat ruf conceallevel cole
     emoji emo ambiwidth ambw display dy fillchars fcs pumheight ph`.split(/\s+/),
  )
  let opts = defaults()
  function defaults() {
    return Object.fromEntries(Object.entries(OPTIONS).map(([name, o]) => [name, o.def]))
  }
  const optionName = (word) => (OPTIONS[word] ? word : SHORT[word] || null)
  const showOption = (name) => (typeof opts[name] === 'boolean' ? `${opts[name] ? '' : 'no'}${name}` : `${name}=${opts[name]}`)

  // One argument of :set. Returns { error } | { noEffect } | { show } | {}.
  function setOption(arg) {
    const m = arg.match(/^([a-zA-Z_][a-zA-Z0-9_]*)(.*)$/)
    if (!m) return { error: `E518: Unknown option: ${arg}` }
    let [, word, rest] = m
    let name = optionName(word)
    let prefix = ''
    if (!name) {
      for (const p of ['no', 'inv']) {
        if (word.startsWith(p) && optionName(word.slice(p.length))) {
          prefix = p
          word = word.slice(p.length)
          name = optionName(word)
          break
        }
      }
    }
    if (!name) {
      const bare = word.replace(/^(no|inv)/, '')
      if (NO_EFFECT.has(word.toLowerCase()) || NO_EFFECT.has(bare.toLowerCase())) return { noEffect: NO_EFFECT.has(word.toLowerCase()) ? word : bare }
      return { error: `E518: Unknown option: ${word}` }
    }
    const def = OPTIONS[name].def
    const type = typeof def
    if (rest === '?' || (rest === '' && type !== 'boolean' && !prefix)) return { show: showOption(name) }
    if (rest === '&' || rest === '&vim') {
      opts[name] = def
      return {}
    }
    if (type === 'boolean') {
      if (rest === '!' || (prefix === 'inv' && rest === '')) opts[name] = !opts[name]
      else if (rest === '') opts[name] = prefix !== 'no'
      else return { error: `E474: Invalid argument: ${arg}` }
      return {}
    }
    if (prefix) return { error: `E474: Invalid argument: ${arg}` }
    const v = rest.match(/^([+^-]?)[=:](.*)$/)
    if (!v) return { error: `E474: Invalid argument: ${arg}` }
    const [, op, value] = v
    if (type === 'number') {
      if (!/^\d+$/.test(value)) return { error: `E521: Number required after =: ${arg}` }
      const n = Number(value)
      const was = opts[name]
      const next = op === '+' ? was + n : op === '-' ? was - n : op === '^' ? was * n : n
      if (next < 0 || (name === 'tabstop' && next < 1)) return { error: `E487: Argument must be positive: ${arg}` }
      opts[name] = next
      return {}
    }
    const parts = opts[name] ? String(opts[name]).split(',') : []
    opts[name] = op === '+' ? [...parts, value].filter(Boolean).join(',') : op === '-' ? parts.filter((p) => p !== value).join(',') : op === '^' ? [value, ...parts].filter(Boolean).join(',') : value
    return {}
  }

  // ─── Keys ───────────────────────────────────────────────────────────
  // Keys are named as notes-vi.js reads them from the keyboard: a character,
  // or Escape, Enter, Tab, Backspace, Delete, Arrow…, Home, End, F1…, or
  // <C-x>, <M-x>, <S-Tab>.
  const KEY_NAMES = {
    esc: 'Escape',
    cr: 'Enter',
    enter: 'Enter',
    return: 'Enter',
    nl: 'Enter',
    space: ' ',
    tab: 'Tab',
    bs: 'Backspace',
    backspace: 'Backspace',
    del: 'Delete',
    delete: 'Delete',
    up: 'ArrowUp',
    down: 'ArrowDown',
    left: 'ArrowLeft',
    right: 'ArrowRight',
    home: 'Home',
    end: 'End',
    pageup: 'PageUp',
    pagedown: 'PageDown',
    insert: 'Insert',
    lt: '<',
    bar: '|',
    bslash: '\\',
  }
  let leader = ['\\']
  let localLeader = ['\\']
  function parseKeys(text) {
    const keys = []
    for (let i = 0; i < text.length; ) {
      if (text[i] === '<') {
        const m = text.slice(i).match(/^<([^<>\s]+|[^<>\s]-[<>])>/)
        if (m) {
          const name = m[1].toLowerCase()
          let key = null
          if (name === 'leader') key = leader
          else if (name === 'localleader') key = localLeader
          else if (name === 'nop') key = []
          else if (KEY_NAMES[name]) key = KEY_NAMES[name]
          else if (/^f([1-9]|1[0-2])$/.test(name)) key = name.toUpperCase()
          else {
            const mod = m[1].match(/^([cCsSmMaAdD])-(.+)$/)
            if (mod) {
              const which = mod[1].toLowerCase()
              const rest = mod[2]
              const named = KEY_NAMES[rest.toLowerCase()]
              if (which === 'c' && rest === '[') key = 'Escape'
              else if (which === 'c' && rest.length === 1) key = `<C-${rest.toLowerCase()}>`
              else if ((which === 'm' || which === 'a') && rest.length === 1) key = `<M-${rest}>`
              else if (which === 's' && named === 'Tab') key = '<S-Tab>'
              else if (which === 's' && named) key = named
            }
          }
          if (key !== null) {
            if (Array.isArray(key)) keys.push(...key)
            else keys.push(key)
            i += m[0].length
            continue
          }
        }
      }
      keys.push(text[i])
      i++
    }
    return keys
  }
  const SHOW_KEYS = { Escape: '<Esc>', Enter: '<CR>', ' ': '<Space>', Tab: '<Tab>', Backspace: '<BS>', Delete: '<Del>', ArrowUp: '<Up>', ArrowDown: '<Down>', ArrowLeft: '<Left>', ArrowRight: '<Right>', Home: '<Home>', End: '<End>', PageUp: '<PageUp>', PageDown: '<PageDown>', '<': '<lt>' }
  const showKeys = (keys) => (keys.length ? keys.map((k) => SHOW_KEYS[k] || (/^F\d+$/.test(k) ? `<${k}>` : k)).join('') : '<Nop>')

  // ─── Mappings ───────────────────────────────────────────────────────
  // n: Normal, v: Visual, i: Insert. Each: [{ lhs, rhs, noremap }].
  let maps = { n: [], v: [], i: [] }
  const MODE_NAMES = { n: 'Normal', v: 'Visual', i: 'Insert' }
  // The command's name → { modes, noremap } | { unmap, modes } | { clear, modes } |
  // { unsupported } | null.
  function mapCommand(word) {
    const bang = word.endsWith('!')
    const w = bang ? word.slice(0, -1) : word
    let m = w.match(/^([nvxoicsl]?)(?:(m|ma|map)|(n|no|nor|nore|norem|norema|noremap))$/)
    if (m && !(m[1] === '' && (m[2] === 'm' || m[2] === 'ma' || m[3] === 'n'))) {
      const which = m[1]
      const noremap = Boolean(m[3])
      if (bang && which) return null
      if (bang) return { modes: ['i'], noremap }
      return modesFor(which, { noremap })
    }
    m = w.match(/^([nvxoicsl]?)(?:u|un|unm|unma|unmap)$/)
    if (m && !(m[1] === '' && w.length < 3)) return bang && m[1] ? null : bang ? { unmap: true, modes: ['i'] } : modesFor(m[1], { unmap: true })
    m = w.match(/^([nvxoicsl]?)mapc(?:l|le|lea|lear)?$/)
    if (m) return bang ? { clear: true, modes: ['i'] } : modesFor(m[1], { clear: true })
    return null
  }
  function modesFor(which, rest) {
    if (which === '') return { ...rest, modes: ['n', 'v'] }
    if (which === 'n') return { ...rest, modes: ['n'] }
    if (which === 'v' || which === 'x') return { ...rest, modes: ['v'] }
    if (which === 'i') return { ...rest, modes: ['i'] }
    if (which === 'o') return { unsupported: 'operator-pending mappings (omap) aren’t supported' }
    if (which === 'c') return { unsupported: 'command-line mappings (cmap) aren’t supported' }
    if (which === 'l') return { unsupported: 'language mappings (lmap) aren’t supported' }
    return { unsupported: 'Select mode isn’t part of Vi Mode' }
  }
  function mapLine(cmd, args) {
    let rest = args
    for (;;) {
      const mod = rest.match(/^<(silent|buffer|nowait|unique|special|script|expr)>\s*/i)
      if (!mod) break
      const which = mod[1].toLowerCase()
      if (which === 'expr' || which === 'script') return { error: `<${which}> mappings aren’t supported` }
      rest = rest.slice(mod[0].length)
    }
    if (cmd.clear) {
      for (const mode of cmd.modes) maps[mode] = []
      return {}
    }
    const lhsText = rest.match(/^\S+/)
    if (!lhsText) {
      if (cmd.unmap) return { error: 'E474: Invalid argument' }
      return { show: listMaps(cmd.modes) }
    }
    const lhs = parseKeys(lhsText[0])
    if (!lhs.length) return { error: 'E474: Invalid argument' }
    const same = (m) => m.lhs.length === lhs.length && m.lhs.every((k, i) => k === lhs[i])
    if (cmd.unmap) {
      let found = false
      for (const mode of cmd.modes) {
        const before = maps[mode].length
        maps[mode] = maps[mode].filter((m) => !same(m))
        found = found || maps[mode].length < before
      }
      return found ? {} : { error: 'E31: No such mapping' }
    }
    const rhsText = rest.slice(lhsText[0].length).replace(/^\s+/, '')
    if (!rhsText) return { show: listMaps(cmd.modes, lhs) }
    const rhs = parseKeys(rhsText)
    for (const mode of cmd.modes) {
      maps[mode] = maps[mode].filter((m) => !same(m))
      maps[mode].push({ lhs, rhs, noremap: cmd.noremap })
    }
    return {}
  }
  function listMaps(modes, lhs) {
    const lines = []
    for (const mode of modes) {
      for (const m of maps[mode]) {
        if (lhs && !(m.lhs.length >= lhs.length && lhs.every((k, i) => k === m.lhs[i]))) continue
        lines.push(`${mode} ${showKeys(m.lhs)} ${m.noremap ? '*' : ' '}${showKeys(m.rhs)}`)
      }
    }
    return lines.length ? lines.join('  ·  ') : 'No mapping found'
  }

  // let mapleader / maplocalleader.
  function letLine(args) {
    const m = args.match(/^(?:g:)?(mapleader|maplocalleader)\s*=\s*(.+)$/)
    if (!m) return { skip: 'variables aren’t supported (only mapleader and maplocalleader)' }
    const raw = m[2].trim()
    let text
    if (/^'.*'$/.test(raw)) text = raw.slice(1, -1).replace(/''/g, "'")
    else if (/^".*"$/.test(raw)) {
      text = raw
        .slice(1, -1)
        .replace(/\\<([^<>]+)>/g, '<$1>')
        .replace(/\\t/g, '\t')
        .replace(/\\(.)/g, '$1')
    } else return { error: `E15: Invalid expression: ${raw}` }
    // <Space> and friends written into the string with \<…>.
    const keys = parseKeys(text.replace(/<(leader|localleader)>/gi, ''))
    if (!keys.length) return { error: 'E15: Invalid expression: an empty leader' }
    if (m[1] === 'mapleader') leader = keys
    else localLeader = keys
    return {}
  }

  // ─── One command (a vimrc line, or : in a block) ────────────────────
  // Returns null for commands that aren't settings (the block runs those),
  // else { message, error, noEffect: [names] }.
  function command(line) {
    const m = line.trim().match(/^([a-zA-Z]+!?)(?:\s+(.*))?$/)
    if (!m) return null
    const word = m[1]
    const args = (m[2] || '').trim()
    if (/^(se|set|setl|setlocal|setg|setglobal)$/.test(word)) {
      if (!args) {
        const changed = Object.keys(OPTIONS).filter((name) => opts[name] !== OPTIONS[name].def)
        return { message: changed.length ? changed.map(showOption).join('  ') : 'All options at their defaults' }
      }
      const errors = []
      const shows = []
      const noEffect = []
      let used = 0
      if (args === 'all') return { message: Object.keys(OPTIONS).map(showOption).join('  ') }
      for (const arg of args.replace(/\s+".*$/, '').split(/(?<!\\)\s+/)) {
        if (!arg) continue
        const r = setOption(arg.replace(/\\(\s)/g, '$1'))
        if (r.error) errors.push(r.error)
        else if (r.noEffect) noEffect.push(r.noEffect)
        else if (r.show) shows.push(r.show)
        else used++
      }
      changed()
      if (errors.length) return { message: errors[0], error: true, noEffect }
      if (shows.length) return { message: shows.join('  '), noEffect, used }
      return { message: noEffect.length ? `No effect in a code block: ${noEffect.join(', ')}` : '', noEffect, used }
    }
    const cmd = mapCommand(word)
    if (cmd) {
      if (cmd.unsupported) return { message: cmd.unsupported, error: true, skip: true }
      const r = mapLine(cmd, args)
      changed()
      if (r.error) return { message: r.error, error: true }
      return { message: r.show || '' }
    }
    if (/^let$/.test(word)) {
      const r = letLine(args)
      if (r.skip) return { message: r.skip, error: true, skip: true }
      return r.error ? { message: r.error, error: true } : { message: '' }
    }
    if (/^(sy|syn|syntax|filet|filetype|colo|colorscheme)$/.test(word)) return { message: '', noEffect: [word === 'filet' ? 'filetype' : word.startsWith('sy') ? 'syntax' : word.startsWith('filet') ? 'filetype' : 'colorscheme'], used: 0 }
    return null
  }
  // Why a vimrc line that isn't a setting was skipped.
  function skipReason(word) {
    if (/^(Plug|Plugin|Bundle|NeoBundle|packadd|packloadall|pa)$/.test(word) || /^call\s+(plug|vundle|dein|minpac)#/.test(word)) return 'plugins aren’t supported'
    if (/^(so|source|ru|runtime)$/.test(word)) return 'other files can’t be read here'
    if (/^(au|autocmd|aug|augroup)$/.test(word)) return 'autocommands aren’t supported'
    if (/^(hi|highlight)$/.test(word)) return 'colors come from Settings → Code Blocks'
    if (/^(ab|abbreviate|iab|iabbrev|ca|cabbrev|una|unabbreviate)$/.test(word)) return 'abbreviations aren’t supported'
    if (/^(com|command|call|exe|execute|fu|function|echo|echom|normal|norm)!?$/.test(word)) return 'Vim script isn’t supported'
    return 'not a setting Vi Mode understands'
  }

  // ─── The vimrc ──────────────────────────────────────────────────────
  // Applies a whole vimrc from scratch: { applied, problems: [{ line, text,
  // why }], noEffect: [names] }.
  const BLOCK_START = /^(if|wh|while|for|fu|fun|func|function|try)!?\b/
  const BLOCK_END = /^(en|endif|endw|endwhile|endfo|endfor|endf|endfun|endfunc|endfunction|endt|endtry)\b/
  let report = { applied: 0, problems: [], noEffect: [] }
  function applyRc(text) {
    opts = defaults()
    maps = { n: [], v: [], i: [] }
    leader = ['\\']
    localLeader = ['\\']
    const problems = []
    const noEffect = []
    let applied = 0
    const lines = []
    String(text || '')
      .split(/\r?\n/)
      .forEach((raw, i) => {
        if (/^\s*\\/.test(raw) && lines.length) lines[lines.length - 1].text += raw.replace(/^\s*\\/, '')
        else lines.push({ line: i + 1, text: raw })
      })
    let block = null // a skipped if / function … block: { line, text, depth }
    for (const { line, text: raw } of lines) {
      const t = raw.trim().replace(/^:+\s*/, '')
      if (!t || t.startsWith('"')) continue
      if (block) {
        if (BLOCK_START.test(t)) block.depth++
        else if (BLOCK_END.test(t) && --block.depth === 0) {
          problems.push({ line: block.line, text: block.text, why: `the block to line ${line} was skipped: Vim script isn’t supported` })
          block = null
        }
        continue
      }
      if (BLOCK_START.test(t)) {
        block = { line, text: t, depth: 1 }
        continue
      }
      if (/^aug(roup)?\s+(?!END\b)/i.test(t)) {
        problems.push({ line, text: t, why: 'autocommands aren’t supported' })
        continue
      }
      const r = command(t)
      if (!r) {
        const word = (t.match(/^\S+/) || [''])[0]
        problems.push({ line, text: t, why: skipReason(/^call\s/.test(t) ? t : word) })
        continue
      }
      if (r.noEffect) noEffect.push(...r.noEffect)
      if (r.error) problems.push({ line, text: t, why: r.message })
      else if (r.used !== 0) applied++
    }
    if (block) problems.push({ line: block.line, text: block.text, why: 'skipped to the end: Vim script isn’t supported' })
    report = { applied, problems, noEffect: [...new Set(noEffect)] }
    changed()
    return report
  }

  // ─── Saving, and telling notes-vi.js ────────────────────────────────
  const listeners = []
  function changed() {
    for (const fn of listeners) {
      try {
        fn()
      } catch (error) {
        console.error(error)
      }
    }
  }
  const load = () => {
    try {
      return localStorage.getItem(RC_KEY) || ''
    } catch {
      return ''
    }
  }
  function save(text) {
    try {
      if (text.trim()) localStorage.setItem(RC_KEY, text)
      else localStorage.removeItem(RC_KEY)
    } catch {}
  }

  // Settings → Import / Export copies it with the other settings.
  if (window.SpellBook && window.SpellBook.settingGroup) {
    window.SpellBook.settingGroup({ id: 'compendium-vi', title: 'Vi Mode vimrc', sub: 'the vimrc in Settings → Compendium → Vi Mode', order: 21, keys: [RC_KEY] })
  }

  window.NoteViRc = {
    get opts() {
      return opts
    },
    maps: (mode) => maps[mode] || [],
    hasMaps: () => maps.n.length + maps.v.length + maps.i.length > 0,
    command,
    showKeys,
    onChange: (fn) => listeners.push(fn),
    MODE_NAMES,
  }

  // ─── Settings → Compendium → Vi Mode ────────────────────────────────
  const EXAMPLE = `" For example:
set number relativenumber
set ignorecase smartcase
let mapleader = " "
inoremap jk <Esc>
nnoremap <leader>w :w<CR>
nnoremap Y y$`
  let box = null
  let list = null
  if (window.SpellBook && window.SpellBook.settingsSection) {
    window.SpellBook.settingsSection({
      id: 'compendium-vi',
      tab: 'compendium',
      label: 'Compendium',
      order: 45,
      render(section) {
        section.innerHTML = `
          <div class="settings-data-section vi-rc-section">
            <h3>Vi Mode</h3>
            <label class="vi-rc-label" for="vi-rc">vimrc</label>
            <textarea class="vi-rc" id="vi-rc" rows="9" spellcheck="false" autocomplete="off" autocapitalize="off"></textarea>
            <span class="form-hint">For code blocks with <b>Vi</b> turned on. Paste your own <code>.vimrc</code>:
              <code>set</code> options (search, indenting, <code>number</code>, <code>relativenumber</code>,
              <code>timeoutlen</code>, <code>clipboard</code>), <code>map</code> / <code>noremap</code> mappings for
              Normal, Visual and Insert mode, and <code>let mapleader</code> are used; lines it can’t use are listed
              below. The same commands typed with <code>:</code> in a block last until the page reloads.</span>
            <ul class="vi-rc-report" id="vi-rc-report" aria-live="polite"></ul>
          </div>`
        box = section.querySelector('#vi-rc')
        list = section.querySelector('#vi-rc-report')
        box.placeholder = EXAMPLE
        box.value = load()
        let timer = null
        box.addEventListener('input', () => {
          clearTimeout(timer)
          timer = setTimeout(() => {
            save(box.value)
            applyRc(box.value)
            showReport()
          }, 300)
        })
        // Tab types a tab here, as in the code blocks.
        box.addEventListener('keydown', (e) => {
          if (e.key !== 'Tab' || e.shiftKey || e.ctrlKey || e.altKey) return
          e.preventDefault()
          box.setRangeText('\t', box.selectionStart, box.selectionEnd, 'end')
          box.dispatchEvent(new Event('input'))
        })
        showReport()
      },
    })
  }
  function showReport() {
    if (!list) return
    list.textContent = ''
    const item = (text, cls) => {
      const li = document.createElement('li')
      if (cls) li.className = cls
      li.append(...text)
      list.append(li)
      return li
    }
    const code = (text) => {
      const c = document.createElement('code')
      c.textContent = text
      return c
    }
    if (!load().trim()) return
    const { applied, problems, noEffect } = report
    item([`${applied} line${applied === 1 ? '' : 's'} used.`], 'ok')
    if (noEffect.length) item([`No effect in a code block, so left alone: ${noEffect.join(', ')}.`], 'muted')
    for (const p of problems) item([`Line ${p.line}: `, code(p.text.length > 60 ? `${p.text.slice(0, 57)}…` : p.text), ` — ${p.why}`], 'problem')
  }
  document.addEventListener('spellbook:settings-reset', () => {
    save('')
    if (box) box.value = ''
    applyRc('')
    showReport()
  })

  applyRc(load())
  showReport()
})()
