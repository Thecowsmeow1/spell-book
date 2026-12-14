/*
 * Code reference tools: FTP, HTTP and SMTP reply codes and Microsoft's Windows
 * Event Codes, each a table with a search box, a group filter and headings that
 * sort it. Reference only. The tables' framework, shared by the
 * ftp-codes, http-codes, smtp-codes and windows-event-codes folders (each holds
 * its own table). Loaded after tools-common.js.
 *
 * Column widths: drag the divider at a heading's right edge (or focus it and
 * use ← →); double-click it, or press Home, to reset that table. Saved under
 * spellbook_code_columns_v1 as { "table title": [pixels] }. A table that was
 * never resized fits each column to its contents.
 *
 * Rows are written one per line as "cell | cell | …"; a line starting with #
 * names the group of the rows under it.
 */
;(() => {
  const T = window.SpellBookTools
  if (!T) return
  const { el, labelled, input, tool } = T

  const read = (text) => {
    let group = ''
    const rows = []
    text.split('\n').forEach((line) => {
      const t = line.trim()
      if (!t) return
      if (t.startsWith('#')) group = t.slice(1).trim()
      else rows.push({ group, cells: t.split(' | ') })
    })
    return rows
  }

  // ─── Column widths ──────────────────────────────────────────────────
  const WIDTHS_KEY = 'spellbook_code_columns_v1'
  const MIN_WIDTH = 60
  const resets = []
  function readWidths() {
    try {
      const saved = JSON.parse(localStorage.getItem(WIDTHS_KEY) || '{}')
      return saved && typeof saved === 'object' ? saved : {}
    } catch {
      return {}
    }
  }
  function saveWidths(title, widths) {
    const all = readWidths()
    if (widths) all[title] = widths
    else delete all[title]
    try {
      if (Object.keys(all).length) localStorage.setItem(WIDTHS_KEY, JSON.stringify(all))
      else localStorage.removeItem(WIDTHS_KEY)
    } catch {}
  }

  function resizable(table, title) {
    const headers = [...table.querySelectorAll('th')]
    const group = el('colgroup')
    const cols = headers.map(() => group.appendChild(el('col')))
    table.prepend(group)
    let widths = null // pixels; null while the columns size themselves

    const apply = () => {
      table.classList.toggle('sized', Boolean(widths))
      cols.forEach((col, i) => (col.style.width = widths ? `${widths[i]}px` : ''))
      table.style.width = widths ? `${widths.reduce((a, b) => a + b, 0)}px` : ''
    }
    // The widths on screen, as the start of a resize.
    const measure = () => {
      if (!widths) widths = headers.map((th) => Math.round(th.getBoundingClientRect().width))
    }
    const resize = (i, width) => {
      widths[i] = Math.max(MIN_WIDTH, Math.round(width))
      apply()
    }
    const reset = () => {
      widths = null
      apply()
      saveWidths(title, null)
    }
    resets.push(() => {
      widths = null
      apply()
    })

    headers.forEach((th, i) => {
      const handle = el('span', 'codes-resizer')
      handle.tabIndex = 0
      handle.setAttribute('role', 'separator')
      handle.setAttribute('aria-orientation', 'vertical')
      handle.setAttribute('aria-label', `Width of the ${th.textContent} column`)
      handle.title = 'Drag to resize (double-click to fit the contents again)'
      th.append(handle)
      handle.addEventListener('dblclick', reset)
      handle.addEventListener('keydown', (e) => {
        const step = { ArrowLeft: -20, ArrowRight: 20 }[e.key]
        if (!step && e.key !== 'Home') return
        e.preventDefault()
        if (!step) return reset()
        measure()
        resize(i, widths[i] + step)
        saveWidths(title, widths)
      })
      handle.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return
        e.preventDefault()
        handle.setPointerCapture(e.pointerId)
        handle.classList.add('dragging')
        const from = e.clientX
        let start = null
        const move = (event) => {
          // A click, or the first of a double-click, changes nothing.
          if (start === null && Math.abs(event.clientX - from) < 3) return
          if (start === null) {
            measure()
            start = widths[i]
          }
          resize(i, start + event.clientX - from)
        }
        const end = () => {
          handle.removeEventListener('pointermove', move)
          handle.removeEventListener('pointerup', end)
          handle.removeEventListener('pointercancel', end)
          handle.classList.remove('dragging')
          if (start !== null) saveWidths(title, widths)
        }
        handle.addEventListener('pointermove', move)
        handle.addEventListener('pointerup', end)
        handle.addEventListener('pointercancel', end)
      })
    })

    const saved = readWidths()[title]
    if (Array.isArray(saved) && saved.length === headers.length && saved.every((w) => w >= MIN_WIDTH)) widths = [...saved]
    apply()
  }

  // filterName: what the groups are called; groupColumn: false when a column
  // already shows them; source: { label, url } for a table taken from elsewhere.
  function codeTable({ title, blurb, columns, rows, placeholder, source, filterName = 'Group', groupColumn = true, wide = false, ranks = {} }) {
    const card = tool(title, blurb)
    card.classList.add('tool-codes')
    if (wide) card.classList.add('codes-wide')
    if (source) {
      const line = el('p', 'codes-source', 'Source: ')
      const link = el('a', '', source.label)
      link.href = source.url
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      line.append(link)
      card.append(line)
    }
    const search = input(placeholder)
    search.type = 'search'
    const groups = [...new Set(rows.map((r) => r.group))]
    const select = el('select')
    select.append(new Option('All', ''), ...groups.map((g) => new Option(g, g)))
    const controls = el('div', 'tool-row codes-controls')
    controls.append(labelled('Search', search), labelled(filterName, select))
    const count = el('p', 'codes-count')
    count.setAttribute('role', 'status')

    const table = el('table', 'codes-table')
    const head = el('tr')
    const headings = [...columns, ...(groupColumn ? [filterName] : [])].map((name, i) => {
      const th = el('th')
      th.scope = 'col'
      const button = el('button', 'codes-sort', name)
      button.type = 'button'
      button.title = `Sort by ${name}`
      button.addEventListener('click', () => sortBy(i))
      th.append(button)
      head.append(th)
      return th
    })
    const thead = el('thead')
    thead.append(head)
    const body = el('tbody')
    const lines = rows.map((row) => {
      const tr = el('tr')
      columns.forEach((_, i) => tr.append(el('td', i ? '' : 'codes-code', row.cells[i] || '')))
      if (groupColumn) tr.append(el('td', 'codes-group', row.group))
      body.append(tr)
      return { tr, cells: [...columns.map((_, i) => row.cells[i] || ''), row.group], group: row.group, code: row.cells[0].toLowerCase(), text: [...row.cells, row.group].join(' ').toLowerCase() }
    })
    table.append(thead, body)
    resizable(table, title)
    const scroll = el('div', 'codes-scroll')
    scroll.append(table)
    card.append(controls, count, scroll)

    // A heading sorts its column up, then down, then back to the first order.
    let sorted = { column: -1, step: 0 }
    const compare = (column) => {
      const rank = ranks[column]
      return (a, b) => {
        const x = a.cells[column]
        const y = b.cells[column]
        if (rank) return rank.indexOf(x) - rank.indexOf(y)
        return x.localeCompare(y, undefined, { numeric: true, sensitivity: 'base' })
      }
    }
    function sortBy(column) {
      const step = sorted.column === column ? (sorted.step + 1) % 3 : 1
      sorted = { column, step }
      let order = lines
      if (step) {
        const by = compare(column)
        // Empty, "-" and "N/A" cells stay at the bottom in both directions.
        const blank = (line) => ['', '-', 'N/A'].includes(line.cells[column])
        order = [...lines].sort((a, b) => blank(a) - blank(b) || (step === 1 ? by(a, b) : by(b, a)))
      }
      order.forEach((line) => body.append(line.tr))
      headings.forEach((th, i) => {
        if (i === column && step) th.setAttribute('aria-sort', step === 1 ? 'ascending' : 'descending')
        else th.removeAttribute('aria-sort')
      })
      scroll.scrollTop = 0
    }

    const filter = () => {
      const words = search.value.toLowerCase().split(/\s+/).filter(Boolean)
      // A number looks up codes: the rows whose code starts with it.
      const number = words.length === 1 && /^(\d|0x)[\d.x a-f]*$/.test(words[0]) ? words[0] : ''
      const byCode = number && lines.some((l) => l.code.startsWith(number))
      let shown = 0
      lines.forEach((line) => {
        const match =
          (!select.value || line.group === select.value) &&
          (byCode ? line.code.startsWith(number) : words.every((w) => line.text.includes(w)))
        line.tr.hidden = !match
        if (match) shown += 1
      })
      count.textContent = shown === lines.length ? `${shown} entries` : shown ? `${shown} of ${lines.length} entries` : 'Nothing matches.'
    }
    search.addEventListener('input', filter)
    select.addEventListener('change', filter)
    filter()
  }

  window.SpellBookCodes = { codeTable, read }
})()
