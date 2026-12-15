# Spell Book v8 changes

What has changed since Spell Book v8 was first released on 2 December 2026.

## Changed shortcuts and settings

### 1. What to know when coming from the first release
- **Insert Template** is **Alt+T** (it was Alt+P) and **Insert Term** is **Alt+D** (it was Alt+T). **Alt+P** adds a note from a preset.
- **ATT&CK** is a tool on the Tools tab, not a tab of its own. `#/attack` still opens it, and your indicators and notes are kept.
- **Attachments are off** until you turn them on in **Settings → Data & Backups → Attachments**. Files already attached still open.
- With **↔ Expand** off, the note is a column on the left, not in the middle.

## Saving and data

### 2. Nothing is overwritten by mistake
- **Changed somewhere else:** if another computer or browser saved the linked file since this one last loaded or saved it, nothing is overwritten. A message offers **Keep mine**, **Use the file**, **Download a copy of mine** or **Not now**.
- **Two tabs:** Spell Book open in several tabs of one browser stays in step. A change to notes, commands, scripts or terms in one tab shows in the others, and something still being typed is kept.
- **Restore From File** with a data file linked replaces this browser's data and saves it to the linked file (with Autosave off, when you save).
- When the file needs permission again and this browser has changes it doesn't have, allowing it keeps those changes.
- Files: `js/core/datafile.js`, `js/core/unsaved.js`, `js/settings.js`, `modules/compendium/notes.js`, `modules/spells/spells.js`.

### 3. Import / Export and settings
- **Data files:** Import / Export reads a `spellbook-data.json` too (a whole one, or Select & Export's notes-only one) and offers its Compendium tomes, added as new tabs.
- **Spell Book data file, notes only (.json)** downloads a `spellbook-data.json` holding just the listed notes, in one tome called **Selected notes**, with their images; a note keeps the listed notes inside it as its subnotes. **Import / Export** in another Spell Book adds it as a new tome. Attachments stay behind.
- **Reset All Local Data** puts the tabs back in their first order and turns them all on, as **Clear Settings** does.
- Files: `js/transfer.js`, `modules/compendium/note-select.js`, `js/settings.js`.

## Compendium: new in the note toolbar

### 4. To-do lines
- **To-do lines:** the checklist button after the lists (**Ctrl+Enter**) puts a checkbox on the left of each selected line (or takes it off), also in sticky notes, quotes, callouts and table cells. Click the box to check it: the line is crossed out and greyed. Enter on a to-do line starts a new, unchecked one; Enter on an empty one ends the list. Kept as `data-todo` on the line. Export as Markdown writes them as task lists, `- [ ]` and `- [x]` (☐ and ☑ inside tables).
- Files: `modules/compendium/notes.js`, `notes.css`, `notes-markdown.js`.

### 5. Sticky notes
- **Sticky notes:** the sticky note button after the image button adds a box of rich text that floats over the note at a place of its own, like OneNote's. Drag its bar to move it, its corner to resize it; the bar's dots make it yellow, green, blue, pink or purple, and × deletes it, and only it (Ctrl+Z brings it back). It belongs to the line or block it was put beside (`data-line`, `data-line-y`) and goes where that goes, so it is in the same place on the note page, in Branch view and in the Archive, and in a window of another width; if that line is deleted it stays put, with the nearest one. Across, it keeps its distance from the note's right edge (`data-out`), so it moves along when the note's width changes. With **Expand** off it can also be put in the empty space to the right of that edge. Where there's no room for it, it is shown at the nearest place there is. A note is made tall enough for its lowest sticky note, so none covers the next note in Branch view. Backspace, Delete, Ctrl+A and selections stay inside the sticky note being typed in. Commands, templates, tools, drawings, code blocks, info boxes and columns put in with the toolbar go in the note itself, at the cursor, or at the end of the note when the cursor is in a sticky note. Files: `note-canvas.js`, `note-canvas.css`.

### 6. Drawings
- **Drawings:** the pen button adds a block to draw in with a mouse, pen or finger: seven colors, three sizes, an eraser that takes out whole strokes, Undo and Clear, and × to delete it. **+** after the colors opens red, green and blue sliders (and the color's code) to add up to 16 colors of your own, kept in the data file; right-click one to change or remove it. **Select** picks strokes: click one or drag a box around several (Shift adds to them, Ctrl+A takes all). Drag the frame to move them, its squares to resize them (Shift keeps their shape) and its circle to turn them (Shift: in steps of 15°); the colors and sizes change them, and **Duplicate** (Ctrl+D), **Delete** and the arrow keys work on them. Strokes are kept as points on a canvas 1000 wide, so a drawing scales with the note. Markdown export writes just the word "Drawing".
- Files: `note-canvas.js`, `note-canvas.css`, `notes-markdown.js`.

### 7. Columns
- **Columns:** the **Columns** button after the table button puts a row of two columns in the note, or beside the element that is picked. Each holds anything a note can: text, lists, tables, commands, templates, tools, code blocks and images (but not more columns; sticky notes stay over the whole note).
  - **Writing beside an element:** click the empty space beside a narrowed command, template or other element and type. The two become columns. If nothing is written, the element goes back to how it was.
  - **Sizes:** drag the line between two columns, or use ← and → on it; double-click it for equal ones.
  - **The bar over the row** (shown when the pointer or cursor is in it): **+ Column** adds one, up to four; **− Column** takes away the cursor's one and moves what's in it to the one beside it; **×** undoes the columns and leaves what's in them in the note.
  - **Keys:** Backspace, Delete and selections stay inside a column. **Ctrl+A** selects the column, and again the whole note. The arrow keys go from one column to the next and out of the row.
  - On a narrow page the columns go under each other. Export as Markdown writes them one after the other.
  - Files: `note-columns.js`, `note-columns.css`; saved as `data-columns` rows (`notes.js`, "Columns").

### 8. Size and place of one element
- **The size of one element:** commands, scripts, templates, tools, code blocks, info boxes, drawings, images and sticky notes all have the same handle in their bottom right corner. Drag it to set the width and height together (an image keeps its shape), double-click it for the usual size, or use the arrow keys on it (Shift for bigger steps). A command, script, code block or info box made shorter than what is in it scrolls. Click the corner or the element's title bar to pick the element, and the toolbar's **Align** buttons put it on the left, in the middle or on the right, where its handle is in the bottom left corner (one as wide as the note gets narrower first, so there is room to move it). Dragging a selection over elements, or **Ctrl+A**, outlines them, and **Align** moves them along with the text. All of it is saved with the element in the note. Files: `note-elements.js`, `note-elements.css`.
- **Deleting one element:** the × of a command, script, template, tool, code block, info box, drawing or sticky note removes that element and nothing else; the lines and elements around it stay as they are. Ctrl+Z or the Undo button puts it back in its place, also after undoing what was typed since.
- The note's right edge, dragged to set its width, is a thin line in the accent color. In Branch view it runs down the whole page, just outside the notes.

### 9. Tools in notes
- **Insert Tool** (**Alt+O**, in the note toolbar's **Tools** group) searches every tool on the Tools tab, CyberChef and your own included, and puts it in the note: the same page as on the Tools tab, in a frame. A tool fits its height to what it shows (up to 640 px, then it scrolls inside, as a code table does); one that doesn't say (CyberChef) starts 26rem tall. Drag its corner to set its size; the note keeps it, and a double-click on the corner fits the tool again. Tools not made for Spell Book (their page doesn't load `_kit/kit.js`, found when the folder is listed), such as CyberChef, carry an **External** tag at the right end of their row in the Tools tab's list, Settings → Tools and Insert Tool (search "external" to list them), and after the Tool badge on the tool in a note. For the tools made for Spell Book, what you type is kept in the note and filled in again when the note opens, so a note can hold a converted number, a schedule, a pattern with its test text, or a code table's search; **Variables…** (shown on those tools) lets a field take one of the note's variables: the field then shows the variable's value, can't be typed in (it has a dashed border), and changes with it, and so does the tool's answer. Other tools keep what they keep themselves. **Open in Tools** opens the tool on the Tools tab. In Branch view's other notes and the Archive the tool is shown locked. With the Tools tab gone, or the tool turned off, the note says so and lists what it kept. Markdown export writes the tool's name and its fields' values.
- Files: `modules/compendium/note-tools.js`, `note-tools.css`, `notes.js`, `notes-markdown.js`.

## Compendium: templates

### 10. Function fields
- **Function fields** work like LibreOffice Calc. The section is a sheet: fields are columns **A, B, C…**, row 1 is the headings and the records are rows 2, 3, 4… in the section's own order. The headings then show their letters and the rows their numbers. A Function field's formula (▾ → **Edit Column…** → **Formula**) is written for the first record and filled down like a Calc column: `=B2*C2` is `=B3*C3` on the next record, `$B$2` stays put, `B:B` is the whole column, and a formula can use other Function fields. As in Calc, clicking a record's Function cell shows the formula as it reads on that row (`=B3*C3`) with its result under it. Type a different formula or a plain value there and that record keeps its own entry (its result is underlined with dots); clear it, or put the column's formula back, and it follows the column again. A Function cell being edited shows just its formula; the result shows once you leave it. Every cell being edited, in any field, has a **fill handle** at its corner, as in Calc: in other fields, drag it over other records (or double-click it) to copy the cell's value, rich text included, into them. Holding the pointer past the top or bottom of the table scrolls it. In a Function field it's smarter: drag it down (or up) over other records and each gets the cell's formula with its relative row numbers counted along (`=B2*C2` becomes `=B3*C3`, `=B4*C4`…; `$` rows stay put), or the same value if the cell holds a plain value. Double-click the handle to fill down to the last record. A filled record whose formula matches the column's just follows the column. Operators and errors are Calc's (`#DIV/0!`, `#VALUE!`, `#REF!`, `#NAME?`, and `#CIRCULAR!` for a formula that needs its own result). The functions are formula.js's, about 400 (SUM, AVERAGE, IF, VLOOKUP, COUNTIF, ROUND, DATE…), with IF, IFERROR, IFNA, ROW, COLUMN, ROWS, COLUMNS and TEXT (Calc's date and number codes) written for Spell Book. Numbers, text that reads as a number (a Rich text field's variables count as their values), checkboxes (TRUE/FALSE) and dates (Calc date serials) are read as values. Results show as you type, aren't stored in the records, and go into Export CSV and Markdown export. Changing a Function field to another type keeps its results as values. formula.js (MIT licence) is in `modules/compendium/lib/formulajs` (143 KB). Files: `note-formulas.js`.
- **Long numbers:** numbers of more than 15 digits are added, subtracted, multiplied and compared exactly, decimals included (`=A2+1` with 12345678901234567890 is 12345678901234567891); Calc rounds them. SUM, MAX, MIN, ABS, ROUND, MOD and TEXT are exact too. Division is exact when it comes out even; it and the other functions are otherwise good to 15 digits. Sorting a Number column tells long numbers apart.
- **Formulas follow what they use**, as in Calc. Move or delete a column, or move, delete or re-order records, and each formula still means the same cells. A reference to a deleted column or record reads `#REF!`, and a range gets shorter when part of it is deleted.

### 11. Searching, sorting and filtering records
- **Searching records:** beside a section's search box is a choice of **Simple**, **KQL** and **Lucene**. Simple shows the records that have every word typed. KQL and Lucene follow Kibana's: fields by name (`host: web*`; `ip_address` finds a field called IP Address), wildcards, phrases, and / or / not with brackets, and comparisons of numbers, dates (`now-7d` too), text and IP addresses (`10.0.0.0/24` finds addresses in that range). Lucene adds regular expressions (`host:/web[0-9]+/`), fuzzy words (`sever~`), words near each other (`"web server"~3`), ranges (`port:[80 TO 443]`), `+` and `-`, and `_exists_:port`. The **?** lists them with the section's own field names, and a query that can't be read says what is wrong. Searching works in archived notes too, and the last language picked is kept. Files: `note-query.js`, `note-blocks.js`.
- **Sort and filter from the headings:** ▾ on a Table heading opens a menu, as in a spreadsheet: **Sort A to Z** / **Z to A** (smallest/largest for numbers), a list of the column's values with counts to tick (with a search box, **(Select All)**, and **(Blanks)**; Enter in the search keeps just its matches), **Clear Filter** and **Edit Column…** (the field's settings). A filtered heading's ▾ turns into a filled funnel and the count shows "n of m". Filters and sorts last until the note is opened again. They work in archived notes too.

### 12. Bigger tables and their sizes
- **Long tables:** a table of more than 200 records only puts the rows near the part in view on the page, and works its column widths out once from the records. Opening, typing, sorting, filtering, filling and the note search cover every record. The browser's own Ctrl+F only finds the rows on the page; the search box above the notes finds them all.
- A section holds up to 50,000 records. A CSV file with more than fit says how many would be left out before anything is added.
- **Column widths:** drag the right edge of a Table heading to set its column's width; double-click the edge (or ▾ → **Fit Column Width**) to fit the column to its longest value. Until then a table sizes its columns to their contents; ▾ → **Reset All Widths** goes back to that. Widths are kept with the section in the note, not in its template.
- **Section height:** drag the corner of a template section (Table, Cards or Form) to set how tall its records can get before they scroll inside it, up to all of them; double-click it for the usual size. The height is kept with the section.
- Files: `modules/compendium/note-blocks.js`, `note-blocks.css`.

### 13. Templates from CSV, and saving changes to a template
- **Create from CSV…** in Insert Template reads a CSV (or tab- or semicolon-separated) file and asks **Are these headings okay?**, listing its first row. **Define My Own** opens them as a list to change, one per line. It then saves a Table template, named after the file, with a Short text field per heading, and puts a section of it at the cursor; tick **Also add the file's rows as records** to bring the rows in too.
- After you change the fields of a section made from a template, **Save** puts the changes into the template, so every section of it in every note gets them, and **Save As…** makes a new template with them (the section then follows it); **Done** keeps the changes in that section only.
- **Insert Variable** works in Rich text fields too. A field's chips show their values in every view of the section, and Function fields and Export CSV read them as their values.

## Compendium: code blocks

### 14. Vi Mode
- **Vi Mode:** the **Vi** button in a code block's header makes that block edit like vi, and the note keeps it that way. It opens in Normal mode: `i`, `a`, `o` and the rest start typing, **Esc** goes back. Motions (`h j k l w b e 0 ^ $ gg G f t % { } / ? n N * #`), operators with motions and text objects (`dw`, `ci"`, `yap`, `>>`, `gU`…), counts, `x s D C Y p P r J ~`, `u` and **Ctrl+R**, `.`, Visual and Visual Line mode, named registers, and `:w`, `:q`, `:q!`, `:wq`, `:x`, `ZZ`, `ZQ`, `:e!`, `:{n}`, `:[range]s/…/…/[gi]` and `:[range]d`. Operators take a search too (`d/word`). Search and `:s` patterns are JavaScript regular expressions; in `:s`'s replacement `&` is the match, `\1` to `\9` its groups and `\r` a line break (`\&` is a plain `&`, and `$` is itself). Every match of the last search is highlighted (the one under the cursor brighter), as you type the pattern too, until `:noh`.
- In Vi Mode the note keeps only what was written with `:w`. Esc and the arrow keys don't leave the block, and `:q` refuses while changes aren't written (`E37`). Clicking outside the block or leaving it any other way with unwritten changes asks first: **Go Back** to `:w` them, or **Discard Changes**. A status line under the block shows the mode, messages, the `:` line and the cursor's line and column.
- **vimrc** (Settings → Compendium → Vi Mode, saved in the data file): paste your own `.vimrc`. It uses `set` options (`hlsearch`, `incsearch`, `ignorecase`, `smartcase`, `wrapscan`, `autoindent`, `expandtab`, `shiftwidth`, `tabstop`, `softtabstop`, `number`, `relativenumber`, `timeout`, `timeoutlen`, `clipboard=unnamed`/`unnamedplus`, with short names, `no…`, `!`, `&`, `?`, `+=`, `-=`), mappings for Normal, Visual and Insert mode (`map`, `noremap`, `nmap`, `nnoremap`, `vmap`, `xnoremap`, `imap`, `inoremap`… with `<Esc>`, `<CR>`, `<Space>`, `<C-x>`, `<leader>`, `<Nop>` and `<silent>`), `unmap` and `mapclear`, and `let mapleader`. Under the box it says how many lines it used, names vim options that mean nothing in a code block (such as `nocompatible`, `ruler`, `syntax on`), and lists each line it skipped with why (plugins, `autocmd`, `if` blocks, unknown options). The same commands typed with `:` in a block, and `:set` / `:map` on their own to list them, last until the page reloads.
- Mappings wait `timeoutlen` for a longer one (so `inoremap jk <Esc>` still types a lone `j`), apply after a count, and `noremap` ones aren't mapped again. Without a vimrc, search matches are highlighted, `o` keeps the line's indent, and `>` shifts two spaces; `number` and `relativenumber` add a gutter that follows wrapped lines.
- Files: `modules/compendium/notes-vi.js`, `notes-vi-rc.js`, `notes-vi.css`.

### 15. Enter in a code block
- **Enter** always adds a line. Pressing it twice at the end, or **Ctrl+Enter**, no longer leaves the block; **Esc** and the arrow keys from its first or last line still do.
- Files: `modules/compendium/notes.js`.

## Compendium: writing and the tree

### 16. Shortcuts and names for new notes
- **Shortcuts:** **+ Node** is **Alt+N** or **Ctrl+Shift+N**, **+ Subnode** **Alt+M** or **Ctrl+Shift+M**, and **From Preset** **Alt+P** or **Ctrl+Shift+P**. They work anywhere on the Compendium page but not in a window over it, and the buttons' tooltips show them. Some browsers keep Ctrl+Shift+N and Ctrl+Shift+M for themselves; Alt always works.
- **A new note's name from its text:** a note still called **New Node** (or **Untitled**) takes its first line of text as its name as you type, like OneNote, and keeps following that line until you name it yourself.
- Adding a node or subnode shows it, and clicking the open note in the tree again scrolls back to it. A click in the margin beside a line puts the cursor on that line.
- **Delete** under the tree has the trash icon.

### 17. Copy and paste
- Copy and paste within notes keep bold, italics, underline, strikethrough, fonts, sizes and colors, list items in their lists, and cards, code blocks and variables. Text pasted from another app or page keeps its bold, italics, underline, strikethrough and lists (not its fonts and colors), with no space added before it.
- **Copy a note's header:** drag from a note's name line (beside the name, or its tags or Variables) down into its text and copy; pasting into another note (its text or its name box) fills in the name if it still has a new note's name, and adds the tags and Variables it doesn't have, with their values.

### 18. Editing around blocks
- A block's ×, and deleting or typing over a selection that includes blocks, work wherever the block is. A block with nothing above it but another block or the start of the note leaves an empty line in its place.
- A click between two blocks, just above the first or below the last, starts a new line there in Branch view too.
- Drag an image's corner to resize it; it no longer has to be clicked first.

### 19. Attachments
- Attachments are off until **Settings → Data & Backups → Attachments → Attach files to Compendium notes** is ticked. Until then the paperclip is hidden, files dropped or pasted aren't attached, and nothing asks about a folder; files already attached still open. The setting is in the data file.
- Cleaning up unused files also keeps every file that the linked data file's notes use, whatever this browser's notes say. Nothing is deleted while the data file can't be read.
- Files: `js/core/attachments.js`, `modules/compendium/note-files.js`.

## Tools

### 20. The Tools tab
- **Layout:** a list of tools on the left, with a search box (by name or what a tool does; Enter opens the first match), and the chosen tool on the right. Drag a tool's dotted handle, or press **Ctrl+Shift+↑/↓**, to reorder the list. The tool last open is remembered in the browser; `#/tools/<id>` opens a tool.
- **Every tool is a folder** in `modules/tools/` with an HTML page, run in a frame. A tool keeps its state while you use other tools and tabs; **Reload**, **Open in New Tab** and **Full Screen** are above it.
- **Your own tools:** put a tool's folder beside them. Its page is `index.html`, or else the first `.html` page in it. An optional `tool.json` gives its title, description, page, place in the list (`order`) and the tabs it needs (`needs`).
- **Finding them:** `modules/tools/tools-list.js` lists the tools and loads by itself, even opened from disk. Pick the `modules/tools` folder (or Spell Book's folder) once in Settings → Tools and Spell Book rewrites it; **Rescan** after adding or removing a folder, and when the browser still has access it rescans on start. Through the database server (or a web server that lists folders), new folders show without a rescan.
- **Trusted or sandboxed:** tools are trusted by default: they run as part of Spell Book, so they work whether Spell Book is opened as a file or through the database server, and a trusted tool could read or change your data. **Sandbox tools (don't trust them by default)** in Settings → Tools runs them sandboxed instead, with no access to Spell Book's data or the browser's storage, and shows a **Trusted** switch for each tool, plus **Trust All…** and **Untrust All**. Some tools (CyberChef) need Trusted. Opened as a file, the browser won't let a sandboxed tool load its own files, so a sandboxed tool there explains this and offers **Trust This Tool…** instead of staying blank. A badge above the tool says which, and opens Settings → Tools.
- **What a tool may ask:** through `modules/tools/_kit/kit.js`, which the tools that come with Spell Book use, a tool gets Spell Book's colors (and follows them), keeps text in the data file under `spellbook_tool_<folder>_…` (the tools above keep the keys they always had), opens the New Command window, copies, and opens addresses such as `#/command/<id>` in Spell Book. `kit.js` explains the messages. Tool data is kept in IndexedDB, like notes.
- **Settings → Tools:** the tools folder (**Choose Tools Folder…**, **Rescan**, **Forget Folder**), and every tool with a search box: a tick shows it on the Tools tab, and each has **Trusted** and, when a folder has several pages, which one opens. **Default Order** undoes reordering. Saved as `spellbook_tools_v1` (in the data file), in the "Tools tab" group of Import / Export, and reset by **Clear Settings**. **Manage Tools…** under the list opens it. Import / Export also has the "Bash manuals", "PowerShell help" and "Code table columns" groups, and Save counts imported manuals and help.
- Files: `js/core/folder-list.js` (finding the tool folders, shared with Games), `modules/tools/` (each tool's folder, `_kit/`, `tools-registry.js`, `tools-layout.js`, `tools-settings.js`, `tools-list.js`), `js/core/reorder.js` (vertical lists), `js/core/datafile.js`, `remote-db/server/server.js` (`/api/tools`).

### 21. New tools
- **PowerShell:** a **Find** box searches commands by name, alias or what they do; in the **PS>** box a list shows what can come next (cmdlets, parameters that still fit, listed values), with the command's help beside it. Tab completes as PowerShell does. It follows pipelines, brackets, `$x = …`, aliases, shortened parameter names, positional values and parameter sets. Commands come from help you paste or upload (`Get-Help <name> -Full`, plus `Get-Command -Syntax` and `Get-Alias` output), saved as `spellbook_ps_help_v1`, and from `ps-data-5.js` / `ps-data-7.js`, which `powershell/ps-export.ps1` builds from a computer's own modules (not committed). A version list shows both versions or one (`spellbook_ps_version_v1`). **Delete command** and **Manage commands** hide and restore commands. Nothing is run.
- **Bash:** the same for Linux commands, from man pages, `--help` output and Bash's `help` that you paste or upload (`spellbook_bash_v1`). Completes commands, subcommands and options, including grouped short options (`-la`) and `--option=`.
- **Add to Spell Book** on both opens the New Command window filled in with the command you built (title, platform, description); `<name>` becomes a field and brackets are escaped.
- **Packet dissector:** paste a packet as hex (tcpdump -X, -xx or -XX, Wireshark's Copy as Hex Dump, xxd, or plain hex) and each byte is matched to its field: Ethernet (with VLAN tags), ARP, IPv4 (with options), IPv6 (with extension headers), TCP (flags and options), UDP, ICMP, ICMPv6, DNS (header and first question), TLS record headers and HTTP (the request or status line, each header and the body), then the data. The bytes and the fields sit side by side, a color per layer: point at a field to light up its bytes, or at a byte to light up its field. Bit fields show their bits. IPv4 header, TCP, UDP and ICMP checksums are checked. Starts with Ethernet or IP, found by itself or chosen; **Example** fills in an HTTP request as tcpdump -X prints it.
- **FTP codes**, **HTTP codes**, **SMTP codes** and **Windows Event Codes** (Microsoft's "Appendix L: Events to Monitor", 381 events): tables with a search box and a filter. Headings sort their column; columns start as wide as their contents and can be resized by dragging their dividers (or ← → on a focused divider; double-click or Home resets), saved as `spellbook_code_columns_v1`.
- **CyberChef** (v11.7.0, GCHQ's tool for encoding, decoding, encryption, compression and data analysis), in `modules/tools/cyberchef/` as it comes, with a `tool.json` for its name.

### 22. Changes to the other tools
- **Crontab interpreter** and **Regex interpreter** have context help (the crontab's five fields with the current one explained; the part of the pattern at the cursor), examples to try and a quick reference whose entries can be clicked in.
- **Crontab interpreter:** when the day of the month or the day of the week starts with `*` (`*/2`, say), a day has to match both, as cron does it.
- **Number converter:** a number starting with `0x`, `0o` or `0b` is read that way in any box, except that `0b…` in the Hex box is hex.
- **ATT&CK:** only the titles of your entries tied to a technique reach the tool. `python3 -I modules/tools/attack/attack.py` rebuilds the matrix.

## Games

### 23. Games are found by themselves
- `modules/games/games-list.js` lists the games and loads by itself, even opened from disk. Pick the `modules/games` folder (or Spell Book's folder) once in **Settings → Games** (or **Games Folder…** on the tab) and **Rescan** after adding or removing a game, and Spell Book rewrites the list. Through the database server (`/api/games`) or a web server that lists folders, new games show without a rescan.
- An optional `game.json` in a game's folder sets its `title`, `description`, `page` and `order`; the games that come with Spell Book have one. A game's page can have any name ending in `.html`.
- Files: `modules/games/games.js`, `games-list.js`, each game's `game.json`, `js/core/folder-list.js`, `remote-db/server/server.js`.

## Database server

### 24. Syncing, sign-in and setup
- A large save gets more time on a slow connection, so notes with many pictures save from away too. Clicking **Reload** for another browser's change asks which copy to keep if you've changed the same part here by then.
- The unsaved count and its starting point stay in each browser, so one browser no longer changes another's.
- Password guesses sent at the same time are all counted, so they can't get past the limit. After signing in, only an address on this server is opened.
- An address the server can't read gets an error, and the server keeps running.
- Folder tools' fonts, images, WebAssembly and compressed data are served too, and `/api/tools` and `/api/games` list the tool and game folders.
- `remote-db/docker-compose.yml` sets up Spell Book with PostgreSQL on Docker or a Synology, as `remote-db/README.md` describes. Put your own passwords in it on the server, and commit it only with its placeholders.
- Files: `remote-db/server/server.js`, `remote-db/server/auth.js`, `remote-db/client.js`, `remote-db/docker-compose.yml`.

## Fixes

### 25. Spells and the Compendium
- **Duplicate** keeps what is typed in the Value boxes of a note's Variables. A note made from a preset gets the preset's Variables, with their Default values.
- A `[` that nothing closes in a command template no longer hides the fields after it.
- Importing a CSV file without a variables column updates a command's variables to match its new command; ones you added by hand stay.
- Files: `modules/compendium/notes.js`, `note-templates.js`, `sealed-tomes.js`, `modules/spells/spells.js`.
