/*
 * Formulas for Function fields in template sections (note-blocks.js), read
 * the way LibreOffice Calc and Excel read them.
 *
 * A section is a sheet: its fields are the columns, A, B, C… in their
 * order, row 1 is the headings and the records are rows 2, 3, 4… in the
 * section's own order (a heading's sort and the filters don't move them).
 * A Function field has one formula, written for the first record's row, and
 * it is filled down like a Calc column: =B2*C2 is =B3*C3 on the next record.
 * $ keeps a row where it is ($B$2, B$2). A record can have its own entry
 * instead, typed into its cell as in Calc: a formula (=…, for its own row)
 * or a plain value; cleared, it follows the column's formula again. It is
 * kept in the record's value for that field. References: B2, $B$2, B2:D9, B:B
 * (the column's records), and C3 to a Function field gives its result.
 *
 * Operators: + - * / ^ % & = <> < > <= >=, as in Calc. Functions come from
 * formula.js (lib/formulajs, MIT licence): SUM, AVERAGE, IF, VLOOKUP,
 * COUNTIF, TEXT, DATE, ROUND and some 400 more. IF, IFERROR, IFNA, ROW,
 * COLUMN, ROWS and COLUMNS are here, as they need references or skip what
 * isn't used. Errors show as in Calc: #DIV/0!, #VALUE!, #REF!, #NAME?,
 * #N/A, #NUM!, and #CIRCULAR! for a formula that needs its own result.
 *
 * Values: Number fields are numbers, text that reads as a number is a
 * number, a checkbox is TRUE or FALSE, and a date and time is a Calc date
 * serial (days since 30 Dec 1899), so dates can be added to and compared.
 *
 * window.NoteFormulas:
 *   compute(fields, records)  records in row order (row 2 first) → an array
 *                             of { fieldId: { text, error } }, one per record
 *   check(formula)            '' or what is wrong with it
 *   shift(formula, by)        the formula as it reads `by` rows further down
 *   follow(formula, change)   the formula after columns or records moved or
 *                             were deleted (see "Following moves")
 *   column(index)             0 → 'A'
 */
;(() => {
  const lib = window.formulajs || {}

  // ─── Errors ─────────────────────────────────────────────────────────
  const ERRORS = ['#NULL!', '#DIV/0!', '#VALUE!', '#REF!', '#NAME?', '#NUM!', '#N/A', '#CIRCULAR!', '#ERROR!']
  const fail = (code) => new Error(code)
  const isError = (v) => v instanceof Error

  // ─── Reading a formula ──────────────────────────────────────────────
  const column = (i) => {
    let s = ''
    for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s
    return s
  }
  const columnIndex = (letters) => [...letters.toUpperCase()].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1

  function tokenize(text) {
    const src = String(text).replace(/^\s*=/, '')
    const out = []
    let i = 0
    while (i < src.length) {
      const rest = src.slice(i)
      const space = rest.match(/^\s+/)
      if (space) {
        i += space[0].length
        continue
      }
      let m
      if ((m = rest.match(/^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/))) out.push({ t: 'num', v: Number(m[0]) })
      else if (rest[0] === '"') {
        let j = 1
        let s = ''
        for (; j < rest.length; j++) {
          if (rest[j] === '"' && rest[j + 1] === '"') {
            s += '"'
            j++
          } else if (rest[j] === '"') break
          else s += rest[j]
        }
        if (j >= rest.length) throw fail('A text in quotes isn’t closed.')
        out.push({ t: 'str', v: s })
        m = [rest.slice(0, j + 1)]
      } else if ((m = rest.match(/^#(NULL!|DIV\/0!|VALUE!|REF!|NAME\?|NUM!|N\/A)/i))) out.push({ t: 'err', v: m[0].toUpperCase() })
      else if ((m = rest.match(/^(\$?)([A-Za-z]{1,3})\s*:\s*(\$?)([A-Za-z]{1,3})(?![\w.(])/))) {
        out.push({ t: 'cols', a: columnIndex(m[2]), b: columnIndex(m[4]) })
      } else if ((m = rest.match(/^(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?![\w.(])/))) {
        out.push({ t: 'ref', col: columnIndex(m[2]), row: Number(m[4]), absRow: Boolean(m[3]) })
      } else if ((m = rest.match(/^[A-Za-z_][\w.]*/))) {
        const name = m[0].toUpperCase()
        if (/^\s*\(/.test(rest.slice(m[0].length))) out.push({ t: 'fn', v: name })
        else if (name === 'TRUE' || name === 'FALSE') out.push({ t: 'bool', v: name === 'TRUE' })
        else throw fail(`“${m[0]}” isn’t a function, a cell like B2, TRUE or FALSE.`)
      } else if ((m = rest.match(/^(<=|>=|<>|[-+*/^%&=<>(),;:])/))) out.push({ t: 'op', v: m[0] })
      else throw fail(`“${rest[0]}” can’t be read here.`)
      i += m[0].length
    }
    return out
  }

  function parse(text) {
    const tokens = tokenize(text)
    let at = 0
    const peek = () => tokens[at]
    const isOp = (v) => peek() && peek().t === 'op' && peek().v === v
    const take = (v) => {
      if (!isOp(v)) throw fail(peek() ? `Expected “${v}”.` : `The formula ends too soon: expected “${v}”.`)
      at++
    }
    const binary = (next, ops) => () => {
      let left = next()
      while (peek() && peek().t === 'op' && ops.includes(peek().v)) {
        const op = tokens[at++].v
        left = { t: 'op', op, l: left, r: next() }
      }
      return left
    }
    const primary = () => {
      const tok = tokens[at++]
      if (!tok) throw fail('The formula ends too soon.')
      if (tok.t === 'num' || tok.t === 'str' || tok.t === 'bool') return { t: tok.t, v: tok.v }
      if (tok.t === 'err') return { t: 'err', v: tok.v }
      if (tok.t === 'cols') return { t: 'cols', a: Math.min(tok.a, tok.b), b: Math.max(tok.a, tok.b) }
      if (tok.t === 'ref') {
        if (isOp(':') && tokens[at + 1] && tokens[at + 1].t === 'ref') {
          at++
          return { t: 'range', a: tok, b: tokens[at++] }
        }
        return { t: 'ref', ...tok }
      }
      if (tok.t === 'fn') {
        take('(')
        const args = []
        if (isOp(')')) at++
        else {
          for (;;) {
            args.push(isOp(',') || isOp(';') || isOp(')') ? { t: 'empty' } : comparison())
            if (isOp(',') || isOp(';')) at++
            else {
              take(')')
              break
            }
          }
        }
        return { t: 'fn', name: tok.v, args }
      }
      if (tok.t === 'op' && tok.v === '(') {
        const inner = comparison()
        take(')')
        return inner
      }
      throw fail(`“${tok.v}” can’t go here.`)
    }
    const postfix = () => {
      let e = primary()
      while (isOp('%')) {
        at++
        e = { t: 'pct', e }
      }
      return e
    }
    const unary = () => {
      if (isOp('-') || isOp('+')) {
        const op = tokens[at++].v
        const e = unary()
        return op === '-' ? { t: 'neg', e } : e
      }
      return postfix()
    }
    const power = binary(unary, ['^'])
    const product = binary(power, ['*', '/'])
    const sum = binary(product, ['+', '-'])
    const concat = binary(sum, ['&'])
    const comparison = binary(concat, ['=', '<>', '<', '>', '<=', '>='])
    if (!tokens.length) throw fail('The formula is empty.')
    const tree = comparison()
    if (at < tokens.length) throw fail(`“${tokens[at].v}” is left over: is an operator or a bracket missing?`)
    return tree
  }

  const parsed = new Map()
  function compiled(text) {
    if (!parsed.has(text)) {
      let value
      try {
        value = { tree: parse(text) }
      } catch (err) {
        value = { problem: err.message }
      }
      if (parsed.size > 2000) parsed.clear()
      parsed.set(text, value)
    }
    return parsed.get(text)
  }

  // ─── Values ─────────────────────────────────────────────────────────
  const EPOCH = Date.UTC(1899, 11, 30)
  const serialOf = (text) => {
    const m = String(text).match(/^(\d{4})-(\d\d)-(\d\d)(?:T(\d\d):(\d\d))?/)
    if (!m) return null
    return (Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0)) - EPOCH) / 86400000
  }
  const dateSerial = (d) => (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()) - EPOCH) / 86400000
  const NUMBER = /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/

  function toNumber(v) {
    if (isError(v)) return v
    if (v === null || v === undefined || v === '') return 0
    if (typeof v === 'number') return v
    if (typeof v === 'boolean') return v ? 1 : 0
    if (v instanceof Date) return dateSerial(v)
    const s = String(v).trim()
    if (NUMBER.test(s.replace(/,/g, ''))) return Number(s.replace(/,/g, ''))
    if (/%$/.test(s) && NUMBER.test(s.slice(0, -1))) return Number(s.slice(0, -1)) / 100
    const date = serialOf(s)
    return date !== null ? date : fail('#VALUE!')
  }
  function toText(v) {
    if (v === null || v === undefined) return ''
    if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE'
    if (typeof v === 'number') return formatNumber(v)
    if (v instanceof Date) return formatDate(v)
    return String(v)
  }
  function formatNumber(n) {
    if (!Number.isFinite(n)) return '#NUM!'
    if (Number.isInteger(n) && Math.abs(n) < 1e15) return String(n)
    return String(Number(n.toPrecision(12)))
  }
  const two = (n) => String(n).padStart(2, '0')
  function formatDate(d) {
    if (Number.isNaN(d.getTime())) return '#VALUE!'
    const day = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
    return d.getHours() || d.getMinutes() ? `${day} ${two(d.getHours())}:${two(d.getMinutes())}` : day
  }
  // Calc's order when comparing: numbers, then text (ignoring case), then
  // TRUE/FALSE.
  function compare(a, b) {
    const rank = (v) => (typeof v === 'number' ? 0 : typeof v === 'boolean' ? 2 : 1)
    if (a === null || a === undefined) a = typeof b === 'string' ? '' : typeof b === 'boolean' ? false : 0
    if (b === null || b === undefined) b = typeof a === 'string' ? '' : typeof a === 'boolean' ? false : 0
    if (a instanceof Date) a = dateSerial(a)
    if (b instanceof Date) b = dateSerial(b)
    if (rank(a) !== rank(b)) return rank(a) - rank(b)
    if (typeof a === 'string') return a.localeCompare(b, undefined, { sensitivity: 'base' })
    return a === b ? 0 : a < b ? -1 : 1
  }

  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  function textFormat(value, format) {
    if (/[yd]|h|s|m(?![^"]*")/i.test(format.replace(/"[^"]*"/g, '')) && !/^[#0.,%\s]*$/.test(format)) {
      const n = toNumber(value)
      if (isError(n)) return n
      const d = new Date(EPOCH + Math.round(n * 86400000))
      const parts = {
        y: d.getUTCFullYear(),
        mo: d.getUTCMonth(),
        d: d.getUTCDate(),
        h: d.getUTCHours(),
        mi: d.getUTCMinutes(),
        s: d.getUTCSeconds(),
        wd: d.getUTCDay(),
      }
      const ampm = /AM\/PM/i.test(format)
      let lastWasHour = false
      return format.replace(/"([^"]*)"|yyyy|yy|mmmm|mmm|mm|m|dddd|ddd|dd|d|hh|h|ss|s|AM\/PM/gi, (tok, quoted) => {
        if (quoted !== undefined) return quoted
        const t = tok.toLowerCase()
        const hour = ampm ? ((parts.h + 11) % 12) + 1 : parts.h
        let out
        if (t === 'yyyy') out = String(parts.y)
        else if (t === 'yy') out = two(parts.y % 100)
        else if (t === 'mmmm') out = MONTHS[parts.mo]
        else if (t === 'mmm') out = MONTHS[parts.mo].slice(0, 3)
        else if (t === 'mm' || t === 'm') out = lastWasHour ? (t === 'mm' ? two(parts.mi) : String(parts.mi)) : t === 'mm' ? two(parts.mo + 1) : String(parts.mo + 1)
        else if (t === 'dddd') out = DAYS[parts.wd]
        else if (t === 'ddd') out = DAYS[parts.wd].slice(0, 3)
        else if (t === 'dd') out = two(parts.d)
        else if (t === 'd') out = String(parts.d)
        else if (t === 'hh') out = two(hour)
        else if (t === 'h') out = String(hour)
        else if (t === 'ss') out = two(parts.s)
        else if (t === 's') out = String(parts.s)
        else out = parts.h < 12 ? 'AM' : 'PM'
        lastWasHour = t === 'hh' || t === 'h'
        return out
      })
    }
    const n = toNumber(value)
    if (isError(n)) return typeof value === 'string' ? value : n
    const percent = format.includes('%')
    const num = percent ? n * 100 : n
    const decimals = ((format.split('.')[1] || '').match(/[0#]/g) || []).length
    let text = Math.abs(num).toFixed(decimals)
    if (format.includes(',')) {
      const [whole, frac] = text.split('.')
      text = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (frac ? `.${frac}` : '')
    }
    const prefix = format.match(/^[^#0.,]*/)[0].replace(/"/g, '')
    return `${num < 0 ? '-' : ''}${prefix}${text}${percent ? '%' : ''}`
  }

  // A stored value as a cell's value.
  function cellValue(f, record) {
    const raw = (record.v && record.v[f.id]) || ''
    if (f.type === 'checkbox') return Boolean(raw)
    if (f.type === 'number') return raw === '' ? null : Number(raw)
    if (f.type === 'datetime') return raw ? serialOf(raw) : null
    let text = raw
    if (!text && record.h && record.h[f.id]) {
      const box = document.createElement('div')
      box.innerHTML = record.h[f.id]
      // Variables (note-vars.js) count as their values, as they show.
      if (window.NoteVars && box.querySelector('.note-var')) window.NoteVars.draw(box)
      text = box.textContent.trim()
    }
    if (text === '') return null
    const s = text.trim()
    return NUMBER.test(s) ? Number(s) : text
  }

  // ─── Working it out ─────────────────────────────────────────────────
  function compute(fields, records) {
    const results = records.map(() => ({}))
    const fx = fields.map((f) => f.type === 'function')
    if (!fx.some(Boolean)) return results
    const memo = new Map()
    const busy = new Set()
    // A long chain (each record's formula using the next one's) would run out
    // of stack: past this many cells waiting on each other, the one furthest
    // along is worked out by itself first (see result()).
    const DEEP = 100
    const rows = records.length + 1

    // A cell's value: row 1 is the headings, row r is records[r - 2].
    function cell(col, row) {
      if (col < 0 || col >= fields.length || row < 1) return fail('#REF!')
      if (row === 1) return fields[col].label
      const record = records[row - 2]
      if (!record) return null
      if (!fx[col]) return cellValue(fields[col], record)
      const key = `${col}:${row}`
      if (memo.has(key)) return memo.get(key)
      if (busy.has(key)) return fail('#CIRCULAR!')
      if (busy.size >= DEEP) throw { deep: [col, row, key] }
      busy.add(key)
      const value = run(col, row)
      busy.delete(key)
      memo.set(key, value)
      return value
    }
    function result(col, row) {
      const todo = new Map([[`${col}:${row}`, [col, row]]])
      while (todo.size) {
        const [key, at] = [...todo].pop()
        try {
          cell(...at)
          todo.delete(key)
        } catch (e) {
          if (!e || !e.deep) throw e
          busy.clear()
          const [c, r, next] = e.deep
          // (Already waiting for it: it needs its own result.)
          if (todo.has(next)) memo.set(next, fail('#CIRCULAR!'))
          else todo.set(next, [c, r])
        }
      }
      return cell(col, row)
    }
    function run(col, row) {
      // A record's own entry wins: a formula for its own row (=…), or a value.
      const record = records[row - 2]
      const own = record && record.v ? String(record.v[fields[col].id] || '') : ''
      if (own.trim() && !own.trim().startsWith('=')) {
        const s = own.trim()
        return NUMBER.test(s) ? Number(s) : /^(true|false)$/i.test(s) ? /^true$/i.test(s) : own
      }
      const formula = own.trim() ? own : fields[col].formula || ''
      if (!String(formula).replace(/^\s*=/, '').trim()) return null
      const found = compiled(formula)
      if (found.problem) return fail('#ERROR!')
      let value = evaluate(found.tree, { col, row, shift: own.trim() ? 0 : row - 2 })
      if (Array.isArray(value)) value = Array.isArray(value[0]) ? (value.length === 1 && value[0].length === 1 ? value[0][0] : fail('#VALUE!')) : value[0]
      return value
    }
    const rowOf = (ref, ctx) => (ref.absRow ? ref.row : ref.row + ctx.shift)
    function grid(c1, r1, c2, r2) {
      const out = []
      for (let r = Math.min(r1, r2); r <= Math.max(r1, r2); r++) {
        const line = []
        for (let c = Math.min(c1, c2); c <= Math.max(c1, c2); c++) line.push(cell(c, r))
        out.push(line)
      }
      return out
    }
    function evaluate(node, ctx) {
      switch (node.t) {
        case 'num':
        case 'str':
        case 'bool':
          return node.v
        case 'err':
          return fail(node.v)
        case 'empty':
          return null
        case 'ref':
          return cell(node.col, rowOf(node, ctx))
        case 'range': {
          const r1 = rowOf(node.a, ctx)
          const r2 = rowOf(node.b, ctx)
          if (Math.min(r1, r2) < 1 || Math.max(node.a.col, node.b.col) >= fields.length) return fail('#REF!')
          return grid(node.a.col, r1, node.b.col, Math.min(r2, rows))
        }
        case 'cols':
          if (node.b >= fields.length) return fail('#REF!')
          return rows < 2 ? [[null]] : grid(node.a, 2, node.b, rows)
        case 'neg': {
          const v = toNumber(single(evaluate(node.e, ctx)))
          return isError(v) ? v : -v
        }
        case 'pct': {
          const v = toNumber(single(evaluate(node.e, ctx)))
          return isError(v) ? v : v / 100
        }
        case 'op':
          return operate(node.op, single(evaluate(node.l, ctx)), single(evaluate(node.r, ctx)))
        case 'fn':
          return call(node, ctx)
        default:
          return fail('#VALUE!')
      }
    }
    // A range where one value is wanted: its only cell.
    const single = (v) => (Array.isArray(v) ? (v.length === 1 && v[0].length === 1 ? v[0][0] : fail('#VALUE!')) : v)
    function operate(op, a, b) {
      if (isError(a)) return a
      if (isError(b)) return b
      if (op === '&') return toText(a) + toText(b)
      if (['=', '<>', '<', '>', '<=', '>='].includes(op)) {
        const c = compare(a, b)
        return { '=': c === 0, '<>': c !== 0, '<': c < 0, '>': c > 0, '<=': c <= 0, '>=': c >= 0 }[op]
      }
      const x = toNumber(a)
      const y = toNumber(b)
      if (isError(x)) return x
      if (isError(y)) return y
      if (op === '+') return x + y
      if (op === '-') return x - y
      if (op === '*') return x * y
      if (op === '/') return y === 0 ? fail('#DIV/0!') : x / y
      if (op === '^') {
        const p = Math.pow(x, y)
        return Number.isFinite(p) ? p : fail('#NUM!')
      }
      return fail('#VALUE!')
    }
    const truthy = (v) => {
      if (typeof v === 'string') {
        if (/^true$/i.test(v)) return true
        if (/^false$/i.test(v)) return false
        return fail('#VALUE!')
      }
      const n = toNumber(v)
      return isError(n) ? n : n !== 0
    }
    // Functions that need references or skip what isn't used.
    const OWN = {
      IF(args, ctx) {
        const test = truthy(single(evaluate(args[0] || { t: 'empty' }, ctx)))
        if (isError(test)) return test
        if (test) return args[1] ? evaluate(args[1], ctx) : true
        return args[2] ? evaluate(args[2], ctx) : false
      },
      IFERROR(args, ctx) {
        const v = evaluate(args[0] || { t: 'empty' }, ctx)
        return isError(single(v)) ? evaluate(args[1] || { t: 'empty' }, ctx) : v
      },
      IFNA(args, ctx) {
        const v = evaluate(args[0] || { t: 'empty' }, ctx)
        const s = single(v)
        return isError(s) && s.message === '#N/A' ? evaluate(args[1] || { t: 'empty' }, ctx) : v
      },
      ROW(args, ctx) {
        const a = args[0]
        if (!a) return ctx.row
        if (a.t === 'ref') return rowOf(a, ctx)
        if (a.t === 'range') return Math.min(rowOf(a.a, ctx), rowOf(a.b, ctx))
        if (a.t === 'cols') return 2
        return fail('#VALUE!')
      },
      COLUMN(args, ctx) {
        const a = args[0]
        if (!a) return ctx.col + 1
        if (a.t === 'ref') return a.col + 1
        if (a.t === 'range') return Math.min(a.a.col, a.b.col) + 1
        if (a.t === 'cols') return a.a + 1
        return fail('#VALUE!')
      },
      ROWS(args, ctx) {
        const v = args[0] ? evaluate(args[0], ctx) : null
        return Array.isArray(v) ? v.length : 1
      },
      COLUMNS(args, ctx) {
        const v = args[0] ? evaluate(args[0], ctx) : null
        return Array.isArray(v) ? v[0].length : 1
      },
      // TEXT with Calc's date codes (yyyy, mm, dd, hh:mm…) and number codes
      // (0.00, #,##0, 0%).
      TEXT(args, ctx) {
        const value = single(evaluate(args[0] || { t: 'empty' }, ctx))
        const format = toText(single(evaluate(args[1] || { t: 'empty' }, ctx)))
        if (isError(value)) return value
        return textFormat(value, format)
      },
    }
    // Functions that look at errors themselves.
    const TAKES_ERRORS = /^(IS|ERROR\.TYPE|ERRORTYPE|N$|T$|TYPE$)/
    function call(node, ctx) {
      if (OWN[node.name]) return OWN[node.name](node.args, ctx)
      let fn = lib
      for (const part of node.name.split('.')) fn = fn && fn[part]
      if (typeof fn !== 'function') return fail('#NAME?')
      const args = node.args.map((a) => evaluate(a, ctx))
      if (!TAKES_ERRORS.test(node.name)) {
        const bad = args.find((a) => isError(a))
        if (bad) return bad
      }
      // Dates go to formula.js as dates.
      try {
        const out = fn(...args)
        return out === undefined ? null : out
      } catch {
        return fail('#VALUE!')
      }
    }

    records.forEach((record, i) => {
      fields.forEach((f, col) => {
        if (!fx[col]) return
        const value = result(col, i + 2)
        if (isError(value)) results[i][f.id] = { text: ERRORS.includes(value.message) ? value.message : '#VALUE!', error: true }
        else results[i][f.id] = { text: toText(Array.isArray(value) ? value[0] : value), error: false }
      })
    })
    return results
  }

  // A column's formula as it reads on another row: relative row numbers
  // moved by `by` (=B2*C2 moved by 1 is =B3*C3), $ rows and text left alone.
  function shift(formula, by) {
    const text = String(formula || '').trim()
    if (!text) return ''
    const moved = text
      .split(/("(?:[^"]|"")*")/)
      .map((part, i) =>
        i % 2
          ? part
          : part.replace(/(^|[^\w.$])(\$?)([A-Za-z]{1,3})(\$?)(\d+)(?![\w.(])/g, (m, pre, ac, col, ar, row) => {
              if (ar) return m
              const n = Number(row) + by
              return n < 1 ? `${pre}#REF!` : `${pre}${ac}${col}${n}`
            }),
      )
      .join('')
    return moved.startsWith('=') ? moved : `=${moved}`
  }

  // ─── Following moves ────────────────────────────────────────────────
  // A formula after the sheet's columns or rows moved, as Calc changes it: a
  // cell keeps its reference wherever it goes, one that is gone reads #REF!,
  // and a range gets shorter when part of it is deleted. (When a move takes
  // something out of a range or puts something in it, the range stays where
  // it is.)
  //   change.cols   for each column, its new place (-1: deleted)
  //   change.rows   for each record, its new place among them (-1: deleted)
  //   change.filled true for a Function field's own formula, which is filled
  //                 down: its relative rows mean "this record", so only its $
  //                 rows follow
  // Where a..b goes, or null when all of it is gone.
  function span(list, a, b) {
    const kept = list.slice(a, b + 1).filter((n) => n >= 0)
    if (!kept.length) return null
    const [lo, hi] = [kept.reduce((x, y) => Math.min(x, y)), kept.reduce((x, y) => Math.max(x, y))]
    const mixed = list.some((n, i) => (i < a || i > b) && n >= lo && n <= hi)
    return mixed && kept.length === b - a + 1 ? [a, b] : [lo, hi]
  }
  function follow(formula, { cols = null, rows = null, filled = false }) {
    const text = String(formula || '')
    const gone = rows ? rows.filter((n) => n < 0).length : 0
    const colTo = (i) => (cols && i < cols.length ? cols[i] : i)
    const colSpan = (a, b) => {
      const [lo, hi] = [Math.min(a, b), Math.max(a, b)]
      if (!cols || hi >= cols.length) return [a, b]
      const to = span(cols, lo, hi)
      return to && (a <= b ? to : [to[1], to[0]])
    }
    // Row 1 is the headings; record i is row i + 2. Past the last record
    // there is nothing to follow, but deleting one moves it up.
    const rowTo = (r) => {
      if (!rows || r < 2) return r
      if (r - 2 >= rows.length) return r - gone
      return rows[r - 2] < 0 ? -1 : rows[r - 2] + 2
    }
    const rowSpan = (a, b) => {
      if (!rows) return [a, b]
      const [lo, hi] = [Math.min(a, b), Math.max(a, b)]
      const end = rows.length + 1
      let to = [rowTo(lo), rowTo(hi)]
      if (lo <= end && hi >= 2) {
        const inside = span(rows, Math.max(lo, 2) - 2, Math.min(hi, end) - 2)
        if (!inside && lo >= 2 && hi <= end) return null
        to = [lo < 2 ? lo : inside ? inside[0] + 2 : lo, hi > end ? hi - gone : inside ? inside[1] + 2 : 1]
      }
      return a <= b ? to : [to[1], to[0]]
    }
    // ($B$2:B2, a running total: the fixed end only moves up for records
    // deleted above it.)
    const fixedEnd = (r, isEnd) => {
      if (!rows || r < 2) return r
      const above = rows.slice(0, r - (isEnd ? 1 : 2)).filter((n) => n < 0).length
      return Math.max(1, r - above)
    }
    const CELL = '(\\$?)([A-Za-z]{1,3})(\\$?)(\\d+)'
    const REFERENCE = new RegExp(`(^|[^\\w.$])(?:${CELL}(?:(\\s*:\\s*)${CELL})?|(\\$?)([A-Za-z]{1,3})(\\s*:\\s*)(\\$?)([A-Za-z]{1,3}))(?![\\w.(])`, 'g')
    const change = (m, pre, d1, c1, f1, r1, colon, d2, c2, f2, r2, e1, n1, colon2, e2, n2) => {
      if (n1) {
        const to = colSpan(columnIndex(n1), columnIndex(n2))
        return to ? `${pre}${e1}${column(to[0])}${colon2}${e2}${column(to[1])}` : `${pre}#REF!`
      }
      if (!colon) {
        const col = colTo(columnIndex(c1))
        const row = filled && !f1 ? Number(r1) : rowTo(Number(r1))
        return col < 0 || row < 1 ? `${pre}#REF!` : `${pre}${d1}${column(col)}${f1}${row}`
      }
      const across = colSpan(columnIndex(c1), columnIndex(c2))
      let down = [Number(r1), Number(r2)]
      if (!filled || (f1 && f2)) down = rowSpan(...down)
      else if (f1) down[0] = fixedEnd(down[0], false)
      else if (f2) down[1] = fixedEnd(down[1], true)
      if (!across || !down) return `${pre}#REF!`
      return `${pre}${d1}${column(across[0])}${f1}${down[0]}${colon}${d2}${column(across[1])}${f2}${down[1]}`
    }
    return text
      .split(/("(?:[^"]|"")*")/)
      .map((part, i) => (i % 2 ? part : part.replace(REFERENCE, change)))
      .join('')
  }

  window.NoteFormulas = {
    compute,
    shift,
    follow,
    check(formula) {
      const text = String(formula || '').replace(/^\s*=/, '').trim()
      if (!text) return ''
      const found = compiled(formula)
      return found.problem || ''
    },
    column,
    hasLibrary: () => Boolean(window.formulajs),
  }
})()
