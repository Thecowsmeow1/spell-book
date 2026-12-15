/*
 * The Regex interpreter (from v7.3's tools.js). Its page: index.html; the helpers it
 * uses: ../_kit/tools-common.js.
 */
;(() => {
  const { el, labelled, input, tool, output, fail, copyToClipboard, copyButton } = window.SpellBookTools
  const grid = document.getElementById('tools-grid')
  // ── Regex interpreter and tester ───────────────────────────────────
  {
    const card = tool(
      'Regex interpreter',
      'See what a pattern means, piece by piece, and try it against text. JavaScript syntax; grep -P (PCRE) reads the same, grep -E (POSIX) lacks \\d, \\w, \\s and lookarounds.',
    )
    const pattern = input('pattern, e.g. ^(\\d{1,3}\\.){3}\\d{1,3}$')
    const flags = input('flags: g i m s', 'g')
    const row = el('div', 'tool-row')
    row.append(labelled('Pattern', pattern), labelled('Flags', flags))
    const text = el('textarea')
    text.placeholder = 'Text to test against…'
    text.spellcheck = false
    card.append(row, labelled('Test text', text))
    const breakdown = output(card)
    const matches = output(card)

    const CLASS_WORDS = {
      d: 'a digit (0-9)',
      D: 'anything but a digit',
      w: 'a word character (letter, digit or _)',
      W: 'anything but a word character',
      s: 'whitespace',
      S: 'anything but whitespace',
      b: 'a word boundary',
      B: 'not a word boundary',
      n: 'a newline',
      r: 'a carriage return',
      t: 'a tab',
      f: 'a form feed',
      v: 'a vertical tab',
      0: 'a NUL byte',
    }
    // Reads the pattern into [{ depth, token, meaning }] lines.
    const explain = (src) => {
      const lines = []
      let depth = 0
      let i = 0
      const push = (token, meaning) => lines.push({ depth, token, meaning })
      const quantifier = () => {
        const m = src.slice(i).match(/^(\*|\+|\?|\{(\d+)(,(\d*))?\})(\?)?/)
        if (!m) return ''
        i += m[0].length
        const lazy = m[5] ? ', as few as possible' : ''
        if (m[1] === '*') return `, zero or more times${lazy}`
        if (m[1] === '+') return `, one or more times${lazy}`
        if (m[1] === '?') return `, optionally${lazy}`
        if (m[3] === undefined) return `, exactly ${m[2]} times`
        if (m[4] === '') return `, ${m[2]} or more times${lazy}`
        return `, ${m[2]} to ${m[4]} times${lazy}`
      }
      const escapeMeaning = (ch, rest) => {
        if (CLASS_WORDS[ch]) return CLASS_WORDS[ch]
        if (/[1-9]/.test(ch)) return `what group ${ch} matched (back-reference)`
        if (ch === 'x') return `the character with hex code ${rest.slice(0, 2)}`
        if (ch === 'u') return `the Unicode character ${rest.slice(0, 4)}`
        if (ch === 'k') return 'what a named group matched (back-reference)'
        return `the literal character "${ch}"`
      }
      while (i < src.length) {
        const ch = src[i]
        if (ch === '\\') {
          const next = src[i + 1] || ''
          const rest = src.slice(i + 2)
          let token = `\\${next}`
          let width = 2
          if (next === 'x') width = 4
          else if (next === 'u') width = rest.startsWith('{') ? rest.indexOf('}') + 3 : 6
          else if (next === 'k' && rest.startsWith('<')) width = rest.indexOf('>') + 3
          token = src.slice(i, i + width)
          i += width
          push(token, escapeMeaning(next, rest) + quantifier())
          continue
        }
        if (ch === '[') {
          let j = i + 1
          if (src[j] === '^') j += 1
          if (src[j] === ']') j += 1
          while (j < src.length && src[j] !== ']') {
            if (src[j] === '\\') j += 1
            j += 1
          }
          const token = src.slice(i, j + 1)
          const negated = token.startsWith('[^')
          const body = token.slice(negated ? 2 : 1, -1)
          const items = []
          let k = 0
          while (k < body.length) {
            let item = body[k]
            if (item === '\\') {
              item = body.slice(k, k + 2)
              k += 2
            } else k += 1
            if (body[k] === '-' && k + 1 < body.length) {
              let end = body[k + 1]
              if (end === '\\') end = body.slice(k + 1, k + 3)
              items.push(`${item} through ${end}`)
              k += 1 + end.length
            } else if (item.startsWith('\\') && CLASS_WORDS[item[1]]) items.push(CLASS_WORDS[item[1]])
            else items.push(`"${item}"`)
          }
          i = j + 1
          push(token, `${negated ? 'any character except' : 'one of'}: ${items.join(', ')}${quantifier()}`)
          continue
        }
        if (ch === '(') {
          let token = '('
          let meaning = 'start of a capturing group'
          if (src.startsWith('(?:', i)) {
            token = '(?:'
            meaning = 'start of a group (not captured)'
          } else if (src.startsWith('(?=', i)) {
            token = '(?='
            meaning = 'followed by (lookahead, not consumed)'
          } else if (src.startsWith('(?!', i)) {
            token = '(?!'
            meaning = 'not followed by (negative lookahead)'
          } else if (src.startsWith('(?<=', i)) {
            token = '(?<='
            meaning = 'preceded by (lookbehind)'
          } else if (src.startsWith('(?<!', i)) {
            token = '(?<!'
            meaning = 'not preceded by (negative lookbehind)'
          } else if (src.startsWith('(?<', i)) {
            const end = src.indexOf('>', i)
            token = src.slice(i, end + 1)
            meaning = `start of a capturing group named "${src.slice(i + 3, end)}"`
          }
          i += token.length
          push(token, meaning)
          depth += 1
          continue
        }
        if (ch === ')') {
          depth = Math.max(0, depth - 1)
          i += 1
          push(')', `end of group${quantifier()}`)
          continue
        }
        if (ch === '|') {
          i += 1
          push('|', 'or')
          continue
        }
        if (ch === '^') {
          i += 1
          push('^', 'start of the text (or line, with the m flag)')
          continue
        }
        if (ch === '$') {
          i += 1
          push('$', 'end of the text (or line, with the m flag)')
          continue
        }
        if (ch === '.') {
          i += 1
          push('.', `any character except a newline (any character at all with the s flag)${quantifier()}`)
          continue
        }
        // A run of literal characters; a quantifier applies to the last one.
        let j = i
        while (j < src.length && !/[\\\[\](){}|^$.*+?]/.test(src[j])) j += 1
        if (j === i) {
          i += 1
          push(ch, 'the literal character')
          continue
        }
        const run = src.slice(i, j)
        i = j
        const q = quantifier()
        if (q && run.length > 1) {
          push(run.slice(0, -1), `the text "${run.slice(0, -1)}"`)
          push(run.slice(-1), `the character "${run.slice(-1)}"${q}`)
        } else push(run, `the text "${run}"${q}`)
      }
      return lines
    }
    const render = () => {
      const src = pattern.value
      if (!src) {
        breakdown.textContent = ''
        matches.textContent = ''
        return
      }
      let re
      try {
        re = new RegExp(src, flags.value.replace(/[^gimsuy]/g, ''))
      } catch (err) {
        fail(breakdown, err.message)
        matches.textContent = ''
        return
      }
      breakdown.className = 'tool-output'
      breakdown.replaceChildren()
      const table = el('table', 'terms-table')
      explain(src).forEach(({ depth, token, meaning }) => {
        const tr = el('tr')
        const td = el('td')
        td.style.paddingLeft = `${0.5 + depth * 1.2}rem`
        td.append(el('code', '', token))
        tr.append(td, el('td', '', meaning))
        table.append(tr)
      })
      breakdown.append(table)
      matches.className = 'tool-output'
      matches.replaceChildren()
      const subject = text.value
      if (!subject) return
      const global = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g')
      const found = [...subject.matchAll(global)]
      if (!found.length) {
        matches.append(el('div', 'notes', 'No match.'))
        return
      }
      matches.append(el('div', 'notes', `${found.length} match${found.length === 1 ? '' : 'es'}:`))
      const pre = el('pre', 'cmd')
      let last = 0
      found.forEach((m) => {
        if (m[0] === '') return
        pre.append(document.createTextNode(subject.slice(last, m.index)))
        pre.append(el('mark', '', m[0]))
        last = m.index + m[0].length
      })
      pre.append(document.createTextNode(subject.slice(last)))
      matches.append(pre)
      if (found.some((m) => m.length > 1 || m.groups)) {
        const t = el('table', 'terms-table')
        found.slice(0, 50).forEach((m, n) => {
          const tr = el('tr')
          tr.append(el('td', '', `#${n + 1}`))
          const groups = m.groups
            ? Object.entries(m.groups).map(([k, v]) => `${k} = ${v ?? ''}`)
            : m.slice(1).map((v, k) => `${k + 1} = ${v ?? ''}`)
          tr.append(el('td', '', groups.join(' · ')))
          t.append(tr)
        })
        matches.append(t)
      }
    }
    ;[pattern, flags, text].forEach((c) => c.addEventListener('input', render))
    window.__regexExplain = (src) => explain(src) // smoke tests
  }
})()
