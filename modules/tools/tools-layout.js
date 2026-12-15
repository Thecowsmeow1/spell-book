/*
 * The Tools page's layout: a search box and a list of tools on the left, the
 * chosen tool on the right. Drag a tool's dotted handle (or Ctrl+Shift+↑ / ↓)
 * to reorder the list. Settings → Tools turns tools on or off, trusts folder
 * tools and picks their pages (tools-settings.js); tools-registry.js keeps
 * the list and those choices. The tool last open is remembered in this
 * browser only. #/tools/<id> opens a tool.
 *
 * Every tool is a folder (tools-registry.js) and runs in a frame, made the
 * first time the tool is opened and kept while Spell Book is open, so a tool
 * keeps its state while you use other tools and tabs. (A card put in
 * #tools-grid by a script of this module would be listed too, as a built-in
 * tool; none are now.)
 *
 * Tools are trusted unless Settings → Tools has Sandbox tools on; then each
 * runs sandboxed unless ticked Trusted. Sandboxed: scripts, forms, downloads,
 * pop-ups and dialogs, but no access to Spell Book's data or the browser's
 * storage (and, opened as a file, no loading its own files). A trusted one runs
 * as part of Spell Book's own site instead (CyberChef needs that for its
 * background workers and saved options), so it could read and change Spell
 * Book's data.
 *
 * Messages (modules/tools/_kit/kit.js sends them for a tool):
 *   tool → { spellbook: 'load', keys: [saved keys it wants] }
 *   ← { spellbook: 'hello', tool, theme: { mode, codeTheme, vars, bg, … },
 *       spells: { platforms } or null, data: { key: text } }
 *     (hello again, without data, when Spell Book's colors change)
 *   tool → { spellbook: 'set', id, key, value }      value null: remove
 *   tool → { spellbook: 'spells', id, method, args }  ofTemplate,
 *          placeholders, parseManOptions, newCommand (the New Command window)
 *   tool → { spellbook: 'copy', id, text }
 *   ← { spellbook: 'reply', id, value } or { …, error }
 *   ← { spellbook: 'stored', key, value }   a saved value it uses changed
 *   tool → { spellbook: 'go', hash: '#/…' }  opens an address in Spell Book
 * A tool may only save its own keys (tools-registry.js mayUse).
 *
 * Tools in notes: any tool can be put in a Compendium note (Insert Tool). It
 * is the same page as on the Tools tab, in a frame the Compendium asks the
 * 'tools' service for (noteFrame below), opened with ?spellbook-note so a
 * tool that uses the kit keeps what is typed in it in the note. Besides the
 * messages above:
 *   ← hello has note: { values: [[field, text], …], bound: { field: name },
 *     readOnly }, and { spellbook: 'note', values, bound, readOnly } follows
 *     when they change (a note variable changed)
 *   tool → { spellbook: 'note-fields', fields: [{ key, label }] }
 *   tool → { spellbook: 'note-values', values: [[field, text], …] }  typed
 *   tool → { spellbook: 'size', height }      its height, to fit the frame
 */
;(() => {
  const LAST_KEY = 'sb_tools_last' // not spellbook_: switching isn't a change to save
  const T = window.SpellBookTools
  const grid = document.getElementById('tools-grid')
  if (!grid || !T || !T.registry) return
  const registry = T.registry
  const SANDBOX = 'allow-scripts allow-forms allow-downloads allow-modals allow-popups allow-popups-to-escape-sandbox'
  const el = (tag, cls, text) => {
    const node = document.createElement(tag)
    if (cls) node.className = cls
    if (text != null) node.textContent = text
    return node
  }
  const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

  let current = ''
  try {
    current = localStorage.getItem(LAST_KEY) || ''
  } catch {}

  // ─── The parts of the page ──────────────────────────────────────────
  const layout = el('div', 'tools-layout')
  const side = el('div', 'tools-side')
  const search = el('input', 'tools-search')
  search.type = 'search'
  search.placeholder = 'Search tools…'
  search.setAttribute('aria-label', 'Search tools')
  search.autocomplete = 'off'
  search.spellcheck = false
  const list = el('div', 'tools-list')
  list.setAttribute('role', 'tablist')
  list.setAttribute('aria-orientation', 'vertical')
  list.setAttribute('aria-label', 'Tools')
  const noMatch = el('p', 'tools-no-match', 'No tool matches.')
  const manage = el('button', 'btn secondary sm tools-manage', 'Manage Tools…')
  manage.type = 'button'
  manage.title = 'Turn tools on or off, add tool folders, trust a tool (Settings → Tools)'
  manage.addEventListener('click', () => openSettings())
  side.append(search, list, noMatch, manage)
  const none = el('div', 'tools-none')
  none.append(el('p', '', 'Every tool is turned off.'))
  const noneButton = el('button', 'btn secondary sm', 'Choose Tools…')
  noneButton.type = 'button'
  noneButton.addEventListener('click', () => openSettings())
  none.append(noneButton)
  grid.before(layout)
  layout.append(side, grid)
  grid.append(none)

  function openSettings() {
    const button = document.getElementById('btn-settings')
    if (button) button.click()
    if (typeof window.showSettingsTab === 'function') window.showSettingsTab('module-tools')
  }

  // ─── The tools ──────────────────────────────────────────────────────
  // id → { id, title, about, card, tab, folder?, frame?, frameKey? }
  const tools = new Map()
  // The "External" tag on tools whose page doesn't use the kit (kit: true
  // marks the ones made for Spell Book).
  const EXTERNAL_TIP = 'External: not made for Spell Book. It works as it is, but a Compendium note doesn’t keep what you type in it, and its fields can’t take the note’s variables'
  function externalTag() {
    const tag = el('span', 'tool-external-tag', 'External')
    tag.title = EXTERNAL_TIP
    return tag
  }
  function makeTab(t) {
    const tab = el('button', 'tools-tab')
    tab.type = 'button'
    tab.id = `tools-tab-${t.id}`
    tab.setAttribute('role', 'tab')
    tab.dataset.tool = t.id
    const name = el('span', 'tools-tab-name', t.title)
    name.prepend(window.SpellBook.reorderHandle('Drag to move this tool', { vertical: true }))
    t.nameText = name.lastChild
    t.externalTag = externalTag()
    t.externalTag.hidden = true
    name.append(t.externalTag)
    tab.append(name, el('span', 'tools-tab-about', t.about || ''))
    t.card.id = `tool-${t.id}`
    t.card.setAttribute('role', 'tabpanel')
    t.card.setAttribute('aria-labelledby', tab.id)
    tab.setAttribute('aria-controls', t.card.id)
    tab.addEventListener('click', () => open(t.id))
    return tab
  }

  // The built-in cards.
  const builtIns = [...grid.querySelectorAll(':scope > .tool')].map((card) => {
    const title = card.querySelector('h2').textContent.trim()
    const id = slug(title)
    const t = { id, title, about: card.dataset.about || '', card }
    t.tab = makeTab(t)
    tools.set(id, t)
    return { id, title, about: t.about }
  })
  registry.setBuiltIns(builtIns)

  // A folder tool's panel; its frame waits until the tool is opened.
  function makeFolderTool(info) {
    const card = el('section', 'tool tool-full tool-frame')
    const head = el('div', 'tool-frame-head')
    const titles = el('div', 'tool-frame-titles')
    titles.append(el('h2', '', info.title))
    const about = el('div', 'notes')
    titles.append(about)
    // Says how the tool runs; a click opens Settings → Tools to change it.
    const badge = el('button', 'tool-frame-badge')
    badge.type = 'button'
    badge.addEventListener('click', () => openSettings())
    const reload = el('button', 'btn secondary sm', 'Reload')
    reload.type = 'button'
    reload.title = 'Start the tool again'
    const newTab = el('a', 'btn secondary sm', 'Open in New Tab')
    newTab.target = '_blank'
    newTab.rel = 'noopener'
    const full = el('button', 'btn secondary sm', 'Full Screen')
    full.type = 'button'
    full.title = 'Show the tool on the whole screen (Esc leaves)'
    const actions = el('div', 'tool-frame-actions')
    actions.append(badge, reload, newTab, full)
    head.append(titles, actions)
    const wrap = el('div', 'tool-frame-wrap')
    card.append(head, wrap)
    grid.insertBefore(card, none)
    const t = { id: info.folder, folder: info.folder, title: info.title, about: info.description, card, wrap, about_el: about, badge, newTab, frame: null, frameKey: '' }
    reload.addEventListener('click', () => {
      t.frameKey = ''
      showFrame(t)
    })
    full.addEventListener('click', () => {
      if (wrap.requestFullscreen) wrap.requestFullscreen().then(() => t.frame && t.frame.focus()).catch(() => {})
    })
    t.tab = makeTab(t)
    return t
  }
  // Fills in a folder tool's details (they may change after a rescan).
  function updateFolderTool(t, info) {
    t.title = info.title
    t.about = info.description
    t.info = info
    t.card.querySelector('h2').textContent = info.title
    t.about_el.textContent = info.description
    t.about_el.hidden = !info.description
    t.nameText.textContent = info.title
    t.externalTag.hidden = Boolean(info.kit)
    t.tab.querySelector('.tools-tab-about').textContent = info.description || 'Folder tool'
    const trusted = registry.isTrusted(info.folder)
    t.badge.textContent = trusted ? 'Trusted' : 'Sandboxed'
    t.badge.classList.toggle('trusted', trusted)
    t.badge.title = trusted
      ? 'Trusted: runs as part of Spell Book, so it can use the browser’s storage and could read or change Spell Book’s data. Click to change (Settings → Tools).'
      : 'Sandboxed: can’t see Spell Book’s data or use the browser’s storage. If the tool stays blank or doesn’t work, click to trust it (Settings → Tools).'
    t.newTab.href = urlOf(info)
    // Different page or trust: a new frame (now if it is showing).
    if (t.frame && t.frameKey !== keyOf(info)) {
      t.frameKey = ''
      if (!t.card.hidden) showFrame(t)
      else {
        t.frame.remove()
        t.frame = null
      }
    }
  }
  const urlOf = (info) => `modules/tools/${encodeURIComponent(info.folder)}/${info.page.split('/').map(encodeURIComponent).join('/')}`
  const keyOf = (info) => `${info.page}|${registry.isTrusted(info.folder) ? 1 : 0}`
  // Opened as a file (file://), the browser won't let a sandboxed page load
  // its scripts and styles, so a sandboxed tool would stay blank.
  const blockedHere = (folder) => location.protocol === 'file:' && !registry.isTrusted(folder)
  const BLOCKED_TEXT = 'Spell Book is open as a file, and the browser won’t let a sandboxed tool load its own files, so it can’t run here.'
  function trustOne(folder, title) {
    if (!confirm(`Trust “${title}”?\n\nIt will run as part of Spell Book instead of in a sandbox, so it can use the browser’s storage, and it could read or change all of your Spell Book data. Only trust a tool you got from a source you trust.`)) return
    registry.setTrusted(folder, true)
  }
  function blockedNotice(t) {
    const box = el('div', 'tool-frame-blocked')
    box.append(el('p', '', BLOCKED_TEXT))
    const more = el('p', 'form-hint', 'Trust it to run it here, or open Spell Book through the database server (remote-db), where tools run sandboxed.')
    const actions = el('div', 'tool-frame-blocked-actions')
    const one = el('button', 'btn sm', 'Trust This Tool…')
    one.type = 'button'
    one.addEventListener('click', () => trustOne(t.folder, t.title))
    const all = el('button', 'btn secondary sm', 'Settings → Tools')
    all.type = 'button'
    all.title = 'Trust All… is there too'
    all.addEventListener('click', openSettings)
    actions.append(one, all)
    box.append(more, actions)
    return box
  }
  function showFrame(t) {
    const info = t.info
    if (!info) return
    if (t.frame && t.frameKey === keyOf(info)) return
    if (t.frame) t.frame.remove()
    if (blockedHere(info.folder)) {
      // A stand-in, so a later trust (a new frameKey) replaces it.
      const box = blockedNotice(t)
      t.wrap.replaceChildren(box)
      t.frame = box
      t.frameKey = keyOf(info)
      return
    }
    const frame = el('iframe', 'tool-frame-page')
    frame.title = info.title
    frame.setAttribute('sandbox', registry.isTrusted(info.folder) ? `${SANDBOX} allow-same-origin` : SANDBOX)
    frame.setAttribute('allow', 'fullscreen; clipboard-write')
    frame.addEventListener('load', () => hello(t))
    frame.src = urlOf(info)
    t.wrap.replaceChildren(frame)
    t.frame = frame
    t.frameKey = keyOf(info)
  }

  // ─── Talking to the tools (modules/tools/_kit/kit.js) ───────────────
  // The app's colors: every --variable the page's :root rules set (and the
  // ones Settings sets), with their values now, so a tool can use them.
  let varNames = null
  function theme() {
    const root = document.documentElement
    if (!varNames) {
      varNames = new Set()
      for (const sheet of document.styleSheets) {
        let rules = []
        try {
          rules = [...sheet.cssRules]
        } catch {
          continue
        }
        rules.forEach((rule) => {
          if (!rule.style || !/^:root\b/.test(rule.selectorText || '')) return
          for (const name of rule.style) if (name.startsWith('--')) varNames.add(name)
        })
      }
    }
    const names = new Set(varNames)
    for (const name of root.style) if (name.startsWith('--')) names.add(name)
    const style = getComputedStyle(root)
    const vars = {}
    names.forEach((name) => (vars[name] = style.getPropertyValue(name).trim()))
    const value = (name) => vars[`--${name}`] || ''
    const out = { mode: root.dataset.mode || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'), codeTheme: root.dataset.codeTheme || '', vars }
    // The short names games and older tools read.
    ;['bg', 'surface', 'surface2', 'border', 'text', 'muted', 'accent'].forEach((name) => (out[name] = value(name)))
    out.font = getComputedStyle(document.body).fontFamily
    return out
  }
  const spells = () => window.SpellBook.service('spells')
  const spellsInfo = () => (spells() ? { platforms: spells().platforms(true) } : null)
  const post = (t, message) => t.frame && t.frame.contentWindow && t.frame.contentWindow.postMessage(message, '*')
  // data: the saved values the tool asked for (only when it asks).
  function hello(t, withData = false) {
    const message = { spellbook: 'hello', tool: t.folder, theme: theme(), spells: spellsInfo() }
    if (t.note) message.note = noteState(t)
    if (withData) {
      message.data = {}
      ;(t.keys || []).forEach((key) => (message.data[key] = window.DataFile ? window.DataFile.getItem(key) : localStorage.getItem(key)))
    }
    post(t, message)
  }
  const MAX_VALUE = 50 * 1024 * 1024
  const plain = (value) => (value === undefined ? null : JSON.parse(JSON.stringify(value)))
  const text = (value, max = 200000) => (typeof value === 'string' ? value.slice(0, max) : '')
  const details = (list) => (Array.isArray(list) ? list.filter((d) => d && typeof d === 'object' && !Array.isArray(d)).map(plain) : [])

  // The New Command window, filled in by a tool; resolves { id, title } or null.
  function newCommand(raw) {
    const s = spells()
    if (!s) return Promise.reject(new Error('The Spells tab is off.'))
    const e = raw && typeof raw === 'object' ? raw : {}
    const command = text(e.command)
    const variables = s.fields.placeholders(command)
    const extras = details(e.extras).filter((x) => variables.includes(x.name))
    const entry = {
      id: '',
      title: text(e.title, 300),
      platform: text(e.platform, 100),
      tags: [],
      description: text(e.description),
      command,
      variables,
      variableDetails: [...extras, ...details(e.variableDetails)],
      example: text(e.example),
      notes: text(e.notes),
    }
    return new Promise((resolve) => {
      s.edit('command', { onSave: (saved) => resolve({ id: saved.id, title: saved.title }), onCancel: () => resolve(null) }, entry)
      // The window says "Edit Command" when it is given an entry.
      const heading = document.getElementById('modal-title')
      if (heading) heading.textContent = 'New Command'
    })
  }
  const SPELLS = {
    ofTemplate: (template) => spells().fields.ofTemplate(text(template)),
    placeholders: (template) => spells().fields.placeholders(text(template)),
    parseManOptions: (source) => spells().parseManOptions(text(source, 5_000_000)),
    newCommand,
  }

  // ─── The book: entries tied to ATT&CK techniques (the ATT&CK tool) ──
  const TECHNIQUE_ID = /\bT\d{4}(?:\.\d{3})?\b/gi
  const TAG_ID = /^T\d{4}(\.\d{3})?$/i
  const BOOK = {
    // codes: the technique ids the tool knows (others in tags are skipped).
    // Answers { T1003: [{ kind, id, tomeId?, title }] }: only titles leave.
    links(codes) {
      const known = new Set((Array.isArray(codes) ? codes : []).slice(0, 5000).map((c) => String(c).toUpperCase()))
      const map = {}
      const add = (code, link) => {
        const key = code.toUpperCase()
        const list = map[key] || (map[key] = [])
        if (!list.some((l) => l.kind === link.kind && l.id === link.id)) list.push(link)
      }
      const scan = (link, tags, text) => {
        ;(tags || []).forEach((tag) => {
          if (TAG_ID.test(tag) || known.has(String(tag).toUpperCase())) add(String(tag), link)
        })
        for (const m of String(text || '').matchAll(TECHNIQUE_ID)) add(m[0], link)
      }
      const s = spells()
      const listOf = (kind) => (s ? s.list(kind) : [])
      const book = [
        ['command', listOf('commands'), (c) => c.title, (c) => [c.title, c.description, c.notes, c.example, c.command]],
        ['script', listOf('scripts'), (x) => x.name, (x) => [x.name, x.description, x.notes, x.body]],
        ['term', listOf('terms'), (x) => x.term, (x) => [x.term, x.definition, x.notes]],
      ]
      book.forEach(([kind, list, title, text]) => list.forEach((item) => scan({ kind, id: item.id, title: String(title(item) || '') }, item.tags, text(item).join(' '))))
      const compendium = window.SpellBook.service('compendium')
      if (compendium) compendium.all().forEach((n) => scan({ kind: 'note', id: n.nodeId, tomeId: n.tomeId, title: String(n.name || '') }, n.tags, n.text))
      return map
    },
    // Shows an entry where it lives; Back returns to the tool.
    open(link) {
      if (!link || typeof link !== 'object' || typeof link.id !== 'string') throw new Error('Nothing to open.')
      if (link.kind === 'note') {
        const compendium = window.SpellBook.service('compendium')
        if (!compendium) throw new Error('The Compendium tab is off.')
        compendium.open({ tomeId: String(link.tomeId || ''), nodeId: link.id })
      } else if (['command', 'script', 'term'].includes(link.kind)) {
        if (!spells()) throw new Error('The Spells tab is off.')
        spells().reveal(link.kind, link.id)
      } else throw new Error('Nothing to open.')
      return true
    },
  }

  async function answer(t, m) {
    if (m.spellbook === 'set') {
      if (!registry.mayUse(t.folder, m.key)) throw new Error(`This tool may not save “${m.key}”.`)
      if (m.value !== null && typeof m.value !== 'string') throw new Error('Only text can be saved.')
      if (m.value && m.value.length > MAX_VALUE) throw new Error('That is too large to save.')
      const D = window.DataFile
      let ok = true
      if (m.value === null) await (D ? D.removeItem(m.key) : localStorage.removeItem(m.key))
      else ok = D ? await D.setItem(m.key, m.value) : (localStorage.setItem(m.key, m.value), true)
      if (ok === false) throw new Error('Browser storage is full or unavailable.')
      // (Other open tools that use it hear the new value: onDataChange below.)
      return true
    }
    if (m.spellbook === 'spells') {
      if (!spells()) throw new Error('The Spells tab is off.')
      const run = SPELLS[m.method]
      if (!run) throw new Error(`Unknown request “${m.method}”.`)
      return plain(await run(...(Array.isArray(m.args) ? m.args : [])))
    }
    if (m.spellbook === 'book') {
      const run = Object.prototype.hasOwnProperty.call(BOOK, m.method) && BOOK[m.method]
      if (!run) throw new Error(`Unknown request “${m.method}”.`)
      return plain(await run(...(Array.isArray(m.args) ? m.args : [])))
    }
    if (m.spellbook === 'copy') {
      await navigator.clipboard.writeText(text(m.text, 10_000_000))
      return true
    }
    throw new Error('Unknown request.')
  }

  window.addEventListener('message', (e) => {
    const m = e.data
    if (!m || typeof m !== 'object' || typeof m.spellbook !== 'string') return
    const t = [...frames()].find((x) => x.frame && x.frame.contentWindow === e.source)
    if (!t) return
    if (t.note && noteMessage(t, m)) return
    if (m.spellbook === 'load') {
      if (Array.isArray(m.keys)) t.keys = m.keys.filter((key) => registry.mayUse(t.folder, key))
      hello(t, true)
    } else if (m.spellbook === 'go') {
      if (typeof m.hash === 'string' && /^#\/[\w\-./%~]*$/.test(m.hash)) location.hash = m.hash
    } else if (typeof m.id === 'number') {
      answer(t, m).then(
        (value) => post(t, { spellbook: 'reply', id: m.id, value: value === undefined ? null : value }),
        (error) => post(t, { spellbook: 'reply', id: m.id, error: error.message || String(error) }),
      )
    }
  })
  document.addEventListener('spellbook:theme', () => [...frames()].forEach((t) => t.frame && hello(t)))
  // A tool, a data file loaded or Import changed a saved value: pass it on.
  if (window.DataFile && window.DataFile.onDataChange) {
    window.DataFile.onDataChange((key) => {
      ;[...frames()].forEach((t) => {
        if (t.frame && (t.keys || []).includes(key)) post(t, { spellbook: 'stored', key, value: window.DataFile.getItem(key) })
      })
    })
  }

  // ─── Tools in notes ─────────────────────────────────────────────────
  // Frames the Compendium shows in notes: found on the page when needed, so
  // one that leaves it (its note closed) is simply forgotten, and one put
  // back (Undo) is heard again.
  const noteClients = new WeakMap() // frame → its client
  function* frames() {
    yield* tools.values()
    for (const frame of document.querySelectorAll('iframe.tool-note-frame')) {
      const c = noteClients.get(frame)
      if (c) yield c
    }
  }
  const NOTE_FLAG = 'spellbook-note'
  const MAX_NOTE_HEIGHT = 640
  // A tool that's on and has what it needs (null otherwise).
  const noteInfo = (folder) => {
    const info = registry.folder(folder)
    return info && registry.isOn(folder) && registry.all().some((t) => t.id === folder) ? info : null
  }
  const cleanPairs = (list) =>
    (Array.isArray(list) ? list : [])
      .filter((p) => Array.isArray(p) && typeof p[0] === 'string' && typeof p[1] === 'string')
      .slice(0, 100)
      .map(([key, value]) => [key.slice(0, 100), value.slice(0, 100000)])
  const noteState = (c) => ({ values: c.note.values, bound: c.note.bound, readOnly: c.note.readOnly })
  // Messages only a tool in a note sends; true when handled.
  function noteMessage(c, m) {
    if (m.spellbook === 'note-fields') {
      const fields = (Array.isArray(m.fields) ? m.fields : [])
        .filter((f) => f && typeof f.key === 'string' && f.key)
        .slice(0, 100)
        .map((f) => ({ key: f.key.slice(0, 100), label: text(f.label, 200) || f.key.slice(0, 100) }))
      if (c.note.onFields) c.note.onFields(fields)
      return true
    }
    if (m.spellbook === 'note-values') {
      if (c.note.readOnly) return true
      // Kept here too: a frame that reloads (put back by Undo) gets them.
      const typed = cleanPairs(m.values)
      const bound = c.note.bound || {}
      c.note.values = [...typed.filter(([key]) => !(key in bound)), ...c.note.values.filter(([key]) => key in bound)]
      if (c.note.onValues) c.note.onValues(typed)
      return true
    }
    if (m.spellbook === 'size') {
      // Kept for when a height set in the note is cleared.
      c.fit = Math.max(40, Math.min(MAX_NOTE_HEIGHT, Math.ceil(Number(m.height) || 0)))
      if (!c.fixed) c.frame.style.height = `${c.fit}px`
      return true
    }
    return false
  }
  // A frame of a tool for a note. options: { values, bound, readOnly,
  // onValues(values), onFields(fields) }. A tool that uses the kit fits its
  // height to what it shows (up to MAX_NOTE_HEIGHT), unless the note sets one
  // (handle.setHeight). Null when the tool is turned off or gone.
  function noteFrame(folder, options = {}) {
    const info = noteInfo(folder)
    if (!info) return null
    const frame = el('iframe', 'tool-note-frame')
    frame.title = info.title
    frame.setAttribute('sandbox', registry.isTrusted(folder) ? `${SANDBOX} allow-same-origin` : SANDBOX)
    frame.setAttribute('allow', 'fullscreen; clipboard-write')
    const c = { folder, frame, keys: [], note: { values: cleanPairs(options.values), bound: { ...(options.bound || {}) }, readOnly: Boolean(options.readOnly), onValues: options.onValues, onFields: options.onFields } }
    frame.addEventListener('load', () => hello(c))
    // The page the Tools tab shows (the one picked in Settings → Tools).
    frame.src = `${urlOf(info)}?${NOTE_FLAG}`
    noteClients.set(frame, c)
    return {
      frame,
      // New values for its fields (a bound variable changed, say).
      set(values, bound, readOnly = c.note.readOnly) {
        c.note.values = cleanPairs(values)
        c.note.bound = { ...(bound || {}) }
        c.note.readOnly = Boolean(readOnly)
        post(c, { spellbook: 'note', ...noteState(c) })
      },
      // A height set in the note (px), or null to fit the tool's page again.
      setHeight(px) {
        c.fixed = px > 0 ? Math.round(px) : null
        if (c.fixed) c.frame.style.height = `${c.fixed}px`
        else if (c.fit) c.frame.style.height = `${c.fit}px`
        else c.frame.style.removeProperty('height')
      },
      // The height the tool's page asks for (0 before it says).
      fitHeight: () => c.fit || 0,
    }
  }
  window.SpellBook.provide('tools', {
    // The tools for Insert Tool: every folder tool that's on, [{ id, title,
    // description, kit }].
    forNotes: () =>
      registry
        .all()
        .filter((t) => t.folder && registry.isOn(t.id) && noteInfo(t.folder))
        .map((t) => ({ id: t.id, title: t.title, description: t.about || '', kit: Boolean(t.kit) })),
    // A tool's title, also when it is off or can't go in notes (null if gone).
    title: (folder) => {
      const info = registry.folder(folder)
      return info ? info.title : null
    },
    // Why a tool can't be shown in a note now: '' when it can.
    unavailable(folder) {
      const info = registry.folder(folder)
      if (!info) return 'This tool is no longer in the Tools folder.'
      if (!registry.isOn(folder)) return 'This tool is turned off in Settings → Tools.'
      if (!noteInfo(folder)) return 'This tool needs a tab that is turned off.'
      if (blockedHere(folder)) return `${BLOCKED_TEXT} Trust it in Settings → Tools, or open Spell Book through the database server.`
      return ''
    },
    // Changes when the tool would be framed differently (trusted, its page).
    drawKey: (folder) => {
      const info = registry.folder(folder)
      return info ? `${registry.isTrusted(folder)}|${info.page}` : ''
    },
    noteFrame,
    openSettings,
    // Made for Spell Book (its page loads the kit), and the External tag's
    // tooltip for the others.
    isKit: (folder) => Boolean((registry.folder(folder) || {}).kit),
    externalTip: EXTERNAL_TIP,
  })

  // Matches the folder tools to the registry's list: new ones are added,
  // gone ones removed (their frames with them).
  function syncFolders() {
    const infos = registry.folders().filter((info) => !builtIns.some((b) => b.id === info.folder))
    const ids = new Set(infos.map((info) => info.folder))
    tools.forEach((t, id) => {
      if (t.folder && !ids.has(id)) {
        t.tab.remove()
        t.card.remove()
        tools.delete(id)
      }
    })
    infos.forEach((info) => {
      const t = tools.get(info.folder) || makeFolderTool(info)
      tools.set(info.folder, t)
      updateFolderTool(t, info)
    })
  }

  // ─── Showing ────────────────────────────────────────────────────────
  const words = () => search.value.toLowerCase().split(/\s+/).filter(Boolean)
  const matches = (t, w = words()) => w.every((word) => `${t.title} ${t.about} ${t.id}`.toLowerCase().includes(word))
  const ordered = () => registry.all().map((info) => tools.get(info.id)).filter(Boolean)
  const shown = () => ordered().filter((t) => registry.isOn(t.id))
  const listed = () => shown().filter((t) => matches(t))

  // Puts the list in order, moving only what is out of place so a focused
  // tool keeps the focus.
  function arrange() {
    ordered().forEach((t, i) => {
      if (list.children[i] !== t.tab) list.insertBefore(t.tab, list.children[i] || null)
    })
  }
  function apply() {
    syncFolders()
    arrange()
    const on = shown()
    const w = words()
    // The tool open before, or else the first one on.
    const active = on.find((t) => t.id === current) || on[0] || null
    tools.forEach((t) => {
      const selected = t === active
      t.tab.hidden = !registry.isOn(t.id) || !matches(t, w)
      t.tab.setAttribute('aria-selected', String(selected))
      t.tab.tabIndex = selected ? 0 : -1
      t.card.hidden = !selected
    })
    if (active && active.folder) showFrame(active)
    none.hidden = on.length > 0
    noMatch.hidden = !w.length || listed().length > 0
    announce()
  }

  // Tells the tool on screen that it is: spellbook:tool, detail.id.
  function announce() {
    const tool = [...tools.values()].find((t) => !t.card.hidden)
    if (tool && window.SpellBook.currentPage() === 'tools') {
      document.dispatchEvent(new CustomEvent('spellbook:tool', { detail: { id: tool.id } }))
      // And the tool itself (the kit sends spellbook:shown in its page).
      post(tool, { spellbook: 'shown' })
    }
  }
  document.addEventListener('spellbook:page', announce)

  function open(id) {
    if (!tools.has(id)) return
    current = id
    try {
      localStorage.setItem(LAST_KEY, id)
    } catch {}
    apply()
    window.scheduleLocationCheck && window.scheduleLocationCheck()
  }

  // ─── Search ─────────────────────────────────────────────────────────
  search.addEventListener('input', apply)
  search.addEventListener('keydown', (e) => {
    const found = listed()
    if (e.key === 'Enter' && found.length) {
      e.preventDefault()
      open(found[0].id)
    } else if (e.key === 'ArrowDown' && found.length) {
      e.preventDefault()
      const at = found.find((t) => t.tab.getAttribute('aria-selected') === 'true') || found[0]
      at.tab.focus()
    } else if (e.key === 'Escape' && search.value) {
      e.preventDefault()
      e.stopPropagation()
      search.value = ''
      apply()
    }
  })

  // ↑ ↓ Home End move through the list, opening each tool.
  list.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    const found = listed()
    const at = found.findIndex((t) => t.tab === document.activeElement)
    const next = { ArrowUp: at - 1, ArrowDown: at + 1, Home: 0, End: found.length - 1 }[e.key]
    if (at < 0 || next === undefined) return
    e.preventDefault()
    if (next < 0) return search.focus()
    const tool = found[Math.min(next, found.length - 1)]
    open(tool.id)
    tool.tab.focus()
  })

  window.SpellBook.reorderable(list, {
    items: '.tools-tab:not([hidden])',
    id: (tab) => tab.dataset.tool,
    vertical: true,
    // ids: the tools in the list now. Those hidden (off, or not matching the
    // search) keep their places.
    move: (ids) => {
      const visible = new Set(ids)
      const next = registry.all().map((t) => t.id)
      let i = 0
      next.forEach((id, at) => visible.has(id) && (next[at] = ids[i++]))
      registry.setOrder(next)
    },
  })

  document.addEventListener('spellbook:tools-changed', (e) => {
    if (e.detail && e.detail.what !== 'folder') apply()
  })
  apply()

  // #/tools/<id> opens a tool.
  window.SpellBook.route(/^tools\/([^/]+)\/?$/, {
    page: 'tools',
    open: (match) => open(decodeURIComponent(match[1])),
  })
  // #/attack: the ATT&CK tab's address before it became a tool.
  window.SpellBook.route(/^attack\/?$/, {
    page: 'tools',
    open: () => open('attack'),
  })
  // Back and Forward (js/core/router.js).
  window.SpellBook.places('tools', {
    current: () => ({ tool: [...tools.values()].find((t) => !t.card.hidden)?.id || '' }),
    exists: (place) => !place.tool || tools.has(place.tool),
    describe: (place) => (place.tool && tools.has(place.tool) ? `“${tools.get(place.tool).title}”` : 'Tools'),
    open: (place) => place.tool && open(place.tool),
  })

  // For the tutorial: opens a tool that is on.
  T.show = (id) => {
    if (registry.isOn(id)) open(id)
  }
})()
