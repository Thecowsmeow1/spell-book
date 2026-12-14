/*
 * Vi Mode for the Compendium's code blocks.
 *
 * The Vi switch in a code block's head (notes.js draws it; data-vi="1" on the
 * stored <pre>) makes the block edit like vi: it opens in Normal mode, i, a, o
 * and the rest start typing, Esc goes back to Normal. The note keeps only what
 * was written with :w (window.NoteVi.savedText, which notes.js asks when it
 * saves); what is typed after that is the block's own until it is written.
 *
 * Leaving: Esc and the arrow keys don't leave a Vi block. :q leaves (refused
 * while there are unwritten changes: E37), :q! and ZQ throw them away and
 * leave, :wq, :x and ZZ write and leave, :w writes and stays. Clicking outside
 * the block (or switching notes or tabs) with unwritten changes asks first:
 * go back and :w, or discard them.
 *
 * What it understands (counts work with most):
 *   Motions   h j k l  w b e W B E  0 ^ $  gg G  f F t T ; ,  % { }  + - Enter
 *             / ? n N * #  (patterns are JavaScript regular expressions; with an
 *             operator too: d/word)
 *             Matches of the last search are highlighted until :noh.
 *   Operators d c y > < g~ gu gU  with a motion, a text object (iw aw iW aW
 *             i" a" i' a' i` a` i( a( ib i{ a{ iB i[ a[ i< a<), or doubled (dd)
 *   Commands  i a I A o O  x X s S D C Y  p P  r  J  ~  u Ctrl+R  .
 *             v V (then a motion, and d x y c s > < ~ u U J o)  "a-"z registers
 *             ZZ ZQ
 *   Ex        :w :q :q! :wq :x :e! :{n} :[range]s/pat/rep/[gi] :[range]d
 *             (in rep: & and \0 the match, \1 its groups, \r a line break)
 *             :noh  (ranges: % . $ n 'a,'b '<,'>)
 *             :set :map :noremap … :unmap :let mapleader (notes-vi-rc.js)
 *
 * Options and mappings from the vimrc (notes-vi-rc.js) apply here: search case,
 * wrapscan and highlighting, indenting, line numbers (a gutter measured from
 * a hidden copy of the text, so wrapped lines line up), clipboard, and the
 * key queue that turns mapped keys into their right-hand side.
 *
 * The status line under the block shows the mode, messages and the ':' line.
 * Styles: notes-vi.css.
 */
;(() => {
  const api = window.NotesEditor
  if (!api) return
  const { editor } = api
  // Options and mappings from the vimrc (notes-vi-rc.js).
  const rc = window.NoteViRc
  const FALLBACK = { hlsearch: true, incsearch: true, ignorecase: false, smartcase: false, wrapscan: true, autoindent: true, expandtab: true, shiftwidth: 2, tabstop: 4, softtabstop: 0, number: false, relativenumber: false, timeout: true, timeoutlen: 1000, clipboard: '' }
  const opt = () => (rc ? rc.opts : FALLBACK)

  // ─── Text helpers ───────────────────────────────────────────────────
  const lineStart = (t, i) => t.lastIndexOf('\n', i - 1) + 1
  const lineEnd = (t, i) => {
    const at = t.indexOf('\n', i)
    return at < 0 ? t.length : at
  }
  const lineOf = (t, i) => {
    let n = 0
    for (let at = t.indexOf('\n'); at >= 0 && at < i; at = t.indexOf('\n', at + 1)) n++
    return n
  }
  const lineCount = (t) => t.split('\n').length
  const startOfLine = (t, n) => {
    let i = 0
    for (let k = 0; k < n; k++) {
      const at = t.indexOf('\n', i)
      if (at < 0) return i
      i = at + 1
    }
    return i
  }
  const firstNonBlank = (t, i) => {
    let at = lineStart(t, i)
    const end = lineEnd(t, i)
    while (at < end && /[ \t]/.test(t[at])) at++
    return at
  }
  // Normal mode sits on a character, not past the line's end.
  const clampNormal = (t, i) => {
    i = Math.max(0, Math.min(i, t.length))
    const start = lineStart(t, i)
    const end = lineEnd(t, i)
    return end > start && i >= end ? end - 1 : i
  }
  const kindOf = (c, big) => (c === undefined || c === '\n' ? 0 : /\s/.test(c) ? 1 : big ? 2 : /\w/.test(c) ? 2 : 3)

  // ─── Motions ────────────────────────────────────────────────────────
  // An empty line counts as a word.
  function wordForward(t, i, big) {
    if (i >= t.length) return t.length
    const k = kindOf(t[i], big)
    if (k >= 2) while (i < t.length && kindOf(t[i], big) === k) i++
    while (i < t.length) {
      if (t[i] === '\n') {
        i++
        if (t[i] === '\n' || i >= t.length) return i
      } else if (kindOf(t[i], big) === 1) i++
      else break
    }
    return i
  }
  function wordEnd(t, i, big) {
    i++
    while (i < t.length && (kindOf(t[i], big) <= 1)) i++
    const k = kindOf(t[i], big)
    while (i + 1 < t.length && kindOf(t[i + 1], big) === k) i++
    return Math.min(i, t.length - 1)
  }
  function wordBack(t, i, big) {
    i--
    while (i > 0 && kindOf(t[i], big) <= 1 && !(t[i] === '\n' && t[i - 1] === '\n')) i--
    const k = kindOf(t[i], big)
    if (k >= 2) while (i > 0 && kindOf(t[i - 1], big) === k) i--
    return Math.max(0, i)
  }
  function findChar(t, i, ch, forward, till, count) {
    const start = lineStart(t, i)
    const end = lineEnd(t, i)
    let at = i
    for (let c = 0; c < count; c++) {
      // t and T step over a match right beside the cursor (so ; moves on).
      const skip = till && t[forward ? at + 1 : at - 1] === ch ? 1 : 0
      const next = forward ? t.indexOf(ch, at + 1 + skip) : t.lastIndexOf(ch, at - 1 - skip)
      if (next < 0 || next < start || next >= end) return null
      at = next
    }
    return till ? (forward ? at - 1 : at + 1) : at
  }
  const PAIRS = { '(': ')', '[': ']', '{': '}', ')': '(', ']': '[', '}': '{' }
  function matchPair(t, i) {
    const end = lineEnd(t, i)
    let at = i
    while (at < end && !PAIRS[t[at]]) at++
    if (at >= end) return null
    const open = t[at]
    const close = PAIRS[open]
    const forward = '([{'.includes(open)
    let depth = 0
    for (let k = at; forward ? k < t.length : k >= 0; k += forward ? 1 : -1) {
      if (t[k] === open) depth++
      else if (t[k] === close && --depth === 0) return k
    }
    return null
  }
  function paragraph(t, i, forward, count) {
    const lines = t.split('\n')
    let n = lineOf(t, i)
    for (let c = 0; c < count; c++) {
      do n += forward ? 1 : -1
      while (n > 0 && n < lines.length - 1 && !(lines[n].trim() === '' && lines[n - (forward ? 1 : -1)].trim() !== ''))
      n = Math.max(0, Math.min(n, lines.length - 1))
    }
    const at = startOfLine(t, n)
    return forward && n === lines.length - 1 && lines[n].trim() !== '' ? t.length : at
  }
  // A search pattern as a JavaScript regular expression, with ignorecase,
  // smartcase, and \\c / \\C in the pattern (a bad expression is looked for
  // as plain text).
  function compile(pattern, flags = 'g') {
    const o = opt()
    let source = pattern
    let ignore = o.ignorecase && !(o.smartcase && /[A-Z]/.test(pattern.replace(/\\./g, '')))
    if (/\\c/.test(source)) {
      ignore = true
      source = source.replace(/\\c/g, '')
    } else if (/\\C/.test(source)) {
      ignore = false
      source = source.replace(/\\C/g, '')
    }
    const f = flags + (ignore ? 'i' : '')
    try {
      return new RegExp(source, f)
    } catch {
      return new RegExp(source.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), f)
    }
  }
  // Every match of a pattern: [{ from, to }].
  function matchesOf(t, pattern) {
    const re = compile(pattern)
    const found = []
    for (const m of t.matchAll(re)) {
      found.push({ from: m.index, to: m.index + m[0].length })
      if (m[0] === '') re.lastIndex++
      if (found.length > 10000) break
    }
    return found
  }
  // The next match from `from` (wrapping around unless nowrapscan), or null;
  // search.why then says which end it hit.
  function search(t, from, pattern, forward) {
    search.why = ''
    const found = matchesOf(t, pattern).map((m) => m.from)
    if (!found.length) return null
    const next = forward ? found.find((at) => at > from) : [...found].reverse().find((at) => at < from)
    if (next !== undefined) return next
    if (!opt().wrapscan) {
      search.why = forward ? 'BOTTOM' : 'TOP'
      return null
    }
    return forward ? found[0] : found[found.length - 1]
  }
  const notFound = (pattern) =>
    search.why ? `E${search.why === 'BOTTOM' ? 385 : 384}: Search hit ${search.why} without match for: ${pattern}` : `E486: Pattern not found: ${pattern}`

  // Indenting: widths in columns (tabs count to the next tabstop).
  function indentWidth(text) {
    const ts = opt().tabstop || 8
    let w = 0
    for (const c of text) w = c === '\t' ? (Math.floor(w / ts) + 1) * ts : w + 1
    return w
  }
  function makeIndent(width) {
    const o = opt()
    if (o.expandtab) return ' '.repeat(width)
    const ts = o.tabstop || 8
    return '\t'.repeat(Math.floor(width / ts)) + ' '.repeat(width % ts)
  }
  const shiftWidth = () => opt().shiftwidth || opt().tabstop || 2

  // A motion from i: { to, linewise, inclusive } or null (can't move), or
  // 'more' when it needs another key.
  function motion(s, keys, at, count, forOp) {
    const t = s.text()
    const i = s.pos
    const k = keys[at]
    const n = count || 1
    const r = (to, linewise = false, inclusive = false) => ({ to, linewise, inclusive, used: 1 })
    switch (k) {
      case 'h':
      case 'Backspace':
      case 'ArrowLeft':
        return r(Math.max(lineStart(t, i), i - n))
      case 'l':
      case ' ':
      case 'ArrowRight':
        return r(Math.min(forOp ? lineEnd(t, i) : Math.max(lineStart(t, i), lineEnd(t, i) - 1), i + n))
      case 'j':
      case 'ArrowDown':
      case 'k':
      case 'ArrowUp': {
        const down = k === 'j' || k === 'ArrowDown'
        const line = lineOf(t, i) + (down ? n : -n)
        if (line < 0 || line >= lineCount(t)) return forOp ? null : r(i, true)
        const start = startOfLine(t, line)
        const end = lineEnd(t, start)
        return { ...r(Math.min(start + s.want, Math.max(start, end - (forOp ? 0 : 1))), true), keepWant: true }
      }
      case '+':
      case 'Enter':
      case '-':
      case '_': {
        const line = lineOf(t, i) + (k === '-' ? -n : k === '_' ? n - 1 : n)
        if (line < 0 || line >= lineCount(t)) return null
        return r(firstNonBlank(t, startOfLine(t, line)), true)
      }
      case 'w':
      case 'W': {
        let to = i
        for (let c = 0; c < n; c++) to = wordForward(t, to, k === 'W')
        // dw on a line's last word stops at the line's end.
        if (forOp && lineOf(t, to) > lineOf(t, i) && t.slice(i, lineEnd(t, i)).trim()) to = Math.min(to, lineEnd(t, i))
        return r(to)
      }
      case 'e':
      case 'E': {
        let to = i
        for (let c = 0; c < n; c++) to = wordEnd(t, to, k === 'E')
        return r(to, false, true)
      }
      case 'b':
      case 'B': {
        let to = i
        for (let c = 0; c < n; c++) to = wordBack(t, to, k === 'B')
        return r(to)
      }
      case '0':
      case 'Home':
        return r(lineStart(t, i))
      case '^':
        return r(firstNonBlank(t, i))
      case '$':
      case 'End': {
        const line = lineOf(t, i) + n - 1
        const start = startOfLine(t, Math.min(line, lineCount(t) - 1))
        const end = lineEnd(t, start)
        return { ...r(forOp ? end : Math.max(start, end - 1)), want: Infinity }
      }
      case 'G':
        return r(firstNonBlank(t, startOfLine(t, count ? count - 1 : lineCount(t) - 1)), true)
      case 'g':
        if (at + 1 >= keys.length) return 'more'
        if (keys[at + 1] === 'g') return { ...r(firstNonBlank(t, startOfLine(t, count ? count - 1 : 0)), true), used: 2 }
        if (keys[at + 1] === '_') return { ...r(Math.max(lineStart(t, i), lineEnd(t, i) - 1), false, true), used: 2 }
        return null
      case 'f':
      case 'F':
      case 't':
      case 'T': {
        if (at + 1 >= keys.length) return 'more'
        const ch = keys[at + 1]
        if (ch.length !== 1) return null
        s.lastFind = { k, ch }
        const to = findChar(t, i, ch, k === 'f' || k === 't', k === 't' || k === 'T', n)
        return to === null ? null : { ...r(to, false, k === 'f' || k === 't'), used: 2 }
      }
      case ';':
      case ',': {
        if (!s.lastFind) return null
        let { k: f, ch } = s.lastFind
        if (k === ',') f = { f: 'F', F: 'f', t: 'T', T: 't' }[f]
        const to = findChar(t, i, ch, f === 'f' || f === 't', f === 't' || f === 'T', n)
        return to === null ? null : r(to, false, f === 'f' || f === 't')
      }
      case '%': {
        const to = matchPair(t, i)
        return to === null ? null : r(to, false, true)
      }
      case '}':
      case '{':
        return r(paragraph(t, i, k === '}', n))
      case 'n':
      case 'N':
      case '*':
      case '#': {
        let pattern
        let forward
        if (k === '*' || k === '#') {
          const word = wordAt(t, i)
          if (!word) return null
          pattern = `\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`
          forward = k === '*'
          s.lastSearch = { pattern, forward }
        } else {
          if (!s.lastSearch) return null
          pattern = s.lastSearch.pattern
          forward = s.lastSearch.forward === (k === 'n')
        }
        s.hlsearch = true
        let to = i
        for (let c = 0; c < n; c++) {
          const next = search(t, to, pattern, forward)
          if (next === null) {
            s.message = notFound(pattern)
            return null
          }
          to = next
        }
        return r(to)
      }
    }
    return null
  }
  function wordAt(t, i) {
    let a = i
    let b = i
    if (!/\w/.test(t[i] || '')) return ''
    while (a > 0 && /\w/.test(t[a - 1])) a--
    while (b < t.length && /\w/.test(t[b])) b++
    return t.slice(a, b)
  }

  // A text object (after an operator, or in Visual mode): { from, to } with
  // `to` past the end, or null.
  function textObject(t, i, around, k) {
    if (k === 'w' || k === 'W') {
      const big = k === 'W'
      const kind = kindOf(t[i], big)
      if (kind === 0) return null
      let a = i
      let b = i
      while (a > lineStart(t, i) && kindOf(t[a - 1], big) === kind) a--
      while (b < lineEnd(t, i) && kindOf(t[b], big) === kind) b++
      if (around) {
        let c = b
        while (c < lineEnd(t, i) && kindOf(t[c], big) === 1) c++
        if (c > b) b = c
        else while (a > lineStart(t, i) && kindOf(t[a - 1], big) === 1) a--
      }
      return { from: a, to: b }
    }
    if (`"'\``.includes(k)) {
      const start = lineStart(t, i)
      const end = lineEnd(t, i)
      const line = t.slice(start, end)
      const col = i - start
      const marks = []
      for (let c = 0; c < line.length; c++) if (line[c] === k && line[c - 1] !== '\\') marks.push(c)
      for (let m = 0; m + 1 < marks.length; m += 2) {
        if ((col >= marks[m] && col <= marks[m + 1]) || col < marks[m]) {
          return around ? { from: start + marks[m], to: start + marks[m + 1] + 1 } : { from: start + marks[m] + 1, to: start + marks[m + 1] }
        }
      }
      return null
    }
    const OPEN = { '(': '(', ')': '(', b: '(', '{': '{', '}': '{', B: '{', '[': '[', ']': '[', '<': '<', '>': '<' }
    const open = OPEN[k]
    if (!open) return null
    const close = { '(': ')', '{': '}', '[': ']', '<': '>' }[open]
    let depth = 0
    let a = -1
    for (let c = i; c >= 0; c--) {
      if (t[c] === close && c !== i) depth++
      else if (t[c] === open) {
        if (depth === 0) {
          a = c
          break
        }
        depth--
      }
    }
    if (a < 0) return null
    depth = 0
    let b = -1
    for (let c = a + 1; c < t.length; c++) {
      if (t[c] === open) depth++
      else if (t[c] === close) {
        if (depth === 0) {
          b = c
          break
        }
        depth--
      }
    }
    if (b < 0) return null
    return around ? { from: a, to: b + 1 } : { from: a + 1, to: b }
  }

  // ─── A block's Vi state ─────────────────────────────────────────────
  const states = new WeakMap()
  const inputOf = (block) => block.querySelector('.note-code-input')
  const barOf = (block) => block.querySelector('.note-code-vi-bar')
  const isVi = (block) => Boolean(block && block.dataset.vi === '1')
  function stateOf(block) {
    let s = states.get(block)
    if (!s) {
      const input = inputOf(block)
      s = {
        block,
        input,
        written: input.value,
        mode: 'normal',
        pos: 0,
        want: 0,
        keys: [],
        pending: [], // typed keys that may be the start of a mapping
        timer: null,
        undo: [],
        redo: [],
        registers: {},
        message: '',
        cmd: null, // the ':' / '/' line while typing it: { prefix, text }
        anchor: 0, // Visual mode's other end
        lastFind: null,
        lastSearch: null,
        lastChange: null,
        recording: null,
        insertStart: null,
        marks: {},
        text: () => input.value,
      }
      states.set(block, s)
    }
    return s
  }
  const dirty = (s) => s.text() !== s.written

  // ─── Changing the text ──────────────────────────────────────────────
  function snapshot(s) {
    s.undo.push({ text: s.text(), pos: s.pos })
    if (s.undo.length > 500) s.undo.shift()
    s.redo = []
  }
  function setText(s, text) {
    s.input.value = text
    api.renderCodeView(s.block)
  }
  function replace(s, from, to, insert) {
    const t = s.text()
    setText(s, t.slice(0, from) + insert + t.slice(to))
  }
  function yank(s, reg, text, linewise) {
    const value = { text, linewise }
    if (reg && /^[A-Z]$/.test(reg)) {
      const old = s.registers[reg.toLowerCase()]
      s.registers[reg.toLowerCase()] = old ? { text: old.text + (linewise && !old.linewise ? '\n' : '') + text, linewise: old.linewise || linewise } : value
    } else if (reg && reg !== '"') s.registers[reg] = value
    s.registers['"'] = value
    // "+ and "*, and every yank and delete with clipboard=unnamed(plus).
    const toClipboard = reg === '+' || reg === '*' || ((!reg || reg === '"') && /unnamed/.test(opt().clipboard))
    if (toClipboard && navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {})
  }

  // Applies operator op to [from, to). linewise: to the whole lines that from
  // and to are on (to is then a place on the last line, not past it).
  function operate(s, op, from, to, linewise, reg) {
    let t = s.text()
    if (from > to) [from, to] = [to, from]
    if (linewise) {
      from = lineStart(t, from)
      to = lineEnd(t, to)
    }
    const piece = t.slice(from, to)
    if (op === 'y') {
      yank(s, reg, piece, linewise)
      s.pos = clampNormal(t, from)
      const lines = linewise ? piece.split('\n').length : 0
      if (lines > 2) s.message = `${lines} lines yanked`
      return
    }
    snapshot(s)
    if (op === 'd' || op === 'c') {
      yank(s, reg, piece, linewise)
      if (linewise && op === 'd') {
        // Take the line break too: the one after, or before on the last line.
        if (to < t.length) to++
        else if (from > 0) from--
        replace(s, from, to, '')
        t = s.text()
        s.pos = firstNonBlank(t, Math.min(from, t.length))
        const lines = piece.split('\n').length
        if (lines > 2) s.message = `${lines} fewer lines`
      } else if (linewise) {
        const indent = (t.slice(from, to).match(/^[ \t]*/) || [''])[0]
        replace(s, from, to, indent)
        s.pos = from + indent.length
      } else {
        replace(s, from, to, '')
        s.pos = from
      }
      if (op === 'c') startInsert(s, true)
      else s.pos = clampNormal(s.text(), s.pos)
      return
    }
    if (op === '>' || op === '<') {
      const start = lineStart(t, from)
      const end = lineEnd(t, Math.max(from, to - 1))
      const sw = shiftWidth()
      const lines = t
        .slice(start, end)
        .split('\n')
        .map((line) => {
          if (!line.trim()) return op === '>' ? line : ''
          const ws = line.match(/^[ \t]*/)[0]
          const width = indentWidth(ws)
          return makeIndent(op === '>' ? width + sw : Math.max(0, width - sw)) + line.slice(ws.length)
        })
      replace(s, start, end, lines.join('\n'))
      s.pos = firstNonBlank(s.text(), start)
      return
    }
    const cased = op === 'gu' ? piece.toLowerCase() : op === 'gU' ? piece.toUpperCase() : [...piece].map((c) => (c === c.toLowerCase() ? c.toUpperCase() : c.toLowerCase())).join('')
    replace(s, from, to, cased)
    s.pos = clampNormal(s.text(), from)
  }

  function put(s, reg, before, count) {
    const value = s.registers[reg || '"']
    if (!value) {
      s.message = 'E353: Nothing in register ' + (reg || '"')
      return
    }
    snapshot(s)
    const t = s.text()
    const text = value.text.repeat(count || 1)
    if (value.linewise) {
      const lines = Array(count || 1).fill(value.text).join('\n')
      if (before) {
        const at = lineStart(t, s.pos)
        replace(s, at, at, `${lines}\n`)
        s.pos = firstNonBlank(s.text(), at)
      } else {
        const at = lineEnd(t, s.pos)
        replace(s, at, at, `\n${lines}`)
        s.pos = firstNonBlank(s.text(), at + 1)
      }
    } else {
      const at = before || t[s.pos] === '\n' || s.pos >= t.length ? s.pos : s.pos + 1
      replace(s, at, at, text)
      s.pos = Math.max(at, at + text.length - 1)
    }
  }

  function startInsert(s, already) {
    if (!already) snapshot(s)
    s.mode = 'insert'
    s.insertStart = s.text()
  }
  function leaveInsert(s) {
    // What was typed, for '.'.
    if (s.recording) {
      const before = s.insertStart || ''
      const after = s.text()
      let p = 0
      while (p < before.length && p < after.length && before[p] === after[p]) p++
      let q = 0
      while (q < before.length - p && q < after.length - p && before[before.length - 1 - q] === after[after.length - 1 - q]) q++
      s.lastChange = { keys: s.recording, typed: after.slice(p, after.length - q) }
      s.recording = null
    }
    if (s.undo.length && s.undo[s.undo.length - 1].text === s.text()) s.undo.pop()
    s.mode = 'normal'
    s.insertStart = null
    s.pos = clampNormal(s.text(), Math.max(lineStart(s.text(), s.input.selectionStart), s.input.selectionStart - 1))
    s.want = s.pos - lineStart(s.text(), s.pos)
  }

  // ─── Normal and Visual mode keys ────────────────────────────────────
  const MORE = 'more'
  const BAD = 'bad'
  const OPERATORS = ['d', 'c', 'y', '>', '<']
  // keys: the keys typed so far. Returns MORE, BAD or 'done'.
  function normal(s, keys, replaying = false) {
    let i = 0
    let reg = null
    const t = s.text()
    if (keys[i] === '"') {
      if (keys.length < 2) return MORE
      reg = keys[1]
      if (!/^[a-zA-Z0-9"+]$/.test(reg)) return BAD
      i = 2
    }
    const readCount = () => {
      let digits = ''
      while (i < keys.length && (/[1-9]/.test(keys[i]) || (digits && keys[i] === '0'))) digits += keys[i++]
      return digits ? Number(digits) : 0
    }
    const count1 = readCount()
    if (i >= keys.length) return MORE
    let k = keys[i]
    const n = count1 || 1
    const changes = () => {
      if (!replaying) s.lastChange = { keys: keys.slice(), typed: null }
    }
    const recordInsert = () => {
      if (!replaying) s.recording = keys.slice()
    }

    // Operators: d c y > < g~ gu gU
    let op = OPERATORS.includes(k) ? k : null
    if (k === 'g' && i + 1 < keys.length && ['~', 'u', 'U'].includes(keys[i + 1])) op = `g${keys[i + 1]}`
    else if (k === 'g' && i + 1 >= keys.length) return MORE
    if (op) {
      i += op.length
      const count2 = readCount()
      if (i >= keys.length) return MORE
      const count = (count1 || 1) * (count2 || 1)
      const hadCount = count1 || count2
      const next = keys[i]
      const doubled = next === op || (op.length === 2 && (next === op[1] || (next === 'g' && keys[i + 1] === op[1])))
      if (doubled) {
        if (next === 'g' && i + 1 >= keys.length) return MORE
        const startLine = lineOf(t, s.pos)
        if (startLine + count - 1 >= lineCount(t)) return BAD
        const from = startOfLine(t, startLine)
        const to = lineEnd(t, startOfLine(t, startLine + count - 1))
        if (op === 'c' || op === 'y' || op === 'd') yankLines(s, op, from, to, reg)
        else operate(s, op, from, to, true, reg)
        if (op === 'c') recordInsert()
        else if (op !== 'y') changes()
        return 'done'
      }
      if (next === 'i' || next === 'a') {
        if (i + 1 >= keys.length) return MORE
        const obj = textObject(t, s.pos, next === 'a', keys[i + 1])
        if (!obj) return BAD
        operate(s, op, obj.from, obj.to, false, reg)
        if (op === 'c') recordInsert()
        else if (op !== 'y') changes()
        return 'done'
      }
      // d/word: the pattern is typed first (commandLineKey then finishes it).
      if (next === '/' || next === '?') {
        s.cmd = { prefix: next, text: '', op: { op, reg, count, keys: keys.slice(0, i) } }
        return 'done'
      }
      // cw changes to the end of the word, not the space after it (and only
      // that word: on its last letter, ce would go on to the next one).
      if (op === 'c' && (next === 'w' || next === 'W') && kindOf(t[s.pos]) !== 1) {
        const big = next === 'W'
        const kind = kindOf(t[s.pos], big)
        let to = s.pos
        if (kind) {
          while (to + 1 < t.length && kindOf(t[to + 1], big) === kind) to++
          for (let c = 1; c < count; c++) to = wordEnd(t, to, big)
          to++
        }
        operate(s, op, s.pos, to, false, reg)
        recordInsert()
        return 'done'
      }
      const m = motion(s, keys.slice(i), 0, hadCount ? count : 0, true)
      if (m === MORE) return MORE
      if (!m) return BAD
      // Inclusive: the character at each end too, also going back (d% on a
      // closing bracket).
      const back = m.inclusive && m.to < s.pos
      operate(s, op, back ? s.pos + 1 : s.pos, m.to + (m.inclusive && !back ? 1 : 0), m.linewise, reg)
      if (op === 'c') recordInsert()
      else if (op !== 'y') changes()
      return 'done'
    }

    switch (k) {
      case 'i':
      case 'a':
      case 'I':
      case 'A':
      case 'o':
      case 'O': {
        snapshot(s)
        if (k === 'a' && t[s.pos] !== '\n' && s.pos < t.length) s.pos++
        if (k === 'I') s.pos = firstNonBlank(t, s.pos)
        if (k === 'A') s.pos = lineEnd(t, s.pos)
        if (k === 'o' || k === 'O') {
          const indent = opt().autoindent ? (t.slice(lineStart(t, s.pos)).match(/^[ \t]*/) || [''])[0] : ''
          const at = k === 'o' ? lineEnd(t, s.pos) : lineStart(t, s.pos)
          replace(s, at, at, k === 'o' ? `\n${indent}` : `${indent}\n`)
          s.pos = k === 'o' ? at + 1 + indent.length : at + indent.length
        }
        startInsert(s, true)
        recordInsert()
        return 'done'
      }
      case 'x':
      case 'X':
      case 's': {
        const start = lineStart(t, s.pos)
        const end = lineEnd(t, s.pos)
        if (k === 'X') {
          if (s.pos <= start) return BAD
          operate(s, 'd', Math.max(start, s.pos - n), s.pos, false, reg)
        } else {
          if (end === start && k === 'x') return BAD
          operate(s, k === 's' ? 'c' : 'd', s.pos, Math.min(end, s.pos + n), false, reg)
        }
        if (k === 's') recordInsert()
        else changes()
        return 'done'
      }
      case 'S':
        yankLines(s, 'c', lineStart(t, s.pos), lineEnd(t, startOfLine(t, Math.min(lineOf(t, s.pos) + n - 1, lineCount(t) - 1))), reg)
        recordInsert()
        return 'done'
      case 'D':
      case 'C': {
        const end = lineEnd(t, startOfLine(t, Math.min(lineOf(t, s.pos) + n - 1, lineCount(t) - 1)))
        operate(s, k === 'D' ? 'd' : 'c', s.pos, end, false, reg)
        if (k === 'C') recordInsert()
        else changes()
        return 'done'
      }
      case 'Y':
        yankLines(s, 'y', lineStart(t, s.pos), lineEnd(t, startOfLine(t, Math.min(lineOf(t, s.pos) + n - 1, lineCount(t) - 1))), reg)
        return 'done'
      case 'p':
      case 'P':
        put(s, reg, k === 'P', n)
        changes()
        return 'done'
      case 'r': {
        if (i + 1 >= keys.length) return MORE
        const ch = keys[i + 1] === 'Enter' ? '\n' : keys[i + 1]
        if (ch.length !== 1 || s.pos + n > lineEnd(t, s.pos)) return BAD
        snapshot(s)
        replace(s, s.pos, s.pos + n, ch.repeat(n))
        s.pos = s.pos + n - 1
        changes()
        return 'done'
      }
      case 'J': {
        const lines = Math.max(2, n)
        let at = s.pos
        snapshot(s)
        for (let c = 1; c < lines; c++) {
          const tt = s.text()
          const end = lineEnd(tt, at)
          if (end >= tt.length) break
          let next = end + 1
          while (next < tt.length && /[ \t]/.test(tt[next])) next++
          const joiner = tt[next] === ')' || end === lineStart(tt, end) || /\s$/.test(tt.slice(0, end)) ? '' : ' '
          replace(s, end, next, joiner)
          at = end
        }
        s.pos = clampNormal(s.text(), at)
        changes()
        return 'done'
      }
      case '~': {
        const end = Math.min(lineEnd(t, s.pos), s.pos + n)
        if (end <= s.pos) return BAD
        operate(s, 'g~', s.pos, end, false, reg)
        s.pos = clampNormal(s.text(), end)
        changes()
        return 'done'
      }
      case 'u':
        for (let c = 0; c < n; c++) {
          const last = s.undo.pop()
          if (!last) {
            s.message = 'Already at oldest change'
            break
          }
          s.redo.push({ text: s.text(), pos: s.pos })
          setText(s, last.text)
          s.pos = clampNormal(last.text, last.pos)
        }
        return 'done'
      case '<C-r>':
        for (let c = 0; c < n; c++) {
          const next = s.redo.pop()
          if (!next) {
            s.message = 'Already at newest change'
            break
          }
          s.undo.push({ text: s.text(), pos: s.pos })
          setText(s, next.text)
          s.pos = clampNormal(next.text, next.pos)
        }
        return 'done'
      case '.': {
        const last = s.lastChange
        if (!last) return BAD
        for (let c = 0; c < n; c++) {
          normal(s, last.keys, true)
          if (s.mode === 'insert') {
            const at = s.pos
            const tt = s.text()
            setText(s, tt.slice(0, at) + (last.typed || '') + tt.slice(at))
            s.pos = at + (last.typed || '').length
            s.mode = 'normal'
            s.insertStart = null
            s.pos = clampNormal(s.text(), Math.max(lineStart(s.text(), s.pos), s.pos - 1))
          }
        }
        return 'done'
      }
      case 'v':
      case 'V':
        s.mode = k === 'v' ? 'visual' : 'vline'
        s.anchor = s.pos
        return 'done'
      case ':':
        s.cmd = { prefix: ':', text: count1 ? `.,.+${count1 - 1}` : '' }
        return 'done'
      case '/':
      case '?':
        s.cmd = { prefix: k, text: '' }
        return 'done'
      case 'Z':
        if (i + 1 >= keys.length) return MORE
        if (keys[i + 1] === 'Z') ex(s, 'x')
        else if (keys[i + 1] === 'Q') ex(s, 'q!')
        else return BAD
        return 'done'
      case 'm':
        if (i + 1 >= keys.length) return MORE
        if (!/^[a-z]$/.test(keys[i + 1])) return BAD
        s.marks[keys[i + 1]] = lineOf(t, s.pos)
        return 'done'
      case 'Escape':
        return 'done'
    }
    const m = motion(s, keys, i, count1, false)
    if (m === MORE) return MORE
    if (!m) return BAD
    moveTo(s, m)
    return 'done'
  }
  function moveTo(s, m) {
    const t = s.text()
    s.pos = s.mode === 'normal' ? clampNormal(t, m.to) : Math.max(0, Math.min(m.to, t.length))
    if (m.want !== undefined) s.want = m.want
    else if (!m.keepWant) s.want = s.pos - lineStart(t, s.pos)
  }
  // dd, cc, yy, S, Y: whole lines.
  function yankLines(s, op, from, to, reg) {
    operate(s, op, from, to, true, reg)
  }

  function visual(s, keys) {
    const t = s.text()
    const line = s.mode === 'vline'
    let i = 0
    let reg = null
    if (keys[0] === '"') {
      if (keys.length < 2) return MORE
      reg = keys[1]
      i = 2
    }
    if (i >= keys.length) return MORE
    const k = keys[i]
    let from = Math.min(s.anchor, s.pos)
    let to = Math.max(s.anchor, s.pos) + 1
    to = Math.min(to, t.length)
    const end = () => {
      s.mode = 'normal'
      s.pos = clampNormal(s.text(), s.pos)
    }
    switch (k) {
      case 'Escape':
      case '<C-c>':
        end()
        return 'done'
      case 'v':
      case 'V':
        if ((k === 'v') === !line) end()
        else s.mode = k === 'v' ? 'visual' : 'vline'
        return 'done'
      case 'o':
        ;[s.anchor, s.pos] = [s.pos, s.anchor]
        return 'done'
      case 'd':
      case 'x':
      case 'y':
      case 'c':
      case 's':
      case '>':
      case '<':
      case '~':
      case 'u':
      case 'U': {
        const op = { x: 'd', s: 'c', '~': 'g~', u: 'gu', U: 'gU' }[k] || k
        s.mode = 'normal'
        const whole = line || op === '>' || op === '<'
        operate(s, op, from, whole ? Math.max(s.anchor, s.pos) : to, whole, reg)
        if (op === 'y') s.pos = clampNormal(s.text(), line ? lineStart(t, from) : from)
        return 'done'
      }
      case 'J': {
        const lines = lineOf(t, to - 1) - lineOf(t, from) + 1
        s.mode = 'normal'
        s.pos = from
        return normal(s, [String(lines), 'J'])
      }
      case 'p':
      case 'P': {
        const value = s.registers[reg || '"']
        if (!value) return BAD
        s.mode = 'normal'
        operate(s, 'd', from, line ? Math.max(s.anchor, s.pos) : to, line, '_')
        s.registers['"'] = value
        put(s, reg, true, 1)
        return 'done'
      }
      case '/':
      case '?':
        s.cmd = { prefix: k, text: '' }
        return 'done'
      case ':':
        s.cmd = { prefix: ':', text: "'<,'>" }
        s.marks['<'] = lineOf(t, from)
        s.marks['>'] = lineOf(t, Math.max(from, to - 1))
        return 'done'
      case 'i':
      case 'a': {
        if (i + 1 >= keys.length) return MORE
        const obj = textObject(t, s.pos, k === 'a', keys[i + 1])
        if (!obj) return BAD
        s.anchor = obj.from
        s.pos = Math.max(obj.from, obj.to - 1)
        return 'done'
      }
    }
    // A count, then a motion.
    let digits = ''
    while (i < keys.length && (/[1-9]/.test(keys[i]) || (digits && keys[i] === '0'))) digits += keys[i++]
    if (i >= keys.length) return MORE
    const m = motion(s, keys, i, digits ? Number(digits) : 0, false)
    if (m === MORE) return MORE
    if (!m) return BAD
    moveTo(s, m)
    s.pos = clampNormal(t, s.pos)
    return 'done'
  }

  // ─── Ex commands ────────────────────────────────────────────────────
  function lineAddress(s, text) {
    const t = s.text()
    const m = text.match(/^(\d+|\.|\$|'[a-z<>])([+-]\d+)?/)
    if (!m) return null
    let n
    if (m[1] === '.') n = lineOf(t, s.pos)
    else if (m[1] === '$') n = lineCount(t) - 1
    else if (m[1][0] === "'") {
      n = s.marks[m[1][1]]
      if (n === undefined) throw new Error('E20: Mark not set')
    } else n = Number(m[1]) - 1
    if (m[2]) n += Number(m[2])
    return { n: Math.max(0, Math.min(n, lineCount(t) - 1)), used: m[0].length }
  }
  function ex(s, line) {
    const t = s.text()
    let rest = line.trim()
    let range = null
    try {
      if (rest.startsWith('%')) {
        range = [0, lineCount(t) - 1]
        rest = rest.slice(1)
      } else {
        const a = lineAddress(s, rest)
        if (a) {
          rest = rest.slice(a.used)
          range = [a.n, a.n]
          if (rest.startsWith(',')) {
            const b = lineAddress(s, rest.slice(1))
            if (!b) throw new Error('E14: Invalid address')
            rest = rest.slice(1 + b.used)
            range = [a.n, b.n]
          }
        }
      }
    } catch (error) {
      s.message = error.message
      return
    }
    const cmd = rest.trim()
    if (!cmd && range) {
      s.pos = firstNonBlank(t, startOfLine(t, range[1]))
      s.want = s.pos - lineStart(t, s.pos)
      return
    }
    const sub = cmd.match(/^s(?:ubstitute)?([/#|!,])(.*)$/)
    if (sub) return substitute(s, range || [lineOf(t, s.pos), lineOf(t, s.pos)], sub[1], sub[2])
    if (/^d(elete)?$/.test(cmd)) {
      const [a, b] = range || [lineOf(t, s.pos), lineOf(t, s.pos)]
      s.pos = startOfLine(t, a)
      operate(s, 'd', startOfLine(t, a), lineEnd(t, startOfLine(t, b)), true, null)
      return
    }
    switch (cmd) {
      case 'w':
      case 'write':
      case 'w!':
        write(s)
        return
      case 'q':
      case 'quit':
      case 'close':
        if (dirty(s)) s.message = 'E37: No write since last change (add ! to override)'
        else quit(s)
        return
      case 'q!':
      case 'quit!':
        discard(s)
        quit(s)
        return
      case 'wq':
      case 'wq!':
      case 'x':
      case 'xit':
      case 'exit':
        if (dirty(s) || cmd.startsWith('w')) write(s)
        quit(s)
        return
      case 'e!':
      case 'edit!':
        discard(s)
        s.message = 'Back to what was last written'
        return
      case 'noh':
      case 'nohlsearch':
        s.hlsearch = false
        return
    }
    // :set, :map, :let mapleader … (notes-vi-rc.js), until the page reloads.
    const config = !range && rc ? rc.command(cmd) : null
    if (config) {
      s.message = config.message || ''
      return
    }
    s.message = `E492: Not an editor command: ${cmd}`
  }
  function substitute(s, [a, b], sep, body) {
    const parts = []
    let current = ''
    for (let c = 0; c < body.length; c++) {
      if (body[c] === '\\' && body[c + 1] === sep) {
        current += sep
        c++
      } else if (body[c] === '\\' && c + 1 < body.length) {
        // (Kept as a pair, so the second of \\ doesn't escape the separator.)
        current += body[c] + body[c + 1]
        c++
      } else if (body[c] === sep && parts.length < 2) {
        parts.push(current)
        current = ''
      } else current += body[c]
    }
    parts.push(current)
    let [pattern, replacement = '', flags = ''] = parts
    if (!pattern) {
      if (!s.lastSearch) {
        s.message = 'E35: No previous regular expression'
        return
      }
      pattern = s.lastSearch.pattern
    }
    let re
    try {
      re = compile(pattern, flags.includes('g') ? 'g' : '')
      if (flags.includes('i') && !re.flags.includes('i')) re = new RegExp(re.source, `${re.flags}i`)
      if (flags.includes('I') && re.flags.includes('i')) re = new RegExp(re.source, re.flags.replace('i', ''))
    } catch (error) {
      s.message = `E486: ${error.message}`
      return
    }
    // & and \0 the match, \1 to \9 its groups, \r and \n a line break, \t a tab;
    // a \ makes the next character plain. Anything else, $ too, is itself.
    const groups = new RegExp(`${re.source}|`, re.flags).exec('').length - 1
    const pieces = replacement.match(/\\[\s\S]|[\s\S]/g) || []
    let hits = 0
    const rep = (...found) => {
      hits++
      return pieces
        .map((p) => {
          if (p === '&' || p === '\\0') return found[0]
          if (/^\\[1-9]$/.test(p)) return (Number(p[1]) <= groups && found[Number(p[1])]) || ''
          if (p === '\\r' || p === '\\n') return '\n'
          if (p === '\\t') return '\t'
          return p.length > 1 ? p[1] : p
        })
        .join('')
    }
    const t = s.text()
    const from = startOfLine(t, a)
    const to = lineEnd(t, startOfLine(t, b))
    let changed = 0
    const lines = t
      .slice(from, to)
      .split('\n')
      .map((line) => {
        const before = hits
        const next = line.replace(re, rep)
        if (hits > before) changed++
        return next
      })
    if (!changed) {
      s.message = `E486: Pattern not found: ${pattern}`
      return
    }
    snapshot(s)
    replace(s, from, to, lines.join('\n'))
    s.pos = clampNormal(s.text(), from)
    s.lastSearch = { pattern, forward: true }
    s.hlsearch = true
    if (changed > 1) s.message = `${changed} substitutions`
  }

  // ─── Writing and leaving ────────────────────────────────────────────
  function write(s) {
    s.written = s.text()
    api.markDirty()
    const lines = lineCount(s.written)
    s.message = `"code block" ${lines}L, ${s.written.length}B written`
  }
  function discard(s) {
    if (s.text() !== s.written) {
      snapshot(s)
      setText(s, s.written)
    }
    s.pos = clampNormal(s.text(), Math.min(s.pos, s.text().length))
  }
  // Leaves the block for the paragraph after it.
  function quit(s) {
    s.mode = 'normal'
    s.cmd = null
    s.keys = []
    s.leaving = true
    let next = s.block.nextElementSibling
    if (!next || next.matches('pre.note-code, .note-command')) {
      next = document.createElement('p')
      next.innerHTML = '<br>'
      s.block.after(next)
    }
    editor.focus()
    const range = document.createRange()
    range.selectNodeContents(next)
    range.collapse(true)
    const selection = getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
    s.leaving = false
    hideBar(s)
  }

  // ─── Drawing: search matches ────────────────────────────────────────
  // The textarea can only select one range, so matches are painted on the
  // colored copy of the code under it (CSS Custom Highlights: notes-vi.css).
  const canHighlight = typeof Highlight === 'function' && window.CSS && CSS.highlights
  function clearSearch() {
    if (!canHighlight) return
    CSS.highlights.delete('vi-search')
    CSS.highlights.delete('vi-search-current')
  }
  function paintSearch(s) {
    clearSearch()
    // While a / or ? line is open, what's typed so far is shown as you type.
    const o = opt()
    const typing = o.incsearch && s.cmd && s.cmd.prefix !== ':' && s.cmd.text
    const pattern = typing ? s.cmd.text : o.hlsearch && s.hlsearch && s.lastSearch && s.lastSearch.pattern
    if (!canHighlight || !pattern) return
    const code = s.block.querySelector('.note-code-view code')
    if (!code) return
    const t = s.text()
    let found = matchesOf(t, pattern).filter((m) => m.to > m.from)
    if (!found.length) return
    // Character offsets to text nodes in the colored copy.
    const nodes = []
    const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT)
    let total = 0
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      nodes.push({ node, start: total })
      total += node.data.length
    }
    let k = 0
    const point = (at) => {
      while (k + 1 < nodes.length && nodes[k + 1].start <= at) k++
      const { node, start } = nodes[k]
      return [node, Math.min(at - start, node.data.length)]
    }
    const all = []
    let current = null
    // The match to mark as current: the next one from the cursor while
    // typing, else the one the cursor is on.
    const here = typing ? (search(t, s.pos - 1, pattern, s.cmd.prefix === '/') ?? -1) : s.pos
    for (const m of found) {
      if (m.to > total) break
      const range = new Range()
      range.setStart(...point(m.from))
      range.setEnd(...point(m.to))
      if (!current && here >= m.from && here < m.to) current = range
      else all.push(range)
    }
    CSS.highlights.set('vi-search', new Highlight(...all))
    if (current) CSS.highlights.set('vi-search-current', new Highlight(current))
  }

  // ─── Drawing: the cursor and the status line ────────────────────────
  function draw(s) {
    const t = s.text()
    const input = s.input
    // Left the block (:q, :wq, ZZ): no cursor or mode to show.
    if (document.activeElement !== input && !asking) return hideBar(s)
    if (document.activeElement === input) {
      if (s.mode === 'insert') {
        // The browser keeps its own caret while typing.
      } else if (s.mode === 'visual' || s.mode === 'vline') {
        let from = Math.min(s.anchor, s.pos)
        let to = Math.max(s.anchor, s.pos) + 1
        if (s.mode === 'vline') {
          from = lineStart(t, from)
          to = lineEnd(t, to - 1)
        }
        input.setSelectionRange(from, Math.min(to, t.length), s.pos < s.anchor ? 'backward' : 'forward')
      } else {
        const on = s.pos < t.length && t[s.pos] !== '\n'
        input.setSelectionRange(s.pos, on ? s.pos + 1 : s.pos)
      }
    }
    paintSearch(s)
    paintGutter(s.block)
    s.block.classList.toggle('vi-insert', s.mode === 'insert')
    s.block.classList.toggle('vi-normal', s.mode !== 'insert')
    const bar = barOf(s.block)
    if (!bar) return
    bar.hidden = false
    const left = document.createElement('span')
    left.className = 'note-code-vi-mode'
    if (s.cmd) {
      left.textContent = s.cmd.prefix + s.cmd.text
      left.classList.add('cmd')
      const caret = document.createElement('span')
      caret.className = 'note-code-vi-caret'
      left.append(caret)
    } else if (s.message) {
      left.textContent = s.message
      left.classList.toggle('error', /^E\d+:/.test(s.message))
    } else {
      left.textContent = { insert: '-- INSERT --', visual: '-- VISUAL --', vline: '-- VISUAL LINE --' }[s.mode] || ''
    }
    const right = document.createElement('span')
    right.className = 'note-code-vi-where'
    const at = s.mode === 'insert' ? input.selectionStart : s.pos
    const typed = [...s.keys, ...s.pending]
    right.textContent = `${(rc ? typed.map((k) => rc.showKeys([k])).join('') : typed.join('')).slice(-10)}   ${dirty(s) ? '[+] ' : ''}${lineOf(t, at) + 1},${at - lineStart(t, at) + 1}`
    bar.replaceChildren(left, right)
  }
  function hideBar(s) {
    clearSearch()
    clearTimeout(s.timer)
    s.pending = []
    paintGutter(s.block)
    const bar = barOf(s.block)
    if (bar) bar.hidden = !dirty(s)
    s.block.classList.remove('vi-insert', 'vi-normal')
    if (bar && !bar.hidden) {
      bar.textContent = ''
      const note = document.createElement('span')
      note.className = 'note-code-vi-mode'
      note.textContent = '[+] Not written: click in and type :w to keep it'
      bar.append(note)
    }
  }

  // ─── Keys ───────────────────────────────────────────────────────────
  const keyName = (e) => {
    if (e.ctrlKey && !e.altKey && e.key === '[') return 'Escape'
    if (e.ctrlKey && !e.altKey && e.key.length === 1) return `<C-${e.key.toLowerCase()}>`
    if (e.altKey && !e.ctrlKey && e.key.length === 1) return `<M-${e.key}>`
    if (e.shiftKey && e.key === 'Tab') return '<S-Tab>'
    return e.key
  }
  function onKeydown(e) {
    const input = e.target
    if (!input.matches || !input.matches('.note-code-input')) return
    const block = input.closest('pre.note-code')
    if (!isVi(block) || input.readOnly || e.isComposing) return
    if (['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'AltGraph'].includes(e.key)) return
    const s = stateOf(block)
    s.active = true
    const key = keyName(e)
    // Insert mode types natively, unless the key may start a mapping.
    if (s.mode === 'insert' && !s.cmd && !s.pending.length && !startsMap(s, key)) {
      if (key === 'Escape' || key === '<C-c>') {
        e.preventDefault()
        e.stopPropagation()
        leaveInsert(s)
        draw(s)
        return
      }
      // Arrow keys move here (notes.js would leave the block on the first or
      // last line); Ctrl+S isn't how to write.
      if (key === 'ArrowUp' || key === 'ArrowDown') e.stopPropagation()
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault()
        e.stopPropagation()
        s.message = 'Press Esc, then type :w to write'
        draw(s)
        s.message = ''
        return
      } else if ((key === 'Enter' && opt().autoindent) || (key === 'Tab' && opt().expandtab && input.selectionStart === input.selectionEnd)) {
        // autoindent and expandtab.
        e.preventDefault()
        e.stopPropagation()
        insertKey(s, key)
        draw(s)
        return
      }
      requestAnimationFrame(() => draw(s))
      return
    }
    // Copying with Ctrl+C in Visual mode still works.
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && (s.mode === 'visual' || s.mode === 'vline') && !s.cmd && !s.pending.length) {
      e.stopPropagation()
      return
    }
    e.preventDefault()
    e.stopPropagation()
    s.message = ''
    typeKey(s, key)
    draw(s)
  }

  // ─── Mappings: every key passes through here first ──────────────────
  // Which mappings apply now: n at the start of a Normal mode command (after
  // a count is fine), v in Visual mode, i in Insert mode; none on the : line.
  function mapMode(s) {
    if (s.cmd) return null
    if (s.mode === 'insert') return 'i'
    if (!s.keys.every((k) => /^[0-9]$/.test(k))) return null
    return s.mode === 'visual' || s.mode === 'vline' ? 'v' : 'n'
  }
  function startsMap(s, key) {
    const mode = mapMode(s)
    return Boolean(mode && rc && rc.maps(mode).some((m) => m.lhs[0] === key))
  }
  function typeKey(s, key) {
    clearTimeout(s.timer)
    s.timer = null
    s.pending.push(key)
    resolve(s, false)
  }
  // Runs the pending keys: a mapping's keys become its right-hand side; keys
  // that may still become a longer mapping wait (timeoutlen), then run as
  // they are.
  function resolve(s, timedOut) {
    let depth = 0
    while (s.pending.length) {
      const mode = mapMode(s)
      const list = mode && rc ? rc.maps(mode) : []
      const p = s.pending
      let longer = false
      let best = null
      for (const m of list) {
        const n = Math.min(m.lhs.length, p.length)
        let same = true
        for (let i = 0; i < n; i++) {
          if (m.lhs[i] !== p[i]) {
            same = false
            break
          }
        }
        if (!same) continue
        if (m.lhs.length > p.length) longer = true
        else if (!best || m.lhs.length > best.lhs.length) best = m
      }
      if (longer && !timedOut) {
        const o = opt()
        if (o.timeout) {
          s.timer = setTimeout(() => {
            s.timer = null
            if (document.activeElement !== s.input) {
              s.pending = []
              return
            }
            resolve(s, true)
            draw(s)
          }, o.timeoutlen)
        }
        return
      }
      timedOut = false
      if (!best) {
        feed(s, p.shift())
        continue
      }
      p.splice(0, best.lhs.length)
      if (++depth > 1000) {
        s.pending = []
        s.message = 'E223: Recursive mapping'
        return
      }
      let rhs = best.rhs
      if (best.noremap) {
        for (const k of rhs) feed(s, k)
        continue
      }
      // A mapping that starts with its own keys doesn't map those again.
      if (rhs.length >= best.lhs.length && best.lhs.every((k, i) => rhs[i] === k)) {
        for (const k of best.lhs) feed(s, k)
        rhs = rhs.slice(best.lhs.length)
      }
      s.pending.unshift(...rhs)
    }
  }
  // One key, as a command (no mappings).
  function feed(s, key) {
    if (s.cmd) return commandLineKey(s, key)
    if (s.mode === 'insert') return insertKey(s, key)
    s.keys.push(key)
    const result = s.mode === 'visual' || s.mode === 'vline' ? visual(s, s.keys) : normal(s, s.keys)
    if (result !== MORE) s.keys = []
    if (s.mode === 'insert') s.input.setSelectionRange(s.pos, s.pos)
  }
  // A key in Insert mode that came from a mapping (or Enter and Tab with
  // autoindent and expandtab).
  function insertKey(s, key) {
    const input = s.input
    const t = s.text()
    const a = input.selectionStart
    const b = input.selectionEnd
    const put = (text, from = a, to = b) => {
      setText(s, t.slice(0, from) + text + t.slice(to))
      const at = from + text.length
      input.setSelectionRange(at, at)
    }
    const start = lineStart(t, a)
    switch (key) {
      case 'Escape':
      case '<C-c>':
        leaveInsert(s)
        return
      case 'Enter':
        put(`\n${opt().autoindent ? (t.slice(start, a).match(/^[ \t]*/) || [''])[0] : ''}`)
        return
      case 'Tab': {
        const o = opt()
        if (!o.expandtab) return put('\t')
        const width = o.softtabstop || o.tabstop || 4
        return put(' '.repeat(width - (indentWidth(t.slice(start, a)) % width)))
      }
      case 'Backspace':
        if (a !== b) return put('')
        if (a > 0) put('', a - 1, a)
        return
      case 'Delete':
        if (a !== b) return put('')
        if (a < t.length) put('', a, a + 1)
        return
      case '<C-w>': {
        let i = a
        while (i > start && /[ \t]/.test(t[i - 1])) i--
        const kind = kindOf(t[i - 1])
        while (i > start && kindOf(t[i - 1]) === kind && kind > 1) i--
        if (i === a && a > 0) i--
        return put('', i, a)
      }
      case '<C-u>':
        return put('', start, a)
      case 'ArrowLeft':
        input.setSelectionRange(Math.max(start, a - 1), Math.max(start, a - 1))
        return
      case 'ArrowRight': {
        const at = Math.min(lineEnd(t, a), a + 1)
        input.setSelectionRange(at, at)
        return
      }
      case 'Home':
        input.setSelectionRange(start, start)
        return
      case 'End':
        input.setSelectionRange(lineEnd(t, a), lineEnd(t, a))
        return
    }
    if (key.length === 1) put(key)
  }
  // d/word, c?word …: from the cursor to the match. As in vi, a match at the
  // start of a later line leaves that line's break alone, and takes whole
  // lines when the cursor is at the start of its own.
  function operateTo(s, { op, reg, keys }, match) {
    const t = s.text()
    const from = Math.min(s.pos, match)
    let to = Math.max(s.pos, match)
    let linewise = false
    if (to > from && t[to - 1] === '\n') {
      to--
      linewise = from <= firstNonBlank(t, from)
    }
    operate(s, op, from, to, linewise, reg)
    // '.' does it again to the next match.
    if (op === 'c') s.recording = [...keys, 'n']
    else if (op !== 'y') s.lastChange = { keys: [...keys, 'n'], typed: null }
    if (s.mode === 'insert') s.input.setSelectionRange(s.pos, s.pos)
  }
  function commandLineKey(s, key) {
    const c = s.cmd
    if (key === 'Escape' || key === '<C-c>' || key === '<C-[>') s.cmd = null
    else if (key === 'Backspace') {
      if (!c.text) s.cmd = null
      else c.text = c.text.slice(0, -1)
    } else if (key === '<C-u>') c.text = ''
    else if (key === 'Enter') {
      s.cmd = null
      if (c.prefix === ':') {
        if (c.text.trim()) ex(s, c.text)
      } else {
        const pattern = c.text || (s.lastSearch && s.lastSearch.pattern)
        if (!pattern) return
        s.lastSearch = { pattern, forward: c.prefix === '/' }
        s.hlsearch = true
        let to = s.pos
        for (let n = 0; n < (c.op ? c.op.count : 1) && to !== null; n++) to = search(s.text(), to, pattern, c.prefix === '/')
        if (to === null) s.message = notFound(pattern)
        else if (c.op) operateTo(s, c.op, to)
        else moveTo(s, { to })
      }
    } else if (key.length === 1) c.text += key
  }

  // Normal mode doesn't take typed, pasted or dropped text.
  editor.addEventListener(
    'beforeinput',
    (e) => {
      const block = e.target.closest && e.target.closest('pre.note-code')
      if (!isVi(block) || !e.target.matches('.note-code-input')) return
      if (stateOf(block).mode !== 'insert') e.preventDefault()
    },
    true,
  )
  editor.addEventListener('keydown', onKeydown, true)
  // A click in the block moves the cursor there.
  editor.addEventListener('mouseup', (e) => {
    const block = e.target.closest && e.target.closest('pre.note-code')
    if (!isVi(block) || !e.target.matches('.note-code-input')) return
    const s = stateOf(block)
    const input = s.input
    if (s.mode === 'insert') return draw(s)
    if (input.selectionEnd > input.selectionStart && s.mode === 'normal' && input.selectionEnd - input.selectionStart > 1) {
      s.mode = 'visual'
      s.anchor = input.selectionStart
      s.pos = input.selectionEnd - 1
    } else {
      s.pos = clampNormal(s.text(), input.selectionStart)
      s.want = s.pos - lineStart(s.text(), s.pos)
    }
    draw(s)
  })
  editor.addEventListener('focusin', (e) => {
    const block = e.target.closest && e.target.closest('pre.note-code')
    if (!isVi(block) || !e.target.matches('.note-code-input') || e.target.readOnly) return
    const s = stateOf(block)
    s.active = true
    if (s.mode === 'insert') s.mode = 'normal'
    s.pos = clampNormal(s.text(), e.target.selectionStart)
    s.want = s.pos - lineStart(s.text(), s.pos)
    draw(s)
    requestAnimationFrame(() => draw(s))
  })

  // ─── Leaving with unwritten changes ─────────────────────────────────
  // The Vi block being edited, while it has changes that aren't written.
  const activeDirty = () => {
    const input = document.activeElement
    if (!input || !input.matches || !input.matches('.note-code-input')) return null
    const block = input.closest('pre.note-code')
    if (!isVi(block)) return null
    const s = states.get(block)
    return s && dirty(s) ? s : null
  }
  let asking = false
  let swallowClick = null // the press stopped, so its click is stopped too
  async function warn(s, then) {
    if (asking) return
    asking = true
    const go = await api.ask({
      title: 'Unwritten changes in this code block',
      message: 'This code block is in Vi Mode, and your changes to it aren’t written yet, so leaving now would lose them. Go back and type :w to keep them (or :wq to keep them and leave).',
      confirmText: 'Discard Changes',
      cancelText: 'Go Back',
      danger: true,
    })
    asking = false
    if (go) {
      discard(s)
      s.mode = 'normal'
      s.cmd = null
      s.keys = []
      hideBar(s)
      if (then) then()
    } else {
      s.input.focus()
      draw(s)
    }
  }
  // A click outside the block: stopped, then asked about.
  document.addEventListener(
    'pointerdown',
    (e) => {
      const s = activeDirty()
      if (!s || asking || s.block.contains(e.target) || (e.target.closest && e.target.closest('#notes-ask'))) return
      e.preventDefault()
      e.stopPropagation()
      const target = e.target
      swallowClick = target
      setTimeout(() => swallowClick === target && (swallowClick = null), 1000)
      // Discarded: carry on to where the click was going.
      warn(s, () => {
        if (!target.isConnected) return
        if (typeof target.focus === 'function') target.focus()
        if (typeof target.click === 'function') target.click()
      })
    },
    true,
  )
  document.addEventListener(
    'click',
    (e) => {
      if (!swallowClick || e.target !== swallowClick) return
      swallowClick = null
      e.preventDefault()
      e.stopPropagation()
    },
    true,
  )
  // Focus leaving another way (a key, a shortcut): back to the block, asking.
  editor.addEventListener('focusout', (e) => {
    const input = e.target
    if (!input.matches || !input.matches('.note-code-input')) return
    const block = input.closest('pre.note-code')
    if (!isVi(block)) return
    const s = states.get(block)
    if (!s || s.leaving) return
    const into = e.relatedTarget
    if (into && (block.contains(into) || into.closest('#notes-ask'))) return
    clearTimeout(s.timer)
    s.pending = []
    if (!dirty(s) || asking) {
      if (!asking) {
        if (s.mode === 'insert') leaveInsert(s)
        s.cmd = null
        s.keys = []
        hideBar(s)
      }
      return
    }
    setTimeout(() => {
      if (!input.isConnected || asking) return
      input.focus()
      warn(s, () => into && into.isConnected && into.focus())
    })
  })
  // Closing or reloading the page.
  window.addEventListener('beforeunload', (e) => {
    const unwritten = [...editor.querySelectorAll('pre.note-code.vi')].some((block) => {
      const s = states.get(block)
      return s && dirty(s)
    })
    if (unwritten) e.preventDefault()
  })

  // ─── The Vi switch in each block's head ─────────────────────────────
  editor.addEventListener('click', async (e) => {
    const button = e.target.closest && e.target.closest('.note-code-vi')
    if (!button) return
    e.preventDefault()
    const block = button.closest('pre.note-code')
    const on = block.dataset.vi !== '1'
    const s = states.get(block)
    if (!on && s && dirty(s)) {
      const ok = await api.ask({
        title: 'Turn Vi Mode off?',
        message: 'This block has changes that aren’t written yet. Turning Vi Mode off keeps them as they are, and the note saves them.',
        confirmText: 'Turn Off',
      })
      if (!ok) return
    }
    if (on) block.dataset.vi = '1'
    else delete block.dataset.vi
    block.classList.toggle('vi', on)
    block.classList.remove('vi-insert', 'vi-normal')
    button.setAttribute('aria-pressed', String(on))
    const input = inputOf(block)
    input.placeholder = on ? 'Vi Mode: i to type, Esc, then :wq to save and leave' : 'Type or paste code… (press Esc to leave the block)'
    states.delete(block)
    paintGutter(block)
    const bar = barOf(block)
    if (bar) bar.hidden = true
    api.markDirty()
    if (on) {
      input.focus()
      const st = stateOf(block)
      st.message = 'Vi Mode: i to type, Esc for commands, :w to keep changes, :q to leave'
      draw(st)
    }
  })

  // ─── Line numbers (set number / relativenumber) ─────────────────────
  // A gutter beside the code, each number as tall as its line once wrapped:
  // the heights come from a hidden copy of the text, a line per row.
  const mirrorText = new WeakMap()
  function paintGutter(block) {
    const body = block.querySelector('.note-code-body')
    if (!body) return
    const o = opt()
    const show = isVi(block) && (o.number || o.relativenumber)
    let gutter = body.querySelector(':scope > .note-code-vi-gutter')
    let mirror = body.querySelector(':scope > .note-code-vi-mirror')
    block.classList.toggle('vi-numbers', show)
    if (!show) {
      if (gutter) gutter.remove()
      if (mirror) mirror.remove()
      return
    }
    if (!gutter) {
      gutter = document.createElement('div')
      gutter.className = 'note-code-vi-gutter'
      gutter.setAttribute('aria-hidden', 'true')
      body.prepend(gutter)
    }
    if (!mirror) {
      mirror = document.createElement('div')
      mirror.className = 'note-code-vi-mirror'
      mirror.setAttribute('aria-hidden', 'true')
      body.append(mirror)
    }
    // What's shown (variables show their values outside the block being
    // edited), so the rows wrap as the colored copy does.
    const code = block.querySelector('.note-code-view code')
    const input = inputOf(block)
    const text = code ? code.textContent : input.value
    if (mirrorText.get(mirror) !== text) {
      mirror.replaceChildren(
        ...text.split('\n').map((line) => {
          const row = document.createElement('div')
          row.textContent = line || ' '
          return row
        }),
      )
      mirrorText.set(mirror, text)
    }
    const rows = mirror.children
    const s = states.get(block)
    const at = s ? (s.mode === 'insert' && document.activeElement === input ? input.selectionStart : s.pos) : 0
    const current = lineOf(input.value, Math.min(at, input.value.length))
    gutter.classList.toggle('mixed', o.number && o.relativenumber)
    gutter.style.minWidth = `${Math.max(String(rows.length).length, 2) + 1.2}ch`
    while (gutter.childElementCount > rows.length) gutter.lastChild.remove()
    while (gutter.childElementCount < rows.length) gutter.append(document.createElement('div'))
    for (let i = 0; i < rows.length; i++) {
      const n = o.relativenumber ? (i === current ? (o.number ? i + 1 : 0) : Math.abs(i - current)) : i + 1
      const cell = gutter.children[i]
      if (cell.textContent !== String(n)) cell.textContent = n
      cell.style.height = `${rows[i].offsetHeight}px`
      cell.classList.toggle('current', i === current)
    }
  }
  const pane = document.getElementById('notes-editor-pane') || editor
  const numbersOn = () => opt().number || opt().relativenumber
  const queued = new Set()
  let gutterFrame = 0
  function queueGutter(block) {
    queued.add(block)
    if (gutterFrame) return
    gutterFrame = requestAnimationFrame(() => {
      gutterFrame = 0
      for (const b of queued) if (b.isConnected) paintGutter(b)
      queued.clear()
    })
  }
  const allBlocks = () => pane.querySelectorAll('pre.note-code')
  // Blocks drawn or redrawn (another note opened, typing, Branch view).
  new MutationObserver((records) => {
    if (!numbersOn()) return
    for (const r of records) {
      const el = r.target.nodeType === 1 ? r.target : r.target.parentElement
      if (!el || el.closest('.note-code-vi-gutter, .note-code-vi-mirror')) continue
      const block = el.closest('pre.note-code')
      if (block) {
        if (isVi(block)) queueGutter(block)
        continue
      }
      for (const node of r.addedNodes) {
        if (node.nodeType !== 1) continue
        for (const b of node.matches('pre.note-code') ? [node] : node.querySelectorAll('pre.note-code')) if (isVi(b)) queueGutter(b)
      }
    }
  }).observe(pane, { childList: true, subtree: true, characterData: true })
  // Wider or narrower: lines wrap differently.
  new ResizeObserver(() => numbersOn() && allBlocks().forEach((b) => isVi(b) && queueGutter(b))).observe(editor)
  // The vimrc or :set changed.
  function optionsChanged() {
    pane.style.setProperty('--vi-tabstop', String(opt().tabstop || 8))
    allBlocks().forEach((b) => (isVi(b) || b.classList.contains('vi-numbers')) && paintGutter(b))
    const input = document.activeElement
    const block = input && input.closest && input.closest('pre.note-code')
    const s = block && states.get(block)
    if (s && input === s.input) draw(s)
  }
  if (rc) rc.onChange(() => requestAnimationFrame(optionsChanged))
  optionsChanged()

  window.NoteVi = {
    // What the note keeps for a Vi block: the last :w (undefined: not in
    // Vi Mode, or not edited yet, so its text as it is).
    savedText(block) {
      if (!isVi(block)) return undefined
      const s = states.get(block)
      return s ? s.written : undefined
    },
    // For tests and other scripts: is this block's text unwritten?
    unwritten: (block) => {
      const s = states.get(block)
      return Boolean(s && isVi(block) && dirty(s))
    },
  }
})()
