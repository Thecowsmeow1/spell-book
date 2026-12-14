/*
 * The Number converter (from v7.3's tools.js). Its page: index.html; the helpers it
 * uses: ../_kit/tools-common.js.
 */
;(() => {
  const { el, labelled, input, tool, output, fail, copyToClipboard, copyButton } = window.SpellBookTools
  const grid = document.getElementById('tools-grid')
  // ── Number base converter ──────────────────────────────────────────
  {
    const card = tool(
      'Number converter',
      'Decimal, hexadecimal, octal and binary; type in any box. A number starting with 0x, 0o or 0b is read that way in any box (0b and more digits in the Hex box is hex). Underscores and big numbers are fine.',
    )
    const boxes = {
      dec: input('decimal, e.g. 4688'),
      hex: input('hex, e.g. 0x1250'),
      oct: input('octal, e.g. 0o11120'),
      bin: input('binary, e.g. 0b1001001010000'),
    }
    const row = el('div', 'tool-row')
    row.append(
      labelled('Decimal', boxes.dec),
      labelled('Hex', boxes.hex),
      labelled('Octal', boxes.oct),
      labelled('Binary', boxes.bin),
    )
    card.append(row)
    const out = output(card)
    const radix = { dec: 10, hex: 16, oct: 8, bin: 2 }
    const NAMES = { 10: 'decimal', 16: 'hex', 8: 'octal', 2: 'binary' }
    // Returns { value, base }: a prefix says the base, whichever box it's
    // typed in (in the Hex box 0b… is digits).
    const parse = (text, base) => {
      let t = text.trim().replace(/_/g, '').toLowerCase()
      let negative = false
      if (t.startsWith('-')) {
        negative = true
        t = t.slice(1)
      }
      const prefixed = t.match(base === 16 ? /^0[xo]/ : /^0[xob]/)
      if (prefixed) {
        base = { '0x': 16, '0o': 8, '0b': 2 }[prefixed[0]]
        t = t.slice(2)
      }
      if (!t) return null
      const digits = { 10: /^[0-9]+$/, 16: /^[0-9a-f]+$/, 8: /^[0-7]+$/, 2: /^[01]+$/ }[base]
      if (!digits.test(t)) throw new Error(`Not a valid ${NAMES[base]} number.`)
      const prefix = { 16: '0x', 8: '0o', 2: '0b', 10: '' }[base]
      const value = BigInt(prefix + t)
      return { value: negative ? -value : value, base }
    }
    const render = (value, readAs) => {
      const abs = value < 0n ? -value : value
      const bits = abs === 0n ? 1 : abs.toString(2).length
      const lines = [...(readAs ? [`Read as ${NAMES[readAs]}: ${value} in decimal`] : []), `${bits} bit${bits === 1 ? '' : 's'}`]
      if (abs < 0x110000n && abs >= 0x20n) lines.push(`Unicode: ${String.fromCodePoint(Number(abs))}`)
      if (abs <= 0xffffffffffffffffn) {
        const hex = abs.toString(16).padStart(Math.ceil(bits / 8) * 2, '0')
        const bytes = hex.match(/../g)
        lines.push(`Bytes big-endian: ${bytes.join(' ')}`)
        lines.push(`Bytes little-endian: ${[...bytes].reverse().join(' ')}`)
      }
      if (value < 0n && abs <= 0x80000000n) lines.push(`Two's complement 32-bit: 0x${((1n << 32n) + value).toString(16)}`)
      if (value >= 0x80000000n && value <= 0xffffffffn) lines.push(`As signed 32-bit: ${value - (1n << 32n)}`)
      out.className = 'tool-output'
      out.textContent = lines.join('\n')
    }
    Object.entries(boxes).forEach(([key, box]) => {
      box.addEventListener('input', () => {
        const clearOthers = () =>
          Object.entries(boxes).forEach(([k, b]) => {
            if (k !== key) b.value = ''
          })
        try {
          const read = parse(box.value, radix[key])
          if (read === null) {
            clearOthers()
            out.textContent = ''
            return
          }
          const { value, base } = read
          const sign = value < 0n ? '-' : ''
          const abs = value < 0n ? -value : value
          Object.entries(boxes).forEach(([k, b]) => {
            if (k !== key) b.value = sign + abs.toString(radix[k])
          })
          render(value, base === radix[key] ? 0 : base)
        } catch (err) {
          clearOthers()
          fail(out, err.message)
        }
      })
    })
  }
})()
