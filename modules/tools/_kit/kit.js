/*
 * The tool kit: what a tool page in modules/tools/<folder>/ includes to work
 * inside Spell Book. The Tools tab shows the page in a frame
 * (tools-layout.js); the kit talks to Spell Book with postMessage.
 *
 *   <link rel="stylesheet" href="../_kit/kit.css">
 *   <meta name="spellbook-scripts" content="one.js two.js">  the tool's scripts
 *   <meta name="spellbook-keys" content="spellbook_tool_<folder>_data">
 *   <script src="../_kit/kit.js"></script>
 *
 * The kit asks Spell Book for its colors and the saved values named in
 * spellbook-keys, then loads the tool's scripts in order (on their own, opened
 * outside Spell Book, after a moment and with nothing saved). It then sends
 * spellbook:tool (detail.id: the folder's name) on document.
 *
 * For scripts written for Spell Book's own page, it stands in for:
 *   DataFile.getItem(key)            a saved value (from what was sent)
 *   DataFile.setItem(key, text)      saves it; resolves true, or false
 *   DataFile.removeItem(key)
 *   localStorage                     the same, for those keys
 *   SpellBook.service('spells')      when the Spells tab is there:
 *     platforms(), fields.ofTemplate(t), fields.placeholders(t),
 *     parseManOptions(text)          (these three return promises here)
 *     edit('command', { onSave, onCancel }, entry)   the New Command window
 *   SpellBook.settingGroup, trackChanges   ignored (Spell Book registers them)
 * Links to #/… open in Spell Book. SpellBookTool.copy(text) copies.
 * spellbook:shown (on document) says the tool came on screen in Spell Book.
 * SpellBookTool.call('book', { method, args }) asks about the book:
 *   links([technique ids])   { T1003: [{ kind, id, tomeId, title }] }, the
 *                            entries tied to each (the ATT&CK tool uses it)
 *   open({ kind, id, tomeId })   shows that entry in Spell Book
 *
 * Which keys a tool may use: spellbook_tool_<folder>_<name>, and for the
 * tools that came with Spell Book the keys they always used
 * (tools-registry.js). Others are refused.
 *
 * In a note: any tool can be put in a Compendium note, as the same page as on
 * the Tools tab, opened with ?spellbook-note (the html element gets the class
 * in-note). For a tool that uses the kit, the kit does the rest: its fields
 * (inputs, text areas and lists, except in [data-note-skip]) are named by
 * data-note-field, else their id, name or label, and what is typed in them is
 * kept in the note and put back next time (in the order typed, each with an
 * input event, as if typed). A field may take a note variable's value: it is
 * then read-only here. The frame fits what the tool shows (up to a limit),
 * unless the note sets its height; a tool that fills the page (a code table)
 * keeps the frame's height and scrolls inside.
 */
;(() => {
  const inFrame = window.parent !== window
  const meta = (name) => {
    const tag = document.querySelector(`meta[name="${name}"]`)
    return tag ? tag.content.split(/\s+/).filter(Boolean) : []
  }
  const inNote = inFrame && new URLSearchParams(location.search).has('spellbook-note')
  const folder = decodeURIComponent((location.pathname.match(/\/([^/]+)\/[^/]*$/) || [])[1] || '')
  const values = new Map()
  let spellsInfo = null // { platforms } when the Spells tab is there
  const waiting = new Map()
  let nextId = 1
  document.documentElement.classList.toggle('in-spellbook', inFrame)
  document.documentElement.classList.toggle('in-note', inNote)

  function call(type, data = {}) {
    if (!inFrame) return Promise.reject(new Error('This works when the tool is opened in Spell Book.'))
    const id = nextId++
    return new Promise((resolve, reject) => {
      waiting.set(id, { resolve, reject })
      parent.postMessage({ ...data, spellbook: type, id }, '*')
    })
  }

  // ─── Colors ─────────────────────────────────────────────────────────
  function applyTheme(theme) {
    if (!theme || typeof theme !== 'object') return
    const root = document.documentElement
    if (theme.mode) root.dataset.mode = theme.mode
    if (theme.codeTheme) root.dataset.codeTheme = theme.codeTheme
    else delete root.dataset.codeTheme
    Object.entries(theme.vars || {}).forEach(([name, value]) => {
      if (/^--[\w-]+$/.test(name) && typeof value === 'string') root.style.setProperty(name, value)
    })
  }

  // ─── Messages from Spell Book ───────────────────────────────────────
  let started = false
  let resolveReady
  const ready = new Promise((resolve) => (resolveReady = resolve))
  window.addEventListener('message', (e) => {
    if (!inFrame || e.source !== window.parent) return
    const m = e.data
    if (!m || typeof m !== 'object') return
    if (m.spellbook === 'hello') {
      applyTheme(m.theme)
      if (m.data && typeof m.data === 'object') {
        Object.entries(m.data).forEach(([key, value]) => (value === null ? values.delete(key) : values.set(key, String(value))))
      }
      spellsInfo = m.spells && typeof m.spells === 'object' ? m.spells : null
      if (inNote && m.note) note.receive(m.note)
      resolveReady()
    } else if (m.spellbook === 'stored' && typeof m.key === 'string') {
      // Another tool, or a loaded data file, changed a saved value.
      if (m.value === null) values.delete(m.key)
      else values.set(m.key, String(m.value))
      document.dispatchEvent(new CustomEvent('spellbook:stored', { detail: { key: m.key } }))
    } else if (m.spellbook === 'shown') {
      // The tool came on screen in Spell Book (again).
      ready.then(() => started && document.dispatchEvent(new CustomEvent('spellbook:shown')))
    } else if (m.spellbook === 'note' && inNote) {
      note.receive(m)
    } else if (m.spellbook === 'reply' && waiting.has(m.id)) {
      const { resolve, reject } = waiting.get(m.id)
      waiting.delete(m.id)
      if (m.error) reject(new Error(m.error))
      else resolve(m.value)
    }
  })

  // ─── Stand-ins ──────────────────────────────────────────────────────
  const DataFile = {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    async setItem(key, text) {
      values.set(key, String(text))
      try {
        await call('set', { key, value: String(text) })
        return true
      } catch (error) {
        console.warn(`Not saved: ${error.message}`)
        return false
      }
    },
    async removeItem(key) {
      values.delete(key)
      try {
        await call('set', { key, value: null })
      } catch (error) {
        console.warn(`Not removed: ${error.message}`)
      }
    },
  }
  window.DataFile = DataFile
  // A sandboxed page has no storage of its own: these go to Spell Book too.
  const storage = {
    getItem: DataFile.getItem,
    setItem: (key, text) => void DataFile.setItem(key, text),
    removeItem: (key) => void DataFile.removeItem(key),
    clear() {},
    key: () => null,
    get length() {
      return 0
    },
  }
  try {
    Object.defineProperty(window, 'localStorage', { value: storage, configurable: true })
  } catch {}

  const spells = {
    platforms: () => (spellsInfo && Array.isArray(spellsInfo.platforms) ? spellsInfo.platforms.slice() : []),
    fields: {
      ofTemplate: (template) => call('spells', { method: 'ofTemplate', args: [template] }),
      placeholders: (template) => call('spells', { method: 'placeholders', args: [template] }),
    },
    parseManOptions: (text) => call('spells', { method: 'parseManOptions', args: [text] }),
    // Opens the New Command window with entry; onSave(saved) gets { id, title }.
    // entry.extras: fields' details, kept for the fields the command has.
    edit(kind, hooks = {}, entry = {}) {
      call('spells', { method: 'newCommand', args: [entry] }).then(
        (saved) => (saved ? hooks.onSave && hooks.onSave(saved) : hooks.onCancel && hooks.onCancel()),
        (error) => console.warn(error.message),
      )
    },
  }
  window.SpellBook = {
    service: (name) => (name === 'spells' && spellsInfo ? spells : null),
    settingGroup() {},
    trackChanges() {},
  }

  // Copies text: here when the frame may, otherwise Spell Book does it.
  const realClipboard = Object.getOwnPropertyDescriptor(Navigator.prototype, 'clipboard')
  async function copy(text) {
    try {
      const real = realClipboard && realClipboard.get.call(navigator)
      if (real) {
        await real.writeText(String(text))
        return true
      }
    } catch {}
    // No permission (a sandboxed page may have none): the older way, which
    // works during a click.
    try {
      const box = document.createElement('textarea')
      box.value = String(text)
      box.setAttribute('readonly', '')
      box.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0'
      const focused = document.activeElement
      document.body.append(box)
      box.select()
      const done = document.execCommand('copy')
      box.remove()
      if (focused && focused.focus) focused.focus()
      if (done) return true
    } catch {}
    try {
      await call('copy', { text: String(text) })
      return true
    } catch {
      return false
    }
  }
  // For code written for Spell Book's page, which uses navigator.clipboard.
  try {
    const clipboard = { writeText: (text) => copy(text).then((ok) => (ok ? undefined : Promise.reject(new Error('Not copied.')))) }
    Object.defineProperty(navigator, 'clipboard', { value: clipboard, configurable: true })
  } catch {}

  // Links to Spell Book's own addresses (#/command/…) open there.
  document.addEventListener('click', (e) => {
    const link = e.target.closest && e.target.closest('a[href^="#/"]')
    if (!link || !inFrame) return
    e.preventDefault()
    parent.postMessage({ spellbook: 'go', hash: link.getAttribute('href') }, '*')
  })

  // ─── In a note ──────────────────────────────────────────────────────
  const note = (() => {
    let fields = new Map() // key → control
    let state = null // { values, bound, readOnly } from Spell Book
    let typed = [] // [[key, value], …] in the order typed
    let started = false
    const valueOf = (c) => (c.type === 'checkbox' || c.type === 'radio' ? (c.checked ? '1' : '') : c.value)
    function setValue(c, value) {
      if (c.type === 'checkbox' || c.type === 'radio') c.checked = value === '1'
      else c.value = value
      c.dispatchEvent(new Event('input', { bubbles: true }))
      c.dispatchEvent(new Event('change', { bubbles: true }))
    }
    const slug = (text) => String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)
    function labelOf(c) {
      const label = c.closest('label') || (c.id && document.querySelector(`label[for="${CSS.escape(c.id)}"]`))
      const span = label && label.querySelector('span')
      return ((span || label) && (span || label).textContent.trim()) || c.getAttribute('aria-label') || c.placeholder || c.name || ''
    }
    function collect() {
      const found = new Map()
      const controls = document.querySelectorAll('input, textarea, select')
      controls.forEach((c) => {
        if (/^(button|submit|reset|file|hidden|image)$/.test(c.type) || c.closest('[data-note-skip]')) return
        const label = labelOf(c)
        const base = slug(c.dataset.noteField || c.id || c.name || label) || c.tagName.toLowerCase()
        let key = base
        for (let n = 2; found.has(key); n++) key = `${base}-${n}`
        c.dataset.noteKey = key
        found.set(key, { control: c, label: label || key })
      })
      return found
    }
    // Puts the values in: what was typed first, in order, then the fields
    // that follow a variable.
    function apply() {
      if (!started || !state) return
      const bound = state.bound || {}
      const values = (state.values || []).filter(([key]) => !(key in bound))
      typed = values.slice()
      values.concat((state.values || []).filter(([key]) => key in bound)).forEach(([key, value]) => {
        const f = fields.get(key)
        if (f && valueOf(f.control) !== value) setValue(f.control, value)
      })
      fields.forEach(({ control }, key) => {
        const from = bound[key]
        control.classList.toggle('note-bound', Boolean(from))
        if (from) control.title = `From the note's variable ${from}`
        else if (control.title.startsWith("From the note's variable")) control.title = ''
        const locked = Boolean(from || state.readOnly)
        if (control.tagName === 'SELECT' || control.type === 'checkbox' || control.type === 'radio') control.disabled = locked
        else control.readOnly = locked
      })
      // A variable's value may have changed a typed field (a number's other
      // bases): that one follows it now, so it is no longer kept.
      const kept = typed.filter(([key, value]) => fields.has(key) && valueOf(fields.get(key).control) === value)
      if (kept.length !== typed.length && !state.readOnly) {
        typed = kept
        parent.postMessage({ spellbook: 'note-values', values: typed }, '*')
      }
    }
    function receive(m) {
      state = { values: Array.isArray(m.values) ? m.values : [], bound: m.bound && typeof m.bound === 'object' ? m.bound : {}, readOnly: Boolean(m.readOnly) }
      apply()
    }
    // Something typed: kept, last; fields the tool then changed itself (a
    // number's other bases, say) are no longer kept, as they follow it.
    function edited(e) {
      if (!e.isTrusted || !state || state.readOnly) return
      const key = e.target && e.target.dataset && e.target.dataset.noteKey
      const f = key && fields.get(key)
      if (!f || (state.bound || {})[key]) return
      setTimeout(() => {
        typed = typed.filter(([k]) => k !== key)
        typed = typed.filter(([k, v]) => fields.has(k) && valueOf(fields.get(k).control) === v)
        typed.push([key, valueOf(f.control)])
        if (!typed[typed.length - 1][1]) typed.pop()
        parent.postMessage({ spellbook: 'note-values', values: typed }, '*')
      })
    }
    function start() {
      started = true
      fields = collect()
      parent.postMessage({ spellbook: 'note-fields', fields: [...fields].map(([key, f]) => ({ key, label: f.label })) }, '*')
      // (Lists and ticks send input events too.)
      document.addEventListener('input', edited, true)
      apply()
      // The frame's height follows what the tool shows: the bottom of the
      // grid's last card (the grid itself is at least as tall as the frame).
      // A tool that fills the page (.tool-full, a code table) follows the
      // frame instead, so it keeps the frame's height.
      let last = 0
      const grid = document.getElementById('tools-grid')
      const size = () => {
        if (grid && grid.querySelector(':scope > .tool-full:not([hidden])')) return
        let height
        if (grid) {
          let bottom = 0
          for (const card of grid.children) bottom = Math.max(bottom, card.getBoundingClientRect().bottom)
          height = Math.ceil(bottom + parseFloat(getComputedStyle(grid).paddingBottom || '0') + window.scrollY)
        } else height = Math.ceil(document.documentElement.scrollHeight)
        if (!height || Math.abs(height - last) < 2) return
        last = height
        parent.postMessage({ spellbook: 'size', height }, '*')
      }
      const watch = new ResizeObserver(size)
      watch.observe(document.body)
      if (grid) for (const card of grid.children) watch.observe(card)
      size()
    }
    return { receive, start }
  })()

  window.SpellBookTool = { folder, inFrame, inNote, ready, call, copy, applyTheme }

  // ─── Start ──────────────────────────────────────────────────────────
  async function loadScripts() {
    if (started) return
    started = true
    for (const src of meta('spellbook-scripts')) {
      await new Promise((resolve) => {
        const script = document.createElement('script')
        script.src = src
        script.onload = resolve
        script.onerror = () => {
          console.error(`The tool’s script ${src} could not be loaded.`)
          resolve()
        }
        document.body.append(script)
      })
    }
    document.dispatchEvent(new CustomEvent('spellbook:tool', { detail: { id: folder } }))
    // After the tool has drawn its fields.
    if (inNote) setTimeout(note.start)
  }
  if (inFrame) {
    parent.postMessage({ spellbook: 'load', keys: meta('spellbook-keys') }, '*')
    // Spell Book answers at once; without an answer, start anyway.
    Promise.race([ready, new Promise((resolve) => setTimeout(resolve, 3000))]).then(loadScripts)
  } else {
    loadScripts()
  }
})()
