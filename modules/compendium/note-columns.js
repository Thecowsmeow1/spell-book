/*
 * Columns in Compendium notes: a row split into two to four columns, each
 * holding anything a note can (text, lists, tables, cards, templates, code…).
 * How they're saved is in notes.js ("Columns").
 *
 * The toolbar's Columns button puts a row of two in the note, with the element
 * that is picked (note-elements.js) in the first one. Clicking the empty space
 * beside a narrowed element does the same and puts the caret next to it; if
 * nothing is written there, the element goes back to how it was.
 *
 * Each column is a small editor of its own, so Backspace, Delete and Ctrl+A
 * stay inside it. The arrow keys go from one to the next and out of the row.
 * Drag the line between two columns to change their widths (← and → move it
 * too; double-click for equal ones). The bar over the row adds a column, takes
 * the caret's one away (what's in it moves to the one beside it) or undoes the
 * columns (what's in them stays in the note). On a narrow page the columns go
 * under each other.
 *
 * Loaded after notes.js (window.NotesEditor). Styles: note-columns.css.
 */
;(() => {
  const api = window.NotesEditor
  const tool = document.getElementById('notes-columns')
  if (!api || !api.columnsShell || !tool) return
  const editor = api.editor
  const MAX = api.MAX_COLUMNS
  const LEAST = 12 // a column's least share of the row, in percent
  const ROOM = 110 // the least free space beside an element to write in
  const KEPT = '.note-command, pre.note-code, .note-columns'
  const editable = () => editor.isContentEditable && !api.isSealed(api.selectedId())
  const isElement = (node) => Boolean(node && node.nodeType === Node.ELEMENT_NODE)
  const isKept = (node) => isElement(node) && node.matches(KEPT)
  const colsOf = (row) => [...row.children].filter((el) => el.matches('.note-column'))
  const caretColumn = () => {
    const at = getSelection().anchorNode
    return at ? api.columnOf(at) : null
  }
  const shareOf = (col) => Number(col.dataset.share) || 50
  const total = (cols) => cols.reduce((sum, col) => sum + shareOf(col), 0)
  function setShare(col, share) {
    col.dataset.share = String(Math.round(share * 10) / 10)
    col.style.flexGrow = col.dataset.share
  }
  const emptyLine = () => {
    const p = document.createElement('p')
    p.append(document.createElement('br'))
    return p
  }
  const isEmpty = (col) =>
    !col.textContent.replace(/[​\s]/g, '') && !col.querySelector('img, hr, table, pre, li, .note-command, [data-todo]')
  // What a row's columns hold, one after the other (empty ones left out).
  const contentsOf = (row) => colsOf(row).flatMap((col) => (isEmpty(col) ? [] : [...col.childNodes]))

  // ─── Drawing ────────────────────────────────────────────────────────
  // The lines between columns and the bar are drawn on screen, never saved.
  function draw(root, { readOnly = false } = {}) {
    root.querySelectorAll('.note-columns').forEach((row) => {
      // Columns don't go inside columns (pasted there, say): their contents do.
      if (row.parentElement.closest('.note-column')) {
        row.replaceWith(...contentsOf(row))
        return
      }
      // Sticky notes float over the whole note.
      if (root === editor) row.querySelectorAll('.note-sticky').forEach((box) => editor.append(box))
      drawRow(row, readOnly)
    })
  }
  function drawRow(row, readOnly = false) {
    row.setAttribute('contenteditable', 'false')
    row.querySelectorAll(':scope > :not(.note-column)').forEach((el) => el.remove())
    const own = editor.contains(row)
    const cols = colsOf(row)
    cols.forEach((col, i) => {
      if (own) col.setAttribute('contenteditable', String(editor.isContentEditable))
      if (!col.firstChild) col.append(emptyLine())
      setShare(col, shareOf(col))
      if (!i || readOnly) return
      const line = document.createElement('div')
      line.className = 'note-columns-divider'
      line.tabIndex = own ? 0 : -1
      line.setAttribute('role', 'separator')
      line.setAttribute('aria-orientation', 'vertical')
      line.setAttribute('aria-label', 'Column widths')
      line.title = 'Drag to change the columns’ widths (double-click for equal ones)'
      col.before(line)
    })
    if (readOnly || !own) return
    const bar = document.createElement('div')
    bar.className = 'note-columns-bar'
    const button = (act, text, title) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.dataset.columnsAct = act
      b.textContent = text
      b.title = title
      b.setAttribute('aria-label', title)
      bar.append(b)
      return b
    }
    button('add', '+ Column', 'Add a column').disabled = cols.length >= MAX
    button('less', '− Column', 'Take away the column the cursor is in (or the last one); what’s in it moves to the one beside it')
    button('undo', '×', 'Undo the columns; what’s in them stays in the note')
    row.append(bar)
  }

  // ─── The caret ──────────────────────────────────────────────────────
  // What comes before or after a line (sticky notes float: past them).
  function nextTo(node, dir) {
    const step = (n) => (dir < 0 ? n.previousSibling : n.nextSibling)
    const pass = (n) => (isElement(n) ? n.matches('.note-sticky') : !(n.data || '').trim())
    let next = step(node)
    while (next && pass(next)) next = step(next)
    return next
  }
  function caretAt(host, line, atEnd) {
    host.focus({ preventScroll: true })
    const range = document.createRange()
    range.selectNodeContents(line)
    // (In an empty line, before its <br>.)
    range.collapse(!atEnd || !line.textContent)
    const sel = getSelection()
    sel.removeAllRanges()
    sel.addRange(range)
    line.scrollIntoView({ block: 'nearest' })
    api.rememberSelection()
  }
  // Into a column, on its first or last line of text.
  function enter(col, atEnd) {
    const lines = [...col.children].filter((el) => !isKept(el))
    let line = atEnd ? lines[lines.length - 1] : lines[0]
    if (!line) {
      line = emptyLine()
      col.append(line)
      api.markDirty()
    }
    caretAt(col, line, atEnd)
  }
  // Out of a row, to the line before or after it (a new one if there is none).
  function leave(row, dir) {
    let line = nextTo(row, dir)
    if (!isElement(line) || isKept(line)) {
      line = emptyLine()
      if (dir < 0) row.before(line)
      else row.after(line)
      api.markDirty()
    }
    caretAt(editor, line, dir < 0)
  }
  // Ctrl+A selects the column; again, the whole note. (The browser would go
  // straight to the whole note.)
  editor.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'a') return
    if (!editable() || !e.target.matches('.note-column')) return
    const sel = getSelection()
    const col = api.columnOf(sel.anchorNode)
    if (!col || isEmpty(col)) return
    const all = document.createRange()
    all.selectNodeContents(col)
    const now = sel.getRangeAt(0)
    const left = all.cloneRange()
    left.setEnd(now.startContainer, now.startOffset)
    const right = all.cloneRange()
    right.setStart(now.endContainer, now.endOffset)
    if (!left.toString().trim() && !right.toString().trim() && !sel.isCollapsed) return
    e.preventDefault()
    sel.removeAllRanges()
    sel.addRange(all)
  })

  // At the edge of a column the browser stops the arrow keys, or takes them
  // past the whole row, and from outside it passes over the row. So when a key
  // left the caret where it was, or took it out of its line or column, it's
  // moved here.
  editor.addEventListener('keydown', (e) => {
    const arrow = /^Arrow(Up|Down|Left|Right)$/.exec(e.key)
    if (!arrow || e.defaultPrevented || e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || !editable()) return
    const sel = getSelection()
    if (!sel.isCollapsed || (e.target !== editor && !e.target.matches('.note-column'))) return
    const dir = /Up|Left/.test(arrow[1]) ? -1 : 1
    const sideways = /Left|Right/.test(arrow[1])
    const { anchorNode: node, anchorOffset: offset } = sel
    const col = api.columnOf(node)
    const line = col ? null : lineIn(node)
    const row = col ? col.parentElement : line && nextTo(line, dir)
    if (!isElement(row) || !row.matches('.note-columns')) return
    setTimeout(() => {
      if (!row.isConnected) return
      const stayed = sel.anchorNode === node && sel.anchorOffset === offset
      const cols = colsOf(row)
      if (col) {
        if (!stayed && api.columnOf(sel.anchorNode) === col) return
        const next = sideways && cols[cols.indexOf(col) + dir]
        if (next) enter(next, dir < 0)
        else leave(row, dir)
      } else if (stayed || !line.contains(sel.anchorNode)) {
        enter(dir < 0 && sideways ? cols[cols.length - 1] : cols[0], dir < 0)
      }
    })
  })

  // ─── Making a row ───────────────────────────────────────────────────
  // The note's own line or block a place is in.
  function lineIn(node) {
    let line = node
    while (line && line.parentNode !== editor) line = line.parentNode
    return line
  }
  // Puts an element in a row, with an empty column on that side of it. An
  // image goes with its line of text.
  function wrap(el, side) {
    const line = lineIn(el)
    if (!line || line.matches('.note-columns, .note-sticky')) return null
    const style = getComputedStyle(editor)
    const room = editor.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
    const wide = el.getBoundingClientRect().width
    const share = wide > room * 0.9 ? 50 : Math.max(LEAST, Math.min(100 - LEAST, ((wide + 8) / room) * 100))
    const was = { elWidth: line.dataset.elWidth, elAlign: line.dataset.elAlign, elHeight: line.dataset.elHeight }
    const row = api.columnsShell(side === 'left' ? [100 - share, share] : [share, 100 - share])
    line.before(row)
    const [first, second] = colsOf(row)
    const [own, text] = side === 'left' ? [second, first] : [first, second]
    own.append(line)
    // (The column is its width now.)
    if (was.elWidth || was.elAlign) api.placeElement(line, { elHeight: was.elHeight })
    drawRow(row)
    return { row, line, own, text, was }
  }

  // A row started by a click beside an element, with nothing written yet.
  let started = null
  function settle() {
    if (!started) return
    const { row, line, own, text, was } = started
    const at = caretColumn()
    if (row.isConnected && at && at.parentElement === row) return
    started = null
    if (!row.isConnected || !isEmpty(text) || colsOf(row).length !== 2) return
    if (own.children.length !== 1 || own.firstElementChild !== line) return
    row.replaceWith(line)
    if (was.elWidth || was.elAlign) api.placeElement(line, was)
  }
  document.addEventListener('selectionchange', () => started && setTimeout(settle))
  editor.addEventListener('input', () => {
    if (started && !isEmpty(started.text)) started = null
  })
  document.addEventListener('notes:shown', () => (started = null))

  // For note-elements.js: the space beside an element was clicked, at x.
  // False when there's no room to write there.
  function beside(el, x) {
    if (!editable() || el.parentElement !== editor) return false
    const r = el.getBoundingClientRect()
    const box = editor.getBoundingClientRect()
    const style = getComputedStyle(editor)
    const left = x < r.left
    const free = left
      ? r.left - box.left - parseFloat(style.paddingLeft)
      : box.left + editor.clientWidth - parseFloat(style.paddingRight) - r.right
    if (free < ROOM) return false
    const made = wrap(el, left ? 'left' : 'right')
    if (!made) return false
    enter(made.text, false)
    started = made
    return true
  }

  tool.addEventListener('click', () => {
    if (!editable() || !api.selectedNode()) return
    const elements = window.NoteElements
    const picked = elements && elements.picked()
    if (picked && !api.columnOf(picked) && !picked.closest('.note-sticky')) {
      const made = wrap(picked, picked.dataset.elAlign === 'right' ? 'left' : 'right')
      if (!made) return
      elements.pick(null)
      enter(made.text, false)
      api.afterEdit()
      return
    }
    api.restoreSelection()
    const here = caretColumn()
    if (here) {
      addColumn(here.parentElement, here)
      return
    }
    const before = new Set(editor.querySelectorAll('.note-columns'))
    api.replaceCaretBlock(`${api.columnsShell([50, 50]).outerHTML}<p><br></p>`)
    const row = [...editor.querySelectorAll('.note-columns')].find((r) => !before.has(r))
    if (!row) return
    drawRow(row)
    enter(colsOf(row)[0], false)
    api.afterEdit()
  })
  document.addEventListener('selectionchange', () => tool.classList.toggle('active', Boolean(caretColumn())))

  // ─── The bar ────────────────────────────────────────────────────────
  function addColumn(row, after) {
    const cols = colsOf(row)
    const n = cols.length
    if (n >= MAX) return
    const col = colsOf(api.columnsShell([50]))[0]
    const sum = total(cols)
    cols.forEach((c) => setShare(c, (shareOf(c) / sum) * ((100 * n) / (n + 1))))
    setShare(col, 100 / (n + 1))
    ;(after || cols[n - 1]).after(col)
    started = null
    drawRow(row)
    enter(col, false)
    api.afterEdit()
  }
  function lessColumn(row) {
    const cols = colsOf(row)
    if (cols.length <= 2) return undo(row)
    const here = caretColumn()
    const at = cols.includes(here) ? cols.indexOf(here) : cols.length - 1
    const gone = cols[at]
    const into = cols[at ? at - 1 : 1]
    if (!isEmpty(gone)) {
      if (isEmpty(into)) into.replaceChildren()
      if (at) into.append(...gone.childNodes)
      else into.prepend(...gone.childNodes)
    }
    setShare(into, shareOf(into) + shareOf(gone))
    gone.remove()
    drawRow(row)
    enter(into, at > 0)
    api.afterEdit()
  }
  function undo(row) {
    const all = contentsOf(row)
    if (!all.length) all.push(emptyLine())
    row.replaceWith(...all)
    const line = all.find((node) => isElement(node) && !isKept(node))
    if (line) caretAt(editor, line, false)
    api.afterEdit()
  }
  editor.addEventListener('mousedown', (e) => {
    // Keep the note's selection.
    if (e.target.closest('.note-columns-bar') || dividerOf(e)) e.preventDefault()
  })
  editor.addEventListener('click', (e) => {
    const b = e.target.closest('[data-columns-act]')
    if (!b || !editable()) return
    const row = b.closest('.note-columns')
    started = null
    if (b.dataset.columnsAct === 'add') addColumn(row)
    else if (b.dataset.columnsAct === 'less') lessColumn(row)
    else undo(row)
  })

  // ─── The line between two columns ───────────────────────────────────
  const dividerOf = (e) => (editable() && e.target.matches('.note-columns-divider') ? e.target : null)
  const sidesOf = (line) => [line.previousElementSibling, line.nextElementSibling]
  // The first one's share; the second gets the rest of the two.
  function setSides(line, share) {
    const [a, b] = sidesOf(line)
    const sum = shareOf(a) + shareOf(b)
    const least = Math.min(LEAST, sum / 2)
    const to = Math.max(least, Math.min(sum - least, share))
    setShare(a, to)
    setShare(b, sum - to)
  }
  editor.addEventListener('pointerdown', (e) => {
    const line = e.button === 0 && dividerOf(e)
    if (!line) return
    const [a, b] = sidesOf(line)
    const wide = a.getBoundingClientRect().width + b.getBoundingClientRect().width
    const sum = shareOf(a) + shareOf(b)
    const from = { x: e.clientX, share: shareOf(a) }
    let moved = false
    line.setPointerCapture(e.pointerId)
    document.body.classList.add('note-width-resizing')
    const drag = (ev) => {
      if (!moved && Math.abs(ev.clientX - from.x) < 2) return
      moved = true
      setSides(line, from.share + ((ev.clientX - from.x) / wide) * sum)
    }
    const end = () => {
      line.removeEventListener('pointermove', drag)
      line.removeEventListener('lostpointercapture', end)
      document.body.classList.remove('note-width-resizing')
      if (moved) api.markDirty()
    }
    line.addEventListener('pointermove', drag)
    line.addEventListener('lostpointercapture', end)
  })
  editor.addEventListener('dblclick', (e) => {
    const line = dividerOf(e)
    if (!line) return
    const cols = colsOf(line.parentElement)
    cols.forEach((col) => setShare(col, 100 / cols.length))
    api.markDirty()
  })
  editor.addEventListener('keydown', (e) => {
    const line = dividerOf(e)
    if (!line || !/^Arrow(Left|Right)$/.test(e.key)) return
    e.preventDefault()
    setSides(line, shareOf(sidesOf(line)[0]) + (e.key === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? 5 : 1))
    api.markDirty()
  })

  // Archiving a note (or opening it again) locks its columns too.
  new MutationObserver(() => {
    editor.querySelectorAll('.note-column').forEach((col) => col.setAttribute('contenteditable', String(editor.isContentEditable)))
  }).observe(editor, { attributes: true, attributeFilter: ['contenteditable'] })

  window.NoteColumns = { draw, beside }
  draw(editor)
})()
