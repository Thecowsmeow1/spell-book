/*
 * Settings → Tools: the tools folder (pick it once, then Rescan after adding
 * a tool's folder), and every tool with a switch to show it on the Tools tab;
 * folder tools also have Trusted and, when the folder has several pages,
 * which one to open. tools-registry.js keeps it all.
 */
;(() => {
  const T = window.SpellBookTools
  if (!T || !T.registry) return
  const registry = T.registry
  const el = (tag, cls, text) => {
    const node = document.createElement(tag)
    if (cls) node.className = cls
    if (text != null) node.textContent = text
    return node
  }
  const button = (text, title) => {
    const b = el('button', 'btn secondary sm', text)
    b.type = 'button'
    if (title) b.title = title
    return b
  }

  let section = null
  let folderPanel, search, rows, reset, count, trustAll, untrustAll, sandboxBox, listHint
  function build(root) {
    section = root
    root.classList.add('tools-settings')

    folderPanel = window.SpellBookFolders.panel(root, registry.finder, {
      hint:
        'Put a tool’s folder in <code>modules/tools/</code>: anything with an HTML page, such as CyberChef. ' +
        'Pick that folder once here and Spell Book lists its tools in <code>tools-list.js</code>, which then loads by itself. ' +
        'After adding or removing a folder, press <strong>Rescan</strong>. Through the database server, new folders show by themselves.',
    })
    const listGroup = el('div', 'tools-settings-group')
    const head = el('div', 'tools-settings-head')
    head.append(el('h3', '', 'Tools'))
    count = el('span', 'tools-settings-count')
    head.append(count)
    listHint = el('p', 'form-hint')
    const sandboxLabel = el('label', 'tools-settings-trust tools-sandbox-switch')
    sandboxBox = el('input')
    sandboxBox.type = 'checkbox'
    sandboxLabel.append(sandboxBox, el('span', '', 'Sandbox tools (don’t trust them by default)'))
    sandboxLabel.title = 'Run each tool sandboxed unless you tick Trusted for it'
    search = el('input', 'tools-settings-search')
    search.type = 'search'
    search.placeholder = 'Search tools…'
    search.setAttribute('aria-label', 'Search tools')
    search.autocomplete = 'off'
    const trustActions = el('div', 'tools-folder-actions tools-trust-actions')
    trustAll = button('Trust All…', 'Run every folder tool without the sandbox')
    untrustAll = button('Untrust All', 'Run every folder tool in the sandbox again')
    trustActions.append(trustAll, untrustAll)
    rows = el('div', 'tools-settings-rows')
    reset = button('Default Order', 'Put the tools back in their first order')
    listGroup.append(head, sandboxLabel, listHint, trustActions, search, rows, reset)

    root.append(listGroup)

    search.addEventListener('input', renderRows)
    search.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && search.value) {
        e.preventDefault()
        e.stopPropagation()
        search.value = ''
        renderRows()
      }
    })
    reset.addEventListener('click', () => registry.resetOrder())
    trustAll.addEventListener('click', () => {
      const n = registry.folders().length
      if (
        !confirm(
          `Trust all ${n} folder tool${n === 1 ? '' : 's'}?\n\nThey will run as part of Spell Book instead of in a sandbox, so they can use the browser’s storage, and any of them could read or change all of your Spell Book data. Only do this if every tool in modules/tools came from a source you trust.`,
        )
      )
        return
      registry.setAllTrusted(true)
    })
    untrustAll.addEventListener('click', () => registry.setAllTrusted(false))
    sandboxBox.addEventListener('change', () => registry.setSandboxByDefault(sandboxBox.checked))
    renderRows()
  }

  const renderFolder = () => folderPanel && folderPanel.render()

  function renderRows() {
    if (!section) return
    const all = registry.all()
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean)
    const found = all.filter((t) => words.every((w) => `${t.title} ${t.about} ${t.id}`.toLowerCase().includes(w)))
    const on = all.filter((t) => registry.isOn(t.id)).length
    count.textContent = `${on} of ${all.length} shown`
    rows.replaceChildren(
      ...found.map((t) => {
        const row = el('div', 'tools-settings-row')
        const label = el('label', 'tools-settings-name')
        const box = el('input')
        box.type = 'checkbox'
        box.checked = registry.isOn(t.id)
        box.addEventListener('change', () => registry.setOn(t.id, box.checked))
        const names = el('span', 'tools-settings-names')
        const title = el('strong', '', t.title)
        if (t.folder && !t.kit) {
          const tag = el('span', 'tool-external-tag', 'External')
          tag.title = 'External: not made for Spell Book. It works as it is, but a Compendium note doesn’t keep what you type in it, and its fields can’t take the note’s variables'
          title.append(tag)
        }
        names.append(title, el('span', 'tools-settings-about', t.folder ? `${t.about ? `${t.about} · ` : ''}modules/tools/${t.folder}` : t.about || 'Built in'))
        label.append(box, names)
        row.append(label)
        if (t.folder) {
          const info = registry.folder(t.folder)
          const extra = el('div', 'tools-settings-extra')
          if (info && info.pages.length > 1) {
            const pick = el('select')
            pick.setAttribute('aria-label', `Page of ${t.title}`)
            pick.title = 'The page the tool opens'
            info.pages.forEach((page) => {
              const option = el('option', '', page)
              option.value = page
              pick.append(option)
            })
            pick.value = info.page
            pick.addEventListener('change', () => registry.setPage(t.folder, pick.value))
            extra.append(pick)
          }
          const trust = el('label', 'tools-settings-trust')
          const tick = el('input')
          tick.type = 'checkbox'
          tick.checked = registry.trustedOwn(t.folder)
          tick.addEventListener('change', () => {
            if (
              tick.checked &&
              !confirm(
                `Trust “${t.title}”?\n\nIt will run as part of Spell Book instead of in a sandbox, so it can use the browser’s storage, and it could read or change all of your Spell Book data. Only trust a tool you got from a source you trust.`,
              )
            ) {
              tick.checked = false
              return
            }
            registry.setTrusted(t.folder, tick.checked)
          })
          trust.append(tick, el('span', '', 'Trusted'))
          trust.title = 'Run without the sandbox (needed by some tools, such as CyberChef)'
          trust.hidden = !registry.sandboxByDefault()
          extra.append(trust)
          row.append(extra)
        }
        return row
      }),
    )
    if (!found.length) rows.append(el('p', 'form-hint', all.length ? 'No tool matches.' : 'No tools yet.'))
    reset.hidden = !registry.customOrder()
    const sandboxed = registry.sandboxByDefault()
    sandboxBox.checked = sandboxed
    listHint.innerHTML = sandboxed
      ? 'Ticked tools show on the Tools tab. Folder tools run <strong>sandboxed</strong>: they can’t see Spell Book’s data or use the browser’s storage. ' +
        'Some, like CyberChef, need <strong>Trusted</strong> to work, and so do all of them when Spell Book is opened as a file; a trusted tool runs as part of Spell Book and could read or change your data, so trust only tools you got from a source you trust.'
      : 'Ticked tools show on the Tools tab. Every tool is <strong>trusted</strong>: it runs as part of Spell Book, so it can use the browser’s storage and could read or change your data. ' +
        'Turn on <strong>Sandbox tools</strong> to run them sandboxed and trust only the ones you choose.'
    const folderTools = registry.folders()
    const trusted = folderTools.filter((t) => registry.trustedOwn(t.folder)).length
    trustAll.parentNode.hidden = !sandboxed || !folderTools.length
    trustAll.disabled = trusted === folderTools.length
    untrustAll.disabled = trusted === 0
  }

  window.SpellBook.settingsSection({ id: 'tools', tab: 'tools', label: 'Tools', order: 50, render: build })
  document.addEventListener('spellbook:tools-changed', (e) => {
    if (e.detail && e.detail.what === 'folder') renderFolder()
    else {
      renderRows()
      renderFolder()
    }
  })
  document.addEventListener('spellbook:settings-open', () => {
    renderFolder()
    renderRows()
  })
})()
