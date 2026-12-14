/*
 * The Bash tool (modules/tools/bash): importing manuals, the Find box, the command
 * box, a list and the help beside it. It works like the PowerShell tool.
 *
 * In the command box Tab puts the marked choice in the command and each further
 * Tab (Shift+Tab to go back) swaps in the next; a space or Enter keeps it. ↓
 * and ↑ move through the list, Esc lets Tab leave the box. In the Find box,
 * Enter or a click puts a command in the command box.
 *
 * Delete command, under a command's name in the help, takes it out of the list.
 * Manage commands deletes or restores many at once: ticked one by one, by
 * Shift+click ranges, or a whole group. Deleting only hides: the text is kept.
 *
 * Saved under spellbook_bash_v1: { pages: { name: text }, deleted: [names] }. The text is kept
 * and read again at each start, so a better reader improves old imports. It is
 * a large value (IndexedDB, js/core/datafile.js). It is only ever shown as
 * text.
 */
;(() => {
  const KEY = 'spellbook_bash_v1'
  const PAGE_LIMIT = 1_000_000 // characters; the longest manuals are under this
  const $ = (id) => document.getElementById(id)
  const el = (tag, cls, text) => {
    const node = document.createElement(tag)
    if (cls) node.className = cls
    if (text != null) node.textContent = text
    return node
  }
  const input = $('bash-input')
  const finder = $('bash-search')
  const list = $('bash-options')
  const help = $('bash-help')
  const parser = window.SpellBookBashParse

  let pages = {} // name → imported text
  let deleted = [] // names taken out of the list
  let everything = [] // every imported command, the deleted ones too
  const ticked = new Set() // names ticked in Manage commands
  let lastTicked = -1 // where a Shift+click range starts
  let engine = null
  let state = null // what the list shows: a complete() or search() result
  let finding = false
  let cycling = false
  let tabCompletes = true
  let marked = 0
  let shown = null // the command in the help pane

  // ─── Storage ────────────────────────────────────────────────────────
  function readStored() {
    try {
      const stored = JSON.parse(window.DataFile.getItem(KEY) || '{}')
      const found = stored && typeof stored.pages === 'object' && stored.pages ? stored.pages : {}
      return {
        pages: Object.fromEntries(Object.entries(found).filter(([, text]) => typeof text === 'string')),
        deleted: Array.isArray(stored.deleted) ? stored.deleted.filter((name) => typeof name === 'string') : [],
      }
    } catch {
      return { pages: {}, deleted: [] }
    }
  }

  async function store(next, gone = deleted) {
    // A name is only kept as deleted while its manual is here.
    const kept = gone.filter((name) => name in next)
    const stored = Object.keys(next).length
      ? await window.DataFile.setItem(KEY, JSON.stringify({ pages: next, deleted: kept }))
      : (await window.DataFile.removeItem(KEY), true)
    if (stored === false) throw new Error('Browser storage is full or unavailable; nothing was changed.')
    pages = next
    deleted = kept
    rebuild()
  }

  // The group Manage commands lists a manual under: bash has no modules, so it
  // is the kind of page, from its first line.
  function groupOf(text) {
    const first = parser.clean(text).trim().split('\n')[0] || ''
    const section = first.match(/^\S+\((\d)[a-z]*\)\s{2,}/)
    if (section) {
      const named = { 1: 'User commands', 5: 'File formats', 6: 'Games', 7: 'Miscellaneous', 8: 'Administration' }[section[1]]
      return `${named || 'Manual'} (section ${section[1]})`
    }
    return /^([\w.:[\]-]+): \1(\s|$)/.test(first) ? 'Bash built-ins' : 'Help text'
  }

  function rebuild() {
    everything = Object.entries(pages)
      .map(([name, text]) => ({ ...parser.parse(text, name), text, group: groupOf(text) }))
      .sort((a, b) => a.name.localeCompare(b.name))
    engine = window.SpellBookBash.create(everything.filter((c) => !deleted.includes(c.name)))
    shown = null
    help.replaceChildren()
    renderImported()
    renderManage()
    if (finder.value.trim() && finding) find()
    else update()
  }

  // ─── Deleting and restoring ─────────────────────────────────────────
  const counted = (n) => `${n} command${n === 1 ? '' : 's'}`

  function setDeleted(names, deleting) {
    const kept = deleted.filter((name) => !names.includes(name))
    return store(pages, deleting ? [...kept, ...names] : kept)
  }

  function deleteCommand(name) {
    setDeleted([name], true).then(
      () => ($('bash-hint').textContent = `Deleted ${name}. Restore it under Manage commands.`),
      (error) => ($('bash-hint').textContent = error.message),
    )
  }

  // ─── Manage commands ────────────────────────────────────────────────
  const showingDeleted = () => $('bash-manage-show').value === 'deleted'
  const manageable = () => everything.filter((c) => deleted.includes(c.name) === showingDeleted())

  // Those the group list and the filter box leave showing.
  function matching() {
    const group = $('bash-manage-group').value
    const words = $('bash-manage-filter').value.toLowerCase().split(/\s+/).filter(Boolean)
    return manageable().filter((c) => (!group || c.group === group) && words.every((w) => c.name.toLowerCase().includes(w)))
  }

  function renderManage() {
    if ($('bash-manage').hidden) return
    const all = manageable()
    const counts = new Map()
    all.forEach((c) => counts.set(c.group, (counts.get(c.group) || 0) + 1))
    const select = $('bash-manage-group')
    const chosen = select.value
    select.replaceChildren(
      new Option(`All groups (${all.length})`, ''),
      ...[...counts].sort((a, b) => a[0].localeCompare(b[0])).map(([name, n]) => new Option(`${name} (${n})`, name)),
    )
    select.value = counts.has(chosen) ? chosen : ''
    // Only what is still on this list stays ticked.
    const names = new Set(all.map((c) => c.name))
    ticked.forEach((name) => !names.has(name) && ticked.delete(name))
    renderChoices()
  }

  function renderChoices() {
    const choices = matching()
    lastTicked = -1
    $('bash-manage-list').replaceChildren(
      ...choices.map((command, i) => {
        const label = el('label')
        const box = el('input')
        box.type = 'checkbox'
        box.checked = ticked.has(command.name)
        box.addEventListener('click', (e) => {
          // Shift+click ticks everything from the last one clicked to here.
          const range = e.shiftKey && lastTicked >= 0
          const boxes = $('bash-manage-list').querySelectorAll('input')
          for (let at = range ? Math.min(lastTicked, i) : i; at <= (range ? Math.max(lastTicked, i) : i); at += 1) {
            boxes[at].checked = box.checked
            if (box.checked) ticked.add(choices[at].name)
            else ticked.delete(choices[at].name)
          }
          lastTicked = i
          countTicked()
        })
        label.append(box, el('code', '', command.name), el('span', 'bash-muted', command.group))
        return label
      }),
    )
    if (!choices.length) {
      const empty = !everything.length ? 'Nothing is imported yet.' : showingDeleted() && !deleted.length ? 'Nothing is deleted.' : 'No command matches.'
      $('bash-manage-list').append(el('p', 'bash-muted', empty))
    }
    countTicked()
  }

  function countTicked() {
    const choices = matching()
    const hidden = ticked.size - choices.filter((c) => ticked.has(c.name)).length
    const apply = $('bash-manage-apply')
    apply.textContent = `${showingDeleted() ? 'Restore' : 'Delete'} ${ticked.size ? counted(ticked.size) : 'selected'}`
    apply.disabled = !ticked.size
    $('bash-manage-all').textContent = `Select all ${choices.length} shown`
    $('bash-manage-all').disabled = !choices.length
    $('bash-manage-none').disabled = !ticked.size
    $('bash-manage-note').textContent = ticked.size ? `${ticked.size} selected${hidden ? `, ${hidden} of them not shown` : ''}.` : ''
  }

  function applyTicked() {
    const names = [...ticked]
    const restoring = showingDeleted()
    // Many at once is easy to do by mistake.
    if (names.length > 20 && !confirm(`${restoring ? 'Restore' : 'Delete'} ${counted(names.length)}?`)) return
    ticked.clear()
    setDeleted(names, !restoring).then(
      () => ($('bash-manage-note').textContent = `${restoring ? 'Restored' : 'Deleted'} ${counted(names.length)}.`),
      (error) => ($('bash-manage-note').textContent = error.message),
    )
  }

  // ─── Import ─────────────────────────────────────────────────────────
  // sources: [{ text, name, from }]
  async function add(sources) {
    const next = { ...pages }
    let gone = [...deleted]
    const added = []
    const problems = []
    sources.forEach(({ text, name, from }) => {
      const parts = parser.split(text)
      if (!parts.length) problems.push(`${from} is empty.`)
      parts.forEach((part) => {
        const read = parser.parse(part, parts.length === 1 ? name : '')
        if (!read.name || /[<>]/.test(read.name)) problems.push(`No command name found in ${from}; type it in Command name.`)
        else if (part.length > PAGE_LIMIT) problems.push(`${read.name} is too long to keep.`)
        else {
          next[read.name] = part
          // Importing a deleted command brings it back.
          gone = gone.filter((n) => n !== read.name)
          added.push(`${read.name} (${read.options.length} option${read.options.length === 1 ? '' : 's'})`)
        }
      })
    })
    const result = $('bash-result')
    try {
      if (added.length) await store(next, gone)
      result.textContent = [added.length ? `Added ${added.join(', ')}.` : '', ...problems].filter(Boolean).join(' ')
    } catch (error) {
      result.textContent = error.message
    }
    return added.length > 0 && !problems.length
  }

  function renderImported() {
    const names = Object.keys(pages)
      .filter((name) => !deleted.includes(name))
      .sort((a, b) => a.localeCompare(b))
    $('bash-count').textContent = `Imported (${names.length})`
    $('bash-imported').replaceChildren(
      ...names.map((name) => {
        const item = el('li')
        const remove = el('button', 'tag-x', '×')
        remove.type = 'button'
        remove.title = `Remove ${name}`
        remove.setAttribute('aria-label', remove.title)
        remove.addEventListener('click', () => {
          if (!confirm(`Remove the imported manual for ${name}?`)) return
          const next = { ...pages }
          delete next[name]
          store(next).catch((error) => ($('bash-result').textContent = error.message))
        })
        item.append(el('code', '', name), remove)
        return item
      }),
    )
  }

  // 'import', 'manage', or null for the command list and help.
  function showPanel(which) {
    $('bash-body').hidden = Boolean(which)
    ;[
      ['import', 'Import manuals', 'Close import'],
      ['manage', 'Manage commands', 'Close manage'],
    ].forEach(([name, closed, open]) => {
      const on = which === name
      $(`bash-${name}`).hidden = !on
      $(`bash-${name}-toggle`).setAttribute('aria-expanded', String(on))
      $(`bash-${name}-toggle`).textContent = on ? open : closed
    })
    if (which === 'manage') renderManage()
  }
  const showImport = (open) => showPanel(open ? 'import' : null)

  // ─── The list ───────────────────────────────────────────────────────
  function update() {
    if (!engine) return
    finding = false
    state = engine.complete(input.value, input.selectionStart)
    const listed = everything.length - deleted.length
    const empty = listed
      ? 'No choices here. Type it, then a space to see what comes next.'
      : everything.length
        ? 'Every command is deleted. Click Manage commands to restore.'
        : 'Nothing imported yet. Click Import manuals.'
    show(listed ? state.hint : '', empty)
  }

  function find() {
    if (!engine) return
    if (!finder.value.trim()) return update()
    showImport(false)
    finding = true
    state = engine.search(finder.value)
    show(
      `${state.total} command${state.total === 1 ? '' : 's'} found. Enter or a click puts one in the command box.`,
      'No imported command matches.',
    )
  }

  function show(hint, empty) {
    marked = 0
    cycling = false
    $('bash-hint').textContent = hint
    const rows = state.items.map((item, i) => {
      const row = el('div', 'bash-option')
      row.id = `bash-option-${i}`
      row.setAttribute('role', 'option')
      row.append(el('code', '', item.label))
      if (item.aliases && item.aliases.length) row.append(el('span', 'bash-also', item.aliases.join(', ')))
      row.append(el('div', 'bash-option-note', item.note))
      row.addEventListener('mousedown', (e) => e.preventDefault())
      row.addEventListener('click', () => (finding ? use(i) : take(i)))
      row.addEventListener('mousemove', () => marked !== i && mark(i))
      return row
    })
    list.replaceChildren(...(rows.length ? rows : [el('p', 'bash-muted bash-none', empty)]))
    list.scrollTop = 0
    mark(0)
  }

  function mark(i) {
    const rows = list.querySelectorAll('.bash-option')
    if (rows[marked]) rows[marked].setAttribute('aria-selected', 'false')
    marked = Math.max(0, Math.min(i, state.items.length - 1))
    const row = rows[marked]
    const box = finding ? finder : input
    if (row) {
      row.setAttribute('aria-selected', 'true')
      row.scrollIntoView({ block: 'nearest' })
      box.setAttribute('aria-activedescendant', row.id)
    } else {
      box.removeAttribute('aria-activedescendant')
    }
    const item = state.items[marked]
    if (item && item.command) showHelp(item.command, null)
    else showHelp(state.command, (item && item.option) || state.option)
  }

  // Keeps a choice: puts it in the command, with a space unless a value follows.
  function take(i) {
    const item = state.items[i]
    if (!item) return false
    const text = input.value.slice(0, state.start) + item.insert + (item.open ? '' : ' ')
    input.value = text + input.value.slice(state.end).replace(/^\s+/, '')
    input.focus()
    input.setSelectionRange(text.length, text.length)
    update()
    return true
  }

  // Puts a choice where the word being completed is, leaving the list as it is.
  function put(i) {
    mark(i)
    const item = state.items[marked]
    const text = input.value.slice(0, state.start) + item.insert
    input.value = text + input.value.slice(state.end)
    state.end = text.length
    input.setSelectionRange(text.length, text.length)
  }

  function cycle(step) {
    const count = state.items.length
    if (!count) return false
    if (cycling) {
      put((marked + step + count) % count)
    } else if (count === 1) {
      take(0)
    } else {
      cycling = true
      put(marked)
      $('bash-hint').textContent = 'Tab for the next choice, Shift+Tab for the one before. Space or Enter keeps it.'
    }
    return true
  }

  // Puts a found command in the command box: where a command name goes at the
  // cursor, or else piped onto the end.
  function use(i) {
    const item = state.items[i]
    if (!item) return
    const at = engine.complete(input.value, input.selectionStart)
    const typed = input.value.slice(at.start, at.end)
    let caret
    if (at.atCommand && !engine.find(typed)) {
      const before = `${input.value.slice(0, at.start)}${item.insert} `
      input.value = before + input.value.slice(at.end).replace(/^\s+/, '')
      caret = before.length
    } else {
      const line = input.value.trimEnd()
      input.value = `${line}${/[|;&(]$/.test(line) ? '' : ' |'} ${item.insert} `
      caret = input.value.length
    }
    input.focus()
    input.setSelectionRange(caret, caret)
    update()
  }

  // ─── Help ───────────────────────────────────────────────────────────
  function optionBlock(option) {
    const box = el('details', 'bash-detail')
    const head = el('summary')
    head.append(el('code', '', option.names.join(', ')))
    if (option.argument) head.append(el('span', 'bash-muted', option.optional ? `[${option.argument}]` : option.argument))
    head.append(el('span', 'bash-first', option.description.split('\n')[0]))
    box.append(head)
    option.description.split('\n\n').forEach((para) => box.append(el('p', '', para)))
    box.option = option
    return box
  }

  function showHelp(command, option) {
    if (!command) {
      if (shown === '' && help.childElementCount) return
      shown = ''
      help.replaceChildren(
        el('p', 'bash-muted', Object.keys(pages).length ? 'A command’s help shows here.' : 'Click Import manuals, then paste or upload the help of the commands you use.'),
      )
      return
    }
    if (shown !== command) {
      shown = command
      const remove = el('button', 'btn secondary sm bash-delete', 'Delete command')
      remove.type = 'button'
      remove.title = `Take ${command.name} out of this list (it can be restored)`
      remove.addEventListener('click', () => deleteCommand(command.name))
      const parts = [el('h2', '', command.name), remove, el('p', 'bash-synopsis', command.summary)]
      if (command.description && command.description !== command.summary) {
        command.description.split('\n\n').forEach((para) => parts.push(el('p', '', para)))
      }
      if (command.synopsis) parts.push(el('h3', '', 'Synopsis'), el('pre', '', command.synopsis))
      if (command.subcommands.length) {
        parts.push(el('h3', '', `Subcommands (${command.subcommands.length})`))
        const table = el('dl')
        command.subcommands.forEach((s) => table.append(el('dt', '', s.name), el('dd', '', s.description)))
        parts.push(table)
      }
      parts.push(el('h3', '', `Options (${command.options.length})`))
      parts.push(...command.options.map(optionBlock))
      if (command.examples) parts.push(el('h3', '', 'Examples'), el('pre', '', command.examples))
      const full = el('details', 'bash-detail')
      full.append(el('summary', '', 'Full text, as imported'), el('pre', '', parser.clean(command.text)))
      parts.push(el('h3', '', 'Manual'), full)
      help.replaceChildren(...parts)
      help.scrollTop = 0
    }
    // Opens the option being typed and brings it into view.
    help.querySelectorAll('.bash-detail.current').forEach((box) => {
      box.classList.remove('current')
      box.open = false
    })
    const box = option && [...help.querySelectorAll('.bash-detail')].find((d) => d.option === option)
    if (box) {
      box.classList.add('current')
      box.open = true
      help.scrollTop += box.getBoundingClientRect().top - help.getBoundingClientRect().top - 8
    }
  }

  // ─── Wiring ─────────────────────────────────────────────────────────
  input.addEventListener('input', () => {
    tabCompletes = true
    showImport(false)
    update()
  })
  input.addEventListener('click', update)
  input.addEventListener('focus', () => finding && update())
  input.addEventListener('keyup', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) update()
  })
  input.addEventListener('keydown', (e) => {
    if (!state || e.ctrlKey || e.altKey || e.metaKey) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      tabCompletes = true
      const next = marked + (e.key === 'ArrowDown' ? 1 : -1)
      if (!cycling) mark(next)
      else if (next >= 0 && next < state.items.length) put(next)
    } else if (e.key === 'Tab' && tabCompletes && (cycling || !e.shiftKey)) {
      if (cycle(e.shiftKey ? -1 : 1)) e.preventDefault()
    } else if (e.key === 'Enter') {
      e.preventDefault()
      take(marked)
    } else if (e.key === 'Escape') {
      if (cycling) update()
      tabCompletes = false
    }
  })
  finder.addEventListener('input', find)
  finder.addEventListener('focus', () => finder.value.trim() && find())
  finder.addEventListener('keydown', (e) => {
    if (!finding || e.ctrlKey || e.altKey || e.metaKey) return
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      mark(marked + (e.key === 'ArrowDown' ? 1 : -1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      use(marked)
    }
  })
  $('bash-import-toggle').addEventListener('click', () => showImport($('bash-import').hidden))
  $('bash-manage-toggle').addEventListener('click', () => showPanel($('bash-manage').hidden ? 'manage' : null))
  $('bash-manage-show').addEventListener('change', () => {
    ticked.clear()
    $('bash-manage-note').textContent = ''
    renderManage()
  })
  $('bash-manage-group').addEventListener('change', renderChoices)
  $('bash-manage-filter').addEventListener('input', renderChoices)
  $('bash-manage-all').addEventListener('click', () => {
    matching().forEach((c) => ticked.add(c.name))
    renderChoices()
  })
  $('bash-manage-none').addEventListener('click', () => {
    ticked.clear()
    renderChoices()
  })
  $('bash-manage-apply').addEventListener('click', applyTicked)
  $('bash-add').addEventListener('click', async () => {
    const text = $('bash-text').value
    if (!text.trim()) {
      $('bash-result').textContent = 'Paste some text first.'
      return
    }
    if (await add([{ text, name: $('bash-name').value, from: 'the pasted text' }])) {
      $('bash-text').value = ''
      $('bash-name').value = ''
    }
  })
  $('bash-files').addEventListener('change', async (e) => {
    const files = [...e.target.files]
    e.target.value = ''
    try {
      const sources = await Promise.all(
        files.map(async (file) => {
          if (file.size > 5 * PAGE_LIMIT) throw new Error(`${file.name} is too big.`)
          let text = await file.text()
          // PowerShell's > writes UTF-16.
          if (text.includes('\u0000')) text = new TextDecoder('utf-16le').decode(await file.arrayBuffer()).replace(/^﻿/, '')
          // A file holding help without a name is named after the file.
          const base = file.name.replace(/\.[^.]*$/, '')
          const named = parser.split(text).length === 1 && !parser.parse(text).name
          return { text, name: named ? base : '', from: file.name }
        }),
      )
      await add(sources)
    } catch (error) {
      $('bash-result').textContent = error.message
    }
  })
  $('bash-clear').addEventListener('click', () => {
    input.value = ''
    input.focus()
    update()
  })
  window.SpellBookToolsSave.wire({
    button: $('bash-save'),
    input,
    platforms: ['Bash', 'Linux'],
    describe: (line) => {
      const [first, second] = line.replace(/^sudo\s+/, '').split(/[\s|;&()]+/)
      // "git commit" has a manual of its own.
      const command = engine && (engine.find(`${first} ${second}`) || engine.find(first))
      return command ? { name: command.name, summary: command.summary } : null
    },
    say: (...nodes) => $('bash-hint').replaceChildren(...nodes),
  })
  $('bash-copy').addEventListener('click', () => {
    const button = $('bash-copy')
    navigator.clipboard.writeText(input.value.trim()).then(
      () => (button.textContent = 'Copied'),
      () => (button.textContent = 'Copy failed'),
    )
    setTimeout(() => (button.textContent = 'Copy'), 1500)
  })

  window.SpellBook.settingGroup({
    id: 'bashManuals',
    title: 'Bash manuals',
    sub: 'the manuals imported on the Bash tab',
    order: 90,
    keys: [KEY],
  })
  window.SpellBook.trackChanges &&
    window.SpellBook.trackChanges({
      key: KEY,
      label: 'Bash manuals',
      units: (text) => {
        try {
          return new Map(Object.entries(JSON.parse(text || '{}').pages || {}))
        } catch {
          return new Map()
        }
      },
    })

  // The manuals are read the first time the tool is shown.
  document.addEventListener('spellbook:tool', (e) => {
    if (e.detail.id !== 'bash' || engine) return
    ;({ pages, deleted } = readStored())
    rebuild()
    if (!Object.keys(pages).length) showImport(true)
  })
})()
