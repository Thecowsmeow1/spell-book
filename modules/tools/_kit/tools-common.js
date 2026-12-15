/*
 * The helpers the tools that came with Spell Book share (from v7.3's
 * tools.js): el, labelled, input, tool (a card with a heading and a line about
 * it, added to #tools-grid), output, fail, copyToClipboard and copyButton, as
 * window.SpellBookTools. Copying goes through kit.js.
 */
;(() => {
  const grid = document.getElementById('tools-grid')
  if (!grid) return

  const el = (tag, className, text) => {
    const node = document.createElement(tag)
    if (className) node.className = className
    if (text !== undefined) node.textContent = text
    return node
  }
  const labelled = (text, control) => {
    const label = el('label')
    label.append(el('span', '', text), control)
    return label
  }
  const input = (placeholder, value = '') => {
    const i = el('input')
    i.type = 'text'
    i.placeholder = placeholder
    i.value = value
    i.autocomplete = 'off'
    i.spellcheck = false
    return i
  }
  const tool = (title, blurb) => {
    const card = el('section', 'tool')
    card.append(el('h2', '', title), el('div', 'notes', blurb))
    grid.append(card)
    return card
  }
  const output = (card) => {
    const out = el('div', 'tool-output')
    card.append(out)
    return out
  }
  const fail = (out, message) => {
    out.className = 'tool-output error'
    out.textContent = message
  }
  // Copies, and says so on the button for a moment.
  const copyToClipboard = (button, text) => {
    const done = (label) => {
      button.textContent = label
      setTimeout(() => (button.textContent = 'Copy'), 1500)
    }
    if (!navigator.clipboard) return done('Copy failed')
    navigator.clipboard.writeText(text).then(() => done('Copied'), () => done('Copy failed'))
  }
  const copyButton = (text) => {
    const b = el('button', 'btn secondary sm', 'Copy')
    b.type = 'button'
    b.addEventListener('click', () => copyToClipboard(b, typeof text === 'function' ? text() : text))
    return b
  }
  // Shared with the other scripts of this module.
  window.SpellBookTools = { el, labelled, input, tool, output, fail, copyToClipboard, copyButton }

})()
