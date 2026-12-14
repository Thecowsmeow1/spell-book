/*
 * The Tools page: a list of tools (with a search box) and the chosen tool,
 * each a folder in modules/tools/ with an HTML page, shown in a frame.
 *   powershell/, attack/ (the ATT&CK matrix), bash/, man-page-importer/,
 *   number-converter/, crontab-interpreter/, regex-interpreter/,
 *   help-harvester/, ftp-codes/,
 *   http-codes/, smtp-codes/, windows-event-codes/   the tools that come with
 *                   Spell Book (CyberChef among them); add your own beside them
 *   _kit/           what those tools share; kit.js explains how a tool talks
 *                   to Spell Book
 *   tools-list.js   the tool folders. Spell Book writes this file
 *                   (Settings → Tools → Rescan).
 *   tools-registry.js  finds tool folders; keeps which tools are on, their
 *                   order, Sandbox tools, trusted tools and pages (spellbook_tools_v1)
 *   tools-layout.js the list, the search and the frames, and what the tools
 *                   may ask of Spell Book
 *   tools-settings.js  Settings → Tools
 * See js/core/pages.js for how modules work.
 */
SpellBook.module({
  id: 'tools',
  title: 'Tools',
  tooltip: 'PowerShell, the MITRE ATT&CK matrix, Bash, man page importer, number converter, crontab and regex interpreters, help harvester, code tables, CyberChef, and tools of your own',
  routes: ['tools'],
  css: ['tools.css'],
  scripts: ['tools-list.js', 'tools-registry.js', 'tools-layout.js', 'tools-settings.js', 'tools-tour.js'],
  html: `<div class="tools-grid" id="tools-grid"></div>`,
})
