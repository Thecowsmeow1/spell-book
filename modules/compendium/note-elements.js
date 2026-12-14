/*
 * The size and place of a note's elements: commands, scripts, templates,
 * tools, code blocks, info boxes, drawings, images and sticky notes.
 *
 * Each has the same handle in its bottom right corner. Drag it to set the
 * element's width and height, double-click it for the usual size, or use the
 * arrow keys on it (with Shift, in bigger steps). Each kind of element keeps
 * its size its own way: see "Sizes".
 *
 * Clicking the corner, or an empty part of the element (its title bar or
 * border), picks the element, and the toolbar's Align buttons put it on the
 * left, in the middle or on the right. (On the right, its corner is the
 * bottom left one.) Clicking the empty space beside a narrowed element starts
 * text there (note-columns.js).
 *
 * Dragging a selection over elements, or Ctrl+A, outlines them, and the Align
 * buttons move them along with the text.
 *
 * The corners sit in a layer over the note, not in it, so they are never
 * saved.
 *
 * Loaded after notes.js, note-blocks.js, note-tools.js and note-canvas.js.
 * Styles: note-elements.css.
 */
;(() => {
  const api = window.NotesEditor
  const pane = document.getElementById('notes-editor-pane')
  const toolbar = document.getElementById('notes-toolbar')
  if (!api || !api.placeElement || !pane || !toolbar) return
  const editor = api.editor
  const ELEMENTS = '.note-command, pre.note-code, .note-callout, img'
  const MIN = 120
  const MIN_IMAGE = 32
  const STEP = 10
  const CORNER = 16 // its size (note-elements.css)

  const isImage = (el) => el.tagName === 'IMG'
  const editable = () => editor.isContentEditable && !api.isSealed(api.selectedId())
  // (What is inside a card, section or code block is that element's own.)
  const elements = () =>
    [...editor.querySelectorAll(ELEMENTS)].filter((el) => !el.parentElement.closest('.note-command, pre.note-code'))
  const isSticky = (el) => el.matches('.note-sticky')
  // Everything with a corner.
  const sized = () => [...elements(), ...editor.querySelectorAll('.note-sticky')]
  const widthOf = (el) => Number(isImage(el) ? el.getAttribute('width') : el.dataset.elWidth) || 0
  const nameOf = (el) =>
    isImage(el)
      ? 'image'
      : el.matches('pre')
        ? 'code block'
        : isSticky(el)
          ? 'sticky note'
          : el.matches('.note-callout')
          ? 'info box'
          : el.matches('.note-block-section')
            ? 'template'
            : el.matches('.note-tool')
              ? 'tool'
              : el.matches('.note-drawing')
                ? 'drawing'
                : el.dataset.scriptId !== undefined
                  ? 'script'
                  : 'command'

  // The line of text an image is in, which is what gets aligned.
  function lineOf(img) {
    const line = img.closest('p, li, h1, h2, h3, h4, h5, h6, td, th, blockquote, .note-callout, .note-sticky, .note-column, .notes-editor')
    if (!line.matches('.note-callout, .note-sticky, .note-column, .notes-editor, blockquote')) return line
    const range = document.createRange()
    range.selectNode(img)
    range.collapse(true)
    getSelection().removeAllRanges()
    getSelection().addRange(range)
    api.wrapLoose()
    return img.closest('p')
  }
  function alignOf(el) {
    if (!isImage(el)) return (!isSticky(el) && el.dataset.elAlign) || 'left'
    const align = getComputedStyle(el.parentElement).textAlign
    return /^(center|right)$/.test(align) ? align : 'left'
  }
  function setAlign(el, align) {
    if (!isImage(el)) {
      // (Aligning a whole selection, the browser also aligns the text of the
      // boxes in it.)
      el.style.textAlign = ''
      el.querySelectorAll('[style*="text-align"]').forEach((inner) => !inner.closest('.nb-rich') && !el.matches('.note-callout') && (inner.style.textAlign = ''))
      return api.placeElement(el, { ...el.dataset, elAlign: align })
    }
    const line = lineOf(el)
    if (!line) return
    line.style.textAlign = align === 'left' ? '' : align
    if (!line.getAttribute('style')) line.removeAttribute('style')
  }
  // Moves an element for the Align buttons. One as wide as the note has
  // nowhere to go, so it gets narrower first.
  function moveTo(el, align) {
    if (!isImage(el) && align !== 'left' && !widthOf(el)) setWidth(el, Math.round(Math.max(MIN, roomOf(el) * 0.6)))
    setAlign(el, align)
  }
  // 0: as wide as the note (an image: its own size).
  function setWidth(el, width) {
    if (!isImage(el)) api.placeElement(el, { ...el.dataset, elWidth: width })
    else if (width) el.setAttribute('width', String(width))
    else el.removeAttribute('width')
  }
  // How wide the element can be where it is.
  function roomOf(el) {
    const box = isImage(el) ? lineOfRoom(el) : el.parentElement
    const style = getComputedStyle(box)
    return box.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
  }
  const lineOfRoom = (img) => {
    let box = img.parentElement
    while (box !== editor && getComputedStyle(box).display === 'inline') box = box.parentElement
    return box
  }

  // ─── Sizes ──────────────────────────────────────────────────────────
  // A template section, tool, drawing and sticky note have a height of their
  // own (note-blocks.js, note-tools.js, note-canvas.js); the others' is saved
  // as data-el-height (notes.js placeElement), and what doesn't fit scrolls.
  // { get(el), set(el, px, done), clear(el) }; done: the drag has ended.
  const LEAST_HEIGHT = 40
  const boxOf = (el) => (el.matches('pre') && el.querySelector('.note-code-body')) || el
  const ownHeight = {
    get: (el) => boxOf(el).getBoundingClientRect().height,
    set(el, px) {
      // As tall as its contents: no height needs keeping.
      this.clear(el)
      const usual = this.get(el)
      if (Math.abs(px - usual) > 5) api.placeElement(el, { ...el.dataset, elHeight: Math.max(LEAST_HEIGHT, px) })
    },
    clear: (el) => api.placeElement(el, { ...el.dataset, elHeight: 0 }),
  }
  function heights(el) {
    if (isImage(el)) return null
    if (isSticky(el)) return window.NoteCanvas && window.NoteCanvas.stickyHeight
    if (el.matches('.note-drawing')) return window.NoteCanvas && window.NoteCanvas.height
    if (el.matches('.note-tool')) return window.NoteTools && window.NoteTools.height
    if (el.matches('.note-block-section')) return window.NoteBlocks && window.NoteBlocks.height
    return ownHeight
  }
  function fitWidth(el, width) {
    if (isSticky(el)) {
      window.NoteCanvas.setStickyWidth(el, width)
      return
    }
    const room = Math.floor(roomOf(el))
    const least = Math.min(room, isImage(el) ? MIN_IMAGE : MIN)
    const to = Math.round(Math.max(least, Math.min(room, width)))
    // All the way out: as wide as the note, whatever its width.
    setWidth(el, !isImage(el) && to >= room - 3 ? 0 : to)
  }
  function usualSize(el) {
    if (isSticky(el)) window.NoteCanvas.setStickyWidth(el, 0)
    else setWidth(el, 0)
    const height = heights(el)
    if (height) height.clear(el)
    api.markDirty()
    queue()
  }

  // ─── The layer over the note ────────────────────────────────────────
  const layer = document.createElement('div')
  layer.className = 'note-el-layer'
  const frame = document.createElement('div')
  frame.className = 'note-el-frame'
  frame.hidden = true
  const size = document.createElement('span')
  size.className = 'note-el-size'
  size.hidden = true
  layer.append(size)
  layer.append(frame)
  pane.append(layer)

  const ICON =
    '<svg aria-hidden="true" fill="none" height="16" stroke="currentColor" stroke-linecap="round" stroke-width="1.5" viewBox="0 0 16 16" width="16"><path d="M13.5 4.5l-9 9M13.5 9.5l-4 4"/></svg>'
  const corners = new Map() // element → its corner
  let picked = null
  let drag = null

  function cornerFor(el) {
    let corner = corners.get(el)
    if (corner) return corner
    corner = document.createElement('button')
    corner.type = 'button'
    corner.className = 'note-el-corner'
    corner.classList.toggle('on-paper', isSticky(el))
    corner.classList.toggle('on-image', isImage(el))
    corner.innerHTML = ICON
    corner.title = isImage(el)
      ? 'Drag to resize this image (double-click for its own size)'
      : `Drag to resize this ${nameOf(el)} (double-click for the usual size)`
    corner.setAttribute('aria-label', `Resize this ${nameOf(el)}: use the arrow keys`)
    // Keep the note's selection.
    corner.addEventListener('mousedown', (e) => e.preventDefault())
    corner.addEventListener('pointerdown', (e) => startDrag(el, corner, e))
    corner.addEventListener('dblclick', () => usualSize(el))
    corner.addEventListener('keydown', (e) => nudge(el, e))
    corners.set(el, corner)
    layer.append(corner)
    return corner
  }

  // An info box is all text, with no title bar to hold a ×: its × is here,
  // at its top right. (The others have their own.)
  const CROSS = 22
  const crosses = new Map() // info box → its ×
  function crossFor(el) {
    let cross = crosses.get(el)
    if (cross) return cross
    cross = document.createElement('button')
    cross.type = 'button'
    cross.className = 'note-command-remove note-el-cross'
    cross.textContent = '×'
    cross.title = 'Delete this info box and what’s in it (Ctrl+Z brings it back)'
    cross.setAttribute('aria-label', 'Delete this info box')
    cross.addEventListener('mousedown', (e) => e.preventDefault())
    cross.addEventListener('click', () => {
      if (!editable()) return
      if (picked === el) pick(null)
      api.takeOut(el)
    })
    crosses.set(el, cross)
    layer.append(cross)
    return cross
  }

  // The part of the note in view: inside every box it scrolls in.
  function viewBox() {
    const view = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity }
    for (let box = editor; box && pane.contains(box); box = box.parentElement) {
      if (box !== editor && box !== pane && getComputedStyle(box).overflowY === 'visible') continue
      const r = box.getBoundingClientRect()
      view.left = Math.max(view.left, r.left)
      view.top = Math.max(view.top, r.top)
      // (Sticky notes can sit outside the note's column: note-canvas.js.)
      if (box !== editor || getComputedStyle(box).overflowY !== 'visible') view.right = Math.min(view.right, r.right)
      view.bottom = Math.min(view.bottom, r.bottom)
    }
    return view
  }

  let known = [] // the note's elements, read again when the note changes
  let stale = true
  function place() {
    const shown = editor.offsetParent !== null && editable() && !pane.classList.contains('is-empty')
    layer.hidden = !shown
    if (!shown) {
      picked = null
      return
    }
    if (stale) {
      known = sized()
      stale = false
      corners.forEach((corner, el) => {
        if (known.includes(el)) return
        corner.remove()
        corners.delete(el)
        watch.unobserve(el)
      })
      crosses.forEach((cross, el) => {
        if (known.includes(el)) return
        cross.remove()
        crosses.delete(el)
      })
      known.forEach((el) => corners.has(el) || watch.observe(el))
      if (picked && !known.includes(picked)) picked = null
    }
    const own = pane.getBoundingClientRect()
    const view = viewBox()
    const height = Math.max(0, view.bottom - view.top)
    layer.style.left = `${view.left - own.left}px`
    layer.style.top = `${view.top - own.top}px`
    layer.style.width = `${Math.max(0, view.right - view.left)}px`
    layer.style.height = `${height}px`
    const stickies = [...editor.querySelectorAll('.note-sticky')].map((box) => [box, box.getBoundingClientRect()])
    known.forEach((el) => {
      const corner = cornerFor(el)
      const r = el.getBoundingClientRect()
      const box = boxOf(el).getBoundingClientRect()
      // On the right of the note an element grows to the left, so its corner
      // is the other one.
      const onLeft = alignOf(el) === 'right'
      const left = onLeft ? r.left + 1 : r.right - CORNER - 1
      const top = box.bottom - CORNER - 1
      // Under a sticky note (one later in the note is on top).
      const at = stickies.findIndex(([s]) => s === el)
      const under = (x, y, wide) => stickies.some(([s, o], i) => i > at && !s.contains(el) && x + wide > o.left && x < o.right && y + wide > o.top && y < o.bottom)
      if (el.matches('.note-callout')) {
        const cross = crossFor(el)
        const x = r.left + el.clientLeft + el.clientWidth - CROSS - 5 // (left of its scrollbar)
        const y = r.top + 6
        cross.hidden = !r.width || y > view.bottom || y + CROSS < view.top || under(x, y, CROSS)
        cross.style.left = `${x - view.left}px`
        cross.style.top = `${y - view.top}px`
      }
      const covered = under(left, top, CORNER)
      corner.hidden = !r.width || top > view.bottom || top + CORNER < view.top || (covered && !(drag && drag.el === el))
      if (corner.hidden) return
      corner.classList.toggle('on-left', onLeft)
      corner.style.left = `${left - view.left}px`
      corner.style.top = `${top - view.top}px`
    })
    drawSelected(view)
    frame.hidden = !picked
    if (!picked) return
    const r = picked.getBoundingClientRect()
    frame.style.left = `${r.left - view.left}px`
    frame.style.top = `${r.top - view.top}px`
    frame.style.width = `${r.width}px`
    frame.style.height = `${r.height}px`
  }
  let queued = false
  function queue() {
    if (queued) return
    queued = true
    requestAnimationFrame(() => {
      queued = false
      place()
    })
  }
  const watch = new ResizeObserver(queue)
  watch.observe(editor)
  watch.observe(pane)
  new MutationObserver((changes) => {
    if (changes.some((c) => c.type === 'childList')) stale = true
    queue()
  }).observe(editor, {
    childList: true,
    characterData: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['class', 'style', 'width', 'data-x', 'data-y', 'contenteditable'],
  })
  new MutationObserver(queue).observe(pane, { attributes: true, attributeFilter: ['class'] })
  pane.addEventListener('scroll', place, true)
  pane.addEventListener('load', queue, true)
  window.addEventListener('resize', queue)
  document.addEventListener('notes:shown', () => {
    picked = null
    stale = true
    queue()
  })

  // ─── Picking one ────────────────────────────────────────────────────
  function pick(el) {
    picked = el
    place()
    showAlign()
  }
  const JUSTIFY = { justifyLeft: 'left', justifyCenter: 'center', justifyRight: 'right' }
  function showAlign() {
    if (!picked) return
    const align = alignOf(picked)
    Object.entries(JUSTIFY).forEach(([cmd, value]) => {
      const button = toolbar.querySelector(`[data-cmd="${cmd}"]`)
      if (button) button.classList.toggle('active', value === align)
    })
  }
  document.addEventListener('selectionchange', () => picked && showAlign())

  // ─── Selecting them with text ───────────────────────────────────────
  // The browser ends a dragged selection at the edge of an element, so the
  // ones a drag passes over are kept here until the next click or key.
  let swept = []
  let press = null // where a drag in the note began
  // The column a place is in, or the note: a selection keeps to one.
  const homeOf = (node) => api.columnOf(node) || editor
  function selected() {
    if (!editable()) return []
    const sel = getSelection()
    const range = sel.rangeCount && !sel.isCollapsed && editor.contains(sel.anchorNode) ? sel.getRangeAt(0) : null
    // (A selection of the note's own text takes in whole rows of columns.)
    const home = range && homeOf(range.startContainer)
    return elements().filter(
      (el) => swept.includes(el) || (range && (home === editor || home === homeOf(el)) && range.intersectsNode(el) && !el.contains(range.startContainer) && !el.contains(range.endContainer)),
    )
  }
  function textSelected() {
    const sel = getSelection()
    if (!sel.rangeCount || sel.isCollapsed) return false
    const copy = sel.getRangeAt(0).cloneContents()
    copy.querySelectorAll(ELEMENTS).forEach((el) => el.remove())
    return Boolean(copy.textContent.trim())
  }
  const outlines = []
  function drawSelected(view) {
    const list = picked ? [] : selected()
    // Columns in a selection of the note's own text are in it as a whole.
    const sel = getSelection()
    if (!picked && editable() && sel.rangeCount && !sel.isCollapsed && editor.contains(sel.anchorNode) && homeOf(sel.anchorNode) === editor) {
      const range = sel.getRangeAt(0)
      list.push(...[...editor.querySelectorAll('.note-columns')].filter((row) => range.intersectsNode(row)))
    }
    while (outlines.length < list.length) {
      const box = document.createElement('div')
      box.className = 'note-el-outline'
      layer.append(box)
      outlines.push(box)
    }
    outlines.forEach((box, i) => {
      box.hidden = !list[i]
      if (!list[i]) return
      const r = list[i].getBoundingClientRect()
      box.style.left = `${r.left - view.left}px`
      box.style.top = `${r.top - view.top}px`
      box.style.width = `${r.width}px`
      box.style.height = `${r.height}px`
    })
  }
  editor.addEventListener('mousedown', (e) => {
    press = e.button === 0 && !(e.target.closest && e.target.closest(OWN_USE)) ? { x: e.clientX, y: e.clientY, target: e.target } : null
  }, true)
  document.addEventListener(
    'mouseup',
    (e) => {
      const from = press
      press = null
      if (!from || !editable() || Math.abs(e.clientY - from.y) + Math.abs(e.clientX - from.x) < 6) return
      const [top, bottom] = [Math.min(from.y, e.clientY), Math.max(from.y, e.clientY)]
      const over = elements().filter((el) => {
        if (el.contains(from.target) && el.contains(e.target)) return false
        if (homeOf(el) !== homeOf(from.target)) return false
        if (isImage(el)) return false // (text: the browser selects those)
        const r = el.getBoundingClientRect()
        return r.bottom > top + 2 && r.top < bottom - 2
      })
      if (!over.length) return
      swept = over
      place()
    },
    true,
  )
  const forget = () => {
    if (!swept.length) return
    swept = []
    queue()
  }
  document.addEventListener('pointerdown', (e) => toolbar.contains(e.target) || forget(), true)
  document.addEventListener('keydown', (e) => /^(Shift|Control|Alt|Meta)$/.test(e.key) || forget(), true)
  document.addEventListener('notes:shown', forget)
  document.addEventListener('selectionchange', queue)

  // Clicking a part of an element that does nothing else picks it. The empty
  // space beside it is for writing there, or picks it if that's too narrow.
  const OWN_USE =
    'button, a, input, select, textarea, label, iframe, canvas, [role="separator"], .nb-body, .nb-design, .vars-grid, .note-drawing-bar, .note-code-vi-bar'
  function elementAt(e) {
    if (!editable() || e.button !== 0 || !(e.target instanceof Element)) return null
    const el = e.target.closest(ELEMENTS)
    if (el && editor.contains(el)) {
      if (!elements().includes(el)) {
        // Inside a card, a section…: that one, unless it's in a text field.
        const outer = elements().find((o) => o.contains(el))
        return outer && !e.target.closest(OWN_USE) ? outer : null
      }
      // (Clicking the text of an info box types in it.)
      if (el.matches('.note-callout')) return e.target === el ? el : null
      return isImage(el) || !e.target.closest(OWN_USE) ? el : null
    }
    if (e.target !== editor && !e.target.matches('.note-sticky, .note-column')) return null
    return (
      elements().find((o) => {
        if (isImage(o) || o.parentElement !== e.target) return false
        const r = o.getBoundingClientRect()
        return e.clientY >= r.top && e.clientY <= r.bottom && (e.clientX < r.left || e.clientX > r.right)
      }) || null
    )
  }
  editor.addEventListener('mousedown', (e) => {
    // The caret stays where it is instead of going to some other line.
    if (e.target === editor && elementAt(e)) e.preventDefault()
  })
  editor.addEventListener('click', (e) => {
    const el = swept.length ? null : elementAt(e)
    if (!el) return
    // Beside a narrowed element there is room to write (note-columns.js).
    if (e.target === editor && window.NoteColumns && window.NoteColumns.beside(el, e.clientX)) return
    if (getSelection().isCollapsed || e.target === editor) pick(el)
  })
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (picked && !layer.contains(e.target) && !toolbar.contains(e.target)) pick(null)
    },
    true,
  )
  document.addEventListener('keydown', (e) => {
    if (!picked) return
    if (e.key === 'Escape' || editor.contains(e.target)) pick(null)
  })

  // The toolbar's Align buttons: the picked element, or every one in the
  // selection along with its text.
  toolbar.addEventListener(
    'click',
    (e) => {
      const button = e.target.closest('[data-cmd]')
      const align = button && JUSTIFY[button.dataset.cmd]
      if (!align || !editable()) return
      if (picked) {
        e.stopImmediatePropagation()
        moveTo(picked, align)
        api.markDirty()
        place()
        showAlign()
        return
      }
      const inside = selected()
      if (!inside.length) return
      // Nothing but elements selected: they are what is being moved.
      const only = !textSelected()
      if (only) {
        e.stopImmediatePropagation()
        inside.forEach((el) => moveTo(el, align))
        api.markDirty()
        place()
        return
      }
      // (After the text is aligned.)
      setTimeout(() => {
        inside.forEach((el) => el.isConnected && setAlign(el, align))
        api.markDirty()
      })
    },
    true,
  )

  // ─── Dragging the corner ────────────────────────────────────────────
  // Sizes el by how far the corner was dragged from where it began. A side
  // only changes once it has clearly been dragged, so setting the width
  // doesn't fix the height by a pixel or two.
  function resizeBy(from, dx, dy, done) {
    const { el } = from
    const align = alignOf(el)
    const by = align === 'center' ? 2 : align === 'right' ? -1 : 1
    if (isImage(el)) {
      // An image keeps its shape: the corner follows along its diagonal.
      const long = from.width ** 2 + from.height ** 2
      fitWidth(el, from.width * (1 + (dx * by * from.width + dy * from.height) / long))
      return
    }
    if (Math.abs(dx) > 3) from.wide = true
    if (Math.abs(dy) > 5) from.tall = true
    if (from.wide) fitWidth(el, from.width + dx * by)
    const height = from.tall && heights(el)
    if (height) height.set(el, Math.round(from.tallness + dy), done)
  }
  function begin(el) {
    const r = el.getBoundingClientRect()
    const height = heights(el)
    return { el, width: r.width, height: r.height, tallness: height ? height.get(el) : 0 }
  }
  function showSize(el) {
    const r = el.getBoundingClientRect()
    const view = layer.getBoundingClientRect()
    size.hidden = false
    size.textContent = `${Math.round(r.width)} × ${Math.round(r.height)}`
    size.style.left = `${r.left + r.width / 2 - view.left}px`
    size.style.top = `${Math.max(2, r.top - view.top + 4)}px`
  }
  function startDrag(el, corner, e) {
    if (e.button !== 0 || !editable()) return
    e.preventDefault()
    if (!isSticky(el)) pick(el)
    else if (picked) pick(null)
    drag = { ...begin(el), x: e.clientX, y: e.clientY, moved: false }
    corner.setPointerCapture(e.pointerId)
    const move = (ev) => {
      const [dx, dy] = [ev.clientX - drag.x, ev.clientY - drag.y]
      if (!drag.moved && Math.hypot(dx, dy) < 3) return
      if (!drag.moved) {
        drag.moved = true
        document.body.classList.add('note-el-resizing')
        document.body.classList.toggle('note-el-resizing-left', alignOf(el) === 'right')
      }
      resizeBy(drag, dx, dy, false)
      place()
      showSize(el)
    }
    const end = (ev) => {
      corner.removeEventListener('pointermove', move)
      corner.removeEventListener('pointerup', end)
      corner.removeEventListener('pointercancel', end)
      document.body.classList.remove('note-el-resizing', 'note-el-resizing-left')
      size.hidden = true
      if (drag.moved) {
        if (ev.type === 'pointerup') resizeBy(drag, ev.clientX - drag.x, ev.clientY - drag.y, true)
        api.markDirty()
      }
      drag = null
      queue()
    }
    corner.addEventListener('pointermove', move)
    corner.addEventListener('pointerup', end)
    corner.addEventListener('pointercancel', end)
  }
  function nudge(el, e) {
    const arrow = /^Arrow(Left|Right|Up|Down)$/.exec(e.key)
    if (!arrow || !editable()) return
    e.preventDefault()
    e.stopPropagation()
    const step = e.shiftKey ? STEP * 5 : STEP
    const from = begin(el)
    const [dx, dy] = { Left: [-step, 0], Right: [step, 0], Up: [0, -step], Down: [0, step] }[arrow[1]]
    resizeBy(from, dx, dy, true)
    api.markDirty()
    place()
  }

  // For note-columns.js.
  window.NoteElements = { picked: () => picked, pick }
  queue()
})()
