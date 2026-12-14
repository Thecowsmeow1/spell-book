# Spell Book v8 changes

## The app

### 1. Tabs are modules
- Each tab is a folder in `modules/`, listed in `modules/modules.js`: **Spells**, **Compendium**, **Tools** and **Games**. Any tab can be taken out of the list, Spells included; the others carry on without it, and its data stays in the data file.
- **Turn tabs off** in Settings → Layout & Theme → **Tabs**, a checkbox per tab. A tab turned off leaves the bar at once (if it was open, the first tab left opens) and isn't loaded the next time Spell Book starts, as if it were taken out of the list; its data stays in the data file. Turning one back on shows **Reload Now**. One tab always stays on. Which tabs are off is saved in the data file, Import / Export copies it with the tab order (the **Tabs** group), and **Clear Settings** turns every tab back on.
- **Reorder the tabs** by dragging the dotted handle at a tab's left, or with **Ctrl+Shift+←** / **→** on a focused tab. The order is saved in the data file, `#/` opens the first tab, and **Clear Settings** (or **Reset All Local Data**) goes back to the list's order.
- Back / Forward work across every tab.
- Files: `modules/`, `js/core/pages.js`, `js/core/router.js`, `js/core/reorder.js`, `js/settings.js`, `index.html`.

### 2. The top bar
- From left to right: ← and →, the tabs, then **Save**, **Import / Export** and **Trash**, a divider, then **Settings**, **Tutorial (?)** and **About (i)**. Every button but Save is an icon, with its name as the tooltip.
- **Save** is one control: the save state and a disk, joined to an arrow that opens a menu.
  - It reads *Saved 3:42* (with the date once it isn't today), *Save*, *Saving…*, *Autosaved 3:42* with a green light, *Allow saving* in amber when the browser needs permission again (a click asks), or *Not saved* in amber when a write failed (the tooltip gives the error). The amber states have an outline round the whole control.
  - The number on it counts unsaved changes across all tabs, by entry (a command, a note, a tome, a template, a setting), not by keystroke. Undoing a change takes it off the count. Hover to see them by kind.
  - With no data file linked it reads **Link a Data File**, and a click links one.
  - The menu: the **Autosave** switch, linking (link, create, link a different file, unlink), **Backup**, and data file settings.
- **Trash** shows how many items it holds.
- Light / dark mode is in Settings → Layout & Theme.
- Files: `index.html`, `js/settings.js`, `js/core/unsaved.js`, `css/base.css`, `css/nav-icons.css`, `icons/nav-*.png`.

### 3. Every setting is in the data file
- Every setting of every tab is saved under a `spellbook_` key, so the data file and backups carry it, and linking the file in another browser sets that browser up the same. That includes Autosave, Trash, the tab order, the first-start answers and the ATT&CK notes.
- Only the link to the data file (and the browser's permission to write it) and the save-state flags stay in the browser.
- **Changed somewhere else:** if another computer or browser saved the linked file since this one last loaded or saved it, nothing is overwritten. A message offers **Keep mine**, **Use the file**, **Download a copy of mine** or **Not now**.
- **Two tabs:** Spell Book open in several tabs of one browser stays in step. A change to notes, commands, scripts or terms in one tab shows in the others, and something still being typed is kept.
- **Restore From File** with a data file linked replaces this browser's data and saves it to the linked file (with Autosave off, when you save).
- When the file needs permission again and this browser has changes it doesn't have, allowing it keeps those changes.
- Loading an older file without the Autosave setting leaves this browser's switch as it is. Unlinking the data file keeps the setting for the next file.
- Files: `js/core/datafile.js`, `js/settings.js`.

### 4. Saving is reliable
- **Save**, **Backup** and the save on leaving the page include the last keystrokes in a note and a template record still being typed.
- When the browser has dropped permission to the file, Save (and Autosave, and linking an existing file) asks for it again instead of failing.
- After writing, Save reads the file back and reports an error if it doesn't match. A write that fails partway leaves the file as it was.
- Edits made while the file is being written aren't marked as saved.
- Leaving the page while notes are still being written asks first (rare, it takes a moment).
- Files: `js/core/datafile.js`, `js/settings.js`, `modules/compendium/notes.js`.

### 5. Trash for every tab
- Trash has a section for each tab (Commands, Scripts, Terms, Compendium), each with a count and **Empty**; **Empty Trash** clears them all.
- Scripts, terms, notes and tomes now go to Trash instead of being deleted for good.
- Restoring puts an item back where it was: a command, script or term in its list; a note under the same parent, after the same sibling (or at the top of the tome, with a message, if that place is gone or archived), with its Variables; a tome in its old place among the tabs.
- Saved in the data file (`spellbook_trash_v1`, `spellbook_trash_scripts_v1`, `spellbook_trash_terms_v1`, `spellbook_trash_notes_v1`).
- Files: `js/core/trash.js`.

### 6. Tutorials and first-start questions
- The first time each tab is shown, a card asks: **Take the tutorial**, **Skip**, or, for someone who has used Spell Book before, **Link my data file** (**Restore from a backup file** in a browser that can't link files). While a data file is linked, nothing is asked. **Esc** asks again next time.
- Each tab has its own tour: the page dims, one control is lit and a card explains it, with Back, Next and End tour (arrow keys and Esc work). Steps for controls that aren't shown are left out.
- **Tutorial (?)** in the top bar runs the open tab's tour; it's greyed out on a tab without one. **Show First-Start Prompts Again** is in Settings → Data & Backups.
- The answers are saved in the data file (`spellbook_first_start_<tab>_v1`).
- Files: `js/core/tutorial.js`, `css/tutorial.css`, each tab's `*-tour.js`.

### 7. Settings
- **Theme presets** in Settings → Layout & Theme: Default, Midnight, Forest, Ocean, Ember, Dusk and Graphite, each with a dark and a light version. Changing a color by hand makes the theme Custom; presets leave category colors alone. **Dark mode** / **Light mode** is a choice there too.
- Buttons darken on hover in the theme's accent color. Amber warnings (archived notes, the unsaved count, Save's warnings) use the theme's `--warning` color, a darker amber in light mode.
- Each tab has its own Settings tab where it has settings: **Spells** (page layout, quick filters, the Options default, category colors, Clear Local Commands) and **Compendium** (note width, note bars, note titles, the Archive's tags).
- Files: `js/settings.js`, `css/base.css`, `css/settings-and-controls.css`.

### 8. Import / Export
- One **Import / Export** window, in the top bar next to Save. Tick parts (commands, scripts, terms, Compendium tomes, colors, groups of settings) or **Choose items**, as JSON or CSV, or **Markdown (.zip)** for tomes (see 30).
- **Data files:** Import / Export reads a `spellbook-data.json` too (a whole one, or Select & Export's notes-only one) and offers its Compendium tomes, added as new tabs.
- Setting groups: Fonts, Layout and panes, Columns and filters, Custom lists, Scratch pad text, Compendium layout and Tab order. Imported settings are read by key, whichever group an older file saved them under; keys no installed tab knows are skipped.
- Files: `js/transfer.js`, `modules/spells/spells-transfer.js`.

## Spells

### 9. Command variable fields
- A command's fields follow the order they appear in its Command Template; variables listed by hand that aren't in the template come last. Saved values are kept.
- Labels stay on one line, ending in "…" when long; hovering one shows the full name, its kind (choice, optional group, switch) and its description. The boxes in a row line up whatever the labels' lengths, in the detail pane and in command cards in notes.
- Files: `modules/spells/spells.js`, `css/layout-and-table.css`.

### 10. Tabs in code editors
- In the Command Template, its Example, a script's body and note code blocks, **Tab** types a tab character. With several lines selected, **Tab** indents each line and **Shift+Tab** takes one level off (a tab, or up to four spaces), as in VS Code; each is one Ctrl+Z. Shift+Tab on a line with no indent moves to the field before, so the keyboard can still leave the editor.
- Tabs show four columns wide.
- Files: `js/core/code-indent.js`, `css/base.css`.

### 11. Tags shared with notes
- The tag editor suggests tags from commands, scripts, terms and Compendium notes alike.
- A command's, script's or term's detail pane lists the notes that use it under **Linked in n notes**, and the notes with the same tags; a link opens the note.
- Fixed: after adding or removing a tag, typing stays in the tag box.
- Files: `js/core/tags.js`, `modules/spells/spells.js`.

## Compendium

### 12. Notes kept in IndexedDB
- The Compendium's notes are kept in the browser's IndexedDB, which has room for images, instead of localStorage (about 5 MB for everything). Notes still in localStorage move over on the first start.
- Nothing changes in files: the data file, backups, restores, the bundled data and the database server carry the notes under the same key. The browser is asked to keep the data when space runs low.
- A failed write shows "Could not save: …" under the note.
- Files: `js/core/datafile.js`.

### 13. Images in notes
- Add images with the toolbar's image button, by pasting (a screenshot, an image file, or a web page's or Word document's text with its images) or by dropping.
- Images are saved in the note, shrunk to at most 1600 pixels wide (WebP; a small GIF stays as it is, to keep moving). A web image whose site doesn't allow copying keeps its address.
- Drag an image's corner to resize it (double-click the corner for its own size), or click the image and use × to remove it. Ctrl+Z brings it back.
- Files: `modules/compendium/notes.js`, `notes.css`.

### 14. Templates: sections of records in a note
- **Insert Template** (**Alt+T**; the toolbar button with a table icon) puts a section of records at the cursor: a saved template, or a **Blank table**, **Blank cards** or **Blank form**. Starter templates **System** (Hostname, Address, OS information, Networking information, Recon notes) and **Log Entry** (Time, Host, Kind, Action, Why, Result, Related TTPs) are there from the start.
- **Layouts:** **Cards** (a box per record), **Table** (a row per record) and **Form** (labelled fields, side by side in rows).
- **Records are typed into in the note.** **+ Add** (or **Ctrl+Enter**) adds one, with Now and Carry values filled in. Long tables show their rows as text until you click one, stay quick with tens of thousands of records, and scroll inside the section with the headings kept in view.
- **Fields** (or a Table heading's **▾**, and **+** for a new column) sets the section's name, layout, order and fields. Field types: short text, rich text, date and time, choice, number and checkbox. Options: **Title** (shown in a card's title), **Beside** (on the same row as the field above), **Carry** (a new record starts with the last one's value), **Now** (a new date and time starts at the current time), and wrapping (between words, anywhere, or not at all).
- Changing a field's type converts its values, asking before anything is lost. A Choice field keeps only values that match its choices (ignoring case); the others are removed after asking.
- **Rich text fields** are small editors: formatting, lists, links, inline code, preformatted text, term links, and command and script cards (with their fields, Copy and Edit).
- Field types include **Function** (see below).
- **Function fields** work like LibreOffice Calc. The section is a sheet: fields are columns **A, B, C…**, row 1 is the headings and the records are rows 2, 3, 4… in the section's own order. The headings then show their letters and the rows their numbers. A Function field's formula (▾ → **Edit Column…** → **Formula**) is written for the first record and filled down like a Calc column: `=B2*C2` is `=B3*C3` on the next record, `$B$2` stays put, `B:B` is the whole column, and a formula can use other Function fields. As in Calc, clicking a record's Function cell shows the formula as it reads on that row (`=B3*C3`) with its result under it. Type a different formula or a plain value there and that record keeps its own entry (its result is underlined with dots); clear it, or put the column's formula back, and it follows the column again. A Function cell being edited shows just its formula; the result shows once you leave it. Every cell being edited has a **fill handle** at its corner, as in Calc: in other fields, drag it over other records (or double-click it) to copy the cell's value, rich text included, into them. Holding the pointer past the top or bottom of the table scrolls it. In a Function field it's smarter: drag it down (or up) over other records and each gets the cell's formula with its relative row numbers counted along (`=B2*C2` becomes `=B3*C3`, `=B4*C4`…; `$` rows stay put), or the same value if the cell holds a plain value. Double-click the handle to fill down to the last record. A filled record whose formula matches the column's just follows the column. Operators and errors are Calc's (`#DIV/0!`, `#VALUE!`, `#REF!`, `#NAME?`, and `#CIRCULAR!` for a formula that needs its own result). The functions are formula.js's, about 400 (SUM, AVERAGE, IF, VLOOKUP, COUNTIF, ROUND, DATE…), with IF, IFERROR, IFNA, ROW, COLUMN, ROWS, COLUMNS and TEXT (Calc's date and number codes) written for Spell Book. Numbers, text that reads as a number (a Rich text field's variables count as their values), checkboxes (TRUE/FALSE) and dates (Calc date serials) are read as values. Results show as you type, aren't stored in the records, and go into Export CSV and Markdown export. Changing a Function field to another type keeps its results as values. formula.js (MIT licence) is in `modules/compendium/lib/formulajs` (143 KB). Files: `note-formulas.js`.
- **Formulas follow what they use**, as in Calc. Move or delete a column, or move, delete or re-order records, and each formula still means the same cells. A reference to a deleted column or record reads `#REF!`, and a range gets shorter when part of it is deleted.
- **Column widths:** drag the right edge of a Table heading to set its column's width; double-click the edge (or ▾ → **Fit Column Width**) to fit the column to its longest value. Until then a table sizes its columns to their contents; ▾ → **Reset All Widths** goes back to that. Widths are kept with the section in the note, not in its template.
- **Section height:** drag the corner of a template section (Table, Cards or Form) to set how tall its records can get before they scroll inside it, up to all of them; double-click it for the usual size. The height is kept with the section.
- **Searching records:** beside a section's search box is a choice of **Simple**, **KQL** and **Lucene**. Simple shows the records that have every word typed. KQL and Lucene follow Kibana's: fields by name (`host: web*`; `ip_address` finds a field called IP Address), wildcards, phrases, and / or / not with brackets, and comparisons of numbers, dates (`now-7d` too), text and IP addresses (`10.0.0.0/24` finds addresses in that range). Lucene adds regular expressions (`host:/web[0-9]+/`), fuzzy words (`sever~`), words near each other (`"web server"~3`), ranges (`port:[80 TO 443]`), `+` and `-`, and `_exists_:port`. The **?** lists them with the section's own field names, and a query that can't be read says what is wrong. Searching works in archived notes too, and the last language picked is kept. Files: `note-query.js`, `note-blocks.js`.
- **Long tables:** a table of more than 200 records only puts the rows near the part in view on the page, and works its column widths out once from the records. Opening, typing, sorting, filtering, filling and the note search cover every record. The browser's own Ctrl+F only finds the rows on the page; the search box above the notes finds them all.
- A section holds up to 50,000 records. A CSV file with more than fit says how many would be left out before anything is added.
- **Sort and filter from the headings:** ▾ on a Table heading opens a menu, as in a spreadsheet: **Sort A to Z** / **Z to A** (smallest/largest for numbers), a list of the column's values with counts to tick (with a search box, **(Select All)**, and **(Blanks)**; Enter in the search keeps just its matches), **Clear Filter** and **Edit Column…** (the field's settings). A filtered heading's ▾ turns into a filled funnel and the count shows "n of m". Filters and sorts last until the note is opened again. They work in archived notes too.
- **Filter**, sort by a heading, **Import CSV…** (matched to the field names; Function fields are worked out again, not read from the file, unless its cell is a formula) and **Export CSV** (UTF-8, readable by Excel).
- **Create from CSV…** in Insert Template reads a CSV (or tab- or semicolon-separated) file and asks **Are these headings okay?**, listing its first row. **Define My Own** opens them as a list to change, one per line. It then saves a Table template, named after the file, with a Short text field per heading, and puts a section of it at the cursor; tick **Also add the file's rows as records** to bring the rows in too.
- **Save as template…** keeps a section's fields for later. After you change the fields of a section made from a template, **Save** puts the changes into the template, so every section of it in every note gets them, and **Save As…** makes a new template with them (the section then follows it); **Done** keeps the changes in that section only. Delete a saved template with the × beside it in Insert Template; sections already in notes keep their records.
- Search covers every field. Archived notes show their records read-only, but can still filter, sort and export.
- Filter tables in older notes become template tables, with a short text field per column and a record per row.
- Files: `modules/compendium/note-blocks.js`, `note-blocks.css`, `notes.js`.

### 15. Note Presets
- Right-click a node → **Use as Note Preset** to make it a starting point for new notes (a stamp mark shows in the tree). **From Preset** (with the stamp) under the tree, or **Add Node from Preset…** / **Add Subnode from Preset…** in the right-click menu, copies it, with its subnodes, templates and tags, into a new note with its name ready to rename. The preset's Variables come along too, with their Default values; their Value boxes start empty.
- **Add the starter MCA Hunt note preset** adds an example hunt page: headings for Overview, Objectives, Lines of Effort, Limit of Advance, Break Contact Criteria, Assessment, Research Required and Notes, with **System** and **Log Entry** sections. It goes into a **Note Presets** tome, or an existing **Templates** tome.
- Files: `modules/compendium/note-templates.js`, `note-templates.css`.

### 16. Duplicate a node
- Right-click a node → **Duplicate**, or **Ctrl+D** in the tree, copies it and its subnodes right after it as "… (copy)", with the name ready to rename. The copy keeps every node's Variables, with their Values, and tags, and links inside the branch point at the copies. A copy is never archived or starred.
- Files: `modules/compendium/notes.js`.

### 17. Note tags
- A note has tags under its name, edited like a command's: **+ add tag** with suggestions, Enter or a comma to add, × or Backspace to remove.
- The **Tag** box under the tree search shows only notes carrying every chosen tag, with the search and the scope. Clicking a tag on a note adds it to the filter. The search matches tags too.
- Files: `modules/compendium/notes.js`, `js/core/tags.js`.

### 18. Variables
- **Insert Variable** (**Alt+V**; the toolbar button with the `{x}` icon) opens a small box at the cursor: type to filter the note's variables, **Tab** or a click puts one in, **Enter** puts in the one with that name or creates it. It works in code blocks and in template sections' Rich text fields too (a field's chips show their values in every view of the section, Function fields and Export CSV read them as their values (Function results update when a value changes; the heading filter lists names), and pasting a note into another keeps them pointing at its variables).
- A variable shows in the note as a **chip** with its value (else its default value, else its name). Changing a value changes every chip at once. Hovering a chip shows its name, component, default value and description.
- **Variables (n)** above the note: Name and Value, and **Advanced** (top right of the open panel) adds Component, Default value, Ghost text and Description. **+ Variable** (with the same `{x}` icon) adds one. Renaming a variable keeps its chips, in code blocks too.
- In code blocks a variable is kept whole: Backspace and Delete remove it at once, the arrow keys step over it, and **Copy** gives the values.
- Nothing you type, such as `{{ }}`, `$VAR` or `%VAR%`, is ever taken for a variable. Notes with names written as text offer **Make chips of N names written in the note**.
- Removing a variable leaves its chips dashed: click one to restore the variable (with its value) or to make the chip plain text.
- Files: `modules/compendium/note-vars.js`, `note-vars.css`, `sealed-tomes.js`.

### 19. Fonts, sizes and colors
- The note toolbar has a **Font** list and a **Size** list (10–48 px), which work on the selected text or what you type next; **Default** takes them off. They work in template rich text fields too.
- Copy and paste within notes keep bold, italics, underline, strikethrough, fonts, sizes and colors, list items in their lists, and cards, code blocks and variables. Text pasted from another app or page keeps its bold, italics, underline, strikethrough and lists (not its fonts and colors), with no space added before it.
- The text color and highlight buttons apply their color on click, and their arrow picks another, remembered in the data file. Clicking highlight on highlighted text removes it.
- Files: `modules/compendium/notes.js`, `module.js`, `notes.css`.

### 20. Tables
- The table options float just above the table you're in, instead of a bar that pushed the note down.
- Column widths and row heights are set by dragging their borders; typing no longer resizes columns. Double-click a row's border to fit it to its text.
- **Expand** (in the table options) makes a table fill the note with its columns fitting their text; it's saved per table.
- Files: `modules/compendium/notes.js`, `notes.css`.

### 21. Editing around blocks
- Backspace and Delete next to a code block, card or template no longer remove it; its × does. A selection that includes one asks first, and Ctrl+Z brings it back.
- The empty line between two blocks, or above the first block or below the last, can be deleted, so blocks can meet and a note can start or end with one. Click between two blocks, just above the first or below the last (in Branch view too), to start a new line there. Ctrl+Z and Ctrl+Y work for these lines.
- A block's ×, and deleting or typing over a selection that includes blocks, work wherever the block is. A block with nothing above it but another block or the start of the note leaves an empty line in its place.
- The arrow keys go into a code block from the line just above or below it.
- Files: `modules/compendium/notes.js`, `notes.css`.

### 22. The note toolbar and its shortcuts
- **Insert Template** (**Alt+T**) and **Insert Variable** (**Alt+V**) come first, as icon buttons (hover for their names), then **Insert Command** (**Alt+C**), **Insert Script** (**Alt+S**) and **Insert Term** (**Alt+D**) in a group labelled **Spells**, which shows only while the Spells tab is installed. Without Spells, cards in notes show the copy saved in the note. **Insert Tool** (**Alt+O**) follows in a group labelled **Tools**, which shows while the Tools tab is installed (see 32).
- **To-do lines:** the checklist button after the lists (**Ctrl+Enter**) puts a checkbox on the left of each selected line (or takes it off), also in sticky notes, quotes, callouts and table cells. Click the box to check it: the line is crossed out and greyed. Enter on a to-do line starts a new, unchecked one; Enter on an empty one ends the list. Kept as `data-todo` on the line. Export as Markdown writes them as task lists, `- [ ]` and `- [x]` (☐ and ☑ inside tables).
- **Sticky notes:** the sticky note button after the image button adds a box of rich text that floats over the note at a place of its own, like OneNote's. Drag its bar to move it, its corner to resize it; the bar's dots make it yellow, green, blue, pink or purple, and × deletes it, and only it (Ctrl+Z brings it back). It belongs to the line or block it was put beside (`data-line`, `data-line-y`) and goes where that goes, so it is in the same place on the note page, in Branch view and in the Archive, and in a window of another width; if that line is deleted it stays put, with the nearest one. Across, it keeps its distance from the note's right edge (`data-out`), so it moves along when the note's width changes. With **Expand** off it can also be put in the empty space to the right of that edge. Where there's no room for it, it is shown at the nearest place there is. A note is made tall enough for its lowest sticky note, so none covers the next note in Branch view. Backspace, Delete, Ctrl+A and selections stay inside the sticky note being typed in. Commands, templates, tools, drawings, code blocks, info boxes and columns put in with the toolbar go in the note itself, at the cursor, or at the end of the note when the cursor is in a sticky note. Files: `note-canvas.js`, `note-canvas.css`.
- **Drawings:** the pen button adds a block to draw in with a mouse, pen or finger: seven colors, three sizes, an eraser that takes out whole strokes, Undo and Clear, and × to delete it. **+** after the colors opens red, green and blue sliders (and the color's code) to add up to 16 colors of your own, kept in the data file; right-click one to change or remove it. **Select** picks strokes: click one or drag a box around several (Shift adds to them, Ctrl+A takes all). Drag the frame to move them, its squares to resize them (Shift keeps their shape) and its circle to turn them (Shift: in steps of 15°); the colors and sizes change them, and **Duplicate** (Ctrl+D), **Delete** and the arrow keys work on them. Strokes are kept as points on a canvas 1000 wide, so a drawing scales with the note. Markdown export writes just the word "Drawing".
- **Superscript** (**Ctrl+.**) and **Subscript** (**Ctrl+,**) sit beside Strikethrough. They're kept as `<sup>` and `<sub>`, and Markdown export writes them that way too.
- The shortcuts work while typing in a note that isn't archived; Ctrl+Alt (AltGr) letters still type.
- Files: `modules/compendium/module.js`, `notes.js`, `notes.css`.

### 23. The note page and Branch view
- A note shows as one page under the toolbar: its star and name, its tags, its **Variables (n)**, a thin line, then its text.
- A note's name is its heading: largest for a note on its own or the top of a branch, a step smaller for each level inside. Settings → Compendium → **Note titles** makes them Small, Medium or Large.
- **Branch view:** the branch button at the right end of a note's name shows it with every note inside it on one page, each indented with a bar in its level's color. Click any note to edit it there, name, tags and Variables included. Right-click → **Open as Whole Branch** does the same.
- Click a note's bar to switch all bars between the level colors, the accent color and plain grey. Settings → Compendium → **Note bars** has the same choice, and can turn off indenting.
- Adding a node or subnode shows it, and clicking the open note in the tree again scrolls back to it. A click in the margin beside a line puts the cursor on that line.
- **Copy a note's header:** drag from a note's name line (beside the name, or its tags or Variables) down into its text and copy; pasting into another note (its text or its name box) fills in the name if it still has a new note's name, and adds the tags and Variables it doesn't have, with their values.
- Nothing moves when you select another note: every note you can edit shows its **Variables (n)**, **+ add tag**, code block and template controls whether or not it's selected, and a click goes straight to the spot you clicked.
- Files: `modules/compendium/note-branch.js`, `notes.js`, `notes.css`, `icons/nav-branch.png`.

### 24. Note width
- **↔ Expand** at the end of the note toolbar fills the pane; off, the note is a column on the left. Drag its right edge, a thin line in the accent color, to resize it (double-click for 820 px), or set it in Settings → Compendium. In Branch view the line runs down the whole page, just outside the notes.
- **The size of one element:** commands, scripts, templates, tools, code blocks, info boxes, drawings, images and sticky notes all have the same handle in their bottom right corner. Drag it to set the width and height together (an image keeps its shape), double-click it for the usual size, or use the arrow keys on it (Shift for bigger steps). A command, script, code block or info box made shorter than what is in it scrolls. Click the corner or the element's title bar to pick the element, and the toolbar's **Align** buttons put it on the left, in the middle or on the right, where its handle is in the bottom left corner (one as wide as the note gets narrower first, so there is room to move it). Dragging a selection over elements, or **Ctrl+A**, outlines them, and **Align** moves them along with the text. All of it is saved with the element in the note. Files: `note-elements.js`, `note-elements.css`.
- **Deleting one element:** the × of a command, script, template, tool, code block, info box, drawing or sticky note removes that element and nothing else; the lines and elements around it stay as they are. Ctrl+Z or the Undo button puts it back in its place, also after undoing what was typed since.
- **Columns:** the **Columns** button after the table button puts a row of two columns in the note, or beside the element that is picked. Each holds anything a note can: text, lists, tables, commands, templates, tools, code blocks and images (but not more columns; sticky notes stay over the whole note).
  - **Writing beside an element:** click the empty space beside a narrowed command, template or other element and type. The two become columns. If nothing is written, the element goes back to how it was.
  - **Sizes:** drag the line between two columns, or use ← and → on it; double-click it for equal ones.
  - **The bar over the row** (shown when the pointer or cursor is in it): **+ Column** adds one, up to four; **− Column** takes away the cursor's one and moves what's in it to the one beside it; **×** undoes the columns and leaves what's in them in the note.
  - **Keys:** Backspace, Delete and selections stay inside a column. **Ctrl+A** selects the column, and again the whole note. The arrow keys go from one column to the next and out of the row.
  - On a narrow page the columns go under each other. Export as Markdown writes them one after the other.
  - Files: `note-columns.js`, `note-columns.css`; saved as `data-columns` rows (`notes.js`, "Columns").
- Files: `modules/compendium/note-width.js`, `notes.css`.

### 25. The tree and the tomes
- The search box, the **Tag** filter and the scope (**All tomes**, **This tome**, **This branch**) sit at the top of the tree pane, with **+ Node**, **+ Subnode**, **From Preset** and **Delete** just above the tree.
- Drag a note onto another tome's tab to move it there, or hold it over the tab until the tome opens and drop it in its tree. Links, Variables and archived state go with it.
- Drag a tome's dotted handle to reorder the tomes (or **Ctrl+Shift+←** / **→**).
- **Shortcuts:** **+ Node** is **Alt+N** or **Ctrl+Shift+N**, **+ Subnode** **Alt+M** or **Ctrl+Shift+M**, and **From Preset** **Alt+P** or **Ctrl+Shift+P**. They work anywhere on the Compendium page but not in a window over it, and the buttons' tooltips show them. Some browsers keep Ctrl+Shift+N and Ctrl+Shift+M for themselves; Alt always works.
- **Delete** has the trash icon. It is greyed out for a note that can't be deleted (archived, or holding an archived branch), with the reason in its tooltip.
- **A new note's name from its text:** a note still called **New Node** (or **Untitled**) takes its first line of text as its name as you type, like OneNote, and keeps following that line until you name it yourself.
- The foot of the tree shows the number of notes, with how many were added and deleted since the last import of tomes.
- Files: `modules/compendium/notes.js`, `notes.css`.

### 26. Stars
- Every note's name has a star just before it: in the tree (☆ on hover), on the note page, in Branch view and in the Archive. Click it, or right-click → **Star**, to keep the note as a favorite.
- The ★ button beside the search box shows only starred notes, with any search, tag and scope. The Archive has the same button.
- Saved with the note, so it's in the data file.
- Files: `modules/compendium/notes.js`, `sealed-tomes.js`.

### 27. Select & Export
- **Select & Export**, at the bottom of the tree and of the Archive list, opens an export list beside it. Each note gets a **＋** to add it (**✓** once added); right-click → **Add to Export List** or **Add Branch to Export List**, or **Add shown** for what the search matches. Gather notes from any searches and tomes, and from the Archive.
- Drag notes in the list to order them (or **Alt+↑/↓**). The branch button at the top previews the export, as **Rendered** notes or the **Markdown** text.
- **Export…** downloads one Markdown file (each note a `#` section, with its tome, path and tags, and its images) or a .zip with a Markdown file per note, its images and its attachments. In the one-file export an attachment is just its name, since the file can't go along.
- **Spell Book data file, notes only (.json)** downloads a `spellbook-data.json` holding just the listed notes, in one tome called **Selected notes**, with their images; a note keeps the listed notes inside it as its subnotes. **Import / Export** in another Spell Book adds it as a new tome. Attachments stay behind.
- The list isn't saved. Drag its right edge to resize it.
- Files: `modules/compendium/note-select.js`, `notes-markdown.js`.

### 28. The Archive
- **Archive Branch** (right-click a node) or **Archive Tome** (right-click a tab) puts notes in the archive: they're locked, and only their Variables' Values can be typed in. **Unarchive** makes them editable again. It guards against accidents; it isn't a security lock.
- An archived note shows an amber archive box after its name; click it to unarchive. Archived branches are hidden from the tree and from Branch view, and archived tomes from the tabs and from **All tomes**. The archive button beside ★ by the tree search shows them (saved in the data file).
- **The Archive tab**, at the right end of the tome bar (with its archive box, after a thin line, so it doesn't read as a tome), shows every archived branch and tome as clean pages, in a list with a box per tome. It has the tree's search tools (a search box that also matches tome names, a **Tag** filter, **Tome name / All tomes / This tome / This branch**) and a ★ filter. A note's page looks like the archived note in its tome: its name, tags, **Variables (n)** (type the Values there), **Open in** *tome*, **Unarchive** on an archived branch's top note, and the branch button to add every note inside it. An archived tome's box has an archive box: click it to unarchive the tome and get its tab back.
- Drag the list's right edge to resize it. Settings → Compendium → **Show tags in the Archive** hides the notes' tags there.
- Saved data is unchanged: archived notes are the ones older versions called sealed.
- Files: `modules/compendium/sealed-tomes.js`, `sealed-tomes.css`, `notes.js`, `note-branch.js`.

### 29. Code blocks
- **Esc** leaves a code block, as do the arrow keys from its first or last line; **Enter** always adds a line.
- Pasted code blocks (wrapped in a `<div>` or `<p>` by the page they came from) are drawn as code blocks.
- In **Auto**, lines starting with `git`, `ssh`, `scp`, `rsync`, `tar`, `mkdir`, `chown`, `wget`, `npm`, `npx` or `journalctl` get bash colors.
- **Vi Mode:** the **Vi** button in a code block's header makes that block edit like vi, and the note keeps it that way. It opens in Normal mode: `i`, `a`, `o` and the rest start typing, **Esc** goes back. Motions (`h j k l w b e 0 ^ $ gg G f t % { } / ? n N * #`), operators with motions and text objects (`dw`, `ci"`, `yap`, `>>`, `gU`…), counts, `x s D C Y p P r J ~`, `u` and **Ctrl+R**, `.`, Visual and Visual Line mode, named registers, and `:w`, `:q`, `:q!`, `:wq`, `:x`, `ZZ`, `ZQ`, `:e!`, `:{n}`, `:[range]s/…/…/[gi]` and `:[range]d`. Operators take a search too (`d/word`). Search and `:s` patterns are JavaScript regular expressions; in `:s`'s replacement `&` is the match, `\1` to `\9` its groups and `\r` a line break (`\&` is a plain `&`, and `$` is itself). Every match of the last search is highlighted (the one under the cursor brighter), as you type the pattern too, until `:noh`.
- In Vi Mode the note keeps only what was written with `:w`. Esc and the arrow keys don't leave the block, and `:q` refuses while changes aren't written (`E37`). Clicking outside the block or leaving it any other way with unwritten changes asks first: **Go Back** to `:w` them, or **Discard Changes**. A status line under the block shows the mode, messages, the `:` line and the cursor's line and column.
- **vimrc** (Settings → Compendium → Vi Mode, saved in the data file): paste your own `.vimrc`. It uses `set` options (`hlsearch`, `incsearch`, `ignorecase`, `smartcase`, `wrapscan`, `autoindent`, `expandtab`, `shiftwidth`, `tabstop`, `softtabstop`, `number`, `relativenumber`, `timeout`, `timeoutlen`, `clipboard=unnamed`/`unnamedplus`, with short names, `no…`, `!`, `&`, `?`, `+=`, `-=`), mappings for Normal, Visual and Insert mode (`map`, `noremap`, `nmap`, `nnoremap`, `vmap`, `xnoremap`, `imap`, `inoremap`… with `<Esc>`, `<CR>`, `<Space>`, `<C-x>`, `<leader>`, `<Nop>` and `<silent>`), `unmap` and `mapclear`, and `let mapleader`. Under the box it says how many lines it used, names vim options that mean nothing in a code block (such as `nocompatible`, `ruler`, `syntax on`), and lists each line it skipped with why (plugins, `autocmd`, `if` blocks, unknown options). The same commands typed with `:` in a block, and `:set` / `:map` on their own to list them, last until the page reloads.
- Mappings wait `timeoutlen` for a longer one (so `inoremap jk <Esc>` still types a lone `j`), apply after a count, and `noremap` ones aren't mapped again. Without a vimrc, search matches are highlighted, `o` keeps the line's indent, and `>` shifts two spaces; `number` and `relativenumber` add a gutter that follows wrapped lines.
- Files: `modules/compendium/notes.js`, `notes-codelang.js`, `notes-vi.js`, `notes-vi-rc.js`, `notes-vi.css`.

### 30. Export as Markdown
- Import / Export's **Markdown (.zip): Compendium** downloads the ticked tomes as a .zip: a folder per tome, a `.md` file per note (with a folder for its subnotes) images in `assets/` and attachments in `attachments/`. It's a copy; your notes stay in Spell Book.
- Each file has front matter (id, title, tome, order, tags, its Variables, and `sealed: true`, `preset: true` or `starred: true` where they apply; `sealed` marks an archived note), then the note in Markdown: headings, formatting, lists, links, quotes, code blocks with their language, tables, info boxes as `> [!NOTE]`, and images. Command and script cards become a line and a code block, templates a table of their records, drawings an SVG image in `assets/`, and variables their values.
- Attachments go in `attachments/`, and a note links to its files there.
- Files: `modules/compendium/notes-markdown.js`.

### 31. Attachments
- Attachments are off until **Settings → Data & Backups → Attachments → Attach files to Compendium notes** is ticked. Until then the paperclip is hidden, files dropped or pasted aren't attached, and nothing asks about a folder; files already attached still open. The setting is in the data file.
- Attach any file to a note: the paperclip button on the toolbar, or drop or paste a file that isn't a picture. Each one is a chip with its name and size, at the caret. Files can be up to 100 MB.
- Click a chip for **Open** (PDFs, PNG, JPEG, GIF and WebP pictures, and text files, in a new tab), **Download**, and **Remove** in a note you can edit (Ctrl+Z brings it back). The same chips work in Branch view and the Archive. Archived notes can't get new attachments or lose them.
- Files are kept out of the data file, so it stays small. This browser keeps a copy of each, and saves each one in an `attachments` folder next to the data file (`data/attachments` for Spell Book's own data folder). A browser may only write to a folder you've picked, so with attachments on and a data file linked, a banner asks once: click **Choose Folder**, then **Select Folder** in the window, which opens in the data file's folder. The `attachments` folder is made if needed. **Not now** doesn't ask again for that file; **Settings → Data & Backups → Attachments** has the same button. Copy the data file and the folder together to back up or move everything. The same file attached twice is kept once.
- The database server keeps attachments in `data/attachments` too, with no setup (`FILES_DIR` moves it), and other browsers get them from there. It never serves that folder as web files, only through the signed-in API, as downloads.
- A chip whose file this browser doesn't have is drawn dashed. Choose the folder that holds it (or open Spell Book from the server) and it fills in.
- A file deleted, renamed or changed in the folder (or changed on the server) is put back from the browser's copy at the next sync: after a save, on start, or **Sync Now**. Every file is checked against its fingerprint, and checked again only when its size or time changes.
- Removing a chip, or deleting a note for good (it's kept while it's in Trash), leaves its file unused. Unused files are deleted from the browser and the folder the next time Spell Book starts, not straight away, so a chip brought back with Ctrl+Z still works. A file that the linked data file's notes use is kept, whatever this browser's notes say. This is skipped when the data file can't be read (it needs permission again), and when it would delete most of a folder of more than five files: Settings → Attachments then shows them. **Clean Up…** deletes unused files right away, from the folder and from the database server, after asking. The server's are only removed this way, since other browsers share it.
- Safety: a file is shown in a tab only when its first bytes say it's a PDF, a picture or text. Anything else (HTML or SVG, for example) is only downloaded, never shown inside Spell Book.
- Files: `js/core/attachments.js`, `modules/compendium/note-files.js`, `note-files.css`, `notes.js`, `module.js`, `notes-markdown.js`, `note-select.js`, `js/transfer.js`, `js/settings.js`, `css/settings-and-controls.css`, `remote-db/server/server.js`, `remote-db/client.js`.

## Tools

### 32. The Tools tab
- **Layout:** a list of tools on the left, with a search box (by name or what a tool does; Enter opens the first match), and the chosen tool on the right. Drag a tool's dotted handle, or press **Ctrl+Shift+↑/↓**, to reorder the list. The tool last open is remembered in the browser; `#/tools/<id>` opens a tool.
- **Every tool is a folder** in `modules/tools/` with an HTML page, run in a frame. A tool keeps its state while you use other tools and tabs; **Reload**, **Open in New Tab** and **Full Screen** are above it. The tools that come with Spell Book:
  - **PowerShell:** a **Find** box searches commands by name, alias or what they do; in the **PS>** box a list shows what can come next (cmdlets, parameters that still fit, listed values), with the command's help beside it. Tab completes as PowerShell does. It follows pipelines, brackets, `$x = …`, aliases, shortened parameter names, positional values and parameter sets. Commands come from help you paste or upload (`Get-Help <name> -Full`, plus `Get-Command -Syntax` and `Get-Alias` output), saved as `spellbook_ps_help_v1`, and from `ps-data-5.js` / `ps-data-7.js`, which `powershell/ps-export.ps1` builds from a computer's own modules (not committed). A version list shows both versions or one (`spellbook_ps_version_v1`). **Delete command** and **Manage commands** hide and restore commands. Nothing is run.
  - **Bash:** the same for Linux commands, from man pages, `--help` output and Bash's `help` that you paste or upload (`spellbook_bash_v1`). Completes commands, subcommands and options, including grouped short options (`-la`) and `--option=`.
  - **Add to Spell Book** on both opens the New Command window filled in with the command you built (title, platform, description); `<name>` becomes a field and brackets are escaped.
  - **Man page importer:** paste a man page (`man ls | col -b`), `--help` output, PowerShell `Get-Help -Full` text or a help harvester dump. The synopsis becomes a Command Template (`<file>` required, `[file]` optional, `[-v]` a switch, `[-f <archive>]` an option with a value, `<start|stop>` a choice); with several forms you pick one, and the template can be edited with a live list of its fields. The options become the command's Options list, and the name, description, an example and notes are filled in. **Create command…** opens it in the New Command window to check and save. It needs Spells.
  - **Packet dissector:** paste a packet as hex (tcpdump -X, -xx or -XX, Wireshark's Copy as Hex Dump, xxd, or plain hex) and each byte is matched to its field: Ethernet (with VLAN tags), ARP, IPv4 (with options), IPv6 (with extension headers), TCP (flags and options), UDP, ICMP, ICMPv6, DNS (header and first question), TLS record headers and HTTP (the request or status line, each header and the body), then the data. The bytes and the fields sit side by side, a color per layer: point at a field to light up its bytes, or at a byte to light up its field. Bit fields show their bits. IPv4 header, TCP, UDP and ICMP checksums are checked. Starts with Ethernet or IP, found by itself or chosen; **Example** fills in an HTTP request as tcpdump -X prints it.
  - **Number converter** (decimal, hex, octal, binary, bytes; a number starting with `0x`, `0o` or `0b` is read that way in any box, except that `0b…` in the Hex box is hex) and the **Help harvester** (a script that collects a command's help, and its subcommands', for the importer).
  - **Crontab interpreter** and **Regex interpreter:** the schedule in plain English with its next runs, and the pattern explained and tested on your text. Each has context help (the crontab's five fields with the current one explained; the part of the pattern at the cursor), examples to try and a quick reference whose entries can be clicked in.
  - **FTP codes**, **HTTP codes**, **SMTP codes** and **Windows Event Codes** (Microsoft's "Appendix L: Events to Monitor", 381 events): tables with a search box and a filter. Headings sort their column; columns start as wide as their contents and can be resized by dragging their dividers (or ← → on a focused divider; double-click or Home resets), saved as `spellbook_code_columns_v1`.
  - **CyberChef** (v11.7.0, GCHQ's tool for encoding, decoding, encryption, compression and data analysis), in `modules/tools/cyberchef/` as it comes, with a `tool.json` for its name.
- **Your own tools:** put a tool's folder beside them. Its page is `index.html`, or else the first `.html` page in it. An optional `tool.json` gives its title, description, page, place in the list (`order`) and the tabs it needs (`needs`).
- **Finding them:** `modules/tools/tools-list.js` lists the tools and loads by itself, even opened from disk. Pick the `modules/tools` folder (or Spell Book's folder) once in Settings → Tools and Spell Book rewrites it; **Rescan** after adding or removing a folder, and when the browser still has access it rescans on start. Through the database server (or a web server that lists folders), new folders show without a rescan.
- **Trusted or sandboxed:** tools are trusted by default: they run as part of Spell Book, so they work whether Spell Book is opened as a file or through the database server, and a trusted tool could read or change your data. **Sandbox tools (don't trust them by default)** in Settings → Tools runs them sandboxed instead, with no access to Spell Book's data or the browser's storage, and shows a **Trusted** switch for each tool, plus **Trust All…** and **Untrust All**. Some tools (CyberChef) need Trusted. Opened as a file, the browser won't let a sandboxed tool load its own files, so a sandboxed tool there explains this and offers **Trust This Tool…** instead of staying blank. A badge above the tool says which, and opens Settings → Tools.
- **Tools in notes:** **Insert Tool** (**Alt+O**, in the note toolbar's **Tools** group) searches every tool on the Tools tab, CyberChef and your own included, and puts it in the note: the same page as on the Tools tab, in a frame. A tool fits its height to what it shows (up to 640 px, then it scrolls inside, as a code table does); one that doesn't say (CyberChef) starts 26rem tall. Drag its corner to set its size; the note keeps it, and a double-click on the corner fits the tool again. Tools not made for Spell Book (their page doesn't load `_kit/kit.js`, found when the folder is listed), such as CyberChef, carry an **External** tag at the right end of their row in the Tools tab's list, Settings → Tools and Insert Tool (search "external" to list them), and after the Tool badge on the tool in a note. For the tools made for Spell Book, what you type is kept in the note and filled in again when the note opens, so a note can hold a converted number, a schedule, a pattern with its test text, or a code table's search; **Variables…** (shown on those tools) lets a field take one of the note's variables: the field then shows the variable's value, can't be typed in (it has a dashed border), and changes with it, and so does the tool's answer. Other tools keep what they keep themselves. **Open in Tools** opens the tool on the Tools tab. In Branch view's other notes and the Archive the tool is shown locked. With the Tools tab gone, or the tool turned off, the note says so and lists what it kept. Markdown export writes the tool's name and its fields' values.
- **What a tool may ask:** through `modules/tools/_kit/kit.js`, which the tools that come with Spell Book use, a tool gets Spell Book's colors (and follows them), keeps text in the data file under `spellbook_tool_<folder>_…` (the tools above keep the keys they always had), opens the New Command window, copies, and opens addresses such as `#/command/<id>` in Spell Book. `kit.js` explains the messages. Tool data is kept in IndexedDB, like notes.
- **Settings → Tools:** the tools folder (**Choose Tools Folder…**, **Rescan**, **Forget Folder**), and every tool with a search box: a tick shows it on the Tools tab, and each has **Trusted** and, when a folder has several pages, which one opens. **Default Order** undoes reordering. Saved as `spellbook_tools_v1` (in the data file), in the "Tools tab" group of Import / Export, and reset by **Clear Settings**. **Manage Tools…** under the list opens it. Import / Export also has the "Bash manuals", "PowerShell help" and "Code table columns" groups, and Save counts imported manuals and help.
- Files: `js/core/folder-list.js` (finding the tool folders, shared with Games), `modules/tools/` (each tool's folder, `_kit/`, `tools-registry.js`, `tools-layout.js`, `tools-settings.js`, `tools-list.js`), `modules/compendium/note-tools.js`, `note-tools.css`, `notes.js`, `notes-markdown.js`, `js/core/reorder.js` (vertical lists), `js/core/datafile.js`, `remote-db/server/server.js` (`/api/tools`).

## ATT&CK

### 33. The ATT&CK tool
- **ATT&CK** is a tool on the Tools tab (`modules/tools/attack/`), not a tab of its own; the address `#/attack` opens it.
- The MITRE ATT&CK Enterprise matrix (v20): 15 tactics, 706 techniques and sub-techniques, with search, **sub-techniques** and **only with entries**.
- Tag a command, script, term or note with a technique id (`T1003`, `T1003.001`), or write the id in its text, to tie it to the technique; the matrix counts them. The tool asks Spell Book for them each time it is shown (the kit's `book` request, which `modules/tools/_kit/kit.js` describes): only the titles of the tied entries reach it.
- Click a technique for its details, MITRE's detection strategies, your **Indicators, paths and commands**, the entries **In this book** (click one to open it; Back returns to the matrix) and your **Notes**.
- Only your indicators and notes are saved (`spellbook_attack_notes_v1`, in the data file), so a newer matrix keeps them. `python3 -I modules/tools/attack/attack.py` rebuilds the matrix.
- Files: `modules/tools/attack/`, `modules/tools/tools-layout.js` (the entries tied to each technique, opening one, `#/attack`), `modules/tools/tools-registry.js` (its saved key and unsaved count), `modules/tools/_kit/kit.js` (`spellbook:shown`), `modules/modules.js`.

## Games

### 34. The Games tab
- HTML games played inside Spell Book, each a folder in `modules/games/` with an HTML page. They are found the way the Tools tab finds its tools: `modules/games/games-list.js` lists them and loads by itself, even opened from disk; pick the `modules/games` folder (or Spell Book's folder) once in **Settings → Games** (or **Games Folder…** on the tab) and **Rescan** after adding or removing a game, and Spell Book rewrites the list. Through the database server (`/api/games`) or a web server that lists folders, new games show without a rescan. An optional `game.json` in a game's folder sets its `title`, `description`, `page` and `order`; the games that come with Spell Book have one. Click one to play it; it keeps going while you visit other tabs. **← Games** closes it, **Restart** starts it again, **Full Screen** fills the screen. `#/games/<folder>` opens a game, and Back / Forward include them.
- Games run in a sandboxed frame (scripts only): they can't read or change Spell Book's data, open windows or use the browser's storage. A game can keep its scores, up to 200 KB of JSON, in the data file (`spellbook_games_v1`) through `postMessage`: Spell Book sends what it saved and the app's colors when the game loads (and the colors again when they change), and the game sends `{ spellbook: 'save', data }`. `games.js` describes it.
- **Tic-Tac-Toe** comes with it: against the computer at **Easy** (random), **Normal** (wins and blocks, otherwise mostly good moves) or **Hard** (never loses), as X or O (X goes first). Mouse, arrow keys and Enter, or 1–9; N for a new game. Wins, draws and losses are counted per level and saved, with the level and side. It takes on the app's colors and still plays when opened on its own.
- The tab has its own tutorial.
- Files: `modules/games/` (each game's folder and `game.json`, `games.js`, `games-list.js`), `js/core/folder-list.js` (finding the folders, shared with Tools), `css/settings-and-controls.css`, `modules/modules.js`, `js/settings.js` (the `spellbook:theme` event), `remote-db/server/server.js` (`/api/games`).

## Database server

### 35. Password sign-in, Docker and Synology
- With `SPELLBOOK_PASSWORD` set, every page, file and API call needs a session: a sign-in page, sessions kept for 30 days, and **Sign Out** in Settings → Data & Backups. Guessing is slowed (scrypt, a wait after a wrong password, lockouts), sign-in from other sites is refused, and responses carry `X-Frame-Options`, `nosniff` and `Referrer-Policy` headers. `COOKIE_SECURE=1` and `TRUST_PROXY=1` are for running behind an HTTPS proxy.
- Signed out while working: a banner offers **Sign in**, Save says **Not saved**, and your changes wait in the browser until you're back.
- A large save gets more time on a slow connection, so notes with many pictures save from away too. Clicking **Reload** for another browser's change asks which copy to keep if you've changed the same part here by then.
- `remote-db/docker-compose.yml` runs Spell Book with PostgreSQL 16, for Docker or Synology Container Manager. `remote-db/README.md` covers sign-in and a Synology NAS behind DSM's HTTPS reverse proxy.
- The server serves the tabs in `modules/` (web files only, so the ATT&CK tool's `attack.py` stays private). A tab's own HTML pages (the Games tab's games, the Tools tab's folder tools) may be shown in a frame by Spell Book itself; every other page refuses frames. Folder tools' fonts, images, WebAssembly and compressed data are served too, and `/api/tools` and `/api/games` list the tool and game folders.
- Files: `remote-db/server/auth.js`, `server.js`, `remote-db/client.js`, `remote-db/docker-compose.yml`, `remote-db/README.md`.

## For module authors

### 36. The core and what a module can add
- `js/core/` holds what every tab shares: the data file, tabs and services, addresses and Back / Forward, Trash, the unsaved count, tutorials, the tag editor, drag handles, syntax colors, code indenting, the About window and small helpers.
- A module is a folder with a `module.js` calling `SpellBook.module({ id, title, routes, css, scripts, html, seeds })`; `seeds` lists its bundled starter data.
- Tabs never use each other's code directly. Spells provides the `spells` service and the Compendium the `compendium` service; `SpellBook.service(name)` is `null` when that tab isn't installed.
- What a module can add: `settingsSection`, `transferPart`, `exportFormat`, `settingGroup`, `tagSource`, `tutorial`, `trash.section` (and `trash.bin`), `trackChanges`, `places` and `route`, `reorderHandle` / `reorderable`, and `saveTarget`. `DataFile` has `beforeSave`, `onSaved`, `onDataChange`, `autosaveOn` and `getState`.
- The README's "For Developers: Tabs Are Modules" section has the rules.
- Files: `js/core/`, `modules/tools/` (a small example).

## Housekeeping

- **Storage keys stay as they are** (`spellbook_commands_v1`, `spellbook_trash_v1` and so on) so older data files and backups still load. New keys follow the same `spellbook_` pattern, which also puts them in the data file.
- `data/attachments/` (attachments, from the browser or the server) holds personal files and stays out of commits too.
- `data/spellbook-data.json` and `data/Compendium/` hold personal data and stay out of commits (the repository is public). The same goes for real passwords in `remote-db/docker-compose.yml`: commit it with its placeholders.
