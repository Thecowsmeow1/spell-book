/*
 * "Add to Spell Book" on the PowerShell and Bash tools: opens the New Command
 * window filled in with the command built in the tool. Nothing is saved until
 * you press Save there. Uses the Spells tab's service at run time
 * (SpellBook.service('spells')): platforms, fields, edit. Loaded before ps.js
 * and bash.js.
 */
;(() => {
  const spells = () => window.SpellBook.service('spells')

  // In a command template [ ] and <name> mean fields. A built command uses
  // brackets and < for itself, so they are escaped with \. A <name> or <a|b>
  // typed on purpose (no spaces) stays a field to fill in.
  const toTemplate = (command) =>
    command.replace(
      /(<[\w.-]+(?:\|[\w.-]+)*>)|[[\]<]|\\(?=[[\]<>\\])/g,
      (match, field) => field || `\\${match}`,
    )

  window.SpellBookToolsSave = {
    toTemplate,

    // button: shown only with the Spells tab. input: the command box.
    // describe(command): { name, summary } of the command it starts with, or null.
    // say(...nodes): writes in the tool's hint line.
    wire({ button, input, platforms, describe, say }) {
      if (!spells()) {
        button.hidden = true
        return
      }
      button.addEventListener('click', () => {
        const command = input.value.trim()
        if (!command) {
          say('Build a command first.')
          input.focus()
          return
        }
        const known = describe(command)
        const template = toTemplate(command)
        const listed = spells().platforms(true)
        const platform =
          platforms.map((wanted) => listed.find((p) => p.toLowerCase() === wanted.toLowerCase())).find(Boolean) || platforms[0]
        const text = ((known && known.summary) || '').trim()
        const summary = text.charAt(0).toUpperCase() + text.slice(1)
        spells().edit(
          'command',
          {
            onSave(saved) {
              const link = document.createElement('a')
              link.href = `#/command/${encodeURIComponent(saved.id)}`
              link.textContent = 'Open it in the Spell Book'
              say(`Saved “${saved.title}”. `, link)
            },
          },
          {
            id: '',
            title: known ? (summary ? `${summary.replace(/\.$/, '')} (${known.name})` : known.name) : '',
            platform,
            tags: [],
            description: summary,
            command: template,
            variables: spells().fields.placeholders(template),
            variableDetails: [],
            example: '',
            notes: '',
          },
        )
        // The window says "Edit Command" when it is given an entry.
        document.getElementById('modal-title').textContent = 'New Command'
      })
    },
  }
})()
