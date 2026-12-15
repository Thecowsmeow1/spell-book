/*
 * Templates and template sections for the Compendium.
 * The code calls them "blocks" (block types, block sections); the UI says
 * "Templates" and "template sections" (for a while they were "Blueprints").
 * Whole-note starters are "Note Presets" (note-templates.js).
 *
 * A template (block type) is a kind of record with fixed fields, such as
 * "System" (hostname, address, OS, networking, recon notes) or "Log Entry"
 * (time, host, kind, action, why, result). Templates are made in the note:
 * a section's fields are set up with its Fields button and saved with "Save
 * as template". They are kept in spellbook_block_types_v1:
 *   [{ id, name, addLabel, layout: 'card' | 'table' | 'form',
 *      fields: [{ id, label, type, options, header, now, carry, sort, inline, wrap }] }]
 * Field types: text (Short text: plain, one paragraph), long (Rich text: a
 * small editor with the note toolbar's formatting, lists, links, terms and
 * command and script cards; saved as HTML in r.h), datetime, choice (from
 * options), number, checkbox.
 * The List type of older notes became Rich text (notes.js converts it). Field options: header (cards: shown
 * in the card's title), now (a new record starts with the current time), carry
 * (a new record starts with the previous record's value), sort (records are
 * shown in this field's order; one field per template) and inline ("Beside":
 * on the same row as the field before it, in the Cards and Form layouts) and
 * wrap (short and long text: wrap between words, anywhere, or not at all).
 *
 * Layouts: Cards (a box per record), Table (a row per record, columns wrap so
 * the table fits the note) and Form (each record as rows of labelled fields,
 * with no lines, like a filled-in form).
 *
 * A template section is placed in a note with Insert Template. It holds the
 * records of one template and has an Add button. Its fields can also be
 * changed right in the note (the Fields button, and the ▾ on Table headings; see
 * "Designing fields in the note"), which makes the section's fields its own:
 * data-block-type is then '' and data-block-from names the template it came
 * from, which can be updated from it. Insert Template can also start a blank
 * section with fields of its own, and deletes saved templates (×). Each record's fields are
 * typed into right there in the note (sealed notes and Sealed Notes show the
 * values as text). Older records may carry their own wrapping per field (r.w),
 * which wins over the field's.
 * The section and its records are saved inside the note's HTML (see "Block
 * sections" in notes.js, which checks that data), so search, seals, backups,
 * export, Duplicate and note presets all carry them. A section keeps a
 * snapshot of its template's fields, used if the template is deleted.
 *
 * Loaded after notes.js (window.NotesEditor). Styles: note-blocks.css.
 */
;(() => {
  const api = window.NotesEditor
  // Insert Template goes first among the Insert buttons, before Insert Variable.
  const varButton = document.getElementById('notes-insert-var')
  if (!api || !api.blockShell || !varButton) return
  const TYPES_KEY = 'spellbook_block_types_v1'
  const FIELD_TYPES = [
    ['text', 'Short text'],
    ['long', 'Rich text'],
    ['datetime', 'Date and time'],
    ['choice', 'Choice'],
    ['number', 'Number'],
    ['checkbox', 'Checkbox'],
    ['function', 'Function'],
  ]
  const LAYOUTS = [
    ['card', 'Cards', 'Cards (a box per record)'],
    ['table', 'Table', 'Table (a row per record)'],
    ['form', 'Form', 'Form (labelled fields, side by side in rows)'],
  ]
  const WRAPS = [
    ['words', 'Wrap between words'],
    ['anywhere', 'Wrap anywhere (long strings)'],
    ['none', 'Don’t wrap'],
  ]
  const layoutName = (layout) => (LAYOUTS.find(([key]) => key === layout) || LAYOUTS[0])[1]
  const wraps = (f) => f.type === 'text' || f.type === 'long'
  const uid = (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
  const parse = (text) => {
    try {
      return JSON.parse(text)
    } catch {
      return null
    }
  }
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
    return b
  }

  // ─── Library ────────────────────────────────────────────────────────
  const field = (id, label, type, extra = {}) => ({ id, label, type, options: [], header: false, now: false, carry: false, sort: false, inline: false, wrap: 'words', formula: '', ...extra })
  const STARTER_TYPES = [
    {
      id: 'bt-system',
      name: 'System',
      addLabel: 'Add System',
      layout: 'card',
      fields: [
        field('hostname', 'Hostname', 'text', { header: true }),
        field('address', 'Address', 'text', { header: true, inline: true }),
        field('os', 'OS information', 'long'),
        field('network', 'Networking information', 'long'),
        field('recon', 'Recon notes', 'long'),
      ],
    },
    {
      id: 'bt-log',
      name: 'Log Entry',
      addLabel: 'Add Entry',
      layout: 'table',
      fields: [
        field('time', 'Time', 'datetime', { now: true, sort: true }),
        field('host', 'Host', 'text', { carry: true, inline: true }),
        field('kind', 'Kind', 'choice', { carry: true, inline: true, options: ['Query', 'Command', 'Script', 'GUI action', 'Hardening'] }),
        field('action', 'Action', 'long'),
        field('why', 'Why', 'long'),
        field('result', 'Result', 'long'),
        field('ttps', 'Related TTPs', 'text'),
      ],
    },
  ]

  const cleanType = (raw) => ({
    id: raw && typeof raw.id === 'string' && raw.id ? raw.id.slice(0, 100) : uid('bt'),
    ...api.cleanBlockSchema(raw),
  })

  // The library; the first time, it starts with the System and Log Entry templates.
  function loadTypes() {
    let stored = null
    try {
      stored = localStorage.getItem(TYPES_KEY)
    } catch {}
    if (stored === null) {
      const starters = STARTER_TYPES.map(cleanType)
      saveTypes(starters)
      return starters
    }
    const list = parse(stored)
    return Array.isArray(list) ? list.filter((t) => t && typeof t === 'object').map(cleanType) : []
  }

  function saveTypes(list) {
    try {
      localStorage.setItem(TYPES_KEY, JSON.stringify(list))
    } catch {}
  }

  const schemaOf = (type) => {
    const { id, ...schema } = type
    return api.cleanBlockSchema(schema)
  }
  const typeById = (id) => loadTypes().find((t) => t.id === id) || null

  // ─── Values ─────────────────────────────────────────────────────────
  const pad = (n) => String(n).padStart(2, '0')
  const nowLocal = () => {
    const d = new Date()
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
  }
  const fieldLabel = (f) => f.label.trim() || 'Untitled field'
  const addLabel = (schema) => schema.addLabel.trim() || `Add ${schema.name}`
  // A record's own wrapping (older notes) wins over the field's.
  const wrapOf = (record, f) => (wraps(f) && ((record.w && record.w[f.id]) || f.wrap)) || 'words'

  // A field's value as plain text (v) or as rich text HTML (h). A field whose
  // type changed keeps its value: plain text shows as rich text and back.
  const htmlOf = (record, f) => (record.h && record.h[f.id]) || (record.v[f.id] ? api.textToFieldHtml(record.v[f.id]) : '')
  // Rich text's plain text and cleaned HTML are remembered (by the HTML), so
  // filtering, sorting and redrawing a long table don't work them out again.
  const cache = (limit) => {
    const map = new Map()
    return (key, make) => {
      if (map.has(key)) return map.get(key)
      const value = make(key)
      if (map.size >= limit) map.delete(map.keys().next().value)
      map.set(key, value)
      return value
    }
  }
  const plainCache = cache(100000)
  const cleanCache = cache(100000)
  const plainOf = (html) => plainCache(html, (h) => api.htmlText(h).trim())
  // A Function field's value is its result, worked out by withResults.
  const resultOf = (record, f) => (record._fx && record._fx[f.id]) || { text: '', error: false }
  const textOf = (record, f) =>
    f.type === 'function' ? resultOf(record, f).text : record.v[f.id] || (record.h && record.h[f.id] ? plainOf(record.h[f.id]) : '')
  const hasValue = (record, f) => (f.type === 'function' ? Boolean(resultOf(record, f).text) : Boolean(record.v[f.id] || (record.h && record.h[f.id])))
  const hasFx = (schema) => schema.fields.some((f) => f.type === 'function')
  // As textOf, but a Rich text field's variables (note-vars.js) as their
  // values, as they show (for Export CSV).
  function valueTextOf(record, f) {
    const html = f.type !== 'function' && !record.v[f.id] && record.h && record.h[f.id]
    if (!html || !html.includes('data-var-id') || !window.NoteVars) return textOf(record, f)
    const box = document.createElement('template')
    box.innerHTML = api.sanitizeField(html)
    window.NoteVars.draw(box.content)
    return box.content.textContent.trim()
  }

  // Works out the Function fields (note-formulas.js): the section is a sheet
  // whose rows are its records in their own order (row 2 first). Results
  // go on the records, out of sight of JSON (never saved).
  function withResults(schema, records) {
    if (!window.NoteFormulas || !hasFx(schema)) return records
    const rows = ordered(records, schema)
    const results = window.NoteFormulas.compute(schema.fields, rows)
    rows.forEach((r, i) => {
      Object.defineProperty(r, '_fx', { value: results[i], configurable: true, writable: true })
      Object.defineProperty(r, '_row', { value: i + 2, configurable: true, writable: true })
    })
    return records
  }
  const rich = (f) => f.type === 'long'

  // When fields or records move or are deleted, formulas go on meaning the
  // same cells, as in Calc (note-formulas.js follow). Changes the records' own
  // formulas and, with `columns`, the Function fields' in schema. before:
  // the ids of the records in their old order, if not worked out from `old`.
  // Returns whether anything changed.
  function followMoves(oldSchema, old, schema, records, { columns = false, before } = {}) {
    if (!window.NoteFormulas || !hasFx(schema)) return false
    const places = (from, to) => {
      const at = new Map(to.map((id, i) => [id, i]))
      const list = from.map((id) => (at.has(id) ? at.get(id) : -1))
      return list.every((n, i) => n === i) ? null : list
    }
    const cols = places(oldSchema.fields.map((f) => f.id), schema.fields.map((f) => f.id))
    const ids = (list, by) => ordered(list, by).map((r) => r.id)
    const rows = places(before || ids(old, oldSchema), ids(records, schema))
    if (!cols && !rows) return false
    let changed = false
    const fx = schema.fields.filter((f) => f.type === 'function')
    const set = (holder, key, filled) => {
      const was = holder[key]
      if (typeof was !== 'string' || (!filled && !was.trim().startsWith('='))) return
      const now = window.NoteFormulas.follow(was, { cols, rows, filled })
      if (now === was) return
      holder[key] = now
      changed = true
    }
    records.forEach((r) => r.v && fx.forEach((f) => set(r.v, f.id, false)))
    if (columns) fx.forEach((f) => set(f, 'formula', true))
    return changed
  }

  // Fields grouped into rows: a "Beside" field joins the row of the one before.
  function rowsOf(fields) {
    const rows = []
    fields.forEach((f) => {
      if (f.inline && rows.length) rows[rows.length - 1].push(f)
      else rows.push([f])
    })
    return rows
  }

  // Two numbers as text. Ones that differ only past their first 15 digits are
  // told apart by note-formulas.js.
  const byNumber = (a, b) =>
    (Number.parseFloat(a) || 0) - (Number.parseFloat(b) || 0) || (a !== b && window.NoteFormulas ? window.NoteFormulas.compareNumbers(a, b) : 0)

  // Records in the order shown: by the sort field if the template has one.
  function ordered(records, schema) {
    const sortField = schema.fields.find((f) => f.sort && f.type !== 'function')
    if (!sortField) return records
    const keys = new Map(records.map((r) => [r, textOf(r, sortField)]))
    const key = (r) => keys.get(r)
    const compare =
      sortField.type === 'number'
        ? (a, b) => byNumber(key(a), key(b))
        : (a, b) => key(a).localeCompare(key(b), undefined, { numeric: true })
    // Records without a value go last; the rest keep their order when equal.
    return [...records].sort((a, b) => (!key(a) - !key(b)) || compare(a, b))
  }

  // Rich text, cleaned again and with its cards and term links drawn.
  function richNode(className, html) {
    const box = el('div', className)
    box.innerHTML = cleanCache(html, (h) => api.sanitizeField(h))
    api.cardsIn(box).forEach(api.drawCard)
    api.termLinksIn(box).forEach(api.drawTermLink)
    // Variables (note-vars.js) show their values.
    if (window.NoteVars) window.NoteVars.draw(box)
    return box
  }

  // A value as it is shown in sealed notes and Sealed Notes: plain values as
  // text (never as HTML), rich text cleaned.
  function valueNode(f, record, inTable) {
    if (f.type === 'function') return fxNode(f, record)
    if (rich(f)) return richNode(`nb-rich-view nb-wrap-${wrapOf(record, f)}`, htmlOf(record, f))
    const value = textOf(record, f)
    if (f.type === 'checkbox') return document.createTextNode(value ? (inTable ? '✓' : 'Yes') : '')
    if (f.type === 'datetime') return el('span', inTable ? '' : 'nb-nowrap', value.replace('T', ' '))
    return el('span', `nb-text nb-wrap-${wrapOf(record, f)}`, value)
  }

  // The longest word, cut to a cap: a table column wrapping between words is
  // kept at least this wide, so short words stay whole.
  const longestWord = (text, cap) =>
    String(text)
      .split(/\s+/)
      .reduce((a, b) => (b.length > a.length ? b : a), '')
      .slice(0, cap)

  // ─── Fields you type in (unlocked notes) ────────────────────────────
  let controlCount = 0

  // A text box grows to fit what is in it, so nothing scrolls inside it.
  function grow(area) {
    if (!area.isConnected || !area.offsetParent) return
    area.style.height = 'auto'
    area.style.height = `${area.scrollHeight + area.offsetHeight - area.clientHeight}px`
  }

  // A Function field's result: worked out, never typed in.
  function fxNode(f, record) {
    const result = resultOf(record, f)
    const own = String((record.v && record.v[f.id]) || '').trim()
    const node = el('span', `nb-fx${result.error ? ' nb-fx-error' : ''}${own ? ' nb-fx-own' : ''}`, result.text)
    node.dataset.fx = f.id
    node.title = own
      ? `This record’s own entry: ${own} (clear its cell to follow the column’s formula again)`
      : f.formula
        ? fxDefault(f, record)
        : 'No formula yet: click the cell to type one, or set the column’s with ▾ → Edit Column'
    return node
  }
  // The column's formula as it reads on this record's row.
  const fxDefault = (f, record) => (window.NoteFormulas && f.formula ? window.NoteFormulas.shift(f.formula, (record._row || 2) - 2) : '')

  function control(f, record) {
    const value = f.type === 'function' ? String((record.v && record.v[f.id]) || '') || fxDefault(f, record) : textOf(record, f)
    let box
    if (rich(f)) {
      // A small editor of its own: the note's toolbar, paste, links and
      // Insert Term work in it (see "Text editor" in notes.js).
      box = richNode(`nb-rich nb-wrap-${wrapOf(record, f)}`, htmlOf(record, f))
      box.contentEditable = 'true'
      api.keepFieldEdges(box)
      box.setAttribute('role', 'textbox')
      box.setAttribute('aria-multiline', 'true')
    } else if (f.type === 'checkbox') {
      box = document.createElement('input')
      box.type = 'checkbox'
      box.checked = Boolean(value)
    } else if (f.type === 'choice') {
      box = document.createElement('select')
      const options = ['', ...f.options]
      // (A value from before the choices were set that isn't one of them.)
      if (value && !options.includes(value)) options.push(value)
      options.forEach((o) => {
        const option = el('option', '', o && !f.options.includes(o) ? `${o} (not a choice)` : o || '—')
        option.value = o
        box.append(option)
      })
      box.value = value
    } else if (f.type === 'datetime' || f.type === 'number') {
      box = document.createElement('input')
      box.type = f.type === 'datetime' ? 'datetime-local' : 'number'
      if (f.type === 'number') box.step = 'any'
      box.value = value
    } else if (f.type === 'function') {
      // As in Calc: while the cell is open it shows its formula (the
      // column's, as it reads on this row, or the record's own) or value;
      // the result shows again once the cell is left.
      box = document.createElement('textarea')
      box.rows = 1
      box.value = value
      box.classList.add('nb-area', 'nb-single', 'nb-wrap-anywhere', 'nb-fx-input')
      box.dataset.fxDefault = fxDefault(f, record)
      box.placeholder = box.dataset.fxDefault || '=B2*C2'
    } else {
      // Short text: one paragraph (Enter does nothing) that wraps and grows.
      box = document.createElement('textarea')
      box.rows = 1
      box.value = value
      box.classList.add('nb-area', 'nb-single', `nb-wrap-${wrapOf(record, f)}`)
      if (wrapOf(record, f) === 'none') box.wrap = 'off'
    }
    box.classList.add('nb-input')
    box.dataset.nb = f.id
    box.id = `nb-c${++controlCount}`
    box.setAttribute('aria-label', fieldLabel(f))
    box.spellcheck = rich(f)
    if (f.type !== 'datetime') return box
    const row = el('span', 'nb-time')
    row.append(box, button('nb-btn nb-now', 'Now', 'Set to the current time'))
    return row
  }

  const controlIn = (node) => (node.matches('[data-nb]') ? node : node.querySelector('[data-nb]'))

  // Rows of labelled fields you type in (Cards and Form layouts).
  function editRows(fields, record) {
    const box = el('div', 'nb-rows')
    rowsOf(fields).forEach((row) => {
      const line = el('div', 'nb-row')
      line.style.setProperty('--nb-cols', String(row.length))
      row.forEach((f) => {
        const cell = el('div', 'nb-field')
        const input = control(f, record)
        if (f.type === 'checkbox') {
          const label = el('label', 'nb-check-field')
          label.append(input, el('span', 'nb-label', fieldLabel(f)))
          cell.append(label)
        } else {
          const label = el('label', 'nb-label', fieldLabel(f))
          label.htmlFor = (controlIn(input) || input).id
          cell.append(label, input)
        }
        line.append(cell)
      })
      box.append(line)
    })
    return box
  }

  function rowActions(movable, first, last) {
    const box = el('span', 'nb-actions')
    if (movable) {
      const up = button('nb-btn nb-up', '↑', 'Move up')
      up.disabled = first
      const down = button('nb-btn nb-down', '↓', 'Move down')
      down.disabled = last
      box.append(up, down)
    }
    box.append(button('nb-btn nb-del', '×', 'Delete this record'))
    return box
  }

  // A card's heading: its Title fields, or "System 2".
  function cardTitle(card, schema, record, index) {
    const parts = schema.fields.filter((f) => f.header).map((f) => textOf(record, f).trim()).filter(Boolean)
    card.querySelector('.nb-card-title').textContent = parts[0] || `${schema.name} ${index + 1}`
    const sub = card.querySelector('.nb-card-sub')
    sub.textContent = parts.slice(1).join(' · ')
    sub.hidden = parts.length < 2
  }

  function editCards(schema, shown, movable) {
    const grid = el('div', 'nb-cards')
    shown.forEach((record, index) => {
      const card = el('div', 'nb-card nb-record')
      card.dataset.id = record.id
      card.dataset.index = String(index)
      const head = el('div', 'nb-card-head')
      head.append(el('strong', 'nb-card-title'), el('code', 'nb-card-sub'), el('span', 'note-command-spacer'), rowActions(movable, index === 0, index === shown.length - 1))
      card.append(head, editRows(schema.fields, record))
      cardTitle(card, schema, record, index)
      grid.append(card)
    })
    return grid
  }

  function editForm(schema, shown, movable) {
    const list = el('div', 'nb-form-list')
    shown.forEach((record, index) => {
      const item = el('div', 'nb-form-record nb-record')
      item.dataset.id = record.id
      const actions = rowActions(movable, index === 0, index === shown.length - 1)
      actions.classList.add('nb-form-actions')
      item.append(actions, editRows(schema.fields, record))
      list.append(item)
    })
    return list
  }

  // An invisible, unbreakable copy of a word, which keeps a table column at
  // least that wide (table cells ignore min-width; this matches the font).
  function sizer(word) {
    const node = el('div', 'nb-sizer', word)
    node.setAttribute('aria-hidden', 'true')
    return node
  }

  // How wide a column must stay for a value: its longest word (up to 14
  // characters, 8 for long text, which often holds long paths or command
  // lines). Values that wrap anywhere, or not at all, set no minimum.
  function minWord(f, record) {
    const value = textOf(record, f)
    if (f.type === 'checkbox' || f.type === 'datetime' || f.type === 'number' || f.type === 'choice') return ''
    if (wrapOf(record, f) !== 'words') return ''
    return longestWord(value, f.type === 'long' ? 8 : 14)
  }

  // What is only on screen, per section: the filter text, a heading's sort
  // (not saved), and the table row being edited.
  const views = new WeakMap()
  const viewOf = (section) => {
    if (!views.has(section)) views.set(section, { query: '', lang: savedLang(), good: '', error: '', help: false, sort: null, live: null, design: false, filters: {} })
    return views.get(section)
  }

  // ─── Searching records ──────────────────────────────────────────────
  // Simple (every word typed is somewhere in the record), or the query
  // languages KQL and Lucene (note-query.js). The last one picked is what
  // sections start with.
  const LANG_KEY = 'spellbook_template_search_v1'
  const LANGS = [
    ['simple', 'Simple'],
    ['kql', 'KQL'],
    ['lucene', 'Lucene'],
  ]
  function savedLang() {
    const lang = localStorage.getItem(LANG_KEY)
    return LANGS.some(([id]) => id === lang) ? lang : 'simple'
  }
  // Clear Settings (js/settings.js).
  document.addEventListener('spellbook:settings-reset', () => {
    localStorage.removeItem(LANG_KEY)
    api.blockSectionsIn(api.editor).forEach((section) => (viewOf(section).lang = 'simple'))
    drawAll()
  })
  // A test for one record, or null for no search. While a query can't be read
  // (it's still being typed, say) the last one that could be stays in use,
  // and view.error says what is wrong.
  function searchOf(view, schema) {
    const query = view.query.trim()
    view.error = ''
    if (!query) {
      view.good = ''
      return null
    }
    if (view.lang === 'simple' || !window.NoteQuery) {
      const terms = query.toLowerCase().split(/\s+/)
      return (record) => {
        const text = schema.fields.map((f) => textOf(record, f)).join(' ').toLowerCase()
        return terms.every((term) => text.includes(term))
      }
    }
    const fields = schema.fields.map((f) => ({ name: fieldLabel(f), type: f.type, value: (record) => textOf(record, f) }))
    try {
      const test = window.NoteQuery.parse(query, view.lang, fields)
      view.good = query
      return test
    } catch (e) {
      view.error = e.message
    }
    try {
      return view.good ? window.NoteQuery.parse(view.good, view.lang, fields) : null
    } catch {
      return null
    }
  }
  // What can be typed, with this section's own field names.
  function searchHelp(view, schema) {
    const nameOf = (f) => {
      const name = fieldLabel(f).trim().replace(/\s+/g, '_')
      return /^[\p{L}\p{N}_-]+$/u.test(name) ? name : `"${fieldLabel(f).trim()}"`
    }
    const textField = schema.fields.find((f) => f.type === 'text' || f.type === 'long' || f.type === 'choice') || schema.fields[0]
    const numberField = schema.fields.find((f) => f.type === 'number')
    const dateField = schema.fields.find((f) => f.type === 'datetime')
    const a = textField ? nameOf(textField) : 'field'
    const n = numberField ? nameOf(numberField) : 'port'
    const rows =
      view.lang === 'kql'
        ? [
            ['web mail', 'either word, in any field'],
            ['"web server"', 'the words in a row'],
            [`${a}: web*`, 'in one field; * is any characters'],
            [`${a}: (web or mail)`, 'either value'],
            [`web and not ${a}: mail`, 'and, or, not, and brackets'],
            [`${n} >= 400`, 'also > < <='],
            ...(dateField ? [[`${nameOf(dateField)} > now-7d`, 'in the last 7 days, or use a date: 2026-12-01']] : []),
            [`${a}: *`, 'has any value'],
            ['10.0.0.0/24', 'an IP address in that range'],
          ]
        : [
            ['web mail', 'either word, in any field'],
            ['"web server"', 'the words in a row ("web server"~3: near each other)'],
            [`${a}:web*`, 'in one field; * is any characters, ? is one'],
            [`${a}:/web[0-9]+/`, 'a regular expression for a whole word or value'],
            ['sever~', 'fuzzy: words spelled like it (~1: one letter off)'],
            ['web AND NOT mail', 'AND, OR, NOT and brackets; also +web -mail'],
            [`${n}:[80 TO 443]`, `a range; also ${n}:>400`],
            ...(dateField ? [[`${nameOf(dateField)}:>now-7d`, 'in the last 7 days, or use a date: 2026-12-01']] : []),
            [`_exists_:${a}`, 'has any value'],
            ['10.0.0.0/24', 'an IP address in that range'],
          ]
    const list = el('dl', 'nb-query-help')
    rows.forEach(([query, what]) => {
      const term = el('dt')
      term.append(el('code', '', query))
      list.append(term, el('dd', '', what))
    })
    return list
  }
  // The box, the choice of language and its ? button.
  function searchBar(view, schema) {
    const box = el('span', 'nb-search')
    const filter = el('input', 'nb-filter')
    filter.type = 'search'
    filter.autocomplete = 'off'
    filter.spellcheck = false
    filter.value = view.query
    filter.setAttribute('aria-label', `Filter the ${schema.name} records`)
    const lang = el('select', 'nb-lang')
    lang.title = 'How to search: Simple finds every word you type; KQL and Lucene are query languages with fields, wildcards and more'
    lang.setAttribute('aria-label', 'Search language')
    LANGS.forEach(([id, name]) => {
      const option = el('option', '', name)
      option.value = id
      lang.append(option)
    })
    lang.value = view.lang
    const help = button('nb-query-toggle', '?', 'What you can type')
    box.append(filter, lang, help)
    return box
  }
  // The parts of it that follow the language and the query.
  function showSearch(section, schema) {
    const view = viewOf(section)
    const filter = section.querySelector('.nb-filter')
    if (!filter) return
    const simple = view.lang === 'simple'
    filter.placeholder = simple ? 'Filter records…' : `${view.lang === 'kql' ? 'KQL' : 'Lucene'} query…`
    filter.classList.toggle('nb-query-bad', Boolean(view.error))
    const help = section.querySelector('.nb-query-toggle')
    help.hidden = simple
    help.setAttribute('aria-expanded', String(view.help && !simple))
    const old = section.querySelector(':scope > .nb-query-help')
    if (old) old.remove()
    const note = section.querySelector(':scope > .nb-query-error')
    note.hidden = !view.error
    note.textContent = view.error
    if (view.help && !simple) note.after(searchHelp(view, schema))
  }

  // Records in the order shown and matching the filter.
  function shownOf(section, schema, records) {
    const view = viewOf(section)
    const sortField = view.sort && schema.fields.find((f) => f.id === view.sort.id)
    if (view.sort && !sortField) view.sort = null
    let list = sortField ? sortedBy(records, sortField, view.sort.dir) : ordered(records, schema)
    // The headings' value filters (▾): a record shows if each filtered
    // column's value is one of the ticked ones.
    const filtered = Object.entries(view.filters).filter(([id]) => schema.fields.some((f) => f.id === id))
    if (filtered.length) {
      list = list.filter((record) => filtered.every(([id, allowed]) => allowed.has(filterKey(record, schema.fields.find((f) => f.id === id)))))
    }
    const matches = searchOf(view, schema)
    const found = matches ? list.filter(matches) : list
    // Half of a query often matches nothing: everything shows meanwhile.
    return view.error && !found.length ? list : found
  }
  // A value as the ▾ filter lists it.
  const filterKey = (record, f) => (f.type === 'datetime' ? textOf(record, f).replace('T', ' ') : textOf(record, f))
  const filtersOn = (view) => Object.keys(view.filters).length > 0
  function sortedBy(records, f, dir) {
    const keys = new Map(records.map((r) => [r, textOf(r, f)]))
    const key = (r) => keys.get(r)
    const numeric = f.type === 'number' || (f.type === 'function' && records.every((r) => !key(r) || /^-?[\d.]+(e[-+]?\d+)?$/i.test(key(r))))
    const compare =
      numeric
        ? (a, b) => byNumber(key(a), key(b))
        : (a, b) => key(a).localeCompare(key(b), undefined, { numeric: true, sensitivity: 'base' })
    // Empty values last either way.
    return [...records].sort((a, b) => (!key(a) - !key(b)) || compare(a, b) * dir)
  }

  // The heading row: click a heading to sort by it (again to reverse; a third
  // time goes back to the template's order).
  function tableHead(section, schema, withActions, bare) {
    const view = viewOf(section)
    const headRow = el('tr')
    // With a Function field the columns show their letters and the rows
    // their numbers, as in a spreadsheet (row 1 is the headings).
    const sheet = hasFx(schema)
    if (sheet) headRow.append(el('th', 'nb-label nb-rownum-col', '1'))
    schema.fields.forEach((f, i) => {
      const sorted = view.sort && view.sort.id === f.id
      const filtered = Boolean(view.filters[f.id])
      const th = el('th', `nb-label nb-col-${f.type} nb-sortable${sorted ? ' nb-sorted' : ''}${filtered ? ' nb-filtered' : ''}`)
      th.dataset.sortField = f.id
      th.title = 'Sort by this column (click again to reverse, a third time for the usual order); ▾ for sorting, filtering and the column’s settings'
      const label = fieldLabel(f) + (sorted ? (view.sort.dir === 1 ? ' ▲' : ' ▼') : '')
      if (sheet) th.append(el('span', 'nb-col-letter', window.NoteFormulas.column(i)))
      if (!bare) th.append(sizer(longestWord(label, 14)))
      th.append(document.createTextNode(label))
      const menuButton = button(`nb-col-menu${filtered ? ' nb-col-menu-on' : ''}`, filtered ? '⧩' : '▾', `Sort or filter by ${fieldLabel(f)}${withActions ? ', or change the column' : ''}`)
      menuButton.dataset.colMenu = f.id
      if (withActions) menuButton.dataset.designField = f.id
      th.append(menuButton)
      if (withActions) {
        const edge = el('span', 'nb-col-resize')
        edge.title = 'Drag to change the column’s width (double-click to fit its contents)'
        th.append(edge)
      }
      headRow.append(th)
    })
    if (withActions) {
      const th = el('th', 'nb-label nb-actions-col')
      th.append(button('nb-col-add', '+', 'Add a column'))
      headRow.append(th)
    }
    const thead = el('thead')
    thead.append(headRow)
    return thead
  }

  // A record's row: values as text, or (the live row) the boxes you type in.
  // bare: the table has set column widths, so no sizers are needed.
  function tableRow(schema, record, index, total, movable, live, bare) {
    const tr = el('tr', live ? 'nb-record nb-live' : 'nb-record nb-view-row')
    tr.dataset.id = record.id
    tr.dataset.index = String(index)
    if (hasFx(schema)) tr.append(el('td', 'nb-rownum', record._row ? String(record._row) : ''))
    schema.fields.forEach((f) => {
      const td = el('td', `nb-col-${f.type}`)
      td.dataset.field = f.id
      if (live) {
        if (!bare) td.append(sizer(minWord(f, record)))
        td.append(control(f, record))
        if (total !== null) {
          const handle = el('span', 'nb-fill-handle')
          handle.title =
            f.type === 'function'
              ? 'Drag down (or up) to fill this formula into other records, its row numbers counting along; double-click to fill to the last record'
              : 'Drag down (or up) to copy this value into other records; double-click to copy it to the last record'
          td.append(handle)
        }
      }
      else if (hasValue(record, f)) {
        if (!bare) {
          const plain = f.type === 'choice' || f.type === 'number' || f.type === 'datetime'
          td.append(sizer(plain ? longestWord(textOf(record, f).replace('T', ' '), 16) : minWord(f, record)))
        }
        td.append(valueNode(f, record, true))
      }
      tr.append(td)
    })
    if (total !== null) {
      const td = el('td', 'nb-actions-col')
      td.append(rowActions(movable, index === 0, index === total - 1))
      tr.append(td)
    }
    if (!live && total !== null) tr.title = 'Click to edit this record'
    return tr
  }

  // Unlocked: every record is drawn as text, and only the one you click (or
  // Tab into, or just added) becomes boxes to type in, so a long log draws fast.
  function editTable(section, schema, shown, movable) {
    const live = viewOf(section).live
    const fixed = isFixed(section, schema, shown)
    const wrap = el('div', 'nb-table-wrap')
    const table = el('table', `nb-table nb-edit-table${fixed ? ' nb-fixed' : ''}`)
    const tbody = el('tbody')
    // (A long table's rows are drawn by drawRows, once it is on the page.)
    if (shown.length > LONG_TABLE) wrap.classList.add('nb-windowed')
    else shown.forEach((record, index) => tbody.append(tableRow(schema, record, index, shown.length, movable, record.id === live, fixed)))
    table.append(tableHead(section, schema, true, fixed), tbody)
    wrap.append(table)
    return wrap
  }

  // ─── Column widths and section height ───────────────────────────────
  // A table sizes its columns to their contents (with sizers) until a
  // column's edge is dragged; then every column has a set width, kept with
  // the section in data-block-view (not in its template). Long tables always
  // have set widths, worked out once from the records, because sizing
  // thousands of rows to their contents is slow. The section's corner
  // sets how tall its records can get before they scroll.
  const LONG_TABLE = 200
  const MIN_COLUMN = 40
  const MAX_COLUMN = 2000
  const savedView = (section) => {
    const view = parse(section.dataset.blockView) || {}
    return { w: view.w || {}, h: view.h || 0 }
  }
  function saveView(section, change) {
    const view = savedView(section)
    change(view)
    const out = { ...(Object.keys(view.w).length ? { w: view.w } : {}), ...(view.h ? { h: view.h } : {}) }
    if (Object.keys(out).length) section.dataset.blockView = JSON.stringify(out)
    else delete section.dataset.blockView
    api.markDirty()
  }
  const hasWidths = (section, schema) => {
    const { w } = savedView(section)
    return schema.fields.some((f) => w[f.id])
  }
  const isFixed = (section, schema, shown) => shown.length > LONG_TABLE || hasWidths(section, schema)

  let pen = null
  function textWidth(text, { small = false } = {}) {
    if (!pen) pen = document.createElement('canvas').getContext('2d')
    const root = getComputedStyle(document.documentElement)
    const rem = parseFloat(root.fontSize) || 16
    pen.font = `${small ? '600 ' : ''}${rem * (small ? 0.72 : 0.875)}px ${root.getPropertyValue('--sans') || 'sans-serif'}`
    return pen.measureText(text).width * (small ? 1.04 : 1)
  }
  // What a column needs, in px: its longest word (min) and its longest value
  // (max). Every plain value is looked at; of rich text, a sample.
  function columnNeeds(f, index, records, sheet) {
    const pad = 22
    const label = fieldLabel(f).toUpperCase()
    // (The heading's padding, with room for its ▾.)
    const beside = 38 + (sheet ? textWidth(window.NoteFormulas.column(index)) + 16 : 0)
    let min = textWidth(longestWord(label, 14), { small: true }) + beside
    let max = textWidth(label, { small: true }) + beside
    const step = rich(f) ? Math.max(1, Math.floor(records.length / 300)) : 1
    let longest = ''
    let word = ''
    for (let i = 0; i < records.length; i += step) {
      const value = textOf(records[i], f)
      if (value.length > longest.length) longest = value
      if (i % 10 === 0 || records.length < 1000) {
        const w = longestWord(value, 40)
        if (w.length > word.length) word = w
      }
    }
    if (f.type === 'choice') longest = [...f.options, longest].reduce((a, b) => (b.length > a.length ? b : a), '')
    const full = textWidth(longest.slice(0, 2000)) * 1.06 + pad + (f.type === 'choice' || f.type === 'number' ? 22 : 0)
    if (f.type === 'checkbox') return { min, max, full: max }
    if (f.type === 'datetime') return { min: Math.max(min, 130), max: Math.max(max, 190), full: Math.max(max, 190) }
    max = Math.max(max, full)
    const wrapping = wraps(f) && f.wrap !== 'none'
    if (!wrapping) return { min: Math.max(min, Math.min(full, 400)), max: Math.min(max, 400), full: max }
    if (f.wrap === 'words') min = Math.max(min, textWidth(word.slice(0, rich(f) ? 8 : 14)) + pad)
    // (Long text in a very narrow column makes rows many lines tall.)
    if (full > 300) min = Math.max(min, 160)
    return { min, max: Math.max(min, Math.min(max, 420)), full: max }
  }
  // Remembered per section, so columns stay put while filtering and sorting.
  function needsOf(section, schema, records) {
    const view = viewOf(section)
    const key = JSON.stringify([records.length, schema.fields.map((f) => [f.id, f.label, f.type, f.wrap, f.formula, f.options])])
    if (!view.needs || view.needs.key !== key) {
      const sheet = hasFx(schema)
      view.needs = { key, list: schema.fields.map((f, i) => columnNeeds(f, i, records, sheet)) }
    }
    return view.needs.list
  }
  // { lead, cols, tail }: the row numbers', fields' and actions' widths.
  function columnWidths(section, schema, records, room) {
    const { w } = savedView(section)
    const needs = needsOf(section, schema, records)
    const lead = hasFx(schema) ? Math.ceil(textWidth(String(records.length + 1)) + 22) : 0
    const tail = section._nbLocked ? 0 : schema.fields.some((f) => f.sort) ? 40 : 80
    const sum = (list) => list.reduce((a, b) => a + b, 0)
    let cols
    if (schema.fields.some((f) => w[f.id])) cols = schema.fields.map((f, i) => w[f.id] || needs[i].max)
    else {
      const space = room - lead - tail
      const min = sum(needs.map((n) => n.min))
      const max = sum(needs.map((n) => n.max))
      if (max <= space) cols = needs.map((n) => n.max + ((space - max) * n.max) / max)
      else {
        const share = Math.max(0, (space - min) / (max - min || 1))
        cols = needs.map((n) => n.min + (n.max - n.min) * share)
      }
    }
    return { lead, cols: cols.map(Math.floor), tail }
  }
  function setColumns(table, { lead, cols, tail }) {
    const all = [...(lead ? [lead] : []), ...cols, ...(tail ? [tail] : [])]
    let group = table.querySelector(':scope > colgroup')
    if (!group || group.children.length !== all.length) {
      if (group) group.remove()
      group = el('colgroup')
      all.forEach(() => group.append(el('col')))
      table.prepend(group)
    }
    all.forEach((width, i) => (group.children[i].style.width = `${width}px`))
    table.style.width = `${all.reduce((a, b) => a + b, 0)}px`
    table._nbColumns = { lead, cols, tail }
  }
  // Sets a table's columns (again, when the note gets wider or narrower).
  // before: the rows of the table this one replaces, whose heights still hold
  // if the columns are as wide.
  function layoutColumns(section, before) {
    const table = section.querySelector('.nb-table.nb-fixed')
    if (!table || !section._nbTable || resizing) return
    const { schema, records } = section._nbTable
    setColumns(table, columnWidths(section, schema, records, table.parentElement.clientWidth || 900))
    const rows = section._nbRows
    if (!rows) return
    guessRows(rows)
    const widths = (t) => JSON.stringify(t._nbColumns || 0)
    if (before && widths(before.tbody.parentElement) === widths(table)) {
      rows.usual = before.usual
      rows.ids.forEach((id, i) => (rows.heights[i] = before.heights[before.at.get(id)] || 0))
      drawRows(rows)
    } else drawRows(rows, { reset: true })
  }

  // The box the records scroll in.
  const scrollerOf = (section) => section.querySelector('.nb-table-wrap') || section.querySelector('.nb-body')
  const DEFAULT_HEIGHT = 36 // rem, for tables of more than 15 records
  function applyHeight(section) {
    const box = scrollerOf(section)
    if (!box || !section._nbTable) return
    const { h } = savedView(section)
    const tall = box.matches('.nb-table-wrap') && section._nbTable.ids.length > 15
    box.classList.toggle('nb-scroll', Boolean(h) || tall)
    box.style.maxHeight = h ? `${h}px` : tall ? `${DEFAULT_HEIGHT}rem` : ''
    if (section._nbRows) drawRows(section._nbRows)
  }
  // The height of the records box, set with the section's corner
  // (note-elements.js).
  const height = {
    get: (section) => (scrollerOf(section) || section).getBoundingClientRect().height,
    // As tall as dragged, up to all of the records; done: kept in the note.
    set(section, px, done) {
      const box = scrollerOf(section)
      if (!box || !section._nbTable || !section._nbTable.ids.length) return
      const all = box.scrollHeight + box.offsetHeight - box.clientHeight
      const to = Math.round(Math.min(4000, all, Math.max(Math.min(100, all), px)))
      box.classList.add('nb-scroll')
      box.style.maxHeight = `${to}px`
      if (section._nbRows) drawRows(section._nbRows)
      if (!done) return
      // Everything showing anyway: no height needs keeping, and new records
      // make the section taller as usual.
      const tall = box.matches('.nb-table-wrap') && section._nbTable.ids.length > 15
      const h = !tall && to >= all ? 0 : Math.max(60, to)
      if (h !== savedView(section).h) saveView(section, (view) => (view.h = h))
      applyHeight(section)
    },
    clear(section) {
      if (savedView(section).h) saveView(section, (view) => (view.h = 0))
      applyHeight(section)
    },
  }

  // ─── Long tables ────────────────────────────────────────────────────
  // A table of more than LONG_TABLE records only has the rows near the part
  // in view on the page (and the row being edited); empty rows as tall as
  // the rest stand in for them, so the scroll bar is right. A row's height
  // is known once it has been drawn; until then it is worked out from how
  // many lines its longest value should take.
  // Anything about all the records uses the records, never the page's rows.
  //   section._nbRows = { section, schema, ids, at: id → index, byId, box,
  //     tbody, heights, extra, usual, drawn: index → row, movable, locked, nodeId }
  function openRows(section, { schema, shown, movable, locked, nodeId }) {
    const box = section.querySelector('.nb-windowed')
    if (!box) return null
    const ids = shown.map((r) => r.id)
    // As tall as the whole table, so the box never gets shorter while rows
    // are swapped: the browser would move the scroll position to fit.
    const full = el('div', 'nb-full')
    box.append(full)
    const rows = {
      full,
      section,
      schema,
      ids,
      at: new Map(ids.map((id, i) => [id, i])),
      byId: new Map(shown.map((r) => [r.id, r])),
      box,
      tbody: box.querySelector('tbody'),
      heights: new Float64Array(ids.length),
      extra: new Float64Array(ids.length),
      usual: 0,
      drawn: new Map(),
      movable,
      locked,
      nodeId,
    }
    box.addEventListener(
      'scroll',
      () => {
        if (section._nbRows !== rows) return
        drawRows(rows, { scrolling: true })
        settleSoon(rows)
      },
      { passive: true },
    )
    // Holding the scroll bar (a press on the box itself, not in a row).
    box.addEventListener('pointerdown', (e) => {
      if (e.target === box) heldRows = rows
    })
    return rows
  }
  // While the table is being scrolled, its scroll position and full height
  // are left alone: changing either under a held scroll bar makes the bar run
  // away. Once scrolling has stopped, and the bar is let go, the heights are
  // put right, with the rows in view staying where they are.
  let heldRows = null
  function settleSoon(rows) {
    clearTimeout(rows.timer)
    rows.timer = setTimeout(() => {
      if (heldRows !== rows && rows.section._nbRows === rows && rows.box.isConnected) drawRows(rows)
    }, 200)
  }
  const letGo = (e) => {
    if (!heldRows || e.buttons) return
    const rows = heldRows
    heldRows = null
    settleSoon(rows)
  }
  ;['pointerup', 'pointercancel', 'pointermove', 'mouseup'].forEach((type) => window.addEventListener(type, letGo, true))
  function makeRow(rows, index) {
    const { schema, ids, locked, movable, section, nodeId } = rows
    const live = !locked && viewOf(section).live === ids[index]
    const tr = tableRow(schema, rows.byId.get(ids[index]), index, locked ? null : ids.length, movable, live, true)
    if (locked) tr.querySelectorAll('.note-command [data-var]').forEach((c) => (c.disabled = true))
    if (nodeId && window.NoteVars) window.NoteVars.draw(tr, nodeId)
    return tr
  }
  function measureRows(rows) {
    let least = Infinity
    rows.drawn.forEach((tr, index) => {
      const height = tr.getBoundingClientRect().height
      if (!height) return
      rows.heights[index] = height
      least = Math.min(least, height - rows.extra[index])
    })
    if (!rows.usual && least < Infinity) rows.usual = Math.max(20, least)
  }
  // How much taller than one line each row should be, by its text and the
  // columns' widths.
  function guessRows(rows) {
    const { cols } = rows.tbody.parentElement._nbColumns
    const letter = textWidth('the average width of letters') / 28
    const line = (parseFloat(getComputedStyle(document.documentElement).fontSize) || 16) * 0.875 * 1.4
    const fits = cols.map((width) => Math.max(1, (width - 18) / (letter * 1.06)))
    const fields = rows.schema.fields.map((f, i) => [f, fits[i]]).filter(([f]) => wraps(f) && f.wrap !== 'none')
    rows.ids.forEach((id, index) => {
      const record = rows.byId.get(id)
      let lines = 1
      fields.forEach(([f, fit]) => {
        const length = (record.v[f.id] || (record.h && record.h[f.id]) || '').length
        if (length > fit) lines = Math.max(lines, Math.ceil(length / fit))
      })
      rows.extra[index] = (lines - 1) * line
    })
  }
  const heightAt = (rows, index) => rows.heights[index] || (rows.usual || 28) + rows.extra[index]
  function spaceOf(rows, from, to) {
    let sum = 0
    for (let i = from; i < to; i++) sum += heightAt(rows, i)
    return sum
  }
  // reset: forget the heights (the columns' widths changed). scrolling: the
  // scroll position and full height stay as they are (see settleSoon).
  // anchor: keep this row ({ id, into }, from topRow) at the top of the view.
  function drawRows(rows, { reset = false, scrolling = false, anchor = null } = {}) {
    if (rows.busy) return
    rows.busy = true
    const { box, tbody, ids, drawn, section } = rows
    const total = ids.length
    if (!reset) measureRows(rows)
    const headCell = tbody.parentElement.tHead.rows[0].cells[0]
    const headHeight = tbody.parentElement.tHead.offsetHeight
    const scroll = box.scrollTop
    const viewHeight = Math.max(100, (box.clientHeight || 576) - headHeight)
    // The first row in view, and how far into it the view starts: from the
    // rows on the page if they reach it, else from the heights.
    const edge = headCell.getBoundingClientRect().bottom
    let first = -1
    let into = 0
    if (rows.range && rows.space) {
      for (let i = rows.range[0]; i < rows.range[1]; i++) {
        const r = drawn.get(i).getBoundingClientRect()
        if (r.height && r.top <= edge + 1 && r.bottom > edge + 1) {
          first = i
          into = edge - r.top
          break
        }
      }
    }
    if (anchor && rows.at.has(anchor.id)) {
      first = rows.at.get(anchor.id)
      into = anchor.into
    }
    // The scroll bar is at an end but the rows there aren't drawn yet: a held
    // bar goes to them; otherwise the heights are put right, which makes room
    // to scroll on.
    const held = heldRows === rows
    const ends = scrolling && rows.range && ((scroll <= 0 && rows.range[0] > 0) || (scroll + box.clientHeight >= box.scrollHeight - 1 && rows.range[1] < total))
    if (ends && !held) scrolling = false
    let jumped = first < 0 || (ends && held)
    const jump = () => {
      const all = spaceOf(rows, 0, total)
      const at = rows.space ? (scroll * all) / rows.space : scroll
      let top = 0
      first = 0
      while (first < total - 1 && top + heightAt(rows, first) <= at) top += heightAt(rows, first++)
      into = Math.max(0, Math.min(at - top, heightAt(rows, first)))
    }
    if (jumped) jump()
    if (reset) {
      rows.heights.fill(0)
      rows.usual = 0
      measureRows(rows)
    }
    const lastFrom = () => {
      let end = first
      for (let y = -into; end < total && y < viewHeight; end++) y += heightAt(rows, end)
      return end
    }
    let last = lastFrom()
    // Rows are drawn a screen ahead each way, and again only when the view
    // gets within a third of that of an edge.
    let ahead = Math.max(12, last - first)
    const near = Math.ceil(ahead / 3)
    const done = !reset && !ends && rows.range && rows.range[0] <= Math.max(0, first - near) && rows.range[1] >= Math.min(total, last + near)
    if (done && scrolling) {
      rows.busy = false
      return
    }
    if (scrolling && held && !jumped) {
      // A held bar shows its share of the table: halfway down, halfway through.
      jumped = true
      jump()
      last = lastFrom()
      ahead = Math.max(12, last - first)
    }
    if (!done) {
      const from = Math.max(0, first - ahead)
      const to = Math.min(total, last + ahead)
      rows.range = [from, to]
      const want = new Set()
      for (let i = from; i < to; i++) want.add(i)
      const live = rows.at.get(viewOf(section).live)
      if (live !== undefined) want.add(live)
      drawn.forEach((tr, index) => {
        if (want.has(index)) return
        tr.remove()
        drawn.delete(index)
      })
      tbody.querySelectorAll(':scope > .nb-gap').forEach((tr) => tr.remove())
      const gap = (a, b, before) => {
        const tr = el('tr', 'nb-gap')
        const td = el('td')
        td.colSpan = 1000
        tr.append(td)
        tr._nbGap = [a, b]
        tbody.insertBefore(tr, before)
      }
      // Rows already there are never moved: that would take the focus from
      // the one being typed in.
      let before = tbody.firstElementChild
      let next = 0
      ;[...want].sort((a, b) => a - b).forEach((index) => {
        if (index > next) gap(next, index, before)
        const known = drawn.get(index)
        if (known) before = known.nextElementSibling
        else {
          const tr = makeRow(rows, index)
          tbody.insertBefore(tr, before)
          drawn.set(index, tr)
        }
        next = index + 1
      })
      if (next < total) gap(next, total, null)
      tbody.querySelectorAll('textarea.nb-area').forEach(grow)
      measureRows(rows)
      markFill()
    }
    const [from, to] = rows.range
    const gaps = [...tbody.querySelectorAll(':scope > .nb-gap')]
    const setGap = (tr, height) => (tr.firstElementChild.style.height = `${Math.max(0, height)}px`)
    if (scrolling && rows.space) {
      // The drawn rows go where they put the first row in view at the top of
      // the view (or, at the end, the last row at the bottom); the gaps
      // either side take up what is left of the full height.
      const height = spaceOf(rows, from, to)
      const atEnd = jumped && scroll + box.clientHeight >= box.scrollHeight - 2
      let above = atEnd ? rows.space - height : scroll - into - spaceOf(rows, from, first)
      above = from === 0 ? 0 : Math.max(0, Math.min(above, rows.space - height))
      const share = (list, space, kept) => {
        // (The row being edited can be in the middle of a gap.)
        const parts = list.reduce((sum, tr) => sum + spaceOf(rows, ...tr._nbGap), 0) || 1
        list.forEach((tr) => setGap(tr, (Math.max(0, space - kept) * spaceOf(rows, ...tr._nbGap)) / parts))
      }
      const live = rows.at.get(viewOf(section).live)
      const liveAbove = live !== undefined && live < from ? heightAt(rows, live) : 0
      const liveBelow = live !== undefined && live >= to ? heightAt(rows, live) : 0
      share(gaps.filter((tr) => tr._nbGap[1] <= from), above, liveAbove)
      share(gaps.filter((tr) => tr._nbGap[0] >= to), rows.space - above - height, liveBelow)
    } else {
      gaps.forEach((tr) => setGap(tr, spaceOf(rows, ...tr._nbGap)))
      rows.space = spaceOf(rows, 0, total)
      rows.full.style.height = `${rows.space + headHeight}px`
      const wanted = spaceOf(rows, 0, first) + Math.min(into, heightAt(rows, first))
      if (Math.abs(box.scrollTop - wanted) > 1) box.scrollTop = wanted
    }
    rows.busy = false
    if (!done) api.repaintMatches()
  }
  // The record at the top of a long table's view, and how far into its row the
  // view starts: for keeping it there while the columns' widths change.
  function topRow(section) {
    const rows = section._nbRows
    if (!rows || !rows.range) return null
    drawRows(rows) // (A scroll may not have been drawn yet.)
    const edge = headBottom(rows.box)
    for (let i = rows.range[0]; i < rows.range[1]; i++) {
      const r = rows.drawn.get(i).getBoundingClientRect()
      if (r.height && r.bottom > edge + 1) return { id: rows.ids[i], into: Math.max(0, edge - r.top) }
    }
    return null
  }
  // Scrolls to a record's row, which draws it. Returns the row.
  function reachRow(rows, id) {
    const index = rows.at.get(id)
    if (index === undefined) return null
    const { box } = rows
    // (The heights have to be right to know where the row is.)
    drawRows(rows)
    const top = spaceOf(rows, 0, index)
    const view = box.clientHeight - rows.tbody.parentElement.tHead.offsetHeight
    if (!rows.drawn.has(index) || top < box.scrollTop || top + heightAt(rows, index) > box.scrollTop + view) {
      box.scrollTop = Math.max(0, top - view / 3)
      drawRows(rows)
    }
    return rows.drawn.get(index) || null
  }

  // Searching a note (notes.js findMatches): the matches in a long table's
  // rows, whether or not they are drawn.
  function findRows(section, regex) {
    const rows = section._nbRows
    if (!rows) return []
    const found = []
    rows.ids.forEach((id) => {
      const record = rows.byId.get(id)
      rows.schema.fields.forEach((f) => {
        regex.lastIndex = 0
        const text = textOf(record, f)
        for (let nth = 0; text && regex.exec(text); nth++) found.push({ section, id, field: f.id, nth, regex })
      })
    })
    return found
  }
  // Where such a match is on the page: { range } or { field } (a box being
  // typed in), or null while its row isn't drawn.
  function placeMatch({ section, id, field: fieldId, nth, regex }) {
    const rows = section._nbRows
    const tr = rows && rows.drawn.get(rows.at.get(id))
    const td = tr && [...tr.children].find((cell) => cell.dataset.field === fieldId)
    if (!td) return null
    const box = td.querySelector('[data-nb]:not(.nb-rich)')
    if (box) return nth ? null : { field: box, range: rangeAround(box) }
    const walker = document.createTreeWalker(td, NodeFilter.SHOW_TEXT)
    const nodes = []
    let text = ''
    while (walker.nextNode()) {
      nodes.push([walker.currentNode, text.length])
      text += walker.currentNode.data
    }
    regex.lastIndex = 0
    let match = regex.exec(text)
    for (let i = 0; match && i < nth; i++) match = regex.exec(text)
    if (!match) return null
    const spot = (offset) => nodes.filter(([, start]) => start <= offset).pop()
    const [a, aAt] = spot(match.index)
    const [b, bAt] = spot(match.index + match[0].length - 1)
    const range = document.createRange()
    range.setStart(a, match.index - aAt)
    range.setEnd(b, match.index + match[0].length - bAt)
    return { range }
  }
  function rangeAround(node) {
    const range = document.createRange()
    range.selectNode(node)
    return range
  }
  const showMatch = ({ section, id }) => section._nbRows && reachRow(section._nbRows, id)

  // Turns a record's row into boxes (or back into text), leaving the rest.
  function setLive(section, recordId) {
    const view = viewOf(section)
    const table = section.querySelector('.nb-edit-table')
    if (!table) {
      view.live = recordId
      return
    }
    const meta = section._nbTable
    const rows = section._nbRows
    // (A long table's rows keep their records up to date themselves.)
    const all = rows ? null : withResults(meta.schema, currentRecords(section))
    const bare = table.matches('.nb-fixed')
    const swap = (id, live) => {
      const tr = rows ? rows.drawn.get(rows.at.get(id)) : [...table.querySelectorAll('tbody > tr.nb-record')].find((row) => row.dataset.id === id)
      const record = rows ? rows.byId.get(id) : id && all.find((r) => r && r.id === id)
      if (!tr || !record) return null
      const row = tableRow(meta.schema, record, Number(tr.dataset.index), meta.ids.length, meta.movable, live, bare)
      tr.replaceWith(row)
      if (rows) rows.drawn.set(rows.at.get(id), row)
      return row
    }
    if (rows && recordId) reachRow(rows, recordId)
    if (view.live && view.live !== recordId) swap(view.live, false)
    view.live = recordId
    const row = recordId ? swap(recordId, true) : null
    if (row) row.querySelectorAll('textarea.nb-area').forEach(grow)
    return row
  }

  // ─── Drawing a section ──────────────────────────────────────────────
  const sealedNow = () => {
    const node = api.selectedNode()
    return Boolean(node && api.isSealed(node.id))
  }

  function readSection(section) {
    commitPending()
    const saved = parse(section.dataset.blockSchema)
    const type = typeById(section.dataset.blockType)
    const schema = type ? schemaOf(type) : api.cleanBlockSchema(saved)
    const records = api.cleanBlockRecords(parse(section.dataset.blockRecords), saved)
    // Keep the snapshot up to date with the live template (and the records'
    // own formulas, if its columns are in other places now).
    if (type) {
      if (saved && followMoves(api.cleanBlockSchema(saved), records, schema, records)) section.dataset.blockRecords = JSON.stringify(records)
      section.dataset.blockSchema = JSON.stringify(schema)
    }
    withResults(schema, records)
    return { type, schema, records }
  }

  // Text boxes are sized once they are on screen, and again when the note
  // gets wider or narrower.
  const widths = new WeakMap()
  const resized = new ResizeObserver((entries) => {
    entries.forEach(({ target, contentRect }) => {
      if (widths.get(target) === contentRect.width) return
      widths.set(target, contentRect.width)
      if (contentRect.width) layoutColumns(target)
      target.querySelectorAll('textarea.nb-area').forEach(grow)
    })
  })

  // nodeId: whose variables show, for a note that isn't the open one.
  function draw(section, { readOnly, nodeId } = {}) {
    const old = scrollerOf(section)
    const scroll = old && section._nbTable ? [old.scrollTop, old.scrollLeft] : null
    const locked = readOnly === undefined ? sealedNow() : readOnly
    const { type, schema, records } = readSection(section)
    const shown = ordered(records, schema)
    section._nbOrder = shown.map((r) => r.id)
    const movable = !schema.fields.some((f) => f.sort)
    section.setAttribute('contenteditable', 'false')
    section.classList.toggle('nb-locked', locked)
    section.dataset.layout = schema.layout

    const view = viewOf(section)
    const head = el('div', 'nb-head')
    head.append(el('span', 'nb-name', schema.name), el('span', 'nb-count', String(records.length)))
    if (!type && section.dataset.blockType) head.append(el('span', 'nb-gone', 'Template deleted: shown with its saved fields'))
    head.append(searchBar(view, schema), el('span', 'note-command-spacer'))
    const problem = el('p', 'nb-query-error')
    problem.setAttribute('role', 'status')
    problem.hidden = true
    if (locked) view.design = false
    if (!locked) {
      const design = button('btn secondary sm nb-design-toggle', 'Fields')
      design.title = view.design ? 'Close the field settings' : 'Change this section’s fields, name and layout'
      design.setAttribute('aria-pressed', String(view.design))
      head.append(design)
      const importButton = button('btn secondary sm nb-import', 'Import CSV…')
      importButton.title = 'Add records from a .csv file whose first line names the fields'
      head.append(importButton)
    }
    const csv = button('btn secondary sm nb-export', 'Export CSV')
    csv.title = 'Save these records as a .csv file (opens in Excel and other spreadsheets)'
    head.append(csv)
    if (!locked) {
      head.append(button('btn sm nb-add', `+ ${addLabel(schema)}`, `${addLabel(schema)} (Ctrl+Enter in a field)`))
      head.append(button('nb-remove-section', '×', 'Remove this template section from the note'))
    }
    section.replaceChildren(head, problem, ...(view.design ? [designBar(section, schema, type)] : []), el('div', 'nb-body'))
    section._nbLocked = locked
    section._nbNode = nodeId
    drawBody(section, { schema, records, movable, scroll })
    resized.observe(section)
  }

  // The records, drawn again on their own when the filter or a sort changes.
  function drawBody(section, known) {
    const { schema, records, movable: templateOrder, scroll } = known || (() => {
      const read = readSection(section)
      return { ...read, movable: !read.schema.fields.some((f) => f.sort) }
    })()
    const locked = section._nbLocked
    const view = viewOf(section)
    const shown = shownOf(section, schema, records)
    showSearch(section, schema)
    // Moving records only makes sense in their own order, all of them shown.
    const movable = templateOrder && !view.sort && !view.query.trim() && !filtersOn(view)
    const count = section.querySelector('.nb-count')
    if (count) count.textContent = view.query.trim() || filtersOn(view) ? `${shown.length} of ${records.length}` : String(records.length)
    const body = el('div', 'nb-body')
    if (!locked && !schema.fields.length) {
      body.append(el('p', 'nb-empty', 'No fields yet. Use Fields to add some.'))
    } else if (!records.length) {
      if (!locked && schema.layout === 'table') body.append(editTable(section, schema, [], movable))
      body.append(el('p', 'nb-empty', locked ? 'No records.' : `Nothing here yet. Use + ${addLabel(schema)}.`))
    } else if (!shown.length) {
      body.append(el('p', 'nb-empty', 'No records match.'))
    } else if (locked) {
      body.append(schema.layout === 'table' ? showTable(section, schema, shown) : schema.layout === 'form' ? showForm(schema, shown) : showCards(schema, shown))
    } else if (schema.layout === 'table') {
      if (view.live && !shown.some((r) => r.id === view.live)) view.live = null
      body.append(editTable(section, schema, shown, movable))
    } else {
      body.append(schema.layout === 'form' ? editForm(schema, shown, movable) : editCards(schema, shown, movable))
    }
    section._nbTable = { schema, records, movable, ids: shown.map((r) => r.id) }
    const before = section._nbRows
    section._nbRows = null
    section.querySelector('.nb-body').replaceWith(body)
    section._nbRows = openRows(section, { schema, shown, movable, locked, nodeId: section._nbNode })
    layoutColumns(section, before)
    applyHeight(section)
    // Still where it was scrolled to after a change (a filter or sort starts
    // at the top).
    const box = scrollerOf(section)
    if (scroll && box) {
      box.scrollTop = scroll[0]
      box.scrollLeft = scroll[1]
      if (section._nbRows) drawRows(section._nbRows)
    }
    if (!locked) body.querySelectorAll('textarea.nb-area').forEach(grow)
  }

  // ─── Read-only layouts (sealed notes, Sealed Notes) ─────────────────
  // Rows of labelled values. keepEmpty: show a row's empty fields too, so the
  // columns line up from one record to the next (Form layout).
  function fieldRows(fields, record, keepEmpty) {
    const box = el('div', 'nb-rows')
    rowsOf(fields).forEach((row) => {
      if (!row.some((f) => hasValue(record, f))) return
      const line = el('div', 'nb-row')
      line.style.setProperty('--nb-cols', String(row.length))
      row.forEach((f) => {
        const value = hasValue(record, f)
        if (!value && !keepEmpty) return
        const cell = el('div', `nb-field${value ? '' : ' nb-field-empty'}`)
        cell.append(el('div', 'nb-label', fieldLabel(f)))
        const box2 = el('div', 'nb-value')
        if (value) box2.append(valueNode(f, record, false))
        cell.append(box2)
        line.append(cell)
      })
      box.append(line)
    })
    return box
  }

  function showCards(schema, shown) {
    const grid = el('div', 'nb-cards')
    const rest = schema.fields.filter((f) => !f.header)
    shown.forEach((record, index) => {
      const card = el('div', 'nb-card nb-record')
      const head = el('div', 'nb-card-head')
      head.append(el('strong', 'nb-card-title'), el('code', 'nb-card-sub'))
      card.append(head)
      cardTitle(card, schema, record, index)
      if (!schema.fields.some((f) => hasValue(record, f))) card.append(el('p', 'nb-empty', 'Empty.'))
      card.append(fieldRows(rest, record, false))
      grid.append(card)
    })
    return grid
  }

  function showForm(schema, shown) {
    const list = el('div', 'nb-form-list')
    shown.forEach((record) => {
      const item = el('div', 'nb-form-record nb-record')
      if (!schema.fields.some((f) => hasValue(record, f))) item.append(el('p', 'nb-empty', 'Empty.'))
      item.append(fieldRows(schema.fields, record, true))
      list.append(item)
    })
    return list
  }

  function showTable(section, schema, shown) {
    const fixed = isFixed(section, schema, shown)
    const wrap = el('div', 'nb-table-wrap')
    const table = el('table', `nb-table${fixed ? ' nb-fixed' : ''}`)
    const tbody = el('tbody')
    if (shown.length > LONG_TABLE) wrap.classList.add('nb-windowed')
    else shown.forEach((record, index) => tbody.append(tableRow(schema, record, index, null, false, false, fixed)))
    table.append(tableHead(section, schema, false, fixed), tbody)
    wrap.append(table)
    return wrap
  }

  function drawAll() {
    api.blockSectionsIn(api.editor).forEach((section) => draw(section))
  }

  // ─── Editing records in the note ────────────────────────────────────
  // Records being typed into are kept in memory: writing every record back
  // into the note on each key is slow in a long log. They are written into
  // the section shortly after, and always before the note is saved
  // (notes.js calls commitPending) or the section is read or redrawn.
  const pending = new Map()
  let pendingTimer = null
  function commitPending() {
    clearTimeout(pendingTimer)
    pendingTimer = null
    pending.forEach((records, section) => {
      section.dataset.blockRecords = JSON.stringify(records)
    })
    pending.clear()
  }
  const currentRecords = (section) => pending.get(section) || parse(section.dataset.blockRecords) || []

  const editable = (section) => section && api.editor.contains(section) && !sealedNow()
  const recordsOf = (section) => {
    commitPending()
    return api.cleanBlockRecords(parse(section.dataset.blockRecords))
  }

  // Saves a section's records into the note and redraws it.
  // before: the ids in the order the records had, if what is saved already has
  // the new one (typing in the field they are ordered by).
  function writeRecords(section, records, before) {
    commitPending()
    const schema = api.cleanBlockSchema(parse(section.dataset.blockSchema))
    if (hasFx(schema)) {
      // (A saved template's own formulas are every section's: they stay.)
      const own = !typeById(section.dataset.blockType)
      const old = before ? records : api.cleanBlockRecords(parse(section.dataset.blockRecords))
      if (followMoves(schema, old, schema, records, { columns: own, before }) && own) section.dataset.blockSchema = JSON.stringify(schema)
    }
    section.dataset.blockRecords = JSON.stringify(records)
    draw(section)
    api.markDirty()
  }

  function focusField(section, recordId, fieldId) {
    if (section._nbRows) reachRow(section._nbRows, recordId)
    const record = [...section.querySelectorAll('.nb-record')].find((r) => r.dataset.id === recordId)
    if (!record) return
    const controls = [...record.querySelectorAll('[data-nb]')]
    const empty = (c) => (c.matches('.nb-rich') ? !c.textContent.trim() : !c.value && c.type !== 'checkbox')
    const target = (fieldId && controls.find((c) => c.dataset.nb === fieldId)) || controls.find(empty) || controls[0]
    if (!target) return
    target.focus()
    target.scrollIntoView({ block: 'nearest' })
  }

  // A new record: "now" fields get the time, "carry" fields the last value.
  function addRecord(section) {
    const { schema, records } = readSection(section)
    if (records.length >= api.BLOCK_MAX_RECORDS) {
      tooMany('', 1, 0)
      return
    }
    const last = ordered(records, schema).slice(-1)[0]
    const v = {}
    const h = {}
    const w = {}
    schema.fields.forEach((f) => {
      if (f.type === 'datetime' && f.now) v[f.id] = nowLocal()
      if (f.carry && last && last.v[f.id]) v[f.id] = last.v[f.id]
      if (f.carry && last && last.h && last.h[f.id]) h[f.id] = last.h[f.id]
      if (f.carry && last && last.w && last.w[f.id]) w[f.id] = last.w[f.id]
    })
    const record = { id: uid('rec'), v, ...(Object.keys(h).length ? { h } : {}), ...(Object.keys(w).length ? { w } : {}) }
    // The new record opens for typing, and the filter would hide it.
    const view = viewOf(section)
    view.live = record.id
    view.query = ''
    const filter = section.querySelector('.nb-filter')
    if (filter) filter.value = ''
    writeRecords(section, [...records, record])
    focusField(section, record.id)
  }

  async function deleteRecord(section, recordId) {
    const record = recordsOf(section).find((r) => r.id === recordId)
    if (!record) return
    // Asks first unless nothing was typed: values in Now and Carry fields
    // are filled in for you.
    const { schema } = readSection(section)
    const typed = [...Object.keys(record.v), ...Object.keys(record.h || {})].some((id) => {
      const f = schema.fields.find((x) => x.id === id)
      return !f || !(f.carry || (f.now && f.type === 'datetime'))
    })
    if (typed) {
      const ok = await api.ask({ title: 'Delete record', message: 'Delete this record? Ctrl+Z will not bring it back.', confirmText: 'Delete', danger: true })
      if (!ok) return
    }
    writeRecords(section, recordsOf(section).filter((r) => r.id !== recordId))
  }

  async function removeSection(section) {
    const { schema, records } = readSection(section)
    if (records.length) {
      const ok = await api.ask({
        title: 'Remove template section',
        message: `Remove this ${schema.name} section and its ${records.length} record${records.length === 1 ? '' : 's'} from the note? Ctrl+Z brings it back.`,
        confirmText: 'Remove',
        danger: true,
      })
      if (!ok) return
    }
    api.takeOut(section)
  }

  function move(section, recordId, delta) {
    const records = recordsOf(section)
    const index = records.findIndex((r) => r.id === recordId)
    const to = index + delta
    if (index < 0 || to < 0 || to >= records.length) return
    ;[records[index], records[to]] = [records[to], records[index]]
    writeRecords(section, records)
  }

  const valueOf = (box) => (box.type === 'checkbox' ? (box.checked ? '1' : '') : box.value.replace(/\s+$/, ''))

  // Typing in a field saves it into the section (no redraw, so the caret
  // stays put).
  function fieldInput(section, box) {
    const recordEl = box.closest('.nb-record')
    // The section's own (already cleaned) records: cleaning them all again on
    // every key would be slow in a long log. The note cleans them on save.
    const records = currentRecords(section)
    const record = recordEl && records.find((r) => r && r.id === recordEl.dataset.id)
    if (!record) return
    const id = box.dataset.nb
    record.v = record.v || {}
    const before = `${record.v[id] || ''}\u0000${(record.h && record.h[id]) || ''}`
    if (box.matches('.nb-rich')) {
      const html = api.fieldHtml(box)
      record.h = record.h || {}
      if (html) record.h[id] = html
      else delete record.h[id]
      delete record.v[id]
    } else {
      let value = valueOf(box)
      // A Function cell that reads as the column's formula follows it.
      if (box.dataset.fxDefault !== undefined && value.trim().replace(/\s+/g, '') === box.dataset.fxDefault.replace(/\s+/g, '')) value = ''
      if (value) record.v[id] = value
      else delete record.v[id]
      if (record.h) delete record.h[id]
    }
    if (`${record.v[id] || ''}\u0000${(record.h && record.h[id]) || ''}` === before) return
    pending.set(section, records)
    clearTimeout(pendingTimer)
    pendingTimer = setTimeout(commitPending, 400)
    api.markDirty()
    if (box.matches('textarea')) grow(box)
    const schema = api.cleanBlockSchema(parse(section.dataset.blockSchema))
    const f = schema.fields.find((x) => x.id === box.dataset.nb)
    if (section._nbRows) section._nbRows.byId.set(record.id, record)
    if (!f) return
    if (recordEl.matches('.nb-card') && f.header) cardTitle(recordEl, schema, record, Number(recordEl.dataset.index))
    const cell = box.closest('td')
    const size = cell && cell.querySelector('.nb-sizer')
    if (size) size.textContent = minWord(f, record)
    if (hasFx(schema)) refreshResults(section, schema, records)
  }

  // After a value changes: every Function field's results again, in place.
  function refreshResults(section, schema, records) {
    withResults(schema, records)
    const byId = new Map(records.map((r) => [r.id, r]))
    if (section._nbRows) section._nbRows.byId = byId
    const fx = schema.fields.filter((f) => f.type === 'function')
    section.querySelectorAll('.nb-record').forEach((row) => {
      const record = byId.get(row.dataset.id)
      if (!record) return
      fx.forEach((f) => {
        const shown = row.querySelectorAll(`[data-fx="${CSS.escape(f.id)}"]`)
        if (shown.length) {
          const fresh = fxNode(f, record)
          shown.forEach((n) => {
            n.textContent = fresh.textContent
            n.className = fresh.className
            n.title = fresh.title
          })
          return
        }
        const cell = row.matches('tr') && row.querySelector(`td[data-field="${CSS.escape(f.id)}"]`)
        if (cell && !cell.querySelector('[data-nb]')) cell.replaceChildren(fxNode(f, record))
      })
      if (row.matches('.nb-card')) cardTitle(row, schema, record, Number(row.dataset.index))
    })
  }

  // The search box, its language and its help, in any section (the Archive's
  // and locked notes' too): only the records are drawn again.
  const searched = (e, selector) => (e.target.matches && e.target.closest(selector) ? e.target.closest('.note-block-section') : null)
  document.addEventListener('input', (e) => {
    const section = searched(e, '.nb-filter')
    if (!section) return
    viewOf(section).query = e.target.value
    drawBody(section)
  })
  document.addEventListener('change', (e) => {
    const section = searched(e, '.nb-lang')
    if (!section) return
    const view = viewOf(section)
    view.lang = e.target.value
    view.good = ''
    try {
      localStorage.setItem(LANG_KEY, view.lang)
    } catch {
      // No room in this browser's storage: it still works in this section.
    }
    drawBody(section)
    section.querySelector('.nb-filter').focus()
  })
  document.addEventListener('click', (e) => {
    const section = searched(e, '.nb-query-toggle')
    if (!section) return
    const view = viewOf(section)
    view.help = !view.help
    showSearch(section, readSection(section).schema)
  })
  api.editor.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !e.target.matches || !e.target.matches('.nb-filter') || !e.target.value) return
    e.preventDefault()
    e.stopPropagation()
    e.target.value = ''
    viewOf(e.target.closest('.note-block-section')).query = ''
    drawBody(e.target.closest('.note-block-section'))
  })

  // Clicking anywhere but the row being edited puts that row back to text.
  api.editor.addEventListener(
    'pointerdown',
    (e) => {
      api.blockSectionsIn(api.editor).forEach((section) => {
        const view = views.get(section)
        if (!view || !view.live) return
        const row = section.querySelector('tr.nb-live')
        if (row && row.contains(e.target)) return
        if (row) setLive(section, null)
        else view.live = null
      })
    },
    true,
  )

  // ─── The fill handle, as in Calc ────────────────────────────────────
  // The square at the corner of a cell being edited. Dragging it over the
  // cells above or below copies the cell's value into those records. In a
  // Function field each gets the cell's formula, its relative row numbers
  // moved by how far that record is (=B3*C3 on row 4 is =B4*C4; $ rows
  // stay put); a plain value is copied as it is. Double-click fills down to
  // the last record shown. A record whose formula would be the column's own
  // simply follows the column.
  // filling: { section, field, from, to } (from, to: places in the table).
  let filling = null
  function fillRange() {
    const { from, to } = filling
    return to >= from ? [from + 1, to + 1] : [to, from]
  }
  // Marks the cells the fill covers (again after a long table draws rows).
  function markFill() {
    if (!filling) return
    const [a, b] = fillRange()
    filling.section.querySelectorAll('tr.nb-record').forEach((tr) => {
      const index = Number(tr.dataset.index)
      const td = tr.querySelector(`td[data-field="${CSS.escape(filling.field)}"]`)
      if (td) td.classList.toggle('nb-fill-target', index >= a && index < b)
    })
  }
  function applyFill(section, fieldId, from, [a, b]) {
    const { ids } = section._nbTable
    const targets = ids.slice(a, b)
    if (!targets.length) return
    const schema = api.cleanBlockSchema(parse(section.dataset.blockSchema))
    const f = schema.fields.find((x) => x.id === fieldId)
    if (!f) return
    // (With results, so each record knows its row number.)
    const records = withResults(schema, recordsOf(section))
    const byId = new Map(records.map((r) => [r.id, r]))
    const source = byId.get(ids[from])
    if (!source) return
    const set = (record, value) => {
      if (value) record.v[fieldId] = value
      else delete record.v[fieldId]
    }
    if (f.type !== 'function') {
      // The same value (and rich text) in each.
      targets.forEach((id) => {
        const record = byId.get(id)
        if (!record) return
        set(record, source.v[fieldId])
        if (source.h && source.h[fieldId]) record.h = { ...(record.h || {}), [fieldId]: source.h[fieldId] }
        else if (record.h) delete record.h[fieldId]
      })
    } else {
      if (!window.NoteFormulas) return
      const text = (source.v[fieldId] || fxDefault(f, source)).trim()
      const squash = (s) => String(s || '').replace(/\s+/g, '')
      targets.forEach((id) => {
        const record = byId.get(id)
        if (!record) return
        const value = text.startsWith('=') ? window.NoteFormulas.shift(text, record._row - source._row) : text
        set(record, value && f.formula && squash(value) === squash(fxDefault(f, record)) ? '' : value)
      })
    }
    writeRecords(section, records)
  }
  api.editor.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest && e.target.closest('.nb-fill-handle')
    const section = handle && handle.closest('.note-block-section')
    if (!editable(section) || e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    const from = Number(handle.closest('tr.nb-live').dataset.index)
    filling = { section, field: handle.closest('td').dataset.field, from, to: from, y: null }
    handle.setPointerCapture(e.pointerId)
    section.classList.add('nb-filling')
  })
  // Where the headings end. (Their cells stay in view; the row doesn't.)
  const headBottom = (box) => box.querySelector('thead th').getBoundingClientRect().bottom
  // The row at a height on the page: the nearest one drawn and in view.
  function fillTo(y) {
    const box = scrollerOf(filling.section)
    const view = box.getBoundingClientRect()
    const at = Math.max(Math.max(view.top, headBottom(box)) + 1, Math.min(y, view.bottom - 2))
    let nearest = null
    box.querySelectorAll('tr.nb-record').forEach((tr) => {
      const r = tr.getBoundingClientRect()
      const away = at < r.top ? r.top - at : at >= r.bottom ? at - r.bottom + 1 : 0
      if (!nearest || away < nearest.away) nearest = { tr, away }
    })
    if (nearest) filling.to = Number(nearest.tr.dataset.index)
    markFill()
  }
  api.editor.addEventListener('pointermove', (e) => {
    if (!filling || !e.target.closest || !e.target.closest('.nb-fill-handle')) return
    const started = filling.y !== null
    filling.y = e.clientY
    fillTo(e.clientY)
    if (!started) requestAnimationFrame(fillScroll)
  })
  // Holding the pointer past the top or bottom scrolls the table, faster the
  // further past it is.
  function fillScroll() {
    if (!filling) return
    const box = scrollerOf(filling.section)
    const view = box.getBoundingClientRect()
    const top = headBottom(box)
    const past = filling.y > view.bottom - 12 ? filling.y - view.bottom + 12 : filling.y < top + 4 ? filling.y - top - 4 : 0
    if (past && box.scrollHeight > box.clientHeight) {
      const was = box.scrollTop
      box.scrollTop += Math.sign(past) * Math.min(60, 3 + Math.abs(past) / 3)
      if (box.scrollTop !== was) {
        if (filling.section._nbRows) drawRows(filling.section._nbRows)
        fillTo(filling.y)
      }
    }
    requestAnimationFrame(fillScroll)
  }
  const endFill = (apply) => {
    if (!filling) return
    const { section, field, from } = filling
    const range = fillRange()
    section.querySelectorAll('.nb-fill-target').forEach((td) => td.classList.remove('nb-fill-target'))
    section.classList.remove('nb-filling')
    filling = null
    if (apply) applyFill(section, field, from, range)
  }
  api.editor.addEventListener('pointerup', () => endFill(true))
  api.editor.addEventListener('pointercancel', () => endFill(false))
  api.editor.addEventListener('dblclick', (e) => {
    const handle = e.target.closest && e.target.closest('.nb-fill-handle')
    const section = handle && handle.closest('.note-block-section')
    if (!editable(section)) return
    e.preventDefault()
    const from = Number(handle.closest('tr.nb-live').dataset.index)
    applyFill(section, handle.closest('td').dataset.field, from, [from + 1, Infinity])
  })

  // ─── Dragging a column's edge ───────────────────────────────────────
  // All of the table's columns keep the widths they have, and the dragged one
  // follows the pointer, so nothing else moves. Double-click fits the column
  // to its longest value.
  let resizing = null // { section, table, id, x, start, widths, moved }
  function widthsNow(table) {
    const of = (cell) => (cell ? cell.getBoundingClientRect().width : 0)
    const head = table.tHead.rows[0]
    return {
      lead: of(head.querySelector('.nb-rownum-col')),
      cols: [...head.querySelectorAll('th[data-sort-field]')].map(of),
      tail: of(head.querySelector('.nb-actions-col')),
    }
  }
  function keepWidths(section, schema, cols) {
    saveView(section, (view) => {
      view.w = Object.fromEntries(schema.fields.map((f, i) => [f.id, Math.round(Math.min(MAX_COLUMN, Math.max(MIN_COLUMN, cols[i])))]))
    })
  }
  api.editor.addEventListener('pointerdown', (e) => {
    const edge = e.target.closest && e.target.closest('.nb-col-resize')
    const section = edge && edge.closest('.note-block-section')
    if (!editable(section) || e.button !== 0) return
    e.preventDefault()
    const table = edge.closest('table')
    const widths = widthsNow(table)
    const index = section._nbTable.schema.fields.findIndex((f) => f.id === edge.closest('th').dataset.sortField)
    if (index < 0) return
    resizing = { section, table, index, x: e.clientX, start: widths.cols[index], widths, moved: false, anchor: topRow(section) }
    edge.setPointerCapture(e.pointerId)
  })
  api.editor.addEventListener('pointermove', (e) => {
    if (!resizing) return
    const by = e.clientX - resizing.x
    if (!resizing.moved && Math.abs(by) < 3) return
    const { section, table, index, start, widths } = resizing
    if (!resizing.moved) {
      resizing.moved = true
      section.classList.add('nb-widening')
      table.classList.add('nb-fixed')
    }
    widths.cols[index] = Math.min(MAX_COLUMN, Math.max(MIN_COLUMN, start + by))
    setColumns(table, widths)
    if (section._nbRows) drawRows(section._nbRows, { anchor: resizing.anchor })
  })
  // Draws a section whose columns' widths changed, with the same record at the
  // top of the view.
  function redrawAt(section, anchor) {
    draw(section)
    if (anchor && section._nbRows) drawRows(section._nbRows, { anchor })
  }
  const endResize = (keep) => {
    if (!resizing) return
    const { section, widths, moved, anchor } = resizing
    resizing = null
    if (!moved) return
    section.classList.remove('nb-widening')
    if (keep) keepWidths(section, section._nbTable.schema, widths.cols)
    redrawAt(section, anchor)
  }
  api.editor.addEventListener('pointerup', () => endResize(true))
  api.editor.addEventListener('pointercancel', () => endResize(false))
  // (A click on the edge is not a click on the heading, which sorts.)
  api.editor.addEventListener(
    'click',
    (e) => {
      if (!e.target.closest || !e.target.closest('.nb-col-resize')) return
      e.preventDefault()
      e.stopPropagation()
    },
    true,
  )
  api.editor.addEventListener('dblclick', (e) => {
    const edge = e.target.closest && e.target.closest('.nb-col-resize')
    const section = edge && edge.closest('.note-block-section')
    if (!editable(section)) return
    e.preventDefault()
    fitColumn(section, edge.closest('th').dataset.sortField)
  })
  function fitColumn(section, id) {
    const { schema, records } = readSection(section)
    const index = schema.fields.findIndex((f) => f.id === id)
    const table = section.querySelector('.nb-edit-table')
    if (index < 0 || !table) return
    const anchor = topRow(section)
    const { cols } = widthsNow(table)
    cols[index] = Math.ceil(Math.min(800, needsOf(section, schema, records)[index].full))
    keepWidths(section, schema, cols)
    redrawAt(section, anchor)
  }

  // Tab past the last box of the row being edited opens the next record
  // (Shift+Tab before the first, the one above).
  api.editor.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || e.ctrlKey || e.altKey || e.metaKey) return
    const box = e.target.closest && e.target.closest('tr.nb-live [data-nb]')
    if (!box) return
    const row = box.closest('tr.nb-live')
    const section = row.closest('.note-block-section')
    const boxes = [...row.querySelectorAll('[data-nb], .nb-now')]
    const edge = e.shiftKey ? boxes[0] : boxes[boxes.length - 1]
    if (!edge || !(edge === e.target || edge.contains(e.target))) return
    const { ids } = section._nbTable
    const next = ids[ids.indexOf(row.dataset.id) + (e.shiftKey ? -1 : 1)]
    if (!next) return
    e.preventDefault()
    const opened = setLive(section, next)
    const targets = opened ? [...opened.querySelectorAll('[data-nb]')] : []
    const target = e.shiftKey ? targets[targets.length - 1] : targets[0]
    if (target) target.focus()
  })

  api.editor.addEventListener('input', (e) => {
    const box = e.target.closest && e.target.closest('[data-nb]')
    const section = box && box.closest('.note-block-section')
    if (editable(section)) fieldInput(section, box)
  })
  // A new value in the sort field can move its record.
  api.editor.addEventListener('change', (e) => {
    const box = e.target.closest && e.target.closest('[data-nb]')
    const section = box && box.closest('.note-block-section')
    if (!editable(section)) return
    const { schema } = readSection(section)
    const sortField = schema.fields.find((f) => f.sort)
    if (!sortField || sortField.id !== box.dataset.nb) return
    const recordId = box.closest('.nb-record').dataset.id
    const before = section._nbTable.ids.join()
    const records = recordsOf(section)
    const ids = ordered(records, schema).map((r) => r.id)
    if (ids.join() === before && ids.join() === section._nbOrder.join()) return
    const hadFocus = document.activeElement === box
    writeRecords(section, records, section._nbOrder)
    if (hadFocus) focusField(section, recordId, box.dataset.nb)
  })
  api.editor.addEventListener('keydown', (e) => {
    const box = e.target.closest && e.target.closest('[data-nb]')
    const section = box && box.closest('.note-block-section')
    if (!editable(section) || e.key !== 'Enter') return
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      addRecord(section)
    } else if (box.matches('.nb-single')) {
      e.preventDefault()
    }
  })
  api.editor.addEventListener('click', (e) => {
    const section = e.target.closest('.note-block-section')
    if (!editable(section)) return
    if (e.target.closest('.nb-col-menu')) return
    if (designClick(section, e)) return
    const record = e.target.closest('.nb-record')
    const id = record && record.dataset.id
    const heading = e.target.closest('th[data-sort-field]')
    if (heading) {
      sortBy(section, heading.dataset.sortField)
      return
    }
    if (e.target.closest('.nb-export')) {
      exportCsv(section)
      return
    }
    if (e.target.closest('.nb-import')) {
      chooseCsv(section)
      return
    }
    // A record shown as text: open it for typing, in the cell clicked.
    // (The section is itself a .note-command, so only cards inside the row count.)
    const inner = e.target.closest('button, a, input, select, textarea, .note-command')
    if (record && record.matches('.nb-view-row') && !(inner && record.contains(inner))) {
      const cell = e.target.closest('td[data-field]')
      const row = setLive(section, id)
      if (row) {
        const target = (cell && row.querySelector(`[data-nb="${CSS.escape(cell.dataset.field)}"]`)) || row.querySelector('[data-nb]')
        if (target) {
          target.focus()
          // The caret goes after what is already there.
          if (target.matches('textarea')) target.setSelectionRange(target.value.length, target.value.length)
          else if (target.matches('.nb-rich')) {
            const range = document.createRange()
            range.selectNodeContents(target)
            range.collapse(false)
            const selection = getSelection()
            selection.removeAllRanges()
            selection.addRange(range)
          }
        }
      }
      return
    }
    if (e.target.closest('.nb-add')) addRecord(section)
    else if (e.target.closest('.nb-remove-section')) removeSection(section)
    else if (e.target.closest('.nb-del')) deleteRecord(section, id)
    else if (e.target.closest('.nb-up')) move(section, id, -1)
    else if (e.target.closest('.nb-down')) move(section, id, 1)
    else if (e.target.closest('label.nb-label')) {
      const target = document.getElementById(e.target.closest('label.nb-label').htmlFor)
      if (target && target.matches('.nb-rich')) target.focus()
    } else if (e.target.closest('.nb-now')) {
      const box = e.target.closest('.nb-time').querySelector('[data-nb]')
      box.value = nowLocal()
      box.dispatchEvent(new Event('input', { bubbles: true }))
      box.dispatchEvent(new Event('change', { bubbles: true }))
    }
  })
  // Sealed notes and Sealed Notes can still sort, filter and export.
  document.addEventListener('click', (e) => {
    const section = e.target.closest && e.target.closest('.note-block-section.nb-locked')
    if (!section || e.target.closest('.nb-col-menu')) return
    const heading = e.target.closest('th[data-sort-field]')
    if (heading) sortBy(section, heading.dataset.sortField)
    else if (e.target.closest('.nb-export')) exportCsv(section)
  })

  function sortBy(section, fieldId) {
    const view = viewOf(section)
    if (!view.sort || view.sort.id !== fieldId) view.sort = { id: fieldId, dir: 1 }
    else if (view.sort.dir === 1) view.sort = { id: fieldId, dir: -1 }
    else view.sort = null
    drawBody(section)
  }

  // ─── The headings' ▾: sort and filter, as in a spreadsheet ──────────
  // ▾ on a Table heading opens a menu outside the note (never saved): Sort
  // A to Z / Z to A, a list of the column's values to tick (with a search
  // box and Select All), Clear Filter and, in a note you can change, Edit
  // Column (the field's settings). Filters, like a heading's sort, last
  // until the note is opened again; the count shows "n of m" meanwhile.
  const colMenu = el('div', 'nb-col-pop')
  colMenu.hidden = true
  colMenu.setAttribute('role', 'dialog')
  document.body.append(colMenu)
  let colAt = null // { section, id, anchor }

  function closeColMenu() {
    colMenu.hidden = true
    colAt = null
  }
  function openColMenu(section, id, anchor) {
    closeFieldMenu()
    if (colAt && colAt.section === section && colAt.id === id) return closeColMenu()
    colAt = { section, id }
    drawColMenu()
    const search = colMenu.querySelector('.nb-cp-search')
    if (search) search.focus()
  }
  function drawColMenu(keepQuery = '') {
    if (!colAt || !colAt.section.isConnected) return closeColMenu()
    const { section, id } = colAt
    const { schema, records } = readSection(section)
    const f = schema.fields.find((x) => x.id === id)
    if (!f) return closeColMenu()
    const view = viewOf(section)
    const counts = new Map()
    records.forEach((r) => {
      const key = filterKey(r, f)
      counts.set(key, (counts.get(key) || 0) + 1)
    })
    const keys = [...counts.keys()].sort((a, b) => (!a - !b) || a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))
    const allowed = view.filters[id] || null
    const labelOf = (key) => (f.type === 'checkbox' ? (key ? 'Ticked' : 'Not ticked') : key || '(Blanks)')

    const sortA = button('nb-cp-item', f.type === 'number' || f.type === 'function' ? 'Sort Smallest to Largest' : 'Sort A to Z')
    sortA.addEventListener('click', () => setSort(1))
    const sortZ = button('nb-cp-item', f.type === 'number' || f.type === 'function' ? 'Sort Largest to Smallest' : 'Sort Z to A')
    sortZ.addEventListener('click', () => setSort(-1))
    const setSort = (dir) => {
      view.sort = { id, dir }
      drawBody(section)
      closeColMenu()
    }
    const search = el('input', 'nb-cp-search')
    search.type = 'search'
    search.placeholder = 'Search values…'
    search.value = keepQuery
    const list = el('div', 'nb-cp-list')
    const all = document.createElement('input')
    all.type = 'checkbox'
    const allLabel = el('label', 'nb-cp-value nb-cp-all')
    allLabel.append(all, ' (Select All)')
    const boxes = []
    keys.forEach((key) => {
      const box = document.createElement('input')
      box.type = 'checkbox'
      box.checked = !allowed || allowed.has(key)
      box.dataset.key = key
      const line = el('label', 'nb-cp-value')
      line.append(box, ` ${labelOf(key)}`, el('span', 'nb-cp-count', String(counts.get(key))))
      line.dataset.text = labelOf(key).toLowerCase()
      boxes.push(box)
      list.append(line)
    })
    const syncAll = () => {
      const shown = boxes.filter((b) => !b.parentElement.hidden)
      all.checked = shown.length > 0 && shown.every((b) => b.checked)
      all.indeterminate = !all.checked && shown.some((b) => b.checked)
    }
    const applyFilter = () => {
      const ticked = boxes.filter((b) => b.checked).map((b) => b.dataset.key)
      if (ticked.length === keys.length) delete view.filters[id]
      else view.filters[id] = new Set(ticked)
      drawBody(section)
      section.querySelectorAll('th[data-sort-field]').forEach((th) => {
        const on = Boolean(view.filters[th.dataset.sortField])
        th.classList.toggle('nb-filtered', on)
        const b = th.querySelector('.nb-col-menu')
        if (b) {
          b.classList.toggle('nb-col-menu-on', on)
          b.textContent = on ? '⧩' : '▾'
        }
      })
      clear.disabled = !view.filters[id]
    }
    const filterList = () => {
      const q = search.value.trim().toLowerCase()
      list.querySelectorAll('.nb-cp-value:not(.nb-cp-all)').forEach((line) => (line.hidden = Boolean(q) && !line.dataset.text.includes(q)))
      syncAll()
    }
    search.addEventListener('input', filterList)
    // Enter in the search: only the values it matches.
    search.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return
      e.preventDefault()
      boxes.forEach((b) => (b.checked = !b.parentElement.hidden))
      syncAll()
      applyFilter()
    })
    all.addEventListener('change', () => {
      boxes.forEach((b) => {
        if (!b.parentElement.hidden) b.checked = all.checked
      })
      syncAll()
      applyFilter()
    })
    list.addEventListener('change', (e) => {
      if (e.target === all) return
      syncAll()
      applyFilter()
    })
    const clear = button('nb-cp-item', 'Clear Filter')
    clear.disabled = !allowed
    clear.addEventListener('click', () => {
      delete view.filters[id]
      draw(section)
      closeColMenu()
    })
    const parts = [el('div', 'nb-cp-title', fieldLabel(f)), sortA, sortZ, el('hr'), clear, search, allLabel, list]
    if (editable(section)) {
      const edit = button('nb-cp-item', 'Edit Column…')
      edit.addEventListener('click', () => {
        closeColMenu()
        openFieldMenu(section, id, 'head')
      })
      const fit = button('nb-cp-item', 'Fit Column Width')
      fit.addEventListener('click', () => {
        closeColMenu()
        fitColumn(section, id)
      })
      parts.push(el('hr'), edit, fit)
      if (hasWidths(section, schema)) {
        const reset = button('nb-cp-item', 'Reset All Widths')
        reset.title = 'Let the table size its columns to their contents again'
        reset.addEventListener('click', () => {
          closeColMenu()
          const anchor = topRow(section)
          saveView(section, (view) => (view.w = {}))
          redrawAt(section, anchor)
        })
        parts.push(reset)
      }
    }
    colMenu.replaceChildren(...parts)
    list.prepend(allLabel)
    filterList()
    colMenu.hidden = false
    placeColMenu()
  }
  function placeColMenu() {
    if (!colAt) return
    const anchor = colAt.section.querySelector(`.nb-col-menu[data-col-menu="${CSS.escape(colAt.id)}"]`)
    if (!anchor) return closeColMenu()
    const rect = (anchor.closest('th') || anchor).getBoundingClientRect()
    const width = colMenu.offsetWidth
    const height = colMenu.offsetHeight
    let top = rect.bottom + 4
    if (top + height > innerHeight - 8 && rect.top - height - 4 > 8) top = rect.top - height - 4
    colMenu.style.left = `${Math.max(8, Math.min(rect.right - width, innerWidth - width - 8))}px`
    colMenu.style.top = `${Math.max(8, top)}px`
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('.nb-col-menu[data-col-menu]')
    const section = b && b.closest('.note-block-section')
    if (!section) return
    e.preventDefault()
    openColMenu(section, b.dataset.colMenu, b)
  })
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (colMenu.hidden || colMenu.contains(e.target) || (e.target.closest && e.target.closest('.nb-col-menu'))) return
      closeColMenu()
    },
    true,
  )
  colMenu.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return
    e.preventDefault()
    e.stopPropagation()
    closeColMenu()
  })
  addEventListener('scroll', (e) => colMenu.hidden || colMenu.contains(e.target) || placeColMenu(), true)
  addEventListener('resize', () => colMenu.hidden || placeColMenu())
  document.addEventListener('notes:shown', closeColMenu)

  // ─── Designing fields in the note ───────────────────────────────────
  // The Fields button opens a bar above a section's records: its name, add-button
  // text, layout and order, and its fields as chips (click one for its menu;
  // + Field adds one). Table headings have the same menu (▾) and a + for a new
  // column. The menu (outside the note, so it is never saved) changes a
  // field's name, type, choices, wrapping and options, moves it, or deletes it.
  //
  // Changes apply to this section first. A section that followed a template
  // becomes its own copy (data-block-type '' and data-block-from the
  // template's id); the bar then offers Save (the changes go into that
  // template, so every section of it gets them) or Save As… (a new template
  // with them). Done without either keeps them in this section only. Ctrl+Z
  // does not undo field changes.

  const BLANKS = {
    table: () => ({ name: 'Table', addLabel: 'Add Row', layout: 'table', fields: [field(uid('f'), 'Name', 'text'), field(uid('f'), 'Value', 'text'), field(uid('f'), 'Notes', 'long')] }),
    card: () => ({ name: 'Cards', addLabel: 'Add Card', layout: 'card', fields: [field(uid('f'), 'Name', 'text', { header: true }), field(uid('f'), 'Notes', 'long')] }),
    form: () => ({
      name: 'Form',
      addLabel: 'Add Entry',
      layout: 'form',
      fields: [field(uid('f'), 'Name', 'text'), field(uid('f'), 'Date', 'datetime', { inline: true, now: true }), field(uid('f'), 'Notes', 'long')],
    }),
  }
  const typeName = (t) => (FIELD_TYPES.find(([key]) => key === t) || FIELD_TYPES[0])[1]
  const copyOf = (value) => JSON.parse(JSON.stringify(value))

  // Saves a section's new fields (and records, when values changed with them).
  function writeSchema(section, schema, records) {
    commitPending()
    schema = api.cleanBlockSchema(schema)
    const was = api.cleanBlockSchema(parse(section.dataset.blockSchema))
    const old = recordsOf(section)
    const now = records || recordsOf(section)
    if (followMoves(was, old, schema, now, { columns: true })) records = now
    if (section.dataset.blockType) {
      section.dataset.blockFrom = section.dataset.blockType
      section.dataset.blockType = ''
    }
    section.dataset.blockSchema = JSON.stringify(schema)
    if (records) section.dataset.blockRecords = JSON.stringify(records)
    draw(section)
    api.markDirty()
    if (menuAt && menuAt.section === section) placeFieldMenu()
  }

  function designBar(section, schema, type) {
    const bar = el('div', 'nb-design')
    const labeled = (text, control) => {
      const label = el('label', 'nb-design-label')
      label.append(el('span', '', text), control)
      return label
    }
    const textBox = (key, value, placeholder) => {
      const box = el('input', 'nb-design-input')
      box.type = 'text'
      box.value = value
      box.placeholder = placeholder
      box.spellcheck = false
      box.autocomplete = 'off'
      box.dataset.design = key
      return box
    }
    const choose = (key, pairs, value) => {
      const box = el('select', 'nb-design-select')
      box.dataset.design = key
      pairs.forEach(([v, text]) => {
        const option = el('option', '', text)
        option.value = v
        box.append(option)
      })
      box.value = value
      return box
    }
    const top = el('div', 'nb-design-row')
    top.append(
      labeled('Name', textBox('name', schema.name, 'Name')),
      labeled('Add button', textBox('addLabel', schema.addLabel, `Add ${schema.name}`)),
      labeled('Layout', choose('layout', LAYOUTS.map(([key, name]) => [key, name]), schema.layout)),
      labeled('Order', choose('sort', [['', 'As added'], ...schema.fields.map((f) => [f.id, `By ${fieldLabel(f)}`])], (schema.fields.find((f) => f.sort) || { id: '' }).id)),
    )
    const fields = el('div', 'nb-design-fields')
    fields.append(el('span', 'nb-design-caption', schema.layout === 'table' ? 'Columns' : 'Fields'))
    schema.fields.forEach((f) => {
      const chip = button('nb-chip', '', `Change the ${fieldLabel(f)} field`)
      chip.dataset.designField = f.id
      chip.append(el('span', 'nb-chip-name', fieldLabel(f)), el('span', 'nb-chip-type', typeName(f.type)))
      fields.append(chip)
    })
    fields.append(button('btn secondary sm nb-design-add-field', schema.layout === 'table' ? '+ Column' : '+ Field'))
    const foot = el('div', 'nb-design-foot')
    const from = !type && section.dataset.blockFrom ? typeById(section.dataset.blockFrom) : null
    const note = el('span', 'nb-design-note')
    if (type) note.textContent = `Fields from the “${type.name}” template. After a change, Save puts it into the template (every section of it), or Save As… makes a new template.`
    else if (from) note.textContent = `Changed here, from the “${from.name}” template. Save puts the changes into the template and every section of it; Save As… makes a new template with them. Done keeps them in this section only.`
    else note.textContent = 'This section’s fields are its own. Save them as a template to use them again.'
    foot.append(note)
    if (from) foot.append(button('btn secondary sm nb-design-update', 'Save', `Save these fields and this layout into the “${from.name}” template, for every section of it`))
    if (!type) foot.append(button('btn secondary sm nb-design-save', from ? 'Save As…' : 'Save as template…', from ? 'Save these fields and this layout as a new template' : ''))
    foot.append(button('btn sm nb-design-done', 'Done'))
    bar.append(top, fields, foot)
    return bar
  }

  // Clicks on the design controls; true when handled.
  function designClick(section, e) {
    const t = e.target
    const view = viewOf(section)
    if (t.closest('.nb-design-toggle') || t.closest('.nb-design-done')) {
      flushLabel()
      view.design = !view.design && !t.closest('.nb-design-done')
      closeFieldMenu()
      draw(section)
      return true
    }
    const anchor = t.closest('[data-design-field]')
    if (anchor) {
      const id = anchor.dataset.designField
      if (menuAt && menuAt.section === section && menuAt.id === id) {
        flushLabel()
        closeFieldMenu()
      } else openFieldMenu(section, id, anchor.matches('.nb-col-menu') ? 'head' : 'chip')
      return true
    }
    if (t.closest('.nb-col-add')) addField(section, 'head')
    else if (t.closest('.nb-design-add-field')) addField(section, 'chip')
    else if (t.closest('.nb-design-update')) updateTemplate(section)
    else if (t.closest('.nb-design-save')) saveAsTemplate(section)
    else if (!t.closest('.nb-design')) return false
    return true
  }

  // The bar's boxes save when they change (Enter, or leaving the box).
  // (Focus goes back to the box after Enter or a pick from a list, not after
  // clicking somewhere else.)
  api.editor.addEventListener('change', (e) => {
    const box = e.target.closest && e.target.closest('[data-design]')
    if (box) applyDesign(box, box.matches('select'))
  })
  api.editor.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !e.target.matches || !e.target.matches('input[data-design]')) return
    e.preventDefault()
    applyDesign(e.target, true)
  })
  function applyDesign(box, refocus) {
    const section = box && box.closest('.note-block-section')
    if (!editable(section)) return
    const { schema } = readSection(section)
    const next = copyOf(schema)
    const value = box.value
    const key = box.dataset.design
    if (key === 'name') next.name = value.trim() || 'Template'
    else if (key === 'addLabel') next.addLabel = value
    else if (key === 'layout') next.layout = value
    else if (key === 'sort') next.fields.forEach((f) => (f.sort = f.id === value))
    if (JSON.stringify(next) === JSON.stringify(schema)) return
    writeSchema(section, next)
    const again = refocus && section.querySelector(`[data-design="${key}"]`)
    if (again) again.focus()
  }

  function addField(section, from) {
    flushLabel()
    const { schema } = readSection(section)
    const next = copyOf(schema)
    const f = field(uid('f'), `${schema.layout === 'table' ? 'Column' : 'Field'} ${next.fields.length + 1}`, 'text')
    next.fields.push(f)
    writeSchema(section, next)
    openFieldMenu(section, f.id, from, { selectLabel: true })
  }

  // ─── The field menu ───
  const menu = el('div', 'nb-field-menu')
  menu.hidden = true
  menu.setAttribute('role', 'dialog')
  menu.setAttribute('aria-label', 'Field settings')
  document.body.append(menu)
  let menuAt = null
  let labelTimer = 0

  function currentField() {
    if (!menuAt || !menuAt.section.isConnected || !editable(menuAt.section)) return null
    const { schema, records } = readSection(menuAt.section)
    const index = schema.fields.findIndex((f) => f.id === menuAt.id)
    return index < 0 ? null : { schema, records, index, f: schema.fields[index] }
  }

  function openFieldMenu(section, id, from = 'chip', { selectLabel = false } = {}) {
    flushLabel()
    menuAt = { section, id, from }
    drawFieldMenu()
    const label = !menu.hidden && menu.querySelector('.nb-fm-label')
    if (!label) return
    label.focus()
    if (selectLabel) label.select()
  }

  function closeFieldMenu() {
    menu.hidden = true
    menuAt = null
    document.querySelectorAll('.nb-design-open').forEach((n) => n.classList.remove('nb-design-open'))
  }

  // Changes the open field (fn gets copies of the field and the schema).
  function changeField(fn, { redrawMenu = true } = {}) {
    const at = currentField()
    if (!at) return closeFieldMenu()
    const next = copyOf(at.schema)
    fn(next.fields[at.index], next)
    if (JSON.stringify(next) === JSON.stringify(at.schema)) return
    writeSchema(menuAt.section, next)
    if (redrawMenu) drawFieldMenu()
  }

  // The name is saved a moment after typing stops (it redraws the section).
  function flushLabel() {
    if (!labelTimer) return
    clearTimeout(labelTimer)
    labelTimer = 0
    const box = menu.querySelector('.nb-fm-label')
    if (box) changeField((g) => (g.label = box.value), { redrawMenu: false })
  }

  function drawFieldMenu() {
    const at = currentField()
    if (!at) return closeFieldMenu()
    const { schema, index, f } = at
    const layout = schema.layout
    const row = (text, control) => {
      const line = el('label', 'nb-fm-row')
      line.append(el('span', '', text), control)
      return line
    }
    const choose = (pairs, value) => {
      const box = document.createElement('select')
      pairs.forEach(([v, text]) => {
        const option = el('option', '', text)
        option.value = v
        box.append(option)
      })
      box.value = value
      return box
    }
    const parts = [el('div', 'nb-fm-title', layout === 'table' ? 'Column' : 'Field')]
    const label = el('input', 'nb-fm-label')
    label.type = 'text'
    label.value = f.label
    label.placeholder = 'Untitled field'
    label.spellcheck = false
    label.autocomplete = 'off'
    label.addEventListener('input', () => {
      clearTimeout(labelTimer)
      labelTimer = setTimeout(flushLabel, 300)
    })
    label.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return
      e.preventDefault()
      flushLabel()
      closeFieldMenu()
    })
    parts.push(row('Name', label))
    const kind = choose(FIELD_TYPES, f.type)
    kind.addEventListener('change', () => changeType(kind.value))
    parts.push(row('Type', kind))
    if (f.type === 'choice') {
      const choices = el('input')
      choices.type = 'text'
      choices.value = f.options.join(', ')
      choices.placeholder = 'Low, Medium, High'
      choices.addEventListener('change', () => setChoices(splitChoices(choices.value)))
      parts.push(row('Choices', choices))
    }
    if (f.type === 'function') {
      const formula = el('input', 'nb-fm-formula')
      formula.type = 'text'
      formula.value = f.formula
      formula.placeholder = '=B2*C2'
      formula.spellcheck = false
      formula.autocomplete = 'off'
      const problem = el('div', 'nb-fm-problem')
      const showProblem = () => {
        problem.textContent = window.NoteFormulas ? window.NoteFormulas.check(formula.value) : ''
        problem.hidden = !problem.textContent
      }
      showProblem()
      formula.addEventListener('input', showProblem)
      const apply = () => changeField((g) => (g.formula = formula.value.trim()), { redrawMenu: false })
      formula.addEventListener('change', apply)
      formula.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return
        e.preventDefault()
        apply()
      })
      parts.push(row('Formula', formula), problem)
      const letters = schema.fields.map((x, i) => `${window.NoteFormulas ? window.NoteFormulas.column(i) : i + 1} ${fieldLabel(x)}`).join(' · ')
      parts.push(
        el(
          'div',
          'nb-fm-hint',
          `As in Calc, written for the first record (row 2) and filled down: B2 is the next record’s B3; $B$2 stays put. B:B is the whole column. A record’s cell can have its own formula or value: click it and type. Columns: ${letters}.`,
        ),
      )
    }
    if (wraps(f)) {
      const wrap = choose(WRAPS, f.wrap)
      wrap.addEventListener('change', () => changeField((g) => (g.wrap = wrap.value)))
      parts.push(row('Wrapping', wrap))
    }
    const flags = el('div', 'nb-fm-flags')
    const flag = (key, text, title, on, set) => {
      if (!on) return
      const wrap = el('label')
      wrap.title = title
      const box = document.createElement('input')
      box.type = 'checkbox'
      box.checked = Boolean(f[key])
      box.addEventListener('change', () => changeField(set ? (g, s) => set(g, s, box.checked) : (g) => (g[key] = box.checked)))
      wrap.append(box, ` ${text}`)
      flags.append(wrap)
    }
    flag('header', 'Title', 'Show this field in the card’s title', layout === 'card')
    flag('inline', 'Beside', 'On the same row as the field before it', layout !== 'table' && index > 0)
    flag('carry', 'Carry', 'A new record starts with the previous record’s value', f.type !== 'function')
    flag('now', 'Now', 'A new record starts with the current date and time', f.type === 'datetime')
    flag('sort', 'Order by this', 'Show the records in this field’s order (one field per section)', f.type !== 'function', (g, s, on) => s.fields.forEach((x) => (x.sort = on && x.id === g.id)))
    parts.push(flags)
    const tools = el('div', 'nb-fm-tools')
    const across = layout === 'table'
    const back = button('btn secondary sm', across ? '← Move' : '↑ Move', 'Move before the field before it')
    back.disabled = index === 0
    back.addEventListener('click', () => changeField((g, s) => ([s.fields[index - 1], s.fields[index]] = [s.fields[index], s.fields[index - 1]])))
    const forward = button('btn secondary sm', across ? 'Move →' : 'Move ↓', 'Move after the field after it')
    forward.disabled = index === schema.fields.length - 1
    forward.addEventListener('click', () => changeField((g, s) => ([s.fields[index + 1], s.fields[index]] = [s.fields[index], s.fields[index + 1]])))
    const remove = button('btn secondary sm danger', 'Delete')
    remove.addEventListener('click', deleteField)
    const done = button('btn sm', 'Done')
    done.addEventListener('click', () => {
      flushLabel()
      closeFieldMenu()
    })
    tools.append(back, forward, remove, el('span', 'note-command-spacer'), done)
    parts.push(tools)
    menu.replaceChildren(...parts)
    placeFieldMenu()
  }

  // Under its ▾ or chip; above it when there is no room below.
  function placeFieldMenu() {
    if (!menuAt) return
    const { section, id, from } = menuAt
    if (!section.isConnected) return closeFieldMenu()
    document.querySelectorAll('.nb-design-open').forEach((n) => n.classList.remove('nb-design-open'))
    const anchors = [...section.querySelectorAll(`[data-design-field="${CSS.escape(id)}"]`)]
    anchors.forEach((a) => a.classList.add('nb-design-open'))
    const anchor = anchors.find((a) => a.matches(from === 'head' ? '.nb-col-menu' : '.nb-chip')) || anchors[0] || section.querySelector('.nb-head')
    const rect = (anchor.closest('th') || anchor).getBoundingClientRect()
    menu.hidden = false
    const width = menu.offsetWidth
    const height = menu.offsetHeight
    let top = rect.bottom + 4
    if (top + height > innerHeight - 8 && rect.top - height - 4 > 8) top = rect.top - height - 4
    menu.style.left = `${Math.max(8, Math.min(rect.left, innerWidth - width - 8))}px`
    menu.style.top = `${Math.max(8, top)}px`
  }

  document.addEventListener(
    'pointerdown',
    (e) => {
      if (menu.hidden) return
      const t = e.target
      if (menu.contains(t) || (t.closest && t.closest('[data-design-field], #notes-ask'))) return
      flushLabel()
      closeFieldMenu()
    },
    true,
  )
  menu.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return
    e.preventDefault()
    e.stopPropagation()
    const back = menuAt && menuAt.section.querySelector(`[data-design-field="${CSS.escape(menuAt.id)}"]`)
    flushLabel()
    closeFieldMenu()
    if (back) back.focus()
  })
  addEventListener('scroll', () => menu.hidden || placeFieldMenu(), true)
  addEventListener('resize', () => menu.hidden || placeFieldMenu())

  // A new type for a field's values: what doesn't fit is counted (and asked
  // about) before it is removed.
  const YES = /^(1|true|yes|y|x|✓)$/i
  const NO = /^(0|false|no|n)$/i
  const splitChoices = (text) => [...new Set(text.split(',').map((o) => o.trim()).filter(Boolean))].slice(0, 100)
  // The choice a value stands for (matched ignoring case), or '' for none.
  const choiceFor = (options, text) => options.find((o) => o.toLowerCase() === text.trim().toLowerCase()) || ''

  // A field's values as another type. For Choice, only values that match one
  // of the choices are kept; values never become choices themselves.
  function convertValues(records, f, to, choices = []) {
    const out = copyOf(records)
    let dropped = 0
    let unformatted = 0
    out.forEach((r, index) => {
      // (A Function field's results are on the original records.)
      const from = f.type === 'function' ? records[index] : r
      if (!hasValue(from, f)) return
      if (to === 'function') {
        dropped++
        delete r.v[f.id]
        if (r.h) delete r.h[f.id]
        return
      }
      r.v = r.v || {}
      let text = textOf(from, f).trim()
      if (f.type === 'checkbox') text = text ? 'Yes' : ''
      if (f.type === 'datetime') text = text.replace('T', ' ')
      const html = r.h && r.h[f.id]
      if (to === 'long') {
        delete r.v[f.id]
        if (!html && text) {
          r.h = r.h || {}
          r.h[f.id] = api.textToFieldHtml(text)
        }
        return
      }
      if (html) {
        delete r.h[f.id]
        if (/<(?!br\b|\/)/i.test(html)) unformatted++
      }
      let value = text
      if (to === 'number') {
        const n = text.replace(/[,\s]/g, '')
        value = /^-?\d+(\.\d+)?$/.test(n) ? n : ''
      } else if (to === 'datetime') {
        const m = text.match(/^(\d{4}-\d\d-\d\d)(?:[ T](\d\d:\d\d))?/)
        value = m ? `${m[1]}T${m[2] || '00:00'}` : ''
      } else if (to === 'checkbox') {
        value = YES.test(text) ? '1' : ''
      } else if (to === 'choice') {
        value = choiceFor(choices, text)
      }
      if (!value && text && !(to === 'checkbox' && NO.test(text))) dropped++
      if (value) r.v[f.id] = value
      else delete r.v[f.id]
      if (r.w && to !== 'text') delete r.w[f.id]
    })
    return { records: out, dropped, unformatted }
  }

  async function changeType(to) {
    flushLabel()
    const at = currentField()
    if (!at || at.f.type === to) return
    const keep = { ...menuAt }
    let choices = at.f.options
    if (to === 'choice' && at.records.some((r) => hasValue(r, at.f))) {
      // The choices come first, so the values can be matched against them.
      const answer = await api.ask({
        title: 'Change to Choice',
        message: `List the choices for “${fieldLabel(at.f)}”, separated by commas. Values that match a choice (ignoring case) are kept; the others are removed.`,
        input: choices.join(', '),
        confirmText: 'Next',
      })
      menuAt = keep
      if (typeof answer !== 'string') return drawFieldMenu()
      choices = splitChoices(answer)
    }
    const { records, dropped, unformatted } = convertValues(at.records, at.f, to, choices)
    if (dropped || unformatted) {
      const plural = (n) => (n === 1 ? '' : 's')
      const parts = []
      if (dropped && to === 'function') parts.push(`its ${dropped} value${plural(dropped)} will be replaced by the formula’s results`)
      else if (dropped && to === 'choice') parts.push(`${dropped} value${plural(dropped)} ${dropped === 1 ? 'doesn’t' : 'don’t'} match any of the choices and will be removed`)
      else if (dropped) parts.push(`${dropped} value${plural(dropped)} can’t be read as ${typeName(to)} and will be removed`)
      if (unformatted) parts.push(`${unformatted} value${plural(unformatted)} will lose formatting (bold, lists, links or cards)`)
      const ok = await api.ask({
        title: 'Change field type',
        message: `Change “${fieldLabel(at.f)}” to ${typeName(to)}? ${parts.join('; ')}. Ctrl+Z will not bring ${dropped + unformatted === 1 ? 'it' : 'them'} back.`,
        confirmText: 'Change',
        danger: Boolean(dropped),
      })
      menuAt = keep
      if (!ok) return drawFieldMenu()
    }
    const { schema } = readSection(keep.section)
    const next = copyOf(schema)
    const g = next.fields.find((x) => x.id === at.f.id)
    if (!g) return closeFieldMenu()
    g.type = to
    if (to !== 'datetime') g.now = false
    if (to === 'choice') g.options = choices
    writeSchema(keep.section, next, records)
    menuAt = keep
    drawFieldMenu()
  }

  // New choices for a Choice field. Values that no longer match one are
  // removed (after asking); ones that match in another case take its spelling.
  async function setChoices(options) {
    const at = currentField()
    if (!at) return closeFieldMenu()
    const keep = { ...menuAt }
    const records = copyOf(at.records)
    let dropped = 0
    records.forEach((r) => {
      const value = r.v && r.v[at.f.id]
      if (!value) return
      const match = choiceFor(options, value)
      if (match) r.v[at.f.id] = match
      else {
        delete r.v[at.f.id]
        dropped++
      }
    })
    const same = JSON.stringify(options) === JSON.stringify(at.f.options) && JSON.stringify(records) === JSON.stringify(at.records)
    if (same) return
    if (dropped) {
      const ok = await api.ask({
        title: 'Change choices',
        message: `${dropped} value${dropped === 1 ? ' doesn’t' : 's don’t'} match any of the new choices for “${fieldLabel(at.f)}” and will be removed. Ctrl+Z will not bring ${dropped === 1 ? 'it' : 'them'} back.`,
        confirmText: 'Change',
        danger: true,
      })
      menuAt = keep
      if (!ok) return drawFieldMenu()
    }
    const next = copyOf(at.schema)
    next.fields[at.index].options = options
    writeSchema(keep.section, next, records)
    menuAt = keep
    drawFieldMenu()
  }

  async function deleteField() {
    flushLabel()
    const at = currentField()
    if (!at) return
    const section = menuAt.section
    const used = at.records.filter((r) => hasValue(r, at.f)).length
    if (used) {
      const ok = await api.ask({
        title: 'Delete field',
        message: `Delete the “${fieldLabel(at.f)}” field and its values in ${used} record${used === 1 ? '' : 's'}? Ctrl+Z will not bring them back.`,
        confirmText: 'Delete',
        danger: true,
      })
      if (!ok) return
    }
    closeFieldMenu()
    if (!section.isConnected) return
    const { schema, records } = readSection(section)
    const next = copyOf(schema)
    next.fields = next.fields.filter((x) => x.id !== at.f.id)
    const kept = copyOf(records)
    kept.forEach((r) => {
      delete r.v[at.f.id]
      if (r.h) delete r.h[at.f.id]
      if (r.w) delete r.w[at.f.id]
    })
    writeSchema(section, next, kept)
  }

  // ─── Saving a section's fields as a template ───
  async function saveAsTemplate(section) {
    flushLabel()
    const { schema } = readSection(section)
    const taken = new Set(loadTypes().map((t) => t.name.trim().toLowerCase()))
    const from = section.dataset.blockFrom ? typeById(section.dataset.blockFrom) : null
    let suggested = schema.name
    for (let n = 2; taken.has(suggested.trim().toLowerCase()); n++) suggested = `${schema.name} ${n}`
    const name = await api.ask({
      title: from ? 'Save As' : 'Save as template',
      message: from
        ? `A new template with these fields and this layout. This section then follows it; “${from.name}” and its other sections stay as they are.`
        : 'Insert Template will offer it, with these fields and this layout. This section then follows the template.',
      input: suggested,
      confirmText: 'Save',
      validate: (v) => (!v.trim() ? 'Give it a name.' : taken.has(v.trim().toLowerCase()) ? 'A template already has that name.' : ''),
    })
    if (typeof name !== 'string' || !section.isConnected) return
    const type = cleanType({ ...schema, id: uid('bt'), name: name.trim() })
    saveTypes([...loadTypes(), type])
    section.dataset.blockType = type.id
    delete section.dataset.blockFrom
    section.dataset.blockSchema = JSON.stringify(schemaOf(type))
    draw(section)
    api.markDirty()
  }

  async function updateTemplate(section) {
    flushLabel()
    const from = typeById(section.dataset.blockFrom)
    if (!from) return draw(section)
    const { schema } = readSection(section)
    const ok = await api.ask({
      title: `Save “${from.name}”`,
      message: `Put these fields and this layout into the “${from.name}” template? Every section of it, in every note, gets them (values of fields it no longer has are hidden, not deleted).`,
      confirmText: 'Save',
    })
    if (!ok || !section.isConnected) return
    saveTypes(loadTypes().map((t) => (t.id === from.id ? cleanType({ ...schema, id: from.id }) : t)))
    section.dataset.blockType = from.id
    delete section.dataset.blockFrom
    drawAll()
    api.markDirty()
  }

  // ─── CSV ────────────────────────────────────────────────────────────
  // Export: the field names, then each record as plain text (rich text loses
  // its formatting). Import adds records from a file whose first line names
  // the fields (by name; other columns are left out).
  // Comma-separated, with "quoted" cells that may hold commas, "" and line
  // breaks (as spreadsheets save them). Tab-, semicolon- and pipe-separated
  // files work too: the separator is the one the first line has most of.
  // Returns a list of rows of cells.
  function parseCsv(text) {
    const src = String(text || '').replace(/^\ufeff/, '')
    const firstLine = src.split(/\r?\n/, 1)[0]
    const sep = [',', '\t', ';', '|'].map((d) => [d, firstLine.split(d).length]).sort((x, y) => y[1] - x[1])[0][0]
    const rows = []
    let row = []
    let cell = ''
    let quoted = false
    for (let i = 0; i < src.length; i++) {
      const ch = src[i]
      if (quoted) {
        if (ch === '"' && src[i + 1] === '"') {
          cell += '"'
          i++
        } else if (ch === '"') quoted = false
        else cell += ch
      } else if (ch === '"' && !cell.trim()) {
        quoted = true
        cell = ''
      } else if (ch === sep) {
        row.push(cell)
        cell = ''
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && src[i + 1] === '\n') i++
        row.push(cell)
        rows.push(row)
        row = []
        cell = ''
      } else cell += ch
    }
    if (cell || row.length) {
      row.push(cell)
      rows.push(row)
    }
    // Line breaks inside a cell become spaces: cells are one line of text.
    return rows
      .map((r) => r.map((c) => c.replace(/\s*[\r\n]+\s*/g, ' ').trim()))
      .filter((r) => r.some(Boolean))
  }
  const csvCell = (value) => {
    const text = String(value == null ? '' : value)
    return /[",\r\n]|^\s|\s$/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
  }
  const toCsv = (columns, rows) => [columns, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n'
  const fileNameOf = (name) => `${(name || 'records').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim() || 'records'}.csv`
  // Saves columns and rows as <name>.csv.
  function downloadCsv(name, columns, rows) {
    // The byte order mark makes Excel read the file as UTF-8.
    const blob = new Blob([String.fromCharCode(0xfeff) + toCsv(columns, rows)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = el('a')
    a.href = url
    a.download = fileNameOf(name)
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const csvTools = () => ({ parse: parseCsv, download: downloadCsv })
  function exportCsv(section) {
    const tools = csvTools()
    if (!tools) return
    const { schema, records } = readSection(section)
    const rows = ordered(records, schema).map((record) =>
      schema.fields.map((f) => (f.type === 'datetime' ? textOf(record, f).replace('T', ' ') : valueTextOf(record, f))),
    )
    tools.download(schema.name || 'records', schema.fields.map(fieldLabel), rows)
  }

  // A file with more rows than the section can hold: says so, and how many
  // would be left out, before anything is added. false to stop.
  const count = (n) => n.toLocaleString()
  async function tooMany(name, rows, room, has = 0) {
    const most = `A template section holds up to ${count(api.BLOCK_MAX_RECORDS)} records`
    if (!room) {
      await api.ask({ title: 'Too many records', message: `${most}, and this one is full. Put the rest in another section.`, alertOnly: true })
      return false
    }
    return api.ask({
      title: 'Too many records',
      message: `${most}${has ? `, and this one has ${count(has)}` : ''}. ${name} has ${count(rows)}: only its first ${count(room)} would be added, and ${count(rows - room)} left out. Split the file to keep them all.`,
      confirmText: `Add ${count(room)}`,
    })
  }

  const csvInput = el('input')
  csvInput.type = 'file'
  csvInput.accept = '.csv,text/csv'
  csvInput.hidden = true
  document.body.appendChild(csvInput)
  let csvTarget = null
  function chooseCsv(section) {
    csvTarget = section
    csvInput.click()
  }
  csvInput.addEventListener('change', async () => {
    const file = csvInput.files && csvInput.files[0]
    csvInput.value = ''
    const section = csvTarget
    csvTarget = null
    const tools = csvTools()
    if (!file || !section || !tools || !editable(section)) return
    let lines = []
    try {
      lines = tools.parse(await file.text())
    } catch {}
    const { schema, records } = readSection(section)
    const [header = [], ...body] = lines
    const norm = (t) => String(t).trim().toLowerCase()
    const map = header.map((name) => schema.fields.find((f) => norm(fieldLabel(f)) === norm(name) || norm(f.id) === norm(name)) || null)
    // Function fields are worked out, so the results an export wrote for them
    // aren't brought back as fixed values (a formula in the file is).
    const worked = [...new Set(map.filter((f, i) => f && f.type === 'function' && body.some((cells) => cells[i] && !cells[i].startsWith('='))))]
    const used = map.filter((f, i) => f && (f.type !== 'function' || body.some((cells) => (cells[i] || '').startsWith('='))))
    if (!body.length || !used.length) {
      await api.ask({
        title: 'Import CSV',
        message: body.length
          ? `None of the columns in ${file.name} match this section's fields (${schema.fields.map(fieldLabel).join(', ')}). The first line must name them.`
          : `${file.name} has no records.`,
        alertOnly: true,
      })
      return
    }
    const room = Math.max(0, api.BLOCK_MAX_RECORDS - records.length)
    if (body.length > room && !(await tooMany(file.name, body.length, room, records.length))) return
    body.splice(room)
    const skipped = header.filter((_, i) => !map[i])
    const ok = await api.ask({
      title: 'Import CSV',
      message: `Add ${body.length} record${body.length === 1 ? '' : 's'} from ${file.name}? Columns used: ${used.map(fieldLabel).join(', ')}.${skipped.length ? ` Left out (no field of that name): ${skipped.join(', ')}.` : ''}${worked.length ? ` Worked out by ${worked.length === 1 ? 'its formula' : 'their formulas'}, not taken from the file: ${worked.map(fieldLabel).join(', ')}.` : ''}`,
      confirmText: 'Add',
    })
    if (!ok || !editable(section)) return
    const yes = /^(1|true|yes|y|x|✓)$/i
    const added = body.map((cells) => {
      const v = {}
      const h = {}
      map.forEach((f, i) => {
        const value = String(cells[i] || '').trim()
        if (!f || !value) return
        if (f.type === 'function' && !value.startsWith('=')) return
        if (rich(f)) h[f.id] = api.textToFieldHtml(value)
        else if (f.type === 'checkbox') {
          if (yes.test(value)) v[f.id] = '1'
        } else if (f.type === 'datetime') v[f.id] = value.replace(/^(\d{4}-\d\d-\d\d)[ T](\d\d:\d\d).*$/, '$1T$2')
        else v[f.id] = value.slice(0, 10000)
      })
      return { id: uid('rec'), v, ...(Object.keys(h).length ? { h } : {}) }
    })
    writeRecords(section, [...records, ...added])
  })

  // Seals and other redraws of the open note.
  document.addEventListener('notes:shown', drawAll)

  // ─── Insert Template ───────────────────────────────────────────────
  // Lists the saved templates (× deletes one), and starts blank sections.
  // Just its icon (a section of records); the name is in its tooltip.
  const insertButton = button('btn sm btn-icon-only', '')
  insertButton.insertAdjacentHTML('afterbegin', '<svg aria-hidden="true" class="btn-icon" fill="none" height="16" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" viewBox="0 0 24 24" width="16"><rect height="16" rx="1.5" width="18" x="3" y="4"></rect><path d="M3 9h18"></path><path d="M7 13h3M13.5 13H17M7 16.5h3M13.5 16.5H17"></path></svg>')
  insertButton.setAttribute('aria-label', 'Insert template (Alt+T)')
  insertButton.id = 'notes-insert-block'
  insertButton.title = 'Insert Template: a template section (such as Systems or a Log), or a blank table, cards or form, at the cursor (Alt+T)'
  varButton.before(insertButton)

  const pickOverlay = el('div', 'modal-overlay')
  pickOverlay.id = 'nb-pick-modal'
  pickOverlay.setAttribute('role', 'dialog')
  pickOverlay.setAttribute('aria-modal', 'true')
  pickOverlay.setAttribute('aria-labelledby', 'nb-pick-title')
  pickOverlay.innerHTML = `
    <div class="modal nb-pick-dialog">
      <h2 id="nb-pick-title">Insert Template</h2>
      <p class="form-hint">A template section holds records that all have the same fields. Pick a template, or start blank and save its fields as a new one (Fields → Save as template).</p>
      <div class="nb-pick-list" id="nb-pick-list"></div>
      <div class="nb-pick-blank" id="nb-pick-blank">
        <span class="form-hint">Start blank:</span>
        <button class="btn secondary sm" type="button" data-blank="table">Blank table</button>
        <button class="btn secondary sm" type="button" data-blank="card">Blank cards</button>
        <button class="btn secondary sm" type="button" data-blank="form">Blank form</button>
      </div>
      <div class="nb-pick-blank">
        <span class="form-hint">Or make a template from a file:</span>
        <button class="btn secondary sm" id="nb-pick-csv" type="button" title="Make a table template whose fields are the column headings of a CSV file">Create from CSV…</button>
        <input accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values" hidden id="nb-pick-csv-file" type="file">
      </div>
      <div class="modal-actions">
        <span class="note-command-spacer"></span>
        <button class="btn secondary" id="nb-pick-cancel" type="button">Cancel</button>
      </div>
    </div>`
  document.body.appendChild(pickOverlay)
  const pickList = pickOverlay.querySelector('#nb-pick-list')

  function sectionShell(type) {
    return api.blockShell({ blockType: type.id, blockSchema: JSON.stringify(schemaOf(type)), blockRecords: '[]' })
  }

  function drawPickList() {
    const types = loadTypes()
    pickList.replaceChildren()
    if (!types.length) pickList.append(el('p', 'nb-empty', 'No templates yet. Start a blank one below, then use Fields → Save as template.'))
    types.forEach((type) => {
      const row = el('div', 'nb-pick-row')
      const choice = button('nb-pick-item')
      choice.dataset.id = type.id
      choice.append(el('strong', '', type.name), el('span', 'nb-pick-layout', layoutName(type.layout)))
      choice.append(el('span', 'nb-pick-fields', type.fields.map(fieldLabel).join(', ') || 'No fields yet'))
      const remove = button('nb-pick-delete', '×', `Delete the “${type.name}” template`)
      remove.dataset.id = type.id
      remove.setAttribute('aria-label', `Delete the ${type.name} template`)
      row.append(choice, remove)
      pickList.append(row)
    })
  }

  function openPicker() {
    if (sealedNow() || !api.selectedNode()) return
    drawPickList()
    pickOverlay.classList.add('open')
    const first = pickList.querySelector('button') || pickOverlay.querySelector('[data-blank]')
    if (first) first.focus()
  }

  // Sections already in notes keep their records and saved fields.
  async function deleteTemplate(id) {
    const type = typeById(id)
    if (!type) return drawPickList()
    const ok = await api.ask({
      title: 'Delete template',
      message: `Delete the “${type.name}” template? Sections already in notes keep their records and fields; they just stop following it. This can't be undone.`,
      confirmText: 'Delete',
      danger: true,
    })
    if (!ok) return
    saveTypes(loadTypes().filter((t) => t.id !== id))
    drawPickList()
    drawAll()
    const next = pickList.querySelector('button') || pickOverlay.querySelector('[data-blank]')
    if (next) next.focus()
  }

  const closePicker = () => pickOverlay.classList.remove('open')

  function insertSection(typeId) {
    const type = typeById(typeId)
    closePicker()
    if (!type) return
    api.restoreSelection()
    api.replaceCaretBlock(`${sectionShell(type).outerHTML}<p><br></p>`)
    api.blockSectionsIn(api.editor).forEach((section) => {
      if (!section.querySelector('.nb-head')) draw(section)
    })
    api.afterEdit()
  }

  // A section with fields of its own, opened for changing them.
  function insertBlank(layout) {
    closePicker()
    if (!BLANKS[layout]) return
    api.restoreSelection()
    const before = new Set(api.blockSectionsIn(api.editor))
    const shell = api.blockShell({ blockType: '', blockSchema: JSON.stringify(BLANKS[layout]()), blockRecords: '[]' })
    api.replaceCaretBlock(`${shell.outerHTML}<p><br></p>`)
    api.blockSectionsIn(api.editor).forEach((section) => {
      if (!before.has(section)) viewOf(section).design = true
      if (!section.querySelector('.nb-head')) draw(section)
    })
    api.afterEdit()
  }

  insertButton.addEventListener('mousedown', (e) => e.preventDefault())
  insertButton.addEventListener('click', openPicker)
  pickList.addEventListener('click', (e) => {
    const remove = e.target.closest('.nb-pick-delete')
    if (remove) return deleteTemplate(remove.dataset.id)
    const item = e.target.closest('.nb-pick-item')
    if (item) insertSection(item.dataset.id)
  })
  pickOverlay.querySelector('#nb-pick-blank').addEventListener('click', (e) => {
    const blank = e.target.closest('[data-blank]')
    if (blank) insertBlank(blank.dataset.blank)
  })
  pickOverlay.querySelector('#nb-pick-cancel').addEventListener('click', closePicker)

  // ─── Create from CSV ────────────────────────────────────────────────
  // Create from CSV… reads a CSV (or tab-separated) file and asks "Are these
  // headings okay?" with its first row as the field names; Define my own
  // opens them as a list to change (one per line). Create saves a Table
  // template with a Short text field per heading and puts a section of it at
  // the cursor, with the file's rows as records if that box is ticked.
  const csvOverlay = el('div', 'modal-overlay')
  csvOverlay.id = 'nb-csv-modal'
  csvOverlay.setAttribute('role', 'dialog')
  csvOverlay.setAttribute('aria-modal', 'true')
  csvOverlay.setAttribute('aria-labelledby', 'nb-csv-title')
  csvOverlay.innerHTML = `
    <div class="modal nb-csv-dialog">
      <h2 id="nb-csv-title">Are these headings okay?</h2>
      <p class="form-hint" id="nb-csv-about"></p>
      <ol class="nb-csv-heads" id="nb-csv-heads"></ol>
      <div class="form-group" id="nb-csv-own-group" hidden>
        <label for="nb-csv-own">Field names, one per line</label>
        <textarea id="nb-csv-own" rows="8" spellcheck="false"></textarea>
      </div>
      <div class="form-group">
        <label for="nb-csv-name">Template name</label>
        <input id="nb-csv-name" type="text" maxlength="200">
      </div>
      <label class="nb-csv-rows"><input id="nb-csv-rows" type="checkbox"> <span id="nb-csv-rows-text"></span></label>
      <div class="modal-actions">
        <button class="btn secondary" id="nb-csv-own-btn" type="button">Define My Own</button>
        <span class="note-command-spacer"></span>
        <button class="btn secondary" id="nb-csv-cancel" type="button">Cancel</button>
        <button class="btn" id="nb-csv-ok" type="button">Use These Headings</button>
      </div>
    </div>`
  document.body.appendChild(csvOverlay)
  const csvFile = pickOverlay.querySelector('#nb-pick-csv-file')
  const csvOwn = csvOverlay.querySelector('#nb-csv-own')
  let csvData = null // { rows, file }
  let csvMine = false

  function openCsv(rows, fileName) {
    csvData = { rows, file: fileName }
    csvMine = false
    const heads = rows[0].map((h) => h.trim())
    csvOverlay.querySelector('#nb-csv-about').textContent = `The first row of ${fileName} gives ${heads.length} ${heads.length === 1 ? 'field' : 'fields'}, each Short text in a Table template.`
    const list = csvOverlay.querySelector('#nb-csv-heads')
    list.replaceChildren(...heads.map((h) => el('li', h ? '' : 'nb-empty', h || '(empty: called Field n)')))
    list.hidden = false
    csvOwn.value = heads.join('\n')
    csvOverlay.querySelector('#nb-csv-own-group').hidden = true
    csvOverlay.querySelector('#nb-csv-own-btn').hidden = false
    csvOverlay.querySelector('#nb-csv-ok').textContent = 'Use These Headings'
    csvOverlay.querySelector('#nb-csv-name').value = fileName.replace(/\.[^.]+$/, '').slice(0, 200)
    const count = rows.length - 1
    const box = csvOverlay.querySelector('#nb-csv-rows')
    box.checked = false
    box.disabled = count < 1
    csvOverlay.querySelector('#nb-csv-rows-text').textContent = count ? `Also add the file’s ${count} ${count === 1 ? 'row' : 'rows'} as records` : 'The file has no rows under the headings'
    csvOverlay.classList.add('open')
    csvOverlay.querySelector('#nb-csv-ok').focus()
  }
  const closeCsv = () => {
    csvOverlay.classList.remove('open')
    csvData = null
  }

  async function createFromCsv() {
    if (!csvData) return
    const adding = csvOverlay.querySelector('#nb-csv-rows').checked ? csvData.rows.length - 1 : 0
    if (adding > api.BLOCK_MAX_RECORDS) {
      if (!(await tooMany(csvData.file || 'The file', adding, api.BLOCK_MAX_RECORDS))) return
      csvData.rows.splice(api.BLOCK_MAX_RECORDS + 1)
    }
    const names = (csvMine ? csvOwn.value.split('\n') : csvData.rows[0]).map((h) => h.trim())
    if (csvMine) while (names.length && !names[names.length - 1]) names.pop()
    if (!names.some(Boolean)) {
      csvOwn.focus()
      return
    }
    const used = new Set()
    const fields = names.slice(0, 100).map((label, i) => {
      const base = (label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `field-${i + 1}`).slice(0, 60)
      let id = base
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`
      used.add(id)
      return field(id, label || `Field ${i + 1}`, 'text')
    })
    const name = csvOverlay.querySelector('#nb-csv-name').value.trim() || 'From CSV'
    const type = cleanType({ id: uid('bt'), name, addLabel: '', layout: 'table', fields })
    // Rows match fields by their place, so Define My Own lines up with the
    // file's columns in order.
    const records = csvOverlay.querySelector('#nb-csv-rows').checked
      ? csvData.rows.slice(1).map((row) => {
          const v = {}
          type.fields.forEach((f, i) => {
            const value = (row[i] || '').trim()
            if (value) v[f.id] = value.slice(0, 20000)
          })
          return { id: uid('r'), v }
        })
      : []
    saveTypes([...loadTypes(), type])
    closeCsv()
    closePicker()
    api.restoreSelection()
    const shell = api.blockShell({ blockType: type.id, blockSchema: JSON.stringify(schemaOf(type)), blockRecords: JSON.stringify(records) })
    api.replaceCaretBlock(`${shell.outerHTML}<p><br></p>`)
    api.blockSectionsIn(api.editor).forEach((section) => {
      if (!section.querySelector('.nb-head')) draw(section)
    })
    api.afterEdit()
  }

  pickOverlay.querySelector('#nb-pick-csv').addEventListener('click', () => {
    csvFile.value = ''
    csvFile.click()
  })
  csvFile.addEventListener('change', async () => {
    const file = csvFile.files && csvFile.files[0]
    if (!file) return
    let rows = []
    try {
      rows = parseCsv(await file.text())
    } catch {}
    if (!rows.length || !rows[0].some((c) => c.trim())) {
      await api.ask({ title: 'Create from CSV', message: `No headings were found in ${file.name}.`, confirmText: 'OK', alertOnly: true })
      return
    }
    openCsv(rows, file.name)
  })
  csvOverlay.querySelector('#nb-csv-own-btn').addEventListener('click', () => {
    csvMine = true
    csvOverlay.querySelector('#nb-csv-heads').hidden = true
    csvOverlay.querySelector('#nb-csv-own-group').hidden = false
    csvOverlay.querySelector('#nb-csv-own-btn').hidden = true
    csvOverlay.querySelector('#nb-csv-ok').textContent = 'Create'
    csvOwn.focus()
  })
  csvOverlay.querySelector('#nb-csv-ok').addEventListener('click', createFromCsv)
  csvOverlay.querySelector('#nb-csv-cancel').addEventListener('click', closeCsv)
  csvOverlay.addEventListener('click', (e) => {
    if (e.target === csvOverlay) closeCsv()
  })
  csvOverlay.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      closeCsv()
    }
  })
  pickOverlay.addEventListener('click', (e) => {
    if (e.target === pickOverlay) closePicker()
  })
  pickOverlay.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !document.getElementById('notes-ask').classList.contains('open')) {
      e.preventDefault()
      e.stopPropagation()
      closePicker()
    }
  })

  // For note-templates.js (the starter note preset) and sealed-tomes.js.
  // A variable's value changed (note-vars.js): Function fields that read
  // Rich text fields with variables in them work their results out again.
  function refreshFormulas(root) {
    api.blockSectionsIn(root).forEach((section) => {
      if (!section.querySelector('.nb-record') || !(section.dataset.blockRecords || '').includes('data-var-id')) return
      const { schema, records } = readSection(section)
      if (hasFx(schema)) refreshResults(section, schema, records)
    })
  }

  window.NoteBlocks = {
    parseCsv,
    refreshFormulas,
    // For searching a note whose long tables only have some rows on the page.
    findRows,
    placeMatch,
    showMatch,
    height,
    // For Markdown export: works out the Function fields' results.
    withResults,
    draw,
    drawAll,
    // After cards are redrawn from the Spell Book (notes.js refreshCards):
    // saves the cards in Rich text fields with their fields.
    commitPending,
    syncFields() {
      if (sealedNow()) return
      api.blockSectionsIn(api.editor).forEach((section) => {
        section.querySelectorAll('.nb-rich').forEach((box) => {
          if (api.cardsIn(box).length) fieldInput(section, box)
        })
      })
    },
    // A saved section for a starter template, putting the template back in
    // the library if it was deleted.
    starterSectionHtml(typeId) {
      let list = loadTypes()
      let type = list.find((t) => t.id === typeId)
      if (!type) {
        const starter = STARTER_TYPES.find((t) => t.id === typeId)
        if (!starter) return ''
        type = cleanType(starter)
        list = [...list, type]
        saveTypes(list)
      }
      const shell = sectionShell(type)
      shell.removeAttribute('contenteditable')
      return shell.outerHTML
    },
  }
  drawAll()
})()
