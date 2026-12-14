/*
 * Sticky notes and drawings in Compendium notes. How they're saved is in
 * notes.js ("Sticky notes and drawings"); this draws them and handles the
 * mouse.
 *
 * Sticky notes (the toolbar's sticky note button) float over the note at a
 * place of their own, like OneNote's. Type in them like the note itself (the
 * toolbar's formatting works in them). Drag the bar at the top to move one;
 * its corner resizes it (note-elements.js). It stays with the line or block
 * it was put beside (see "Where they go"). The bar's dots change its color
 * and × deletes it (Ctrl+Z brings it back). Deleting and selecting stay
 * inside the one being typed in (see "A sticky note's edges").
 *
 * Drawings (the toolbar's pen button) are blocks in the note to draw in with
 * a mouse, pen or finger. The bar above has the pen colors, your own palette
 * (+ opens a red, green and blue mixer), three sizes, Select, an eraser (it
 * takes out whole strokes), Undo and Clear. Select picks strokes to move,
 * resize, turn, recolor, duplicate or delete (see "Selecting strokes"). The
 * block's corner sets its size. Points are kept on a canvas 1000 wide, so a
 * drawing scales with the note.
 *
 * Loaded after notes.js (window.NotesEditor). Styles: note-canvas.css.
 */
;(() => {
  const api = window.NotesEditor
  if (!api || !api.stickyShell) return
  const editor = api.editor
  const $ = (id) => document.getElementById(id)
  const editable = () => editor.isContentEditable && !api.isSealed(api.selectedId())
  const el = (tag, className, text) => {
    const node = document.createElement(tag)
    if (className) node.className = className
    if (text !== undefined) node.textContent = text
    return node
  }
  const button = (className, text, title) => {
    const b = el('button', className, text)
    b.type = 'button'
    if (title) {
      b.title = title
      b.setAttribute('aria-label', title)
    }
    // Keep the note's selection.
    b.addEventListener('mousedown', (e) => e.preventDefault())
    return b
  }

  // ─── Sticky notes ───────────────────────────────────────────────────
  const COLORS = ['yellow', 'green', 'blue', 'pink', 'purple']
  function placeSticky(box) {
    if (!box.style.left) {
      box.style.left = `${box.dataset.x || 0}px`
      box.style.top = `${box.dataset.y || 0}px`
    }
    box.style.width = box.dataset.w ? `${box.dataset.w}px` : ''
    box.style.height = box.dataset.h ? `${box.dataset.h}px` : ''
  }

  // ─── Where they go ──────────────────────────────────────────────────
  // A sticky note belongs to a line or block of the note (api.stickyLines),
  // at a distance from its top, so it stays beside it when text above
  // changes or wraps differently (another window size, the indents of Branch
  // view). Across, it keeps its distance from the note's right side, the edge
  // dragged to set the note's width, so it moves along with that; where there
  // is no room for it, it is shown at the nearest place there is. The note is made tall enough for its lowest one, so none
  // covers the next note in Branch view. All of this goes for the open note
  // and for those drawn elsewhere (sealed-tomes.js buildBody).
  const anchors = api.stickyLines
  const stickiesIn = (root) => [...root.querySelectorAll('.note-sticky')]
  const topIn = (root, node) => node.getBoundingClientRect().top - root.getBoundingClientRect().top - root.clientTop + root.scrollTop
  // Takes the line or block beside its bar, or the nearest one.
  function anchorTo(root, box, top) {
    box.dataset.y = String(Math.max(0, Math.round(top)))
    const at = box.getBoundingClientRect()
    const y = root.getBoundingClientRect().top + root.clientTop - root.scrollTop + top + 12
    const gap = (a, b, v) => (v < a ? a - v : v > b ? v - b : 0)
    let best = null
    api.anchorLines(root).forEach((line) => {
      const r = line.getBoundingClientRect()
      if (!r.width) return
      const [down, across] = [gap(r.top, r.bottom, y), Math.max(0, r.left - at.right, at.left - r.right)]
      if (!best || down < best.down || (down === best.down && across < best.across)) best = { line, down, across }
    })
    if (best) anchors.set(box, { line: best.line, y: top - topIn(root, best.line) })
    else anchors.delete(box)
  }
  // Older notes' sticky notes have no line yet: the open note's get one once
  // it has been on screen for a moment, with its images in.
  let shownAt = 0
  const isSettled = () => Date.now() - shownAt > 500 && [...editor.querySelectorAll('img')].every((img) => img.complete)
  const followed = new WeakMap() // note → what is watched in it
  function follow(root, boxes) {
    let watched = followed.get(root)
    if (!watched) {
      if (!boxes.length) return
      watched = { seen: new Set(), sizes: new ResizeObserver(() => later(root)) }
      followed.set(root, watched)
    }
    const page = pageOf(root)
    const now = new Set(boxes.length ? [root, ...(page ? [page] : []), ...api.anchorLines(root), ...boxes] : [])
    watched.seen.forEach((node) => now.has(node) || watched.sizes.unobserve(node))
    now.forEach((node) => watched.seen.has(node) || watched.sizes.observe(node))
    watched.seen = now
  }
  const waiting = new Set()
  function later(root) {
    if (waiting.has(root)) return
    waiting.add(root)
    requestAnimationFrame(() => {
      waiting.delete(root)
      settle(root)
    })
  }
  // With Expand off (note-width.js) the note is a column with the page's
  // empty space beside it, where sticky notes can go too. How far across they
  // reach: to the page's right side.
  const pageOf = (root) => root.closest('.notes-branch')
  function roomIn(root) {
    const page = pageOf(root)
    if (!page) return root.clientWidth
    const right = page.getBoundingClientRect().left + page.clientLeft + page.clientWidth
    return Math.max(root.clientWidth, Math.floor(right - root.getBoundingClientRect().left - root.clientLeft) - 8)
  }
  // Put down at left: how far that is from the note's right side (outside it:
  // above 0). On the edge itself it goes just clear of it.
  const CLEAR = 14
  function putAcross(root, box, left) {
    box.dataset.x = String(left)
    const past = left - root.clientWidth
    const onEdge = roomIn(root) > root.clientWidth && past < CLEAR && past >= -parseFloat(getComputedStyle(root).paddingRight)
    box.dataset.out = String(onEdge ? CLEAR : past)
  }
  const setStyle = (node, name, value) => node.style[name] === value || (node.style[name] = value)
  function settle(root) {
    const boxes = stickiesIn(root)
    follow(root, boxes)
    if (!boxes.length) {
      setStyle(root, 'minHeight', '')
      return
    }
    if (!root.isConnected || !root.clientWidth) return
    const room = roomIn(root)
    boxes.forEach((box) => {
      if (box.classList.contains('moving')) return
      let at = anchors.get(box)
      // Undo brought its line back.
      if (at && at.was && root.contains(at.was.line)) anchors.set(box, (at = at.was))
      // Its line was deleted: it stays where it is, with the nearest one.
      if (at && !root.contains(at.line)) {
        const was = at.was || at
        anchorTo(root, box, box.offsetTop)
        at = anchors.get(box)
        if (at) at.was = was
      } else if (!at && root === editor && editable() && isSettled()) {
        anchorTo(root, box, Number(box.dataset.y) || 0)
        at = anchors.get(box)
      }
      if (!box.dataset.out && root === editor && editable() && isSettled()) putAcross(root, box, Number(box.dataset.x) || 0)
      const top = at ? topIn(root, at.line) + at.y : Number(box.dataset.y) || 0
      setStyle(box, 'top', `${Math.max(0, Math.round(top))}px`)
      setStyle(box, 'left', `${Math.max(0, Math.min(box.dataset.out ? root.clientWidth + Number(box.dataset.out) : Number(box.dataset.x) || 0, room - box.offsetWidth))}px`)
    })
    const lowest = Math.max(...boxes.map((box) => box.offsetTop + box.offsetHeight))
    setStyle(root, 'minHeight', `${Math.max(40, Math.round(lowest) + 16)}px`)
  }
  new MutationObserver(() => {
    if (followed.has(editor) || editor.querySelector('.note-sticky')) later(editor)
  }).observe(editor, { childList: true, subtree: true })
  document.addEventListener('notes:shown', () => {
    shownAt = Date.now()
    if (editor.querySelector('.note-sticky')) setTimeout(() => later(editor), 600)
  })
  function drawSticky(box) {
    placeSticky(box)
    let bar = box.querySelector(':scope > [data-sticky-bar]')
    if (!bar) {
      bar = el('div', 'note-sticky-bar')
      bar.dataset.stickyBar = '1'
      bar.setAttribute('contenteditable', 'false')
      const dots = el('span', 'note-sticky-colors')
      COLORS.forEach((color) => {
        const dot = button(`note-sticky-dot sticky-${color}`, '', `Make it ${color}`)
        dot.dataset.color = color
        dots.append(dot)
      })
      bar.append(dots, button('note-sticky-delete', '×', 'Delete this sticky note'))
      box.prepend(bar)
    }
    if (box.firstChild !== bar) box.prepend(bar)
    // Something to type in after the bar.
    if (box.childNodes.length < 2) box.append(el('p', '', ''))
    if (!box.lastChild.textContent && box.lastChild.nodeName === 'P' && !box.lastChild.firstChild) box.lastChild.append(document.createElement('br'))
  }

  // Its size, set with its corner (note-elements.js).
  const clamp = (value, min, max) => Math.round(Math.min(max, Math.max(min, value)))
  function setStickyWidth(box, width) {
    if (width) box.dataset.w = String(clamp(width, 120, Math.max(120, roomIn(editor) - box.offsetLeft)))
    else delete box.dataset.w
    placeSticky(box)
  }
  const stickyHeight = {
    get: (box) => box.offsetHeight,
    set(box, px) {
      box.dataset.h = String(clamp(px, 70, 4000))
      placeSticky(box)
    },
    clear(box) {
      delete box.dataset.h
      placeSticky(box)
    },
  }

  // Moving: drag the bar.
  editor.addEventListener('pointerdown', (e) => {
    const bar = e.target.closest && e.target.closest('[data-sticky-bar]')
    if (!bar || e.target.closest('button') || !editable()) return
    const box = bar.parentElement
    e.preventDefault()
    const start = { x: e.clientX, y: e.clientY, left: box.offsetLeft, top: box.offsetTop }
    bar.setPointerCapture(e.pointerId)
    box.classList.add('moving')
    const move = (ev) => {
      const x = Math.max(0, Math.min(roomIn(editor) - box.offsetWidth, start.left + ev.clientX - start.x))
      const y = Math.max(0, start.top + ev.clientY - start.y)
      box.style.left = `${Math.round(x)}px`
      box.style.top = `${Math.round(y)}px`
    }
    const end = () => {
      bar.removeEventListener('pointermove', move)
      bar.removeEventListener('pointerup', end)
      bar.removeEventListener('pointercancel', end)
      box.classList.remove('moving')
      const [left, top] = [box.offsetLeft, box.offsetTop]
      if (left === start.left && top === start.top) return
      // (Only moved down or up: where it was put across stays, even if it's
      // shown further left here.)
      if (left !== start.left) putAcross(editor, box, left)
      anchorTo(editor, box, top)
      settle(editor)
      api.afterEdit()
    }
    bar.addEventListener('pointermove', move)
    bar.addEventListener('pointerup', end)
    bar.addEventListener('pointercancel', end)
  })
  editor.addEventListener('click', (e) => {
    const bar = e.target.closest && e.target.closest('[data-sticky-bar]')
    if (!bar || !editable()) return
    const box = bar.parentElement
    const dot = e.target.closest('.note-sticky-dot')
    if (dot) {
      box.dataset.sticky = dot.dataset.color
      api.afterEdit()
    } else if (e.target.closest('.note-sticky-delete')) {
      api.takeOut(box)
    }
  })


  function addSticky() {
    if (!editable() || !api.selectedNode()) return
    const top = Math.max(0, -editor.getBoundingClientRect().top) + editor.scrollTop
    const box = api.stickyShell({ sticky: 'yellow', x: Math.max(16, editor.clientWidth - 300), y: top + 48 })
    box.append(el('p', '', ''))
    box.lastChild.append(document.createElement('br'))
    editor.append(box)
    drawSticky(box)
    putAcross(editor, box, Number(box.dataset.x))
    anchorTo(editor, box, top + 48)
    const range = document.createRange()
    range.setStart(box.lastChild, 0)
    range.collapse(true)
    getSelection().removeAllRanges()
    getSelection().addRange(range)
    api.afterEdit()
  }
  // ─── A sticky note's edges ──────────────────────────────────────────
  // To the browser a sticky note is just more of the note's text, so left
  // alone Backspace, Delete, Ctrl+A and a dragged selection would run on from
  // one into the next, or into the note. These keep each to its own side.
  const stickyOf = (node) => {
    const at = node && (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement)
    const box = at && at.closest('.note-sticky')
    return box && editor.contains(box) ? box : null
  }
  // All of a sticky note's text (not its bar).
  function insideOf(box) {
    const range = document.createRange()
    range.selectNodeContents(box)
    const bar = box.querySelector(':scope > [data-sticky-bar]')
    if (bar) range.setStartAfter(bar)
    return range
  }
  const isBefore = (range, how, other) => range.compareBoundaryPoints(how, other) < 0
  function select(range, backward = false) {
    const ends = [
      [range.startContainer, range.startOffset],
      [range.endContainer, range.endOffset],
    ]
    if (backward) ends.reverse()
    getSelection().setBaseAndExtent(...ends[0], ...ends[1])
  }
  // The part of a range inside a sticky note.
  function within(range, box) {
    const all = insideOf(box)
    const part = range.cloneRange()
    if (isBefore(part, Range.START_TO_START, all)) part.setStart(all.startContainer, all.startOffset)
    if (isBefore(all, Range.END_TO_END, part)) part.setEnd(all.endContainer, all.endOffset)
    return part
  }
  // A selection that starts in a sticky note ends there too, and one that
  // starts in the note's text ends in the note's text.
  function keepToSide() {
    const sel = getSelection()
    if (!sel.rangeCount || sel.isCollapsed || !editable()) return
    if (!editor.contains(sel.anchorNode) || !editor.contains(sel.focusNode)) return
    const from = stickyOf(sel.anchorNode)
    const to = stickyOf(sel.focusNode)
    if (from === to) return
    const range = sel.getRangeAt(0).cloneRange()
    const backward = range.startContainer !== sel.anchorNode || range.startOffset !== sel.anchorOffset
    if (from) return select(within(range, from), backward)
    // To the end (or start) of the last of the note's own lines it reaches:
    // ending it between the two would still join them when it's deleted.
    let line = to
    while (line && line.matches('.note-sticky')) line = backward ? line.nextElementSibling : line.previousElementSibling
    if (!line) return sel.collapse(sel.anchorNode, sel.anchorOffset)
    const whole = document.createRange()
    if (line.isContentEditable) whole.selectNodeContents(line)
    else whole.selectNode(line)
    if (backward) range.setStart(whole.startContainer, whole.startOffset)
    else range.setEnd(whole.endContainer, whole.endOffset)
    select(range, backward)
  }
  let pressed = false // the mouse button is down: the selection is still being made
  document.addEventListener('pointerdown', () => (pressed = true), true)
  ;['pointerup', 'pointercancel'].forEach((type) =>
    document.addEventListener(
      type,
      () => {
        pressed = false
        setTimeout(keepToSide)
      },
      true,
    ),
  )
  document.addEventListener('selectionchange', () => pressed || keepToSide())
  ;['keydown', 'cut', 'copy', 'paste'].forEach((type) => editor.addEventListener(type, keepToSide, true))

  const isBlank = (box) => {
    const copy = insideOf(box).cloneContents()
    return !copy.textContent.replace(/[\u200b\s]/g, '') && !copy.querySelector('img, hr, table, li, [data-todo], [contenteditable="false"]')
  }
  // Ctrl+A in a sticky note selects its text only.
  editor.addEventListener('keydown', (e) => {
    if (e.target !== editor || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'a' || !editable()) return
    if (!editor.querySelector('.note-sticky')) return
    const box = stickyOf(getSelection().anchorNode)
    const all = document.createRange()
    all.selectNodeContents(editor)
    e.preventDefault()
    if (box && isBlank(box)) return
    select(box ? insideOf(box) : all)
  })

  // Nothing between the caret and that end (dir -1: the start) of what is
  // being typed in: no text, and no other line.
  function atEnd(all, caret, dir) {
    const rest = all.cloneRange()
    if (dir < 0) rest.setEnd(caret.startContainer, caret.startOffset)
    else rest.setStart(caret.endContainer, caret.endOffset)
    const part = rest.cloneContents()
    if (part.textContent.replace(/[\u200b \t\n\r]/g, '')) return false
    if (part.querySelector('img, hr, td, [contenteditable="false"]') || part.children.length > 1 || part.querySelectorAll('li').length > 1) return false
    // (An empty line has a <br> after the caret.)
    return part.querySelectorAll('br').length <= (dir > 0 ? 1 : 0)
  }
  const stop = (e) => {
    e.preventDefault()
    e.stopImmediatePropagation()
    // Backspace at the start still takes a checkbox off, or a line out of its
    // list.
    const at = getSelection().anchorNode
    const line = at && (at.nodeType === Node.ELEMENT_NODE ? at : at.parentElement).closest('li')
    const todo = at && (at.nodeType === Node.ELEMENT_NODE ? at : at.parentElement).closest('[data-todo]')
    if (/Backward$/.test(e.inputType) && todo && editor.contains(todo)) {
      todo.removeAttribute('data-todo')
      api.afterEdit()
    } else if (/Backward$/.test(e.inputType) && line && editor.contains(line)) {
      document.execCommand('outdent')
      api.wrapLoose()
      api.afterEdit()
    }
  }
  editor.addEventListener(
    'beforeinput',
    (e) => {
      if (e.target !== editor || !editable()) return
      const sel = getSelection()
      const dir = /^delete.*Backward$/.test(e.inputType) ? -1 : /^delete.*Forward$/.test(e.inputType) ? 1 : 0
      if (!sel.rangeCount) return
      const caret = sel.getRangeAt(0)
      const box = stickyOf(caret.startContainer)
      // Only empty lines selected: the browser's delete would go on into the
      // element before the sticky note.
      if (box && !sel.isCollapsed && /^delete/.test(e.inputType) && isBlank(box)) {
        e.preventDefault()
        e.stopImmediatePropagation()
        sel.collapseToStart()
        return
      }
      if (!dir || !sel.isCollapsed) return
      const reach = (e.getTargetRanges ? e.getTargetRanges() : []).map((r) => {
        const range = document.createRange()
        range.setStart(r.startContainer, r.startOffset)
        range.setEnd(r.endContainer, r.endOffset)
        return range
      })
      if (box) {
        const all = insideOf(box)
        if (atEnd(all, caret, dir)) return stop(e)
        // Deleting a word or line that would go past the edge stops at it.
        const past = reach.find((r) => isBefore(r, Range.START_TO_START, all) || isBefore(all, Range.END_TO_END, r))
        if (!past) return
        e.preventDefault()
        e.stopImmediatePropagation()
        select(within(past, box))
        document.execCommand('delete')
        api.afterEdit()
        return
      }
      // In the note's own text, next to a sticky note: past it, to the text
      // on its other side. Where the sticky notes come in the note doesn't
      // show, so they go to the end of it, out of the way.
      let line = caret.startContainer
      while (line && line.parentNode !== editor) line = line.parentNode
      if (!line) return
      const next = (node) => (dir < 0 ? node.previousElementSibling : node.nextElementSibling)
      const all = document.createRange()
      all.selectNodeContents(line)
      const beside = next(line) && next(line).matches('.note-sticky') && atEnd(all, caret, dir)
      const boxes = [...editor.querySelectorAll(':scope > .note-sticky')]
      if (!beside && !boxes.some((b) => reach.some((r) => r.intersectsNode(b)))) return
      let other = next(line)
      while (other && other.matches('.note-sticky')) other = next(other)
      if (!other && atEnd(all, caret, dir)) return stop(e)
      boxes.forEach((b) => editor.append(b))
    },
    true,
  )
  // A sticky note always has its bar, and a line to type on.
  editor.addEventListener('input', () => {
    editor.querySelectorAll('.note-sticky').forEach((box) => {
      const bar = box.firstElementChild
      if (bar && bar.matches('[data-sticky-bar]') && box.firstChild === bar && box.childNodes.length > 1) return
      const here = stickyOf(getSelection().anchorNode) === box
      drawSticky(box)
      if (!here) return
      const caret = insideOf(box)
      caret.collapse(false)
      if (!box.lastChild.textContent) caret.setStart(box.lastChild, 0)
      caret.collapse(true)
      select(caret)
    })
  })

  $('notes-sticky').addEventListener('mousedown', (e) => e.preventDefault())
  $('notes-sticky').addEventListener('click', addSticky)

  // ─── Drawings ───────────────────────────────────────────────────────
  const WIDTH = 1000
  const PENS = ['#e7ecf3', '#111827', '#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7']
  const SIZES = [
    [2, 'Fine'],
    [4, 'Medium'],
    [9, 'Thick'],
  ]
  let pen = { color: PENS[0], size: 4, tool: 'pen' } // tool: pen, erase or select
  // Colors of your own, after the usual ones.
  const PALETTE_KEY = 'spellbook_draw_palette_v1'
  const PALETTE_MAX = 16
  const isColor = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
  function palette() {
    try {
      const list = JSON.parse(localStorage.getItem(PALETTE_KEY) || '[]')
      return Array.isArray(list) ? list.filter(isColor).map((c) => c.toLowerCase()).slice(0, PALETTE_MAX) : []
    } catch {
      return []
    }
  }
  // Clear Settings (js/settings.js).
  document.addEventListener('spellbook:settings-reset', () => {
    localStorage.removeItem(PALETTE_KEY)
    if (!PENS.includes(pen.color)) pen = { ...pen, color: PENS[0] }
    showPen(editor)
  })
  const strokesOf = (block) => {
    try {
      const list = JSON.parse(block.dataset.strokes || '[]')
      return Array.isArray(list) ? list : []
    } catch {
      return []
    }
  }
  const history = new WeakMap() // block → [earlier strokes JSON]

  // strokes: what a drag shows before it's saved.
  function paint(block, strokes = strokesOf(block)) {
    const canvas = block.querySelector('canvas')
    if (!canvas) return
    const height = Number(block.dataset.h) || 400
    const w = canvas.clientWidth
    if (!w) return
    const ratio = window.devicePixelRatio || 1
    const scale = w / WIDTH
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(height * scale * ratio)
    const ctx = canvas.getContext('2d')
    ctx.setTransform(scale * ratio, 0, 0, scale * ratio, 0, 0)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    strokes.forEach((s) => line(ctx, s))
    if (sel && sel.block === block) drawSelection(ctx, 1 / scale)
  }
  function line(ctx, s) {
    const p = s.p
    ctx.strokeStyle = s.c
    ctx.fillStyle = s.c
    ctx.lineWidth = s.w
    if (p.length <= 2) {
      ctx.beginPath()
      ctx.arc(p[0], p[1], s.w / 2, 0, Math.PI * 2)
      ctx.fill()
      return
    }
    ctx.beginPath()
    ctx.moveTo(p[0], p[1])
    for (let i = 2; i + 1 < p.length; i += 2) ctx.lineTo(p[i], p[i + 1])
    ctx.stroke()
  }
  function save(block, strokes, remember = true) {
    if (remember) {
      const past = history.get(block) || []
      past.push(block.dataset.strokes || '[]')
      if (past.length > 100) past.shift()
      history.set(block, past)
    }
    block.dataset.strokes = JSON.stringify(strokes)
    paint(block)
    api.afterEdit()
  }
  // How far a point is from a stroke, to erase it.
  function near(s, x, y, reach) {
    const p = s.p
    const r = reach + s.w / 2
    for (let i = 0; i + 1 < p.length; i += 2) {
      const ax = p[i]
      const ay = p[i + 1]
      const bx = i + 3 < p.length ? p[i + 2] : ax
      const by = i + 3 < p.length ? p[i + 3] : ay
      const dx = bx - ax
      const dy = by - ay
      const t = dx || dy ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))) : 0
      if (Math.hypot(ax + t * dx - x, ay + t * dy - y) <= r) return true
    }
    return false
  }

  const sizer = new ResizeObserver((entries) => entries.forEach(({ target }) => paint(target.closest('.note-drawing'))))

  function drawDrawing(block) {
    if (block.querySelector('canvas')) return
    block.textContent = ''
    const bar = el('div', 'note-drawing-bar')
    const colors = el('span', 'note-drawing-colors')
    bar.append(colors, el('span', 'note-drawing-gap'))
    SIZES.forEach(([size, name]) => {
      const b = button('note-drawing-size', '', `${name} pen`)
      b.dataset.size = String(size)
      b.style.setProperty('--dot', `${Math.min(14, size + 3)}px`)
      bar.append(b)
    })
    bar.append(el('span', 'note-drawing-gap'))
    const tool = (name, text, title) => {
      const b = button('btn secondary sm note-drawing-tool', text, title)
      b.dataset.tool = name
      bar.append(b)
    }
    tool('select', 'Select', 'Select: click a stroke or drag a box around several, then move, resize or turn them. Shift adds to the selection.')
    tool('erase', 'Eraser', 'Eraser: drag over strokes to take them out')
    const act = (name, text, title) => {
      const b = button('btn secondary sm note-drawing-act', text, title)
      b.dataset.act = name
      bar.append(b)
      return b
    }
    act('undo', 'Undo', 'Undo the last change to this drawing (Ctrl+Z)')
    act('clear', 'Clear', 'Take out every stroke')
    const chosen = el('span', 'note-drawing-chosen')
    chosen.hidden = true
    bar.append(chosen)
    chosen.append(act('copy', 'Duplicate', 'Duplicate what’s selected (Ctrl+D)'), act('remove', 'Delete', 'Delete what’s selected (Delete)'))
    bar.append(el('span', 'note-command-spacer'))
    bar.append(button('note-drawing-delete', '×', 'Delete this drawing'))
    const canvas = el('canvas', 'note-drawing-canvas')
    canvas.tabIndex = 0
    canvas.setAttribute('aria-label', 'Drawing')
    canvas.style.aspectRatio = `${WIDTH} / ${Number(block.dataset.h) || 400}`
    block.append(bar, canvas)
    showPen(block)
    sizer.observe(canvas)
    requestAnimationFrame(() => paint(block))
  }
  // The colors on a drawing's bar: the usual ones, yours, and + for another.
  function showColors(block) {
    const box = block.querySelector('.note-drawing-colors')
    if (!box) return
    const swatch = (color, own) => {
      const b = button('note-drawing-pen', '', own ? `Your color ${color} (right-click to change or remove it)` : `Pen color ${color}`)
      b.style.setProperty('--pen', color)
      b.dataset.color = color
      if (own) b.dataset.own = '1'
      return b
    }
    const own = palette()
    const add = button('note-drawing-more', '+', 'Add a color of your own')
    add.disabled = own.length >= PALETTE_MAX
    box.replaceChildren(...PENS.map((c) => swatch(c, false)), ...(own.length ? [el('span', 'note-drawing-line')] : []), ...own.map((c) => swatch(c, true)), add)
  }
  function showPen(root) {
    const blocks = root.matches('.note-drawing') ? [root] : [...root.querySelectorAll('.note-drawing')]
    blocks.forEach((block) => {
      const own = [...block.querySelectorAll('[data-own]')].map((b) => b.dataset.color).join()
      if (!block.querySelector('.note-drawing-more') || own !== palette().join()) showColors(block)
      block.querySelectorAll('.note-drawing-pen').forEach((b) => b.classList.toggle('on', pen.tool !== 'erase' && b.dataset.color === pen.color))
      block.querySelectorAll('.note-drawing-size').forEach((b) => b.classList.toggle('on', Number(b.dataset.size) === pen.size))
      block.querySelectorAll('.note-drawing-tool').forEach((b) => {
        b.classList.toggle('on', pen.tool === b.dataset.tool)
        b.setAttribute('aria-pressed', String(pen.tool === b.dataset.tool))
      })
      const chosen = block.querySelector('.note-drawing-chosen')
      if (chosen) chosen.hidden = !(sel && sel.block === block)
      block.classList.toggle('erasing', pen.tool === 'erase')
      block.classList.toggle('selecting', pen.tool === 'select')
    })
  }

  // ─── The color mixer ────────────────────────────────────────────────
  // Red, green and blue sliders for a color of your own: a new one, or (old)
  // one of the palette's to change or remove.
  const mixer = el('div', 'note-drawing-mixer')
  mixer.setAttribute('role', 'dialog')
  mixer.setAttribute('aria-label', 'Your own color')
  mixer.hidden = true
  document.body.append(mixer)
  let mixing = null // { block, old }
  const hexOf = (rgb) => `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}`
  const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  const swatchShown = el('div', 'note-drawing-mixer-shown')
  const hexBox = el('input', 'note-drawing-mixer-hex')
  hexBox.setAttribute('aria-label', 'Color code')
  hexBox.maxLength = 7
  hexBox.spellcheck = false
  const channels = ['Red', 'Green', 'Blue'].map((name) => {
    const row = el('label', 'note-drawing-mixer-row')
    const range = el('input')
    range.type = 'range'
    range.max = '255'
    const number = el('input')
    number.type = 'number'
    number.min = '0'
    number.max = '255'
    number.setAttribute('aria-label', name)
    row.append(el('span', '', name[0]), range, number)
    row.title = name
    const follow = (from, to) =>
      from.addEventListener('input', () => {
        to.value = String(Math.min(255, Math.max(0, Math.round(Number(from.value) || 0))))
        showMix()
      })
    follow(range, number)
    follow(number, range)
    return { row, range, number }
  })
  const mixed = () => hexOf(channels.map((c) => Number(c.range.value)))
  function showMix() {
    const color = mixed()
    const [r, g, b] = rgbOf(color)
    swatchShown.style.background = color
    if (document.activeElement !== hexBox) hexBox.value = color
    // Each slider shows what moving it would give.
    ;[0, 1, 2].forEach((i) => {
      const at = (v) => `rgb(${[r, g, b].map((x, j) => (j === i ? v : x)).join()})`
      channels[i].range.style.background = `linear-gradient(to right, ${at(0)}, ${at(255)})`
    })
  }
  function setMix(color) {
    rgbOf(color).forEach((v, i) => {
      channels[i].range.value = String(v)
      channels[i].number.value = String(v)
    })
    showMix()
  }
  hexBox.addEventListener('input', () => {
    const color = hexBox.value.trim().replace(/^#?/, '#')
    if (isColor(color)) setMix(color)
  })
  const mixSave = el('button', 'btn sm')
  const mixRemove = el('button', 'btn secondary sm', 'Remove')
  const mixButtons = el('div', 'note-drawing-mixer-buttons')
  ;[mixSave, mixRemove].forEach((b) => (b.type = 'button'))
  mixButtons.append(mixSave, mixRemove)
  const mixTop = el('div', 'note-drawing-mixer-top')
  mixTop.append(swatchShown, hexBox)
  mixer.append(mixTop, ...channels.map((c) => c.row), mixButtons)
  function openMixer(block, anchor, old) {
    mixing = { block, old }
    mixSave.textContent = old ? 'Save color' : 'Add to palette'
    mixRemove.hidden = !old
    hexBox.value = ''
    setMix(old || (isColor(pen.color) ? pen.color : PENS[2]))
    hexBox.value = mixed()
    mixer.hidden = false
    const r = anchor.getBoundingClientRect()
    mixer.style.left = `${Math.max(8, Math.min(r.left, innerWidth - mixer.offsetWidth - 8))}px`
    const below = r.bottom + 6
    mixer.style.top = `${below + mixer.offsetHeight > innerHeight - 8 ? Math.max(8, r.top - mixer.offsetHeight - 6) : below}px`
    channels[0].range.focus()
  }
  function closeMixer() {
    mixer.hidden = true
    mixing = null
  }
  function keepPalette(list) {
    try {
      localStorage.setItem(PALETTE_KEY, JSON.stringify([...new Set(list)]))
    } catch {
      // No room in this browser's storage: the color is still used.
    }
  }
  function saveMix() {
    if (!mixing) return
    const { block, old } = mixing
    const color = mixed()
    const list = palette()
    if (!PENS.includes(color)) keepPalette(old ? list.map((c) => (c === old ? color : c)) : [...list, color])
    closeMixer()
    pickColor(block, color)
    showPen(editor)
  }
  mixSave.addEventListener('click', saveMix)
  mixRemove.addEventListener('click', () => {
    if (!mixing) return
    keepPalette(palette().filter((c) => c !== mixing.old))
    if (pen.color === mixing.old) pen = { ...pen, color: PENS[0] }
    closeMixer()
    showPen(editor)
  })
  mixer.addEventListener('keydown', (e) => {
    e.stopPropagation()
    if (e.key === 'Escape') closeMixer()
    else if (e.key === 'Enter' && e.target.matches('input')) saveMix()
    else return
    e.preventDefault()
  })
  document.addEventListener('pointerdown', (e) => {
    if (mixing && !mixer.contains(e.target)) closeMixer()
  }, true)
  document.addEventListener('notes:shown', () => {
    closeMixer()
    deselect()
  })

  // A color or size is for the next strokes, and for what's selected.
  function pickColor(block, color) {
    pen = { ...pen, color, tool: pen.tool === 'erase' ? 'pen' : pen.tool }
    if (sel && sel.block === block) change(block, (s) => ({ ...s, c: color }))
  }
  function setTool(tool) {
    pen = { ...pen, tool }
    deselect()
  }

  editor.addEventListener('contextmenu', (e) => {
    const b = e.target.closest && e.target.closest('.note-drawing-pen[data-own]')
    if (!b || !editable()) return
    e.preventDefault()
    openMixer(b.closest('.note-drawing'), b, b.dataset.color)
  })
  editor.addEventListener('click', (e) => {
    const block = e.target.closest && e.target.closest('.note-drawing')
    const b = block && e.target.closest('button')
    if (!b || !editable()) return
    if (b.matches('.note-drawing-more')) {
      openMixer(block, b)
      return
    }
    if (b.dataset.color) pickColor(block, b.dataset.color)
    else if (b.dataset.size) {
      pen = { ...pen, size: Number(b.dataset.size) }
      if (sel && sel.block === block) change(block, (s) => ({ ...s, w: pen.size }))
    } else if (b.dataset.tool) setTool(pen.tool === b.dataset.tool ? 'pen' : b.dataset.tool)
    else if (b.dataset.act === 'undo') undo(block)
    else if (b.dataset.act === 'clear') {
      deselect()
      if (strokesOf(block).length) save(block, [])
    } else if (b.dataset.act === 'copy') duplicate(block)
    else if (b.dataset.act === 'remove') removeSelected(block)
    else if (b.classList.contains('note-drawing-delete')) {
      deselect()
      api.takeOut(block)
      return
    }
    showPen(editor)
  })
  function undo(block) {
    const past = history.get(block) || []
    if (!past.length) return
    deselect()
    block.dataset.strokes = past.pop()
    paint(block)
    api.afterEdit()
  }

  // ─── Selecting strokes ──────────────────────────────────────────────
  // With Select on: click a stroke, or drag a box around some (Shift adds to
  // or takes from the selection). The frame around them moves them, its
  // squares resize them (Shift keeps their shape) and the circle turns them
  // (Shift: in steps of 15°). Delete, Ctrl+D, Ctrl+A, Escape and the arrow
  // keys work while the drawing has the focus.
  //   sel = { block, at: Set of stroke numbers, turn: radians while turning,
  //           band: the box being dragged, live: strokes while dragging }
  let sel = null
  const REACH = 9 // px around a handle
  const round = (n) => Math.round(n * 10) / 10
  function deselect() {
    if (!sel) return
    const { block } = sel
    sel = null
    if (block.isConnected) paint(block)
    showPen(editor)
  }
  function choose(block, at) {
    const before = sel && sel.block
    sel = at.size ? { block, at } : null
    if (before && before !== block && before.isConnected) paint(before)
    paint(block)
    showPen(editor)
  }
  // The box around strokes: what their pens cover, not only their points.
  function boundsOf(strokes) {
    let [x1, y1, x2, y2] = [Infinity, Infinity, -Infinity, -Infinity]
    strokes.forEach((s) => {
      const half = s.w / 2
      for (let i = 0; i + 1 < s.p.length; i += 2) {
        x1 = Math.min(x1, s.p[i] - half)
        y1 = Math.min(y1, s.p[i + 1] - half)
        x2 = Math.max(x2, s.p[i] + half)
        y2 = Math.max(y2, s.p[i + 1] + half)
      }
    })
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }
  }
  const chosenOf = (strokes, at) => strokes.filter((_, i) => at.has(i))
  // px: a pixel of the page in the drawing's units.
  function handlesOf(box, px) {
    const [x1, y1, x2, y2] = [box.x, box.y, box.x + box.w, box.y + box.h]
    const [cx, cy] = [box.x + box.w / 2, box.y + box.h / 2]
    const turnY = y1 - 24 * px > 6 * px ? y1 - 24 * px : y2 + 24 * px
    // A thin or small selection has fewer, so there is room to take hold of it.
    const [flat, narrow] = [box.h < 30 * px, box.w < 30 * px]
    return {
      turn: [cx, turnY],
      ...(flat && narrow ? { se: [x2, y2] } : {}),
      ...(flat || narrow ? {} : { nw: [x1, y1], ne: [x2, y1], se: [x2, y2], sw: [x1, y2] }),
      ...(flat || box.w < 60 * px && !narrow ? {} : { n: [cx, y1], s: [cx, y2] }),
      ...(narrow || box.h < 60 * px && !flat ? {} : { e: [x2, cy], w: [x1, cy] }),
    }
  }
  function drawSelection(ctx, px) {
    const accent = getComputedStyle(editor).getPropertyValue('--accent').trim() || '#3b82f6'
    ctx.save()
    ctx.lineCap = 'butt'
    ctx.strokeStyle = accent
    ctx.lineWidth = 1.25 * px
    if (sel.band) {
      const { x, y, w, h } = sel.band
      ctx.globalAlpha = 0.12
      ctx.fillStyle = accent
      ctx.fillRect(x, y, w, h)
      ctx.globalAlpha = 1
      ctx.strokeRect(x, y, w, h)
    }
    if (sel.at.size) {
      const box = sel.box || boundsOf(chosenOf(sel.live || strokesOf(sel.block), sel.at))
      if (sel.turn) {
        const [cx, cy] = [box.x + box.w / 2, box.y + box.h / 2]
        ctx.translate(cx, cy)
        ctx.rotate(sel.turn)
        ctx.translate(-cx, -cy)
      }
      ctx.setLineDash([5 * px, 4 * px])
      ctx.strokeRect(box.x, box.y, box.w, box.h)
      ctx.setLineDash([])
      ctx.fillStyle = '#ffffff'
      const handles = handlesOf(box, px)
      const [tx, ty] = handles.turn
      ctx.beginPath()
      ctx.moveTo(tx, ty < box.y ? box.y : box.y + box.h)
      ctx.lineTo(tx, ty)
      ctx.stroke()
      Object.entries(handles).forEach(([name, [x, y]]) => {
        ctx.beginPath()
        if (name === 'turn') ctx.arc(x, y, 5 * px, 0, Math.PI * 2)
        else ctx.rect(x - 4 * px, y - 4 * px, 8 * px, 8 * px)
        ctx.fill()
        ctx.stroke()
      })
    }
    ctx.restore()
  }
  // Changes the selected strokes, which stay selected.
  function change(block, edit) {
    const at = sel && sel.block === block ? sel.at : new Set()
    if (!at.size) return
    save(block, strokesOf(block).map((s, i) => (at.has(i) ? edit(s) : s)))
  }
  const moveBy = (s, dx, dy) => ({ ...s, p: s.p.map((v, i) => round(v + (i % 2 ? dy : dx))) })
  function duplicate(block) {
    if (!sel || sel.block !== block) return
    const strokes = strokesOf(block)
    const copies = chosenOf(strokes, sel.at).map((s) => moveBy(s, 20, 20))
    sel.at = new Set(copies.map((_, i) => strokes.length + i))
    save(block, [...strokes, ...copies])
  }
  function removeSelected(block) {
    if (!sel || sel.block !== block) return
    const { at } = sel
    sel = null
    save(block, strokesOf(block).filter((_, i) => !at.has(i)))
    showPen(editor)
  }
  const CURSORS = { turn: 'grab', nw: 'nwse-resize', se: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize', n: 'ns-resize', s: 'ns-resize', e: 'ew-resize', w: 'ew-resize', move: 'move' }
  // What is at a place in the drawing: a handle, the frame ('move') or ''.
  function gripAt(block, x, y, px) {
    if (!sel || sel.block !== block || !sel.at.size) return ''
    const box = boundsOf(chosenOf(strokesOf(block), sel.at))
    const hit = Object.entries(handlesOf(box, px)).find(([, [hx, hy]]) => Math.hypot(hx - x, hy - y) <= REACH * px)
    if (hit) return hit[0]
    const pad = 3 * px
    return x >= box.x - pad && x <= box.x + box.w + pad && y >= box.y - pad && y <= box.y + box.h + pad ? 'move' : ''
  }
  const topStroke = (strokes, x, y, px) => {
    for (let i = strokes.length - 1; i >= 0; i--) if (near(strokes[i], x, y, 5 * px)) return i
    return -1
  }
  function startSelecting(e, block, canvas, at, px) {
    const strokes = strokesOf(block)
    const [x0, y0] = at(e)
    const mine = sel && sel.block === block ? sel.at : new Set()
    let grip = gripAt(block, x0, y0, px)
    const hit = topStroke(strokes, x0, y0, px)
    if (e.shiftKey && (!grip || grip === 'move') && hit >= 0) {
      const next = new Set(mine)
      if (!next.delete(hit)) next.add(hit)
      choose(block, next)
      return
    }
    if (!grip && hit >= 0) {
      choose(block, new Set([hit]))
      grip = 'move'
    }
    let moved = false
    let live = null
    let step
    if (grip) {
      const chosen = new Set(sel.at)
      const box = boundsOf(chosenOf(strokes, chosen))
      const [cx, cy] = [box.x + box.w / 2, box.y + box.h / 2]
      const edit = (fn) => (live = strokes.map((s, i) => (chosen.has(i) ? fn(s) : s)))
      const height = Number(block.dataset.h) || 400
      step = (ev) => {
        const [x, y] = at(ev)
        if (grip === 'move') {
          // Some of it stays in view, to take hold of again.
          const dx = Math.min(WIDTH - 15 - box.x, Math.max(15 - box.x - box.w, x - x0))
          const dy = Math.min(height - 15 - box.y, Math.max(15 - box.y - box.h, y - y0))
          edit((s) => moveBy(s, dx, dy))
        } else if (grip === 'turn') {
          let turn = Math.atan2(y - cy, x - cx) - Math.atan2(y0 - cy, x0 - cx)
          if (ev.shiftKey) turn = (Math.round(turn / (Math.PI / 12)) * Math.PI) / 12
          const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
          edit((s) => ({
            ...s,
            p: s.p.map((v, i) => {
              const px0 = s.p[i - (i % 2)] - cx
              const py0 = s.p[i - (i % 2) + 1] - cy
              return round(i % 2 ? cy + px0 * sin + py0 * cos : cx + px0 * cos - py0 * sin)
            }),
          }))
          sel.box = box
          sel.turn = turn
        } else {
          // From the opposite side, which stays where it is.
          const ax = grip.includes('w') ? box.x + box.w : box.x
          const ay = grip.includes('n') ? box.y + box.h : box.y
          const scaleOf = (has, to, anchor, length, back) => {
            if (!has || length < 1) return 1
            const k = ((to - anchor) / length) * (back ? -1 : 1)
            return Math.abs(k) < 0.03 ? (k < 0 ? -0.03 : 0.03) : k
          }
          let kx = scaleOf(/[ew]/.test(grip), ax + (x - x0) + (grip.includes('w') ? -box.w : box.w), ax, box.w, grip.includes('w'))
          let ky = scaleOf(/[ns]/.test(grip), ay + (y - y0) + (grip.includes('n') ? -box.h : box.h), ay, box.h, grip.includes('n'))
          if (ev.shiftKey && grip.length === 2) {
            const k = Math.max(Math.abs(kx), Math.abs(ky))
            kx = k * Math.sign(kx)
            ky = k * Math.sign(ky)
          }
          const thick = Math.sqrt(Math.abs(kx * ky))
          edit((s) => ({
            ...s,
            w: round(Math.min(60, Math.max(0.5, s.w * thick))),
            p: s.p.map((v, i) => round(i % 2 ? ay + (v - ay) * ky : ax + (v - ax) * kx)),
          }))
        }
        sel.live = live
        paint(block, live)
      }
    } else {
      const keep = e.shiftKey ? new Set(mine) : new Set()
      if (!keep.size) deselect()
      step = (ev) => {
        const [x, y] = at(ev)
        const band = { x: Math.min(x, x0), y: Math.min(y, y0), w: Math.abs(x - x0), h: Math.abs(y - y0) }
        const inside = (s) => {
          for (let i = 0; i + 1 < s.p.length; i += 2) {
            if (s.p[i] >= band.x && s.p[i] <= band.x + band.w && s.p[i + 1] >= band.y && s.p[i + 1] <= band.y + band.h) return true
          }
          return false
        }
        sel = { block, at: new Set([...keep, ...strokes.keys()].filter((i) => keep.has(i) || inside(strokes[i]))), band }
        paint(block)
      }
    }
    const move = (ev) => {
      if (!moved && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 3) return
      moved = true
      step(ev)
    }
    const end = (ev) => {
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', end)
      canvas.removeEventListener('pointercancel', end)
      if (!sel) return
      const chosen = sel.at
      sel = null
      if (live && ev.type === 'pointerup') save(block, live)
      // A click in the frame, on a stroke: that one only.
      else if (!moved && grip === 'move' && hit >= 0) return choose(block, new Set([hit]))
      choose(block, chosen)
    }
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', end)
    canvas.addEventListener('pointercancel', end)
  }
  document.addEventListener('pointerdown', (e) => {
    if (sel && !sel.block.contains(e.target) && !mixer.contains(e.target) && !e.target.closest('.note-el-layer')) deselect()
  }, true)
  editor.addEventListener('pointermove', (e) => {
    if (pen.tool !== 'select' || e.buttons || !e.target.matches('.note-drawing-canvas')) return
    const block = e.target.closest('.note-drawing')
    const [at, px] = placeIn(e.target)
    const [x, y] = at(e)
    const grip = gripAt(block, x, y, px)
    e.target.style.cursor = CURSORS[grip] || (topStroke(strokesOf(block), x, y, px) >= 0 ? 'pointer' : 'default')
  })
  editor.addEventListener('keydown', (e) => {
    if (!e.target.matches || !e.target.matches('.note-drawing-canvas') || !editable()) return
    const block = e.target.closest('.note-drawing')
    const ctrl = (e.ctrlKey || e.metaKey) && !e.altKey
    const key = e.key.toLowerCase()
    const mine = sel && sel.block === block
    const arrow = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[key]
    if (ctrl && key === 'z' && !e.shiftKey) undo(block)
    else if (ctrl && key === 'a') {
      if (pen.tool !== 'select') setTool('select')
      choose(block, new Set(strokesOf(block).keys()))
    } else if (ctrl && key === 'd' && mine) duplicate(block)
    else if ((key === 'delete' || key === 'backspace') && mine) removeSelected(block)
    else if (key === 'escape' && mine) deselect()
    else if (arrow && mine && !ctrl) change(block, (s) => moveBy(s, arrow[0] * (e.shiftKey ? 20 : 2), arrow[1] * (e.shiftKey ? 20 : 2)))
    else return
    e.preventDefault()
    e.stopPropagation()
  })

  // Where the pointer is in a drawing's own units (anywhere, or kept to the
  // canvas), and how big a pixel of the page is in them.
  function placeIn(canvas, keep = false) {
    const box = canvas.getBoundingClientRect()
    const px = WIDTH / box.width
    const height = Number(canvas.closest('.note-drawing').dataset.h) || 400
    const limit = (v, max) => (keep ? Math.min(max, Math.max(0, v)) : v)
    return [(ev) => [round(limit((ev.clientX - box.left) * px, WIDTH)), round(limit((ev.clientY - box.top) * px, height))], px]
  }

  // Drawing and erasing.
  editor.addEventListener('pointerdown', (e) => {
    const canvas = e.target.closest && e.target.closest('.note-drawing-canvas')
    if (!canvas || !editable() || (e.button !== 0 && e.pointerType === 'mouse')) return
    const block = canvas.closest('.note-drawing')
    e.preventDefault()
    canvas.setPointerCapture(e.pointerId)
    canvas.focus({ preventScroll: true })
    if (pen.tool === 'select') {
      const [at, px] = placeIn(canvas)
      startSelecting(e, block, canvas, at, px)
      return
    }
    const [at] = placeIn(canvas, true)
    const before = strokesOf(block)
    let strokes = before.slice()
    let stroke = null
    const ctx = canvas.getContext('2d')
    if (pen.tool === 'erase') {
      const erase = (ev) => {
        const [x, y] = at(ev)
        const kept = strokes.filter((s) => !near(s, x, y, 6))
        if (kept.length !== strokes.length) {
          strokes = kept
          block.dataset.strokes = JSON.stringify(strokes)
          paint(block)
        }
      }
      erase(e)
      const end = () => {
        canvas.removeEventListener('pointermove', erase)
        canvas.removeEventListener('pointerup', end)
        canvas.removeEventListener('pointercancel', end)
        if (strokes.length !== before.length) {
          block.dataset.strokes = JSON.stringify(before)
          save(block, strokes)
        }
      }
      canvas.addEventListener('pointermove', erase)
      canvas.addEventListener('pointerup', end)
      canvas.addEventListener('pointercancel', end)
      return
    }
    stroke = { c: pen.color, w: pen.size, p: at(e) }
    line(ctx, stroke)
    const move = (ev) => {
      const events = ev.getCoalescedEvents ? ev.getCoalescedEvents() : [ev]
      for (const one of events.length ? events : [ev]) {
        const [x, y] = at(one)
        const p = stroke.p
        if (Math.abs(p[p.length - 2] - x) + Math.abs(p[p.length - 1] - y) < 1.5) continue
        ctx.strokeStyle = stroke.c
        ctx.lineWidth = stroke.w
        ctx.beginPath()
        ctx.moveTo(p[p.length - 2], p[p.length - 1])
        ctx.lineTo(x, y)
        ctx.stroke()
        p.push(x, y)
      }
    }
    const end = () => {
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', end)
      canvas.removeEventListener('pointercancel', end)
      save(block, [...strokes, stroke])
    }
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', end)
    canvas.addEventListener('pointercancel', end)
  })

  // Its height, set with the block's corner (note-elements.js): kept in the
  // drawing's own units. Strokes past the bottom stay, out of view.
  const height = {
    get: (block) => block.querySelector('canvas').getBoundingClientRect().height,
    set(block, px) {
      const canvas = block.querySelector('canvas')
      setHeight(block, (px * WIDTH) / (canvas.clientWidth || WIDTH))
    },
    clear: (block) => setHeight(block, 400),
  }
  function setHeight(block, units) {
    block.dataset.h = String(clamp(units, 80, 4000))
    block.querySelector('canvas').style.aspectRatio = `${WIDTH} / ${block.dataset.h}`
    paint(block)
  }

  function addDrawing() {
    if (!editable() || !api.selectedNode()) return
    api.restoreSelection()
    const shell = api.drawingShell({ h: 400, strokes: '[]' })
    api.replaceCaretBlock(`${shell.outerHTML}<p><br></p>`)
    draw(editor)
    api.afterEdit()
  }
  $('notes-drawing').addEventListener('mousedown', (e) => e.preventDefault())
  $('notes-drawing').addEventListener('click', () => {
    api.rememberSelection()
    addDrawing()
  })

  function draw(root) {
    root.querySelectorAll('.note-sticky').forEach(drawSticky)
    root.querySelectorAll('.note-drawing[data-drawing]').forEach(drawDrawing)
    settle(root)
  }
  window.NoteCanvas = { draw, settle, height, stickyHeight, setStickyWidth }
  draw(editor)
})()
