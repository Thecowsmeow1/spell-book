/*
 * KQL and Lucene searches for template sections (note-blocks.js, the choice
 * beside a section's search box). Both are the ones Kibana's search bar has:
 *
 *   KQL (Kibana Query Language)
 *     dc01 web            either word, in any field
 *     "domain controller" the words in a row
 *     host: dc*           a field, with * for any characters
 *     host: (dc01 or web) and not kind: test
 *     port >= 400         also > < <=, for numbers, dates, IP addresses, text
 *     host: *             has any value
 *
 *   Lucene
 *     dc01 web            either word (AND, OR, NOT, &&, ||, !, + and - too)
 *     host:dc*  h?st      * any characters, ? one
 *     host:/dc0[1-3]/     a regular expression for a whole word or value
 *     contoler~  web~1    words spelled like it, up to 1 or 2 letters off
 *     "shell web"~3       the words near each other
 *     port:[80 TO 443]    from 80 to 443 ({ } leaves the end out; * is no end)
 *     port:>400  _exists_:host
 *
 * Differences from Kibana, where there is no index behind it: capitals never
 * matter, a field can be written without its spaces (ip_address), a term also
 * finds an IP address in a range (10.0.0.0/24), and dates may be short
 * (2026-12) or counted from now (now-7d).
 *
 * parse(text, lang, fields) gives a test for one record, or throws an Error
 * whose message is for the person typing. fields: [{ name, type, value(record)
 * → text }]. No page elements here.
 */
;(() => {
  const WORD = '[\\p{L}\\p{N}_]'
  const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
  const fail = (message) => {
    throw new Error(message)
  }

  // ─── Values ─────────────────────────────────────────────────────────
  // What a term can be compared with: the whole value, the parts between
  // spaces, and the words in those.
  const parts = new Map()
  function partsOf(value) {
    let list = parts.get(value)
    if (list) return list
    const set = new Set([value])
    value.split(/[\s,;|]+/).forEach((w) => w && set.add(w))
    ;(value.match(/[\p{L}\p{N}_]+/gu) || []).forEach((w) => set.add(w))
    list = [...set]
    if (parts.size > 100000) parts.clear()
    parts.set(value, list)
    return list
  }
  const wordsOf = (value) => value.toLowerCase().match(/[\p{L}\p{N}_]+/gu) || []

  const IP = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/
  function ipOf(text) {
    const m = IP.exec(text.trim())
    if (!m || m.slice(1).some((n) => Number(n) > 255)) return NaN
    return m.slice(1).reduce((sum, n) => sum * 256 + Number(n), 0)
  }
  const numberOf = (text) => (/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(text.trim()) ? Number(text) : NaN)

  // A date, or the first (or last) moment of a short one: 2026-12-11,
  // 2026-12, 2026, with a time, or now, now-7d, now-1h.
  function dateOf(text, last = false) {
    const t = text.trim()
    const now = /^now(?:([-+])(\d+)([smhdwMy]))?(?:\/([hdwMy]))?$/.exec(t)
    if (now) {
      const d = new Date()
      if (now[1]) {
        const n = Number(now[2]) * (now[1] === '-' ? -1 : 1)
        const unit = now[3]
        if (unit === 'M') d.setMonth(d.getMonth() + n)
        else if (unit === 'y') d.setFullYear(d.getFullYear() + n)
        else d.setTime(d.getTime() + n * { s: 1e3, m: 6e4, h: 36e5, d: 864e5, w: 6048e5 }[unit])
      }
      if (now[4]) {
        const u = now[4]
        d.setMinutes(0, 0, 0)
        if (u !== 'h') d.setHours(0)
        if (u === 'w') d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
        if (u === 'M' || u === 'y') d.setDate(1)
        if (u === 'y') d.setMonth(0)
        if (last) {
          if (u === 'h') d.setHours(d.getHours() + 1)
          else if (u === 'M') d.setMonth(d.getMonth() + 1)
          else if (u === 'y') d.setFullYear(d.getFullYear() + 1)
          else d.setDate(d.getDate() + (u === 'w' ? 7 : 1))
          return d.getTime() - 1
        }
      }
      return d.getTime()
    }
    const m = /^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2})(?:[T ](\d{1,2})(?::(\d{2})(?::(\d{2}))?)?)?)?)?$/.exec(t)
    if (!m) return NaN
    const [y, mo, d, h, mi, s] = m.slice(1).map((n) => (n === undefined ? undefined : Number(n)))
    if (!last) return new Date(y, (mo || 1) - 1, d || 1, h || 0, mi || 0, s || 0).getTime()
    const end =
      mo === undefined ? new Date(y + 1, 0, 1)
      : d === undefined ? new Date(y, mo, 1)
      : h === undefined ? new Date(y, mo - 1, d + 1)
      : mi === undefined ? new Date(y, mo - 1, d, h + 1)
      : s === undefined ? new Date(y, mo - 1, d, h, mi + 1)
      : new Date(y, mo - 1, d, h, mi, s + 1)
    return end.getTime() - 1
  }

  // value (op) bound. Numbers, dates and addresses are compared as such when
  // both are; a number field's bound has to be one.
  function comparison(op, bound, field) {
    const last = op === '>' || op === '<='
    const check = (a, b) => (op === '>' ? a > b : op === '>=' ? a >= b : op === '<' ? a < b : a <= b)
    const asDate = dateOf(bound, last)
    if (field.type === 'datetime') {
      if (Number.isNaN(asDate)) fail(`“${bound}” isn’t a date. Try 2026-12-11, "2026-12-11 14:30" or now-7d.`)
      return (value) => value !== '' && check(dateOf(value), asDate)
    }
    const asNumber = numberOf(bound)
    if (field.type === 'number') {
      if (Number.isNaN(asNumber)) fail(`“${field.name}” holds numbers, and “${bound}” isn’t one.`)
      return (value) => value !== '' && check(Number.parseFloat(value), asNumber)
    }
    const asIp = ipOf(bound)
    const asText = bound.toLowerCase()
    const full = /-|^now/.test(bound)
    return (value) => {
      if (!value) return false
      if (!Number.isNaN(asNumber)) return check(numberOf(value), asNumber)
      if (!Number.isNaN(asIp)) return check(ipOf(value), asIp)
      if (full && !Number.isNaN(asDate)) return check(dateOf(value), asDate)
      return check(value.toLowerCase().localeCompare(asText, undefined, { numeric: true }), 0)
    }
  }

  // ─── Terms ──────────────────────────────────────────────────────────
  const YES = /^(true|yes|ticked|checked|1)$/i
  const NO = /^(false|no|unticked|unchecked|0)$/i

  // A word or phrase as typed, at the edges of words.
  function plain(text) {
    const t = text.trim()
    if (!t) return () => false
    const range = /^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/.exec(t)
    if (range && !Number.isNaN(ipOf(range[1])) && Number(range[2]) <= 32) {
      const size = 2 ** (32 - Number(range[2]))
      const net = Math.floor(ipOf(range[1]) / size)
      return (value) => (value.match(/(?<![\d.])\d{1,3}(?:\.\d{1,3}){3}(?![\d.])/g) || []).some((ip) => Math.floor(ipOf(ip) / size) === net)
    }
    const start = new RegExp(`^${WORD}`, 'u').test(t) ? `(?<!${WORD})` : ''
    const end = new RegExp(`${WORD}$`, 'u').test(t) ? `(?!${WORD})` : ''
    const pattern = new RegExp(start + t.split(/\s+/).map(escapeRegExp).join('\\s+') + end, 'iu')
    return (value) => pattern.test(value)
  }
  // pieces: text, and { any: '*' or '?' } between.
  function wild(pieces) {
    const build = (any, one) => pieces.map((p) => (typeof p === 'string' ? escapeRegExp(p) : p.any === '*' ? `${any}*` : one)).join('')
    const tests = [
      new RegExp(`^${build('[\\s\\S]', '[\\s\\S]')}$`, 'iu'),
      new RegExp(`(?:^|[\\s,;|])${build('[^\\s,;|]', '[^\\s,;|]')}(?=$|[\\s,;|])`, 'iu'),
      new RegExp(`(?<!${WORD})${build(WORD, WORD)}(?!${WORD})`, 'iu'),
    ]
    return (value) => value !== '' && tests.some((t) => t.test(value))
  }
  function regex(source) {
    let pattern
    try {
      pattern = new RegExp(`^(?:${source})$`, 'ius')
    } catch {
      try {
        pattern = new RegExp(`^(?:${source})$`, 'is')
      } catch {
        fail(`/${source}/ isn’t a regular expression that can be read.`)
      }
    }
    return (value) => value !== '' && partsOf(value).some((p) => pattern.test(p))
  }
  // Letters added, left out, changed or swapped between two words, up to max.
  function within(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return false
    let [two, one] = [[], Array.from({ length: b.length + 1 }, (_, j) => j)]
    for (let i = 1; i <= a.length; i++) {
      const row = [i]
      let least = i
      for (let j = 1; j <= b.length; j++) {
        let n = Math.min(one[j] + 1, row[j - 1] + 1, one[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) n = Math.min(n, two[j - 2] + 1)
        row.push(n)
        least = Math.min(least, n)
      }
      if (least > max) return false
      ;[two, one] = [one, row]
    }
    return one[b.length] <= max
  }
  function fuzzy(word, edits) {
    const w = word.toLowerCase()
    const max = edits === null ? (w.length < 3 ? 0 : w.length < 6 ? 1 : 2) : Math.min(2, edits)
    return (value) => partsOf(value).some((p) => p.length <= w.length + max && within(w, p.toLowerCase(), max))
  }
  // The words within `slop` other words of each other.
  function nearby(text, slop) {
    const want = wordsOf(text)
    if (want.length < 2) return plain(text)
    return (value) => {
      const words = wordsOf(value)
      const places = want.map((w) => words.flatMap((x, i) => (x === w ? [i] : [])))
      if (places.some((p) => !p.length)) return false
      return places[0].some((first) => {
        // From each first word, the nearest of the others.
        const at = places.map((p) => p.reduce((best, i) => (Math.abs(i - first) < Math.abs(best - first) ? i : best)))
        return new Set(at).size === at.length && Math.max(...at) - Math.min(...at) - (want.length - 1) <= slop
      })
    }
  }

  // ─── Fields ─────────────────────────────────────────────────────────
  const squash = (name) => name.toLowerCase().replace(/[\s_.-]+/g, '')
  function fieldsNamed(name, all) {
    const exact = all.filter((f) => f.name.toLowerCase() === name.trim().toLowerCase())
    if (exact.length) return exact
    const pattern = new RegExp(`^${squash(name).split('*').map(escapeRegExp).join('.*')}$`, 'u')
    const found = all.filter((f) => pattern.test(squash(f.name)))
    if (!found.length) fail(`There is no field “${name}”. The fields: ${all.map((f) => f.name).join(', ')}.`)
    return found
  }
  // A term in some fields (null: in any). term: { test, text } or { exists }.
  function inFields(fields, all, term) {
    if (term.exists) return (record) => (fields || all).some((f) => f.value(record) !== '')
    const tests = (fields || all.filter((f) => f.type !== 'checkbox')).map((f) => {
      if (f.type === 'checkbox') {
        const want = YES.test(term.text || '') ? true : NO.test(term.text || '') ? false : null
        if (want === null) fail(`“${f.name}” is a checkbox: use true or false.`)
        return (record) => Boolean(f.value(record)) === want
      }
      const dates = f.type === 'datetime'
      return (record) => {
        const value = f.value(record)
        return term.test(dates ? value.replace('T', ' ') : value) || (dates && term.test(value))
      }
    })
    return (record) => tests.some((t) => t(record))
  }
  function compareIn(fields, op, bound) {
    if (!bound) fail(`Type a value after ${op}`)
    const tests = fields.map((f) => [f, comparison(op, bound, f)])
    return (record) => tests.some(([f, t]) => t(f.value(record)))
  }
  const both = (a, b) => (r) => a(r) && b(r)
  const either = (a, b) => (r) => a(r) || b(r)
  const not = (a) => (r) => !a(r)

  // ─── KQL ────────────────────────────────────────────────────────────
  // Tokens: { t: '(' ')' ':' '>' … }, { t: 'str', text } and { t: 'word',
  // text, pieces (text with its *), raw }.
  function kqlTokens(text) {
    const out = []
    let i = 0
    while (i < text.length) {
      const c = text[i]
      if (/\s/.test(c)) {
        i++
        continue
      }
      const op = /^(>=|<=|[()>:<])/.exec(text.slice(i))
      if (op) {
        out.push({ t: op[0] })
        i += op[0].length
        continue
      }
      if (c === '{' || c === '}') fail('Curly brackets are for nested fields, which templates don’t have.')
      if (c === '"') {
        const [value, next] = quoted(text, i)
        out.push({ t: 'str', text: value })
        i = next
        continue
      }
      const from = i
      const pieces = ['']
      while (i < text.length && !/[\s()"<>]/.test(text[i])) {
        // A colon ends a field's name, but can be in a value (10:30, an
        // IPv6 address).
        if (text[i] === ':') {
          const inValue = out.length && out[out.length - 1].t !== 'word' && /^(:|>=?|<=?)$/.test(out[out.length - 1].t) && /\S/.test(text[i + 1] || ' ')
          if (!inValue) break
        }
        if (text[i] === '\\' && i + 1 < text.length) {
          pieces[pieces.length - 1] += text[i + 1]
          i += 2
          continue
        }
        if (text[i] === '*') pieces.push({ any: '*' }, '')
        else pieces[pieces.length - 1] += text[i]
        i++
      }
      if (i === from) {
        i++
        continue
      }
      out.push({ t: 'word', raw: text.slice(from, i), text: pieces.map((p) => (typeof p === 'string' ? p : p.any)).join(''), pieces })
    }
    return out
  }
  function quoted(text, at) {
    let value = ''
    let i = at + 1
    while (i < text.length && text[i] !== '"') {
      if (text[i] === '\\' && i + 1 < text.length) i++
      value += text[i]
      i++
    }
    if (i >= text.length) fail('A quote (") is missing its other half.')
    return [value, i + 1]
  }
  const termOf = (token) => {
    if (token.t === 'str') return { test: plain(token.text), text: token.text }
    if (token.pieces.length > 1) return token.text === '*' ? { exists: true } : { test: wild(token.pieces.filter(Boolean)), text: token.text }
    return { test: plain(token.text), text: token.text }
  }

  function parseKql(text, all) {
    const tokens = kqlTokens(text)
    let at = 0
    const peek = (n = 0) => tokens[at + n]
    const is = (t, n = 0) => Boolean(peek(n)) && peek(n).t === t
    const isWord = (word) => is('word') && peek().raw.toLowerCase() === word
    const isValue = (n = 0) => is('word', n) || is('str', n)
    const isOperator = (token) => /^(and|or|not)$/i.test(token.raw || '')

    // fields: set inside host: ( … ).
    function orExpr(fields) {
      let left = andExpr(fields)
      while (isWord('or')) {
        at++
        left = either(left, andExpr(fields))
      }
      return left
    }
    function andExpr(fields) {
      let left = notExpr(fields)
      while (isWord('and')) {
        at++
        left = both(left, notExpr(fields))
      }
      return left
    }
    function notExpr(fields) {
      if (isWord('not')) {
        at++
        return not(notExpr(fields))
      }
      return primary(fields)
    }
    function group(fields) {
      at++
      const inner = orExpr(fields)
      if (!is(')')) fail(peek() ? needJoin() : 'A bracket is missing its other half.')
      at++
      return inner
    }
    const needJoin = () => 'Put “and” or “or” between the conditions.'
    // Words in a row: any of them.
    function words(fields) {
      const list = []
      while (isValue() && !isOperator(peek())) {
        if (is(':', 1) || is('>', 1) || is('<', 1) || is('>=', 1) || is('<=', 1)) fail(needJoin())
        list.push(inFields(fields, all, termOf(peek())))
        at++
        if (tokens[at - 1].t === 'str') break
      }
      return list.reduce(either)
    }
    function primary(fields) {
      const token = peek()
      if (!token) fail(at ? `Something is missing after “${tokens[at - 1].raw || tokens[at - 1].t}”.` : 'Type something to search for.')
      if (token.t === '(') return group(fields)
      if (!isValue() || isOperator(token)) fail(`“${token.raw || token.t}” isn’t expected there.`)
      const next = peek(1)
      if (!fields && next && /^(:|>=?|<=?)$/.test(next.t)) {
        at += 2
        const named = fieldsNamed(token.text, all)
        if (next.t !== ':') {
          if (!isValue()) fail(`Type a value after “${token.text} ${next.t}”.`)
          return compareIn(named, next.t, tokens[at++].text)
        }
        if (is('(')) return group(named)
        if (!isValue() || isOperator(peek())) fail(`Type a value after “${token.text}:”.`)
        return words(named)
      }
      return words(fields)
    }
    const test = orExpr(null)
    if (at < tokens.length) fail(is(')') ? 'A bracket is missing its other half.' : needJoin())
    return test
  }

  // ─── Lucene ─────────────────────────────────────────────────────────
  function parseLucene(text, all) {
    let i = 0
    const space = () => {
      while (/\s/.test(text[i] || '')) i++
    }
    const ended = () => {
      space()
      return i >= text.length
    }
    const eat = (pattern) => {
      space()
      const m = pattern.exec(text.slice(i))
      if (m) i += m[0].length
      return m
    }
    const isNext = (pattern) => {
      space()
      return pattern.test(text.slice(i))
    }
    const AND = /^(AND(?=[\s()]|$)|&&)/
    const OR = /^(OR(?=[\s()]|$)|\|\|)/
    const NOT = /^(NOT(?=[\s()]|$)|!)/

    // With no operator between them any of the conditions will do, except
    // that +these must and -these (or NOT these) must not match.
    function list(fields) {
      const items = []
      let joined = false
      while (!ended() && text[i] !== ')') {
        const item = chain(fields)
        items.push({ ...item, plainOr: joined })
        joined = Boolean(eat(OR))
        if (joined && (ended() || text[i] === ')')) fail('Something is missing after “OR”.')
      }
      if (!items.length) fail('Type something to search for.')
      const must = items.filter((x) => x.must).map((x) => x.test)
      const never = items.filter((x) => x.never && !x.plainOr).map((x) => x.test)
      const any = items.filter((x) => !x.must && !(x.never && !x.plainOr)).map((x) => (x.never ? not(x.test) : x.test))
      return (r) => must.every((t) => t(r)) && !never.some((t) => t(r)) && (must.length > 0 || !any.length || any.some((t) => t(r)))
    }
    // One condition, or some joined with AND.
    function chain(fields) {
      const first = unary(fields)
      if (!isNext(AND)) return first
      let test = first.never ? not(first.test) : first.test
      while (eat(AND)) {
        if (ended() || text[i] === ')') fail('Something is missing after “AND”.')
        const next = unary(fields)
        test = both(test, next.never ? not(next.test) : next.test)
      }
      return { test }
    }
    function unary(fields) {
      if (eat(NOT) || eat(/^-(?=\S)/)) {
        const inner = unary(fields)
        return { test: inner.test, never: !inner.never }
      }
      if (eat(/^\+(?=\S)/)) return { test: clause(fields), must: true }
      return { test: clause(fields) }
    }
    function clause(fields) {
      if (ended()) fail('Something is missing at the end.')
      if (!fields) {
        // A field's name, its spaces written as they are after a \ or in quotes.
        const m = /^("(?:[^"\\]|\\.)*"|(?:[^\s"():[\]{}/~^!&|<>+-]|\\.)(?:[^\s"():[\]{}/~^<>]|\\.)*):/.exec(text.slice(i))
        if (m) {
          const name = m[1].replace(/^"|"$/g, '').replace(/\\(.)/g, '$1')
          i += m[0].length
          if (name === '_exists_') {
            const field = eat(/^("(?:[^"\\]|\\.)*"|(?:[^\s()\\]|\\.)+)/)
            if (!field) fail('Type a field’s name after “_exists_:”.')
            return inFields(fieldsNamed(field[0].replace(/^"|"$/g, '').replace(/\\(.)/g, '$1'), all), all, { exists: true })
          }
          const named = fieldsNamed(name, all)
          if (ended() || text[i] === ')') fail(`Type a value after “${name}:”.`)
          return value(named)
        }
      }
      return value(fields)
    }
    // ^2 (how much a match counts) changes nothing here: nothing is ranked.
    const boost = (test) => {
      const m = /^\^[\d.]+/.exec(text.slice(i))
      if (m) i += m[0].length
      return test
    }
    function value(fields) {
      space()
      const c = text[i]
      if (c === '(') {
        i++
        const inner = list(fields)
        if (ended() || text[i] !== ')') fail('A bracket is missing its other half.')
        i++
        return boost(inner)
      }
      if (c === ')') fail('A bracket is missing its other half.')
      if (c === '"') {
        const [phrase, next] = quoted(text, i)
        i = next
        const near = /^~(\d+)/.exec(text.slice(i))
        if (near) i += near[0].length
        return boost(inFields(fields, all, { test: near ? nearby(phrase, Number(near[1])) : plain(phrase), text: phrase }))
      }
      if (c === '/') {
        const m = /^\/((?:[^/\\]|\\.)+)\//s.exec(text.slice(i))
        if (!m) fail('A regular expression needs a / at each end.')
        i += m[0].length
        return boost(inFields(fields, all, { test: regex(m[1]), text: m[1] }))
      }
      if (c === '[' || c === '{') return boost(range(fields))
      const compare = /^(>=|<=|>|<)\s*/.exec(text.slice(i))
      if (compare) {
        if (!fields) fail(`Put a field’s name before ${compare[1]}, as in port:${compare[1]}400.`)
        i += compare[0].length
        return compareIn(fields, compare[1], bound())
      }
      return term(fields)
    }
    // An end of a range: a word, or text in quotes.
    function bound() {
      space()
      if (text[i] === '"') {
        const [v, next] = quoted(text, i)
        i = next
        return v
      }
      const m = /^(?:[^\s()[\]{}\\]|\\.)+/.exec(text.slice(i))
      if (!m) fail('A value is missing.')
      i += m[0].length
      return m[0].replace(/\\(.)/g, '$1')
    }
    function range(fields) {
      if (!fields) fail('Put a field’s name before a range, as in port:[80 TO 443].')
      const from = text[i] === '[' ? '>=' : '>'
      i++
      const low = bound()
      if (!eat(/^TO(?=\s)/)) fail('A range needs TO in it, as in [80 TO 443].')
      const high = bound()
      const close = eat(/^[\]}]/)
      if (!close) fail('A range ends with ] or }.')
      const tests = []
      if (low !== '*') tests.push([from, low])
      if (high !== '*') tests.push([close[0] === ']' ? '<=' : '<', high])
      if (!tests.length) return inFields(fields, all, { exists: true })
      // Both ends for the same field's value.
      return fields.map((f) => tests.map(([op, v]) => compareIn([f], op, v)).reduce(both)).reduce(either)
    }
    function term(fields) {
      const pieces = ['']
      const from = i
      while (i < text.length && !/[\s()"[\]{}^~]/.test(text[i])) {
        // (A colon here is in the value: 10:30, or an IPv6 address.)
        if (!fields && text[i] === ':') fail(`Put “${text.slice(from).split(/\s/)[0]}” in quotes, or a \\ before its colon.`)
        if (text[i] === '\\' && i + 1 < text.length) {
          pieces[pieces.length - 1] += text[i + 1]
          i += 2
          continue
        }
        if (text[i] === '*' || text[i] === '?') pieces.push({ any: text[i] }, '')
        else pieces[pieces.length - 1] += text[i]
        i++
      }
      if (i === from) fail(`“${text[i]}” isn’t expected there.`)
      const typed = pieces.map((p) => (typeof p === 'string' ? p : p.any)).join('')
      const like = /^~(\d*(?:\.\d+)?)/.exec(text.slice(i))
      if (like) {
        i += like[0].length
        if (pieces.length > 1) fail('Use ~ or wildcards in a word, not both.')
        return boost(inFields(fields, all, { test: fuzzy(typed, like[1] === '' ? null : Math.floor(Number(like[1]))), text: typed }))
      }
      if (typed === '*') return boost(inFields(fields, all, { exists: true }))
      return boost(inFields(fields, all, { test: pieces.length > 1 ? wild(pieces.filter(Boolean)) : plain(typed), text: typed }))
    }

    const test = list(null)
    if (!ended()) fail('A bracket is missing its other half.')
    return test
  }

  window.NoteQuery = { parse: (text, lang, fields) => (lang === 'kql' ? parseKql : parseLucene)(text, fields) }
})()
