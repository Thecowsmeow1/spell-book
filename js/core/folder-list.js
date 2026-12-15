/*
 * Folder lists: a tab whose items are folders in modules/<tab>/ (the Tools
 * tab's tools, the Games tab's games) uses this to find them. Spell Book finds
 * them in three ways:
 *   - <tab>-list.js, which Spell Book writes itself: pick the folder once in
 *     Settings (Choose … Folder…), and Rescan after adding or removing a
 *     folder. It loads by itself after that, even when Spell Book is opened
 *     straight from disk (browsers can't list a folder's files there).
 *   - When Spell Book runs through its database server (remote-db), the server
 *     lists the folders itself (api/<tab>), so a new folder shows without a
 *     rescan. A plain web server that lists folders (python -m http.server)
 *     works too.
 *   - When this browser may still use the picked folder, it rescans on start.
 *
 * A folder's page is its index.html, or else the first .html page in it. A
 * folder may hold a manifest (tool.json, game.json):
 *   { "title": "…", "description": "…", "page": "app.html", "order": 10, … }
 * (all optional; the tab says which other fields it keeps). Without a title,
 * the page's <title> is used, then the folder's name. order places it in the
 * list (lower first; ones without come last, by title). Folders whose names
 * start with _ or . are skipped.
 *
 *   const list = SpellBookFolders.create({
 *     tab: 'games',                  // modules/games, api/games, games-list.js
 *     noun: 'game',                  // for messages
 *     manifest: 'game.json',
 *     global: 'SPELLBOOK_GAMES',     // what the list file sets
 *     marker: ['games.js'],          // files that tell the tab's own folder
 *     extra: (manifest) => ({}),     // other manifest fields to keep
 *     detect: (pageText) => ({}),    // fields read from the page (its first 64 KB)
 *     listed: (item) => ({}),        // of those, what to keep from a list
 *     onChange: (what) => {},        // 'list' or 'folder'
 *   })
 *   list.items() list.source() list.chooseFolder() list.rescan(ask)
 *   list.forgetFolder() list.folderState() list.discover()
 *
 *   SpellBookFolders.panel(section, list, { hint }) draws the Settings part:
 *   the status line, Choose Folder…, Rescan and Forget Folder.
 *
 * The picked folder is kept in IndexedDB (spellbook_handles, as
 * '<tab>-folder'), next to the data file's.
 */
;(() => {
  const HANDLE_DB = 'spellbook_handles' // shared with the data file and attachments
  const HANDLE_STORE = 'handles'
  // A folder's name: no slashes or leading dots (no hidden folders, no '..').
  const FOLDER = /^[A-Za-z0-9][^/\\:*?"<>|]*$/
  // A page in the folder (a path inside it is fine, but not out of it).
  const PAGE = /^(?!\/)(?!.*(^|\/)\.\.(\/|$))[^\\:*?"<>|]+\.html?$/i

  function handleTx(mode, action) {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(HANDLE_DB, 1)
      request.onupgradeneeded = () => request.result.createObjectStore(HANDLE_STORE)
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(HANDLE_STORE)) {
          db.close()
          return resolve(undefined)
        }
        const t = db.transaction(HANDLE_STORE, mode)
        const inner = action(t.objectStore(HANDLE_STORE))
        t.oncomplete = () => {
          db.close()
          resolve(inner && inner.result)
        }
        t.onerror = () => {
          db.close()
          reject(t.error)
        }
      }
    })
  }
  const pickerSupported = () => typeof window.showDirectoryPicker === 'function'
  async function permission(dir, ask) {
    const options = { mode: 'readwrite' }
    try {
      if ((await dir.queryPermission(options)) === 'granted') return 'granted'
      if (ask) return await dir.requestPermission(options)
    } catch {}
    return 'prompt'
  }
  const fileNames = async (dir) => {
    const names = []
    for await (const [name, entry] of dir.entries()) if (entry.kind === 'file') names.push(name)
    return names
  }
  const readText = async (dir, name, limit) => {
    let at = dir
    const parts = name.split('/')
    for (const part of parts.slice(0, -1)) at = await at.getDirectoryHandle(part)
    const file = await (await at.getFileHandle(parts[parts.length - 1])).getFile()
    return limit ? file.slice(0, limit).text() : file.text()
  }
  const prettify = (folder) =>
    folder
      .replace(/[-_]+/g, ' ')
      .replace(/\s+v?\d+(\.\d+)+.*$/i, '')
      .trim()
      .replace(/\b\w/g, (c) => c.toUpperCase()) || folder
  // By order (none: last), then by title.
  function byOrder(a, b) {
    const rank = (t) => (Number.isFinite(t.order) ? t.order : Infinity)
    return rank(a) - rank(b) || a.title.localeCompare(b.title)
  }
  const cap = (word) => word.charAt(0).toUpperCase() + word.slice(1)

  function create(options) {
    const tab = options.tab
    const noun = options.noun || 'item'
    const nouns = `${noun}s`
    const MANIFEST = options.manifest
    const LIST_FILE = `${tab}-list.js`
    const HANDLE_KEY = `${tab}-folder`
    const extra = options.extra || (() => ({}))
    const send = (what) => options.onChange && options.onChange(what)

    function clean(list) {
      const seen = new Set()
      return (Array.isArray(list) ? list : [])
        .filter((item) => item && typeof item.folder === 'string' && FOLDER.test(item.folder) && typeof item.page === 'string' && PAGE.test(item.page))
        .filter((item) => !seen.has(item.folder) && seen.add(item.folder))
        .map((item) => ({
          folder: item.folder,
          title: String(item.title || prettify(item.folder)).slice(0, 80),
          description: String(item.description || '').slice(0, 200),
          page: item.page,
          pages: (Array.isArray(item.pages) ? item.pages : [item.page]).filter((p) => typeof p === 'string' && PAGE.test(p)),
          ...(Number.isFinite(item.order) ? { order: item.order } : {}),
          ...extra(item),
          ...(options.listed ? options.listed(item) : {}),
        }))
    }
    let items = clean(window[options.global])
    let source = items.length ? 'file' : ''
    const sameList = (a, b) => JSON.stringify(a) === JSON.stringify(b)
    function setItems(list, from) {
      const next = clean(list)
      source = from
      if (sameList(next, items)) return false
      items = next
      send('list')
      return true
    }

    // What a folder holds → an item, or null when it has no page.
    async function describe(folder, files, manifest, readPage) {
      const pages = files.filter((name) => PAGE.test(name)).sort((a, b) => a.localeCompare(b))
      const m = manifest && typeof manifest === 'object' ? manifest : {}
      const page = (typeof m.page === 'string' && PAGE.test(m.page) && m.page) || pages.find((p) => /^index\.html?$/i.test(p)) || pages[0]
      if (!page) return null
      let title = typeof m.title === 'string' ? m.title.trim() : ''
      let found = {}
      if ((!title || options.detect) && readPage) {
        try {
          const head = await readPage(page)
          const named = head.match(/<title[^>]*>([^<]{1,120})<\/title>/i)
          if (!title && named) title = named[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim()
          if (options.detect) found = options.detect(head) || {}
        } catch {}
      }
      return {
        folder,
        title: title || prettify(folder),
        description: typeof m.description === 'string' ? m.description.trim() : '',
        page,
        pages: pages.includes(page) ? pages : [page, ...pages],
        ...(Number.isFinite(m.order) ? { order: m.order } : {}),
        ...extra(m),
        ...found,
      }
    }

    // ─── The picked folder ──────────────────────────────────────────
    let handle // undefined: not looked up yet
    async function folderHandle() {
      if (handle === undefined) {
        try {
          handle = (await handleTx('readonly', (s) => s.get(HANDLE_KEY))) || null
        } catch {
          handle = null
        }
      }
      return handle
    }
    // Is this the tab's own folder? It holds the tab's module.js and markers.
    async function isOwnFolder(dir) {
      const names = await fileNames(dir)
      return names.includes('module.js') && (options.marker || []).every((name) => names.includes(name))
    }
    // The folder picked, or modules/<tab> inside it (Spell Book's own folder
    // or its modules folder may be picked).
    async function ownFolderIn(dir) {
      if (await isOwnFolder(dir)) return dir
      for (const path of [[tab], ['modules', tab]]) {
        try {
          let at = dir
          for (const part of path) at = await at.getDirectoryHandle(part)
          if (await isOwnFolder(at)) return at
        } catch {}
      }
      return null
    }
    async function scanFolder(dir) {
      const found = []
      for await (const [name, entry] of dir.entries()) {
        if (entry.kind !== 'directory' || !FOLDER.test(name)) continue
        let files = []
        try {
          files = await fileNames(entry)
        } catch {
          continue
        }
        let manifest = null
        if (files.includes(MANIFEST)) {
          try {
            manifest = JSON.parse(await readText(entry, MANIFEST))
          } catch {
            console.warn(`${cap(nouns)}: ${name}/${MANIFEST} isn’t valid JSON, so it was skipped.`)
          }
        }
        const item = await describe(name, files, manifest, (page) => readText(entry, page, 65536))
        if (item) found.push(item)
      }
      return found.sort(byOrder)
    }
    function listFileText(list) {
      return `/*
 * The ${nouns} on the ${cap(tab)} tab, one for each folder in modules/${tab}/
 * with an HTML page. Spell Book writes this file: Settings → ${cap(tab)} → Rescan
 * (after picking this folder once with Choose ${cap(tab)} Folder…). It can also be
 * edited by hand; a rescan replaces it. js/core/folder-list.js explains the
 * fields; ${MANIFEST} in a ${noun}'s folder sets them.
 */
window.${options.global} = ${JSON.stringify(list, null, 2)}
`
    }
    async function writeListFile(dir, list) {
      const file = await dir.getFileHandle(LIST_FILE, { create: true })
      const stream = await file.createWritable()
      await stream.write(listFileText(list))
      await stream.close()
    }

    let busy = false
    let lastError = ''
    let lastScan = 0
    // Reads the folder and writes the list file. ask: may show the browser's prompt.
    async function rescan(ask = true) {
      const dir = await folderHandle()
      if (!dir) throw new Error(`Pick the ${tab} folder first.`)
      if ((await permission(dir, ask)) !== 'granted') {
        if (ask) throw new Error(`Permission to use the ${tab} folder was not granted.`)
        return false
      }
      busy = true
      send('folder')
      try {
        const list = await scanFolder(dir)
        await writeListFile(dir, list)
        setItems(list, 'folder')
        lastScan = Date.now()
        lastError = ''
        return true
      } catch (error) {
        lastError = error.message || String(error)
        throw error
      } finally {
        busy = false
        send('folder')
      }
    }
    async function chooseFolder() {
      if (!pickerSupported()) throw new Error(`This browser can’t pick folders. Use Chrome or Edge, or edit modules/${tab}/${LIST_FILE} by hand.`)
      let picked
      try {
        picked = await window.showDirectoryPicker({ id: `spellbook-${tab}`, mode: 'readwrite' })
      } catch (error) {
        if (error && error.name === 'AbortError') return false
        throw error
      }
      const dir = await ownFolderIn(picked)
      if (!dir) throw new Error(`“${picked.name}” isn’t Spell Book’s ${tab} folder. Pick modules/${tab} inside Spell Book’s folder (or Spell Book’s folder itself).`)
      if ((await permission(dir, true)) !== 'granted') throw new Error('Permission to use that folder was not granted.')
      await handleTx('readwrite', (s) => s.put(dir, HANDLE_KEY))
      handle = dir
      await rescan(false)
      return true
    }
    async function forgetFolder() {
      await handleTx('readwrite', (s) => s.delete(HANDLE_KEY))
      handle = null
      lastError = ''
      send('folder')
    }
    async function folderState() {
      const dir = await folderHandle()
      return {
        supported: pickerSupported(),
        linked: Boolean(dir),
        name: dir ? dir.name : '',
        needsPermission: dir ? (await permission(dir, false)) !== 'granted' : false,
        busy,
        lastScan,
        error: lastError,
        source,
      }
    }

    // ─── Served: the server lists the folders ───────────────────────
    // remote-db answers api/<tab>. Otherwise a server that lists folders
    // (python -m http.server, for one) is read like a page of links.
    async function serverList() {
      if (!/^https?:$/.test(location.protocol)) return null
      try {
        const response = await fetch(`api/${tab}`, { cache: 'no-store', headers: { Accept: 'application/json' } })
        if (response.ok && /json/.test(response.headers.get('Content-Type') || '')) {
          const body = await response.json()
          if (body && Array.isArray(body[tab])) return body[tab]
        }
      } catch {}
      const links = async (url) => {
        const response = await fetch(url, { cache: 'no-store' })
        if (!response.ok || !/html/.test(response.headers.get('Content-Type') || '')) return null
        const doc = new DOMParser().parseFromString(await response.text(), 'text/html')
        if (!/^(Directory listing|Index of)/i.test(doc.title)) return null
        return [...doc.querySelectorAll('a[href]')].map((a) => decodeURIComponent(a.getAttribute('href').split(/[?#]/)[0])).filter((h) => h && !h.startsWith('/') && !h.startsWith('.') && !/^[a-z]+:/i.test(h))
      }
      try {
        const top = await links(`modules/${tab}/`)
        if (!top) return null
        const found = []
        for (const entry of top.filter((h) => h.endsWith('/'))) {
          const folder = entry.slice(0, -1)
          if (!FOLDER.test(folder)) continue
          const base = `modules/${tab}/${encodeURIComponent(folder)}/`
          let files = ((await links(base)) || []).filter((h) => !h.endsWith('/'))
          // A folder with an index.html is shown as that page, not listed.
          if (!files.length) {
            const has = async (name) => {
              try {
                return (await fetch(base + name, { method: 'HEAD', cache: 'no-store' })).ok
              } catch {
                return false
              }
            }
            files = (await Promise.all(['index.html', MANIFEST].map(async (name) => ((await has(name)) ? name : null)))).filter(Boolean)
          }
          let manifest = null
          if (files.includes(MANIFEST)) {
            try {
              manifest = await (await fetch(base + MANIFEST, { cache: 'no-store' })).json()
            } catch {}
          }
          const item = await describe(folder, files, manifest, async (page) => (await (await fetch(base + page.split('/').map(encodeURIComponent).join('/'))).text()).slice(0, 8192))
          if (item) found.push(item)
        }
        return found.sort(byOrder)
      } catch {
        return null
      }
    }

    // On start: the server's list, else a quiet rescan of the picked folder.
    async function discover() {
      const served = await serverList()
      if (served) {
        setItems(served, 'server')
        // Keep the list file in step for when Spell Book is opened from disk.
        const dir = await folderHandle()
        if (dir && (await permission(dir, false)) === 'granted' && !sameList(clean(served), clean(window[options.global]))) {
          writeListFile(dir, clean(served)).catch(() => {})
        }
        send('folder')
        return
      }
      try {
        await rescan(false)
      } catch {}
    }

    return {
      items: () => items.map((item) => ({ ...item, pages: item.pages.slice() })),
      source: () => source,
      byOrder,
      folderState,
      chooseFolder,
      rescan,
      forgetFolder,
      discover,
      pickerSupported,
      tab,
      noun,
      listFile: LIST_FILE,
    }
  }

  // ─── The Settings part ──────────────────────────────────────────────
  // Draws the folder group into section; returns { render } (call it when
  // the list's onChange says 'folder', or Settings opens).
  function panel(section, list, { hint } = {}) {
    const el = (tag, cls, text) => {
      const node = document.createElement(tag)
      if (cls) node.className = cls
      if (text != null) node.textContent = text
      return node
    }
    const button = (text, title) => {
      const b = el('button', 'btn secondary sm', text)
      b.type = 'button'
      if (title) b.title = title
      return b
    }
    const Tab = cap(list.tab)
    const group = el('div', 'folder-list-group')
    group.append(el('h3', '', `${Tab} folder`))
    const note = el('p', 'form-hint')
    note.innerHTML =
      hint ||
      `Put a ${list.noun}’s folder in <code>modules/${list.tab}/</code>. Pick that folder once here and Spell Book lists its ${list.noun}s in <code>${list.listFile}</code>, which then loads by itself. ` +
        'After adding or removing a folder, press <strong>Rescan</strong>. Through the database server, new folders show by themselves.'
    const status = el('p', 'folder-list-status')
    const actions = el('div', 'folder-list-actions')
    const choose = button(`Choose ${Tab} Folder…`, `Pick modules/${list.tab} in Spell Book’s folder (or Spell Book’s folder itself)`)
    const rescan = button('Rescan', `Look for ${list.noun} folders again and update ${list.listFile}`)
    const forget = button('Forget Folder', `Stop using the folder in this browser (${list.listFile} stays as it is)`)
    actions.append(choose, rescan, forget)
    const message = el('p', 'folder-list-message')
    message.hidden = true
    group.append(note, status, actions, message)
    section.append(group)

    const show = (text, isError) => {
      message.textContent = text
      message.classList.toggle('error', Boolean(isError))
      message.hidden = false
    }
    const run = async (work, done) => {
      message.hidden = true
      try {
        const result = await work()
        if (done && result !== false) show(done, false)
      } catch (error) {
        show(error.message || String(error), true)
      }
      render()
    }
    choose.addEventListener('click', () => run(() => list.chooseFolder(), `Folder picked and ${list.listFile} written.`))
    rescan.addEventListener('click', () => run(() => list.rescan(true), `Rescanned; ${list.listFile} is up to date.`))
    forget.addEventListener('click', () => {
      if (!confirm(`Stop using the ${list.tab} folder in this browser? The ${list.noun}s and ${list.listFile} stay as they are; only Rescan stops working until you pick the folder again.`)) return
      run(() => list.forgetFolder(), 'The folder is forgotten in this browser.')
    })

    async function render() {
      const state = await list.folderState()
      const n = list.items().length
      const count = `${n} ${list.noun}${n === 1 ? '' : 's'}`
      let text
      if (!state.supported && !state.linked) text = `${count}. This browser can’t pick folders; use Chrome or Edge to rescan, or edit modules/${list.tab}/${list.listFile} by hand.`
      else if (!state.linked) text = `${count}${state.source === 'server' ? ', listed by the server' : ''}. No folder picked in this browser.`
      else if (state.busy) text = `Scanning “${state.name}”…`
      else if (state.needsPermission) text = `${count}. Folder: “${state.name}” (Rescan asks the browser for access again).`
      else text = `${count}. Folder: “${state.name}”${state.source === 'server' ? `; the server lists the ${list.noun}s` : ''}.`
      status.textContent = text
      choose.textContent = state.linked ? 'Choose Another Folder…' : `Choose ${Tab} Folder…`
      choose.disabled = !state.supported || state.busy
      rescan.hidden = !state.linked
      rescan.disabled = state.busy
      forget.hidden = !state.linked
    }
    render()
    return { render, group }
  }

  window.SpellBookFolders = { create, panel, FOLDER, PAGE }
})()
