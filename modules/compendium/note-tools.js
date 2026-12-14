/*
 * Tools in Compendium notes.
 *
 *   - Insert Tool (Alt+O; the toolbar's Tools group, shown when the Tools tab
 *     is installed) searches every tool on the Tools tab
 *     (modules/tools/tools-layout.js). The tool is put in the note as a block
 *     with the same page as on the Tools tab in a frame.
 *   - For a tool that uses the kit (modules/tools/_kit), what is typed in it
 *     is kept in the note (notes.js toolShell) and put back when the note is
 *     opened again; other tools (CyberChef, say) keep what they keep.
 *   - Variables… on the block lets a field take one of the note's variables
 *     (the Variables panel above the note): the field then shows the
 *     variable's value, can't be typed in, and follows the value as it
 *     changes, so the tool's answer does too.
 *   - Without the Tools tab, or with the tool turned off or gone, the block
 *     says so and lists what was kept; nothing is lost.
 *   - Its height fits the tool, or drag the block's corner to set one (kept
 *     in the note; double-click the corner to fit the tool again).
 *   - In Branch view's other notes and the Archive the tool is shown, locked.
 *
 * The frame and its messages are the Tools tab's ('tools' service); this file
 * keeps the note's side. Loaded after note-vars.js. Styles: note-tools.css.
 */
;(() => {
  const api = window.NotesEditor
  if (!api || !api.toolShell) return
  const editor = api.editor
  const tools = () => window.SpellBook.service('tools')
  const env = () => window.NoteEnv
  const escapeHtml = (value) =>
    String(value).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
  const parse = (text, fallback) => {
    try {
      const value = JSON.parse(text)
      return value && typeof value === 'object' ? value : fallback
    } catch {
      return fallback
    }
  }
  // (Both were cleaned by notes.js toolShell when the note was read.)
  const valuesOf = (block) => parse(block.dataset.toolValues || '[]', [])
  const bindOf = (block) => parse(block.dataset.toolBind || '{}', {})

  // block → { handle, fields, readOnly, nodeId, key }
  const drawn = new WeakMap()

  // Whose variables: an Archive or Branch view note says so, else the open note.
  function nodeOf(block) {
    const holder = block.closest('[data-env-node]')
    if (holder) return holder.dataset.envNode
    const node = api.selectedNode()
    return node ? node.id : null
  }
  const variablesOf = (nodeId) => (env() && nodeId ? env().variables(nodeId) : [])

  // The values to show: what was typed, then the fields that take a
  // variable (so those win), and which those are.
  function resolve(block, nodeId) {
    const bind = bindOf(block)
    const vars = variablesOf(nodeId)
    const values = valuesOf(block).filter(([key]) => !(key in bind))
    const bound = {}
    Object.entries(bind).forEach(([key, b]) => {
      const variable = vars.find((v) => v.id === b.id)
      values.push([key, variable ? variable.current || '' : ''])
      bound[key] = variable ? variable.name : `${b.name} (removed)`
    })
    return { values, bound }
  }

  // How a block would be drawn now; it's drawn again when this changes.
  const drawKey = (id) => {
    const t = tools()
    return t ? `${t.unavailable(id)}|${t.drawKey(id)}` : 'none'
  }

  function head(block, live, readOnly) {
    const id = block.dataset.tool
    const title = block.dataset.toolTitle || id
    const href = `#/tools/${encodeURIComponent(id)}`
    return `
      <div class="note-command-head">
        ${live ? `<a class="note-command-title" href="${href}">${escapeHtml(title)}</a>` : `<span class="note-command-title">${escapeHtml(title)}</span>`}
        <span class="badge note-tool-badge">Tool</span>
        <span class="note-command-spacer"></span>
        ${live && !tools().isKit(id) ? `<span class="tool-external-tag" title="${escapeHtml(tools().externalTip)}">External</span>` : ''}
        ${live && !readOnly ? '<button class="btn secondary sm note-tool-vars" hidden title="Let a field take one of this note’s variables" type="button">Variables…</button>' : ''}
        ${live ? `<a class="btn secondary sm note-tool-open" href="${href}" title="Open the whole tool on the Tools tab">Open in Tools</a>` : ''}
        ${readOnly ? '' : '<button aria-label="Remove from this note" class="note-command-remove" title="Remove from note" type="button">×</button>'}
      </div>`
  }

  function drawBlock(block, options = {}) {
    const id = block.dataset.tool
    const t = tools()
    const nodeId = options.nodeId || nodeOf(block)
    const inEditor = editor.contains(block)
    const readOnly = Boolean(options.readOnly) || !inEditor || (nodeId && api.isSealed(nodeId))
    const why = t ? t.unavailable(id) : 'The Tools tab is not installed or is turned off.'
    block.setAttribute('contenteditable', 'false')
    block.classList.toggle('missing', Boolean(why))
    block.innerHTML = head(block, !why, readOnly)
    const body = document.createElement('div')
    body.className = 'note-tool-body'
    block.append(body)
    const state = { handle: null, body, fields: [], readOnly, nodeId, key: drawKey(id) }
    drawn.set(block, state)
    if (why) {
      const kept = valuesOf(block)
      const bind = bindOf(block)
      body.innerHTML = `
        <p class="note-tool-away">${escapeHtml(why)}</p>
        ${
          kept.length || Object.keys(bind).length
            ? `<dl class="note-tool-kept">${kept.map(([key, value]) => `<dt>${escapeHtml(key)}</dt><dd>${escapeHtml(value)}</dd>`).join('')}${Object.entries(bind)
                .map(([key, b]) => `<dt>${escapeHtml(key)}</dt><dd>the variable ${escapeHtml(b.name)}</dd>`)
                .join('')}</dl>`
            : ''
        }`
      return
    }
    state.handle = t.noteFrame(id, {
      ...resolve(block, nodeId),
      readOnly,
      onValues(values) {
        if (state.readOnly || !editor.contains(block)) return
        if (values.length) block.dataset.toolValues = JSON.stringify(values)
        else delete block.dataset.toolValues
        api.markDirty()
      },
      onFields(fields) {
        state.fields = fields
        const button = block.querySelector('.note-tool-vars')
        if (button) button.hidden = !fields.length
      },
    })
    if (!state.handle) return
    body.append(state.handle.frame)
    const saved = Number(block.dataset.toolHeight)
    if (saved) state.handle.setHeight(saved)
  }

  // ─── Height ─────────────────────────────────────────────────────────
  // Set with the block's corner (note-elements.js) and kept in the note as
  // data-tool-height; without one the block fits the tool.
  const MIN_HEIGHT = 60
  const MAX_HEIGHT = 4000
  const height = {
    get(block) {
      const state = drawn.get(block)
      return (state && state.handle ? state.handle.frame : block).getBoundingClientRect().height
    },
    set(block, px, done) {
      const state = drawn.get(block)
      if (!state || !state.handle || state.readOnly) return
      const to = Math.round(Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, px)))
      state.handle.setHeight(to)
      if (done) block.dataset.toolHeight = String(to)
    },
    clear(block) {
      const state = drawn.get(block)
      if (state && state.handle) state.handle.setHeight(null)
      delete block.dataset.toolHeight
    },
  }

  // Draws the tool blocks in root not drawn yet. options: { readOnly, nodeId }.
  // A block put back by Undo is a copy, frame and all, that isn't connected
  // to Spell Book, so it's drawn again too.
  function draw(root, options = {}) {
    api.toolBlocksIn(root).forEach((block) => {
      const state = drawn.get(block)
      if (!state || !block.contains(state.body)) drawBlock(block, options)
    })
  }

  // The tool list or a tool's settings changed: redraws what now draws
  // differently (turned off or on, trusted or not).
  function redraw(root) {
    api.toolBlocksIn(root).forEach((block) => {
      const state = drawn.get(block)
      if (state && state.key !== drawKey(block.dataset.tool)) drawBlock(block, { readOnly: state.readOnly, nodeId: state.nodeId })
    })
  }

  // Sends the current values again (a variable changed, or a field's choice).
  function refresh(block) {
    const state = drawn.get(block)
    if (!state || !state.handle) return
    const { values, bound } = resolve(block, state.nodeId || nodeOf(block))
    state.handle.set(values, bound, state.readOnly)
  }
  const refreshAll = () => {
    document.querySelectorAll('.note-tool[data-tool]').forEach(refresh)
  }

  // ─── Variables… ─────────────────────────────────────────────────────
  function openBindMenu(block, button) {
    const state = drawn.get(block)
    if (!state) return
    const rect = button.getBoundingClientRect()
    const bind = bindOf(block)
    const items = state.fields.map((f) => [
      bind[f.key] ? `${f.label}: ${bind[f.key].name}` : `${f.label}: typed in`,
      () => openFieldMenu(block, f, rect),
    ])
    api.openMenu(rect.left, rect.bottom + 4, items.length ? items : [['This tool has no fields', () => {}, true]])
  }

  function openFieldMenu(block, field, rect) {
    const state = drawn.get(block)
    const vars = variablesOf(state.nodeId || nodeOf(block))
    const bind = bindOf(block)
    const setBind = (variable) => {
      const next = { ...bindOf(block) }
      if (variable) next[field.key] = { id: variable.id, name: variable.name }
      else delete next[field.key]
      if (Object.keys(next).length) block.dataset.toolBind = JSON.stringify(next)
      else delete block.dataset.toolBind
      refresh(block)
      api.markDirty()
    }
    const items = [
      [`${field.label}: typed in (no variable)`, () => setBind(null), !bind[field.key]],
      null,
      ...vars.map((v) => [
        `${v.name}${v.current ? ` = ${v.current.length > 40 ? `${v.current.slice(0, 40)}…` : v.current}` : ''}`,
        () => setBind(v),
        bind[field.key] && bind[field.key].id === v.id,
      ]),
    ]
    if (!vars.length) items.push(['This note has no variables: add some in Variables above it', () => {}, true])
    api.openMenu(rect.left, rect.bottom + 4, items)
  }

  editor.addEventListener('click', (e) => {
    const button = e.target.closest && e.target.closest('.note-tool-vars')
    if (!button || !editor.contains(button)) return
    e.preventDefault()
    openBindMenu(button.closest('.note-tool'), button)
  })

  // ─── Insert Tool ────────────────────────────────────────────────────
  const list = () => {
    const t = tools()
    return t ? t.forNotes() : []
  }
  function insert(tool) {
    const shell = api.toolShell({ tool: tool.id, toolTitle: tool.title })
    if (shell) api.insertTool(shell)
  }

  // A variable's value changed (also as it is typed in the Variables panel).
  if (env() && env().onChange) env().onChange(refreshAll)
  document.addEventListener('spellbook:tools-changed', () => {
    redraw(document)
  })
  document.addEventListener('spellbook:ready', () => draw(editor))
  // Undo and Redo bring blocks back.
  editor.addEventListener('input', (e) => {
    if (/^history/.test(e.inputType || '')) setTimeout(() => draw(editor))
  })

  window.NoteTools = { list, insert, draw, refresh: refreshAll, height }
})()
