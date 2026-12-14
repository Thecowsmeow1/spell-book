/*
 * The Tools tab's tools and the choices made about them.
 *
 * Folder tools: any folder in modules/tools/ that holds an HTML page (CyberChef,
 * or a page of your own) is a tool, shown in a frame on the Tools tab.
 * js/core/folder-list.js finds them (tools-list.js, which Rescan in Settings →
 * Tools writes; the database server's list; a rescan on start) and explains
 * how a folder's page and title are chosen. A folder may hold tool.json:
 *   { "title": "…", "description": "…", "page": "app.html",
 *     "order": 10, "needs": ["spells"] }
 * (all optional). needs names the tabs it uses (it is left out without
 * them). Every tool can also go in a Compendium note (tools-layout.js). A tool
 * whose page loads _kit/kit.js gets kit: true when it's listed (it keeps what's typed in a note and
 * takes variables); the others are tagged "External". Folders
 * whose names start with _ or . are not tools (_kit holds what the tools
 * share: _kit/kit.js explains how a tool talks to Spell Book).
 *
 * What a tool may keep in the data file (tools-layout.js passes it on):
 * spellbook_tool_<folder>_<name>, and for the tools that came with Spell Book
 * the keys they always used (FIRST_PARTY_KEYS).
 *
 * Saved as spellbook_tools_v1 (in the data file):
 *   { off: [ids], order: [ids], trusted: [folders], pages: { folder: page },
 *     sandbox: true (only when Sandbox tools is on) }
 * A tool's id is its folder's name; the built-in tools' ids come from their
 * headings. A trusted tool runs without the sandbox (tools-layout.js).
 *
 * Shared with the Tools tab's other scripts as SpellBookTools.registry; it
 * sends spellbook:tools-changed (detail.what: 'list', 'prefs' or 'folder').
 */
;(() => {
  const T = (window.SpellBookTools = window.SpellBookTools || {})
  const KEY = 'spellbook_tools_v1'

  // The keys the tools that came with Spell Book have always used.
  const FIRST_PARTY_KEYS = {
    powershell: ['spellbook_ps_help_v1', 'spellbook_ps_version_v1'],
    attack: ['spellbook_attack_notes_v1'],
    bash: ['spellbook_bash_v1'],
    'ftp-codes': ['spellbook_code_columns_v1'],
    'http-codes': ['spellbook_code_columns_v1'],
    'smtp-codes': ['spellbook_code_columns_v1'],
    'windows-event-codes': ['spellbook_code_columns_v1'],
  }
  const KEY_NAME = /^[A-Za-z0-9_-]{1,60}$/
  const toolPrefix = (folder) => `spellbook_tool_${folder}_`
  const mayUse = (folder, key) =>
    typeof key === 'string' &&
    ((FIRST_PARTY_KEYS[folder] || []).includes(key) || (key.startsWith(toolPrefix(folder)) && KEY_NAME.test(key.slice(toolPrefix(folder).length))))


  // ─── The folder tools (js/core/folder-list.js finds them) ────────────
  const KIT_PAGE = /_kit\/kit\.js/
  const finder = window.SpellBookFolders.create({
    tab: 'tools',
    noun: 'tool',
    manifest: 'tool.json',
    global: 'SPELLBOOK_TOOLS',
    marker: ['tools-registry.js'],
    extra: (m) => ({
      ...(Array.isArray(m.needs) ? { needs: m.needs.filter((n) => typeof n === 'string') } : {}),
    }),
    // A page that loads the kit is made for Spell Book: kit: true (in notes
    // it keeps what is typed and takes variables). Others are "External".
    detect: (text) => (KIT_PAGE.test(text) ? { kit: true } : {}),
    listed: (item) => (item.kit === true ? { kit: true } : {}),
    onChange: send,
  })
  let folders = finder.items()
  const byOrder = finder.byOrder
  // The list changed (a rescan, the server): keep a copy here, then tell.
  function send(what) {
    if (what === 'list') folders = finder.items()
    document.dispatchEvent(new CustomEvent('spellbook:tools-changed', { detail: { what } }))
  }

  // ─── Saved choices ──────────────────────────────────────────────────
  function readPrefs() {
    let saved = {}
    try {
      saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}
    } catch {}
    const list = (value) => (Array.isArray(value) ? value.filter((v) => typeof v === 'string') : [])
    const pages = saved.pages && typeof saved.pages === 'object' && !Array.isArray(saved.pages) ? saved.pages : {}
    // sandbox: run tools sandboxed unless trusted one by one (off: all trusted).
    return { off: new Set(list(saved.off)), order: list(saved.order), trusted: new Set(list(saved.trusted)), pages: { ...pages }, sandbox: saved.sandbox === true }
  }
  let prefs = readPrefs()
  function savePrefs() {
    const out = {}
    if (prefs.off.size) out.off = [...prefs.off]
    if (prefs.order.length) out.order = prefs.order
    if (prefs.trusted.size) out.trusted = [...prefs.trusted]
    if (Object.keys(prefs.pages).length) out.pages = prefs.pages
    if (prefs.sandbox) out.sandbox = true
    try {
      if (Object.keys(out).length) localStorage.setItem(KEY, JSON.stringify(out))
      else localStorage.removeItem(KEY)
    } catch {}
    send('prefs')
  }
  // A data file loaded, or Import: read the choices again.
  if (window.DataFile && window.DataFile.onDataChange) {
    window.DataFile.onDataChange((key) => {
      if (key !== KEY && key !== undefined) return
      const next = readPrefs()
      if (JSON.stringify([...next.off, '|', ...next.order, '|', ...next.trusted, JSON.stringify(next.pages), next.sandbox]) === JSON.stringify([...prefs.off, '|', ...prefs.order, '|', ...prefs.trusted, JSON.stringify(prefs.pages), prefs.sandbox])) return
      prefs = next
      send('prefs')
    })
  }
  document.addEventListener('spellbook:settings-reset', () => {
    prefs = { off: new Set(), order: [], trusted: new Set(), pages: {}, sandbox: false }
    savePrefs()
  })
  // The tools that came with Spell Book: their saved data, as in v7.3.
  window.SpellBook.settingGroup({ id: 'bashManuals', title: 'Bash manuals', sub: 'the manuals imported on the Bash tool', order: 90, keys: ['spellbook_bash_v1'] })
  window.SpellBook.settingGroup({ id: 'powershellHelp', title: 'PowerShell help', sub: 'the help imported on the PowerShell tool, and its version', order: 91, keys: ['spellbook_ps_help_v1', 'spellbook_ps_version_v1'] })
  window.SpellBook.settingGroup({ id: 'codeColumns', title: 'Code table columns', sub: 'the column widths of the code tables on Tools', order: 93, keys: ['spellbook_code_columns_v1'] })
  const pages = (label, key) =>
    window.SpellBook.trackChanges &&
    window.SpellBook.trackChanges({
      key,
      label,
      units: (text) => {
        try {
          return new Map(Object.entries(JSON.parse(text || '{}').pages || {}))
        } catch {
          return new Map()
        }
      },
    })
  // The ATT&CK tool's indicators and notes: one change per technique.
  window.SpellBook.trackChanges &&
    window.SpellBook.trackChanges({
      key: 'spellbook_attack_notes_v1',
      label: 'ATT&CK notes',
      units(text) {
        const data = JSON.parse(text) || {}
        const out = new Map(Object.entries(data.items || {}).map(([code, v]) => [code, JSON.stringify([v.iocs, v.notes, v.tags])]))
        ;(data.custom || []).forEach((t) => out.set(`own:${t.code || t.id}`, JSON.stringify(t)))
        return out
      },
    })
  pages('Bash manuals', 'spellbook_bash_v1')
  pages('PowerShell help', 'spellbook_ps_help_v1')
  // Clear Settings: the code tables' columns size themselves again.
  document.addEventListener('spellbook:settings-reset', () => {
    if (window.DataFile && window.DataFile.removeItem) window.DataFile.removeItem('spellbook_code_columns_v1')
    else localStorage.removeItem('spellbook_code_columns_v1')
  })

  window.SpellBook.settingGroup({
    id: 'toolsShown',
    title: 'Tools tab',
    sub: 'which tools are shown, their order, trusted tools and pages',
    order: 92,
    keys: [KEY],
  })

  // The built-in tools (tools-layout.js tells): [{ id, title, about }].
  let builtIns = []

  T.registry = {
    folders: () => folders.map((tool) => ({ ...tool, page: pageOf(tool) })),
    folder: (id) => {
      const tool = folders.find((t) => t.folder === id)
      return tool ? { ...tool, page: pageOf(tool) } : null
    },
    builtIns: () => builtIns.slice(),
    setBuiltIns: (list) => {
      builtIns = list.slice()
      send('list')
    },
    // Every tool, in the saved order: [{ id, title, about, folder? }].
    all() {
      const usable = (f) => (f.needs || []).every((name) => window.SpellBook.service(name))
      const list = [
        ...builtIns.map((t) => ({ id: t.id, title: t.title, about: t.about || '' })),
        ...folders
          .filter((f) => !builtIns.some((b) => b.id === f.folder) && usable(f))
          .slice()
          .sort(byOrder)
          .map((f) => ({ id: f.folder, title: f.title, about: f.description, folder: f.folder, kit: Boolean(f.kit) })),
      ]
      const rank = (t, i) => {
        const at = prefs.order.indexOf(t.id)
        return at < 0 ? prefs.order.length + i : at
      }
      return list.map((t, i) => [rank(t, i), t]).sort((a, b) => a[0] - b[0]).map(([, t]) => t)
    },
    isOn: (id) => !prefs.off.has(id),
    setOn(id, on) {
      if (on) prefs.off.delete(id)
      else prefs.off.add(id)
      savePrefs()
    },
    // Whether the tool runs trusted now; trustedOwn: its own Trusted switch,
    // which counts only with sandbox on.
    isTrusted: (folder) => !prefs.sandbox || prefs.trusted.has(folder),
    trustedOwn: (folder) => prefs.trusted.has(folder),
    sandboxByDefault: () => prefs.sandbox,
    setSandboxByDefault(on) {
      prefs.sandbox = Boolean(on)
      savePrefs()
    },
    setTrusted(folder, on) {
      if (on) prefs.trusted.add(folder)
      else prefs.trusted.delete(folder)
      savePrefs()
    },
    // Trust (or untrust) every folder tool at once.
    setAllTrusted(on) {
      prefs.trusted = new Set(on ? folders.map((t) => t.folder) : [])
      savePrefs()
    },
    setPage(folder, page) {
      const tool = folders.find((t) => t.folder === folder)
      if (!tool || page === tool.page) delete prefs.pages[folder]
      else if (tool.pages.includes(page)) prefs.pages[folder] = page
      savePrefs()
    },
    order: () => prefs.order.slice(),
    setOrder(ids) {
      prefs.order = ids.slice()
      savePrefs()
    },
    customOrder: () => prefs.order.length > 0,
    resetOrder() {
      prefs.order = []
      savePrefs()
    },
    mayUse,
    // Every key some tool may use that is shown now (for passing changes on).
    usedBy: (key) => folders.filter((f) => mayUse(f.folder, key)).map((f) => f.folder),
    folderState: finder.folderState,
    chooseFolder: finder.chooseFolder,
    rescan: () => finder.rescan(true),
    forgetFolder: finder.forgetFolder,
    pickerSupported: finder.pickerSupported,
    finder,
  }
  function pageOf(tool) {
    const chosen = prefs.pages[tool.folder]
    return chosen && tool.pages.includes(chosen) ? chosen : tool.page
  }

  finder.discover()
})()
