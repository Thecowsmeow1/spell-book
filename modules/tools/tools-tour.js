/*
 * The Tools tutorial (js/core/tutorial.js): offered the first time the tab
 * is shown, and from the Tutorial button in the top bar. A tool that is
 * turned off (or isn't there: the Man page importer needs Spells) is skipped.
 */
;(() => {
  // A step's tool: opened first, then lit up. A tool that is turned off stays
  // hidden, so its step is skipped.
  const tool = (id) => ({
    before: () => window.SpellBookTools && window.SpellBookTools.show && window.SpellBookTools.show(id),
    target: `#tool-${id}`,
  })

  window.SpellBook.tutorial({
    id: 'tools',
    page: 'tools',
    title: 'Tools',
    intro: 'Tools holds helpers for everyday work, CyberChef, and any tool you put in a folder of its own. Each tool is a page of its own in <code>modules/tools/</code>.',
    steps: [
      {
        target: '.tools-side',
        title: 'Tools',
        text: 'Pick a tool in the list. Type into it and its answer updates as you go. Search finds a tool by its name or what it does; drag a tool’s dots to move it.',
      },
      {
        ...tool('powershell'),
        title: 'PowerShell',
        text: '<b>Find</b> a cmdlet, then build it in the <b>PS&gt;</b> box: Tab steps through what can come next. <b>Import help</b> adds commands; <b>Add to Spell Book</b> saves the one you built.',
      },
      {
        ...tool('bash'),
        title: 'Bash',
        text: 'The same for Linux commands, from the manuals you add with <b>Import manuals</b>.',
      },
      {
        ...tool('man-page-importer'),
        title: 'Man page importer',
        text: 'Paste a man page or <code>--help</code> output and pick a section. It becomes a new command with its fields marked, ready to save in Spells.',
      },
      {
        ...tool('number-converter'),
        title: 'Number converter',
        text: 'Decimal, hexadecimal, octal and binary: type in any box and the others follow.',
      },
      {
        ...tool('crontab-interpreter'),
        title: 'Crontab interpreter',
        text: 'Paste a schedule to read it in plain English and see when it runs next.',
      },
      {
        ...tool('regex-interpreter'),
        title: 'Regex interpreter',
        text: 'See what a regular expression means, piece by piece, and try it on your own text.',
      },
      {
        ...tool('help-harvester'),
        title: 'Help harvester',
        text: 'Makes a script that collects the help of a command and all its subcommands into one file, for the Man page importer.',
      },
      {
        ...tool('http-codes'),
        title: 'Code tables',
        text: 'FTP, HTTP and SMTP codes and Windows Event Codes: search, filter by group, and sort by a heading. Drag a heading’s edge to widen its column.',
      },
      {
        target: '.tools-manage',
        title: 'Your own tools',
        text: 'Put a tool’s folder (anything with an HTML page) in <code>modules/tools/</code>. <b>Manage Tools…</b> opens Settings → Tools: pick that folder once so Spell Book lists it, turn tools on or off, and trust a tool that needs it.',
      },
    ],
  })
})()
