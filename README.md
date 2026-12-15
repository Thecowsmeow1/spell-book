# Spell Book

**Version 8 — 20261202**

Spell Book is a local-first reference for commands, scripts and technical terms, with a notebook (the Compendium), small tools and the MITRE ATT&CK matrix. It runs in the browser with plain HTML, CSS and JavaScript: no account and no installation. Open `index.html` to use it. Linking a data file needs Chrome or Edge. An optional database server (`remote-db/`) keeps everything in PostgreSQL instead, for using one Spell Book from several computers and phones.

## Getting Started

1. Keep the whole Spell Book folder together: `index.html`, `css/`, `js/`, `modules/`, `data/` and `icons/`.
2. Open `index.html` in your browser.
3. Click **Link a Data File** in the top bar to keep your data in a JSON file you choose. From then on that button is **Save**. Without a data file, everything stays in this browser only.
4. Pick a tab: **Spells** (commands, scripts and terms), **Compendium** (notes), **Tools** (including the ATT&CK matrix) or **Games**. Each tab offers its tutorial the first time you open it. Don't need one right now? Turn it off in **Settings → Layout & Theme → Tabs**.

## The Top Bar

From left to right:

- **← and →:** go back to what you were looking at before (a command, script, term or note, on any tab) and forward again. Settings → Layout & Theme can hide them.
- **The tabs:** drag the dotted handle at a tab's left to reorder them (or **Ctrl+Shift+←** / **→** on the focused tab).
- **Save:** saves to the linked data file and shows how things stand: *Saved 3:42*, *Save* with the number of unsaved changes, *Saving…*, or *Allow saving* when the browser needs your permission again. With no data file it says **Link a Data File**. The arrow beside it opens a menu: the **Autosave** switch, linking (link, create, link a different file, unlink), **Backup** (downloads a copy of everything) and data file settings.
- **Import / Export:** save or load only the parts you choose (below).
- **Trash:** deleted things, with a count.
- **Settings**, then **Tutorial (?)**, which tours the tab that's open, then **About (i)**, this guide.

Light or dark mode is in Settings → Layout & Theme.

## Spells: Commands, Scripts, and Terms

- **Commands** have a title, platform or tool, tags, description, command template, variables, examples and notes. Placeholders in the template become fields: fill them in and copy the finished command.
- **Scripts** have a name, language, tags, body and notes.
- **Terms** have a term, category, tags, definition and notes.
- Click **+ New Command**, **+ New Script** or **+ New Term**, or press **A** (outside a text box), then **C**, **S** or **T**.
- **Filters:** each kind has its own quick filters; click one or several, and **All** clears them. Search and the tag box narrow the list further, and the count shows `(N shown)` while filtering. Settings → Spells has the layout, the quick filters (one at a time or several), the category colors and the Scratch pad.
- **Tags** suggest existing tags as you type. Platform, language and category fields suggest names too, and a new platform becomes a quick filter when the command is saved.
- **Counts:** the totals show how many were added (+) and deleted (−) since the last import.
- Each entry lists the notes that use it under **Linked in n notes**.

## Compendium

Notes in trees, CherryTree style: a tree of nodes on the left and an editor on the right. Notes save as you type and are part of the data file and backups.

- **Tomes:** notes are grouped into tomes, the tabs above the tree. **+ Tome** starts one. Double-click a tab to rename it, right-click to rename, archive or delete it, and drag its dotted handle to move it.
- **Nodes:** **+ Node** (**Alt+N** or **Ctrl+Shift+N**) and **+ Subnode** (**Alt+M** or **Ctrl+Shift+M**) add notes, and **From Preset** (**Alt+P** or **Ctrl+Shift+P**) adds one from a note preset; the buttons' tooltips show the shortcuts. A new note still called **New Node** takes its first line of text as its name as you type, until you name it yourself. Drag a node to move it with its subnodes. To move it to another tome, drop it on that tome's tab, or hold it over the tab until the tome opens and drop it in the tree. Right-click for more, such as **Move Up/Down**, **Move In/Out a Level** and **Duplicate** (**Ctrl+D**). Arrow keys move through the tree, **F2** renames and **Delete** deletes.
- **To-do lines:** the toolbar's checklist button (**Ctrl+Enter**) puts a checkbox on the left of each selected line; click the box to check it, and the line is crossed out. Enter starts the next to-do line, and Enter on an empty one ends the list.
- **Sticky notes:** the toolbar's sticky note button adds a box of rich text that floats over the note, like OneNote's. Drag its bar to move it; the bar's dots change its color and × deletes it. It stays beside the line you put it next to, also when text above it changes, in Branch view and in a narrower window. It keeps its distance from the note's right edge, so it moves along when you drag that edge to set the note's width. With **Expand** off it can also sit in the empty space to the right of the note.
- **Drawings:** the toolbar's pen button adds a block to draw in with a mouse, pen or finger: seven colors and your own palette (**+** opens red, green and blue sliders; right-click one of yours to change or remove it), three sizes, an eraser that takes out whole strokes, Undo and Clear. **Select** picks strokes: click one, or drag a box around several, then move, resize, turn, recolor, duplicate or delete them. Markdown export writes just the word "Drawing".
- **Editor:** headings, bold, italic, underline, strikethrough, superscript (Ctrl+.), subscript (Ctrl+,), colors, fonts and sizes, lists, alignment, links, lines, tables and info boxes. Inline code (`</>`) is for a bit of code in a sentence. A **code block** has a language picker and syntax colors. In code, Tab and Shift+Tab indent and outdent the selected lines, as in VS Code, Enter always adds a line, and **Esc** leaves the block. The **Vi** button in a code block's header puts that block in **Vi Mode**: it edits like vi (Normal, Insert and Visual modes, motions, operators, counts, `u`, `.`, `/` search with every match highlighted until `:noh`, `:s`), and the note keeps only what you write with `:w`. Esc doesn't leave a Vi block: `:wq` (or `ZZ`) writes and leaves, `:q!` (or `ZQ`) throws the changes away. Clicking out with unwritten changes asks whether to go back and `:w` them or discard them. Settings → Compendium → **Vi Mode** takes your `.vimrc`: `set` options (search, indenting, `number`, `relativenumber`, `timeoutlen`, `clipboard`), `map`/`noremap` mappings for Normal, Visual and Insert mode, and `let mapleader`; lines it can't use are listed under the box. Copy and paste within notes keep formatting (bold, underline, fonts, sizes, colors), cards, code blocks and variables; text pasted from elsewhere keeps its bold, italics, underline and strikethrough. Drag from a note's name line (beside the name) down into its text to copy its name, tags and Variables too: pasted into a new note, they fill in its name, tags and Variables.
- **Images:** add them with the toolbar's image button, by pasting (a screenshot, a file, or a web page's text with its images) or by dropping. They're shrunk to at most 1600 pixels wide. Click one to resize it or remove it.
- **Attachments:** turned on in **Settings → Data & Backups → Attachments** (**Attach files to Compendium notes**); until then there's no paperclip and dropped or pasted files aren't attached. Then attach any file (up to 100 MB) with the toolbar's paperclip button, or drop or paste a file that isn't a picture. It shows as a chip with its name and size. Click it for **Open** (PDFs, pictures and text files open in a new tab), **Download** or **Remove**. Attachments are kept out of the data file: this browser keeps a copy, and each one is saved in an `attachments` folder next to the data file (`data/attachments`). With attachments on and a data file linked, a banner asks once: click **Choose Folder**, then **Select Folder** (the window opens in the data file's folder; browsers only write to folders you pick). **Settings → Data & Backups → Attachments** has the same button. Copy the data file and that folder together. The database server keeps attachments in `data/attachments` on its own. A dashed chip means this browser doesn't have the file yet: choose the folder that holds it. A file deleted or changed in the folder is put back at the next sync, from the browser's copy. A file no note uses any more (its chip removed, or its note deleted from Trash) is deleted from the folder the next time Spell Book starts, so Ctrl+Z still works until then. **Clean Up…** in Settings → Attachments deletes unused files right away, also from the database server, after asking. Anything that isn't a PDF, a picture or text is only downloaded, never shown in Spell Book.
- **Insert Command, Script, Term** (**Alt+C**, **Alt+S**, **Alt+D**): at the end of the toolbar, in a group labelled **Spells**, because they come from the Spells tab and only show while it's installed. A command card has the command's fields and the finished command, with values kept in that note. A script card shows the script, and a term becomes a link. Cards have **Edit** and **View in Spell Book**.
- **Insert Tool** (**Alt+O**): in a group labelled **Tools**, shown while the Tools tab is installed. It puts any tool from the Tools tab in the note (CyberChef and your own too), the same as on the Tools tab. Tools not made for Spell Book, such as CyberChef, carry an **External** tag at the right of their row (in the Tools list, Settings → Tools, Insert Tool) and on the tool in a note. In the others, what you type is kept in the note, and **Variables…** on the tool lets a field take one of the note's variables, so the tool's answer changes with the variable's value. **Open in Tools** opens the tool on the Tools tab. Drag the tool's corner to change its size; a double-click on it fits the tool again.
- **Variables** (**Insert Variable**, the `{x}` button, or **Alt+V**): a variable shows in the note as a chip with its value. Set the values in **Variables** above the note; changing a value changes every chip at once. **Advanced** (top right of the open panel) adds Component, Default value, Ghost text and Description. Chips work in code blocks too: **Copy** gives the values. Nothing you type, such as `{{ }}` or `$VAR`, is ever mistaken for a variable. Removing a variable leaves its chips dashed; click one to **Restore** the variable (with its value) or to make the chip plain text, its last value or its name (**Ctrl+Z** undoes that). On an archived note without variables, the Variables bar is hidden.
- **Templates** (**Insert Template**, the table button, or **Alt+T**): a section of records typed into right in the note. It can be a saved template (such as Systems or Log Entry), or a blank **Table**, **Cards** or **Form**. **+ Add** (or **Ctrl+Enter**) adds a record. **Fields** (or a Table heading's **▾**) sets its fields: short text, rich text (Insert Variable works in it), date and time, choice, number or checkbox, with the options **Beside**, **Title**, **Carry** and **Now**. Tables can be sorted by a heading, and imported or exported as CSV. The search box finds records three ways: **Simple** (every word you type), or the query languages **KQL** (`host: web* and port > 400`) and **Lucene** (`host:/web[0-9]+/`, `port:[80 TO 443]`, `sever~` for words spelled like it); its **?** shows what you can type. **Save as template** keeps a section's fields for later. After you change the fields of a section made from a template, **Save** puts the changes into the template, so every section of it in every note gets them, and **Save As…** makes a new template with them. Filter tables from older notes become template tables. **Function** fields work like LibreOffice Calc: the fields are columns A, B, C…, the records rows 2, 3, 4…, and a formula such as `=B2*C2` or `=SUM(C:C)` (▾ → **Edit Column…**) is filled down to every record, with about 400 Calc functions. Click a record's cell to see its formula, or to give that record its own formula or value; drag the square at its corner to fill the formula into the records below, its row numbers counting along as in Calc. Other fields have the square too, to copy a value into the records below. The ▾ on a heading also sorts and filters the table, as in a spreadsheet: tick the values to show. Drag a heading's right edge to set its column's width, and a section's bottom edge to set its height (double-click either to fit it or put it back). Tables stay quick with tens of thousands of records, up to 50,000 in a section. **Create from CSV…** in Insert Template reads a CSV file and asks whether its headings are okay (or **Define My Own**), then makes a Table template with a field per heading and can add the file's rows as records.
- **Archive:** **Archive Branch** (on a node) or **Archive Tome** (on a tab) puts notes in the archive: they're locked and only their Variables' Values can be typed in (cards, code and text can't be changed). **Unarchive** (right-click, or click the amber archive box just after an archived note's name) makes them editable again. It guards against accidents and isn't a security lock. Archived branches are hidden from the tree and from Branch view (and archived tomes from **All tomes**); the archive button (a box) beside the ★ by the tree search shows them too (it's saved in the data file). An archived tome leaves the tabs and is only in the **Archive** tab. The **Archive** tab, at the right end of the tome bar, shows every archived branch and tome as clean pages. Its list has a box for each tome, with that tome's archived notes inside and their subnotes indented; an archived tome's box has an amber archive box: click it to unarchive the tome and get its tab back. Above the list are the same search tools as the tree: a search box (it also matches tome names, so searching a tome's name lists its archived notes), a **Tag** filter, and **Tome name / All tomes / This tome / This branch**. **Tome name** searches only tome names. On a note's page, its tags sit right under its name, as in a tome, then the notes above it (the tome's name is left to the list's tome box). Click a tag to filter by it. Drag the list's right edge to make it wider or narrower. A note's page looks exactly like the archived note in its tome, except there's no archive box after its name (everything here is archived): its name, its tags, its **Variables (n)** panel (when it has any; type the Values there), an **Open in** *tome* button (it turns on the tree's archive button, so the note shows there) and, on an archived branch's top note, **Unarchive** (unarchives it and opens it in its tome), then its text. The branch button at the right end of its name line adds every note inside it, each drawn the same way; click it again to show the note alone. Settings → Compendium can hide the notes' tags in it (the Tag filter still works).
- **Note tags:** under a note's name, shared with commands, scripts and terms. Click a tag, or use the **Tag** box under the tree search, to show only the notes that have it.
- **Note presets:** right-click a node → **Use as Note Preset** (a stamp marks it in the tree). **From Preset** (or **Add Node from Preset…** in the right-click menu) then copies it, with its subnodes, template sections and Variables (their Value boxes start empty), into a new note. The starter **MCA Hunt** preset has Systems and Log sections.
- **Search:** the box at the top of the tree, over **All tomes**, **This tome** (the default) or **This branch**. Matches are highlighted; **Enter** and **Shift+Enter** jump between them.
- **Columns:** the toolbar's Columns button splits a row of the note into two to four columns that hold text, templates, commands, code, images and so on. To write beside an element, make it narrower and click the empty space next to it. Drag the line between columns to size them; the bar above them adds a column, takes one away or undoes them.
- **Note width:** **↔ Expand** at the end of the toolbar fills the screen, or set a width in Settings → Compendium and drag the note's edge.
- **Element size:** commands, scripts, templates, tools, code blocks, info boxes, drawings, images and sticky notes all have the same handle in their bottom right corner. Drag it to set the width and height; double-click it for the usual size. Click it or the element's title bar to pick the element; the **Align** buttons then place it.
- **The note page and Whole branch:** the note toolbar is at the top, and under it the note: its name, its tags (click one to filter the tree by it), its Variables, then its text. The branch button at the right end of a note's name shows it with every note inside it on one page, each drawn the same way; click it again to show the note alone. In a branch, each note has its own branch button, to show its branch instead. Click a note to edit it right there, name, tags and variables included, unless it's archived. The bar down the left of each note shows its level in the colors of the tree's dots; click a bar to switch all of them to the accent color or plain grey. Settings → Compendium → **Note bars** has the same choice, and can turn off indenting the notes inside others. A note's name is its heading: largest for the note on its own or the top note of a branch, and a step smaller for each level inside it. Settings → Compendium → **Note titles** makes them all Small, Medium or Large. Every note you can edit shows its **Variables (n)** bar and **+ add tag**, even with none, so selecting another note doesn't move anything; click either to go straight to it. Code blocks and templates show their controls on every note you can edit, too, and a click on one goes straight to it (only archived notes show them read-only). An archived note's Variables are read-only but for their Values. An archived note without variables shows no Variables. Selecting a note outside the branch shows that note's branch instead. Right-click a node → **Open as Whole Branch** opens it this way too. Undo and selecting text work within one note at a time.
- **Stars:** every note's name has a star just before it: in the tree (☆ shows on hover), above the editor, in Branch view, and in the Archive. Click it to star the note as a favorite, or right-click → **Star**. Starred notes keep a ★. The ★ button beside the search box shows only starred notes, together with any search, tag and scope. Archived notes can be starred too, and the **Archive** list has the same ★ button. Stars are saved in the data file.
- **Select & Export:** the wide **Select & Export** button at the bottom of the tree, or of the **Archive** list, opens an **export list** beside it. While the list is open, every note has a **＋** at the end of its row: click it to add the note, and it turns to **✓** (click again to take it out). You can also right-click → **Add to Export List** or **Add Branch to Export List**, or use **Add shown** for what the current search matches. The list gathers notes from as many searches, tomes and the Archive as you like. Drag the list's right edge to resize it. Drag notes to put them in order (or **Alt+↑/↓**); click one to open it, or **×** to remove it. The branch button at the top of the list **previews the export**: every note in order, where the note normally shows, as **Rendered** notes or the **Markdown** text. Clicking a note in the list jumps to it there. **Export…** downloads **one Markdown file (.md)**, with each note as a `#` section (`# ★ Name` when starred) with its tome, path and tags and its images kept, or **Markdown files, images and attachments (.zip)** with a file per note, or a **Spell Book data file, notes only (.json)**: a `spellbook-data.json` with just those notes, in one **Selected notes** tome, that **Import / Export** in another Spell Book adds as a new tome (attachments don't go along). Import / Export reads the notes in any data file this way. The list isn't saved and ends when you close the page; use stars for notes you want to keep coming back to.
- **Export as Markdown:** in **Import / Export**, the format **Markdown (.zip): Compendium** downloads the ticked tomes as Markdown files. Each tome is a folder, each note is a `.md` file, images and drawings go in `assets/` and attachments in `attachments/`. It's a copy: your notes stay in Spell Book.

## Tools

Each tool is a folder in `modules/tools/` with an HTML page, shown in a frame. Pick one in the list; **Search** finds a tool by its name or what it does, and dragging a tool's dots reorders the list. **Manage Tools…** under the list opens Settings → Tools, where tools are turned on or off.

- **PowerShell:** **Find** a cmdlet, then build it in the **PS>** box: a list shows what can come next, with the command's help beside it, and Tab completes. **Import help** adds commands from `Get-Help <name> -Full` text you paste or upload; `modules/tools/powershell/ps-export.ps1` builds the full lists from your own PowerShell. **Manage commands** hides commands you don't need. Nothing is run.
- **Bash:** the same for Linux commands, from the man pages and `--help` output you add with **Import manuals**.
- **Add to Spell Book** on both opens the New Command window with the command you built.
- **Man page importer:** paste a man page (`man ls | col -b`), `--help` output, PowerShell `Get-Help -Full` text, or a help harvester dump. The synopsis becomes a Command Template: `<file>` for a required value, `[file]` for an optional one, `[-v]` for a switch, `[-f <archive>]` for an option with a value, and `<start|stop>` for a choice. The options become the command's Options list. **Create command…** opens it in the New Command window to check and save. It needs Spells.
- **Number converter** (decimal, hex, octal, binary, bytes).
- **Packet dissector:** paste a packet as hex (tcpdump -X, -xx or -XX, Wireshark's Copy as Hex Dump, xxd, or plain hex) and see which bytes are which field of the Ethernet, ARP, IPv4, IPv6, TCP, UDP, ICMP, DNS, TLS and HTTP headers, with the data after them. Point at a field to light up its bytes, or at a byte to light up its field. IP, TCP, UDP and ICMP checksums are checked.
- **Crontab interpreter**: the schedule in plain English, and its next runs, with each field explained.
- **Regex interpreter**: the pattern explained and tested on your text.
- **Help harvester**: a script that collects a command's help, and its subcommands', into one file for the importer.
- **FTP, HTTP and SMTP codes** and **Windows Event Codes**: tables to search, filter and sort. Drag a heading's edge to widen a column.
- **CyberChef** (GCHQ's tool for encoding, decoding, encryption, compression and data analysis) comes with Spell Book, in `modules/tools/cyberchef/`.
- **Your own tools:** put a tool's folder in `modules/tools/` (anything with an HTML page). In Settings → Tools, **Choose Tools Folder…** once and pick `modules/tools` (or Spell Book's folder); Spell Book writes `modules/tools/tools-list.js`, which loads by itself from then on. Press **Rescan** after adding or removing a folder. Through the database server, new folders show by themselves.
- Tools are **trusted** by default: they run as part of Spell Book, so they could read or change your data; only add tools from a source you trust. Tick **Sandbox tools (don't trust them by default)** in Settings → Tools to run them sandboxed (no access to Spell Book's data or the browser's storage) and trust only the ones you choose, one by one or with **Trust All…**. Some tools, like CyberChef, need Trusted, and opened as a file (`file://`) the browser won't let a sandboxed tool load its own files, so sandboxed tools only work through the database server. An optional `tool.json` in the folder sets its title, description and page: `{ "title": "…", "description": "…", "page": "app.html" }`. To make a tool that uses Spell Book's colors and saves in the data file, start from one of the tools that come with it; `modules/tools/_kit/kit.js` explains how. Add `"compendium": {}` to its `tool.json` and it can go in Compendium notes too (Insert Tool).

## ATT&CK

The MITRE ATT&CK Enterprise matrix (v20), one column per tactic. It's a tool on the Tools tab (**ATT&CK**); `#/attack` opens it.

- **Search** by id, name, description, platform or your own indicators and notes. **sub-techniques** shows them under each technique; **only with entries** keeps the ones something in your book is tied to.
- **Tying entries:** tag a command, script, term or note with a technique id (`T1003`, `T1003.001`), or write the id in its text. The blue number counts them, and clicking one in **In this book** opens it (Back returns to the matrix).
- **Click a technique** for its details, MITRE's detection strategies, your **Indicators, paths and commands**, the entries **In this book**, and **Notes**.
- Only your indicators and notes are saved, so a newer matrix keeps them. To update the matrix, run `python3 -I modules/tools/attack/attack.py`.

## Games

HTML games played inside Spell Book. **Tic-Tac-Toe** comes with it: you against the computer, at **Easy**, **Normal** or **Hard** (which never loses), as X (you go first) or O. Click a square, or use the arrow keys and Enter, or 1–9; N starts a new game. Wins, draws and losses are counted per level and saved in the data file.

- Click a game to play it. It keeps going while you visit other tabs; **← Games** closes it, **Restart** starts it again and **Full Screen** fills the screen (Esc leaves).
- **Add your own:** put the game's folder, with an HTML page and anything it links to, in `modules/games/`. Pick the `modules/games` folder once in **Settings → Games** (or **Games Folder…** on the tab), then press **Rescan** after adding or removing a game: Spell Book rewrites `modules/games/games-list.js`, which loads by itself, even opened from disk. Through the database server, new games show without a rescan. An optional `game.json` in the game's folder sets its title, description and place in the list: `{ "title": "My Game", "description": "…", "order": 10 }`.
- Games run in a sandbox: they can't read or change your Spell Book data or use the browser's storage. A game can still keep its scores in the data file by asking Spell Book (`postMessage`); `modules/games/games.js` shows how, and Tic-Tac-Toe does it.

## Saving, Backups, and Import / Export

Spell Book keeps its working copy in the browser: settings in localStorage, and Compendium notes in IndexedDB, which has room for images. Browser storage belongs to one browser profile, and clearing site data erases it. Keep a data file or backups.

- **Data file:** link a JSON file with **Link a Data File** (Chrome or Edge). **Save** writes everything to it. The file holds every setting of every tab, Autosave and Trash included, so linking it in another browser sets that browser up the same. Only the link itself stays in the browser. If another computer saved the file meanwhile, Spell Book asks which copy to keep instead of overwriting it. Several open tabs of one browser stay in step.
- **Autosave:** the switch in Save's menu. While it's on, changes are written shortly after you make them and the disk shows a green light. After a browser restart it may say *Allow saving*: click it to give permission again.
- **Unsaved changes:** the number on Save counts changed entries, not keystrokes. Hover over the disk to see them by kind.
- **Backup:** in Save's menu, or Settings → Data & Backups (**Download Backup**, **Restore From File**). A backup file is a full copy of your data, named with its date and time. It doesn't include attachments: back up the `attachments` folder too.
- **Attachments:** files attached to notes aren't in the data file. They're kept in this browser and in the `attachments` folder next to the data file (Settings → Data & Backups → **Attachments**). Copy the data file and that folder together to move or back up everything.
- **Import / Export:** tick parts (commands, scripts, terms, Compendium tomes, colors, groups of settings) or **Choose items**, as JSON or CSV, or as Markdown for tomes. Imported commands, scripts and terms are reviewed one by one as new or changed before anything is applied. Import / Export isn't a full backup.
- **Without linking:** on a browser that can't link files, use **Backup** and **Restore From File**.

### Bundled data

- `data/spellbook-data.json` is a full snapshot, loaded into a fresh browser when Spell Book is served over HTTP(S). A previously linked file comes first, and existing browser data is never overwritten.
- `data/commands.json`, `scripts.json` and `terms.json` seed an empty browser when there's no snapshot. Their `.js` copies do the same when `index.html` is opened from disk (`file://`), where browsers block reading JSON files.

### The database server (optional)

`remote-db/` runs Spell Book from a small Node server that keeps everything in PostgreSQL (or MySQL), so several computers and phones share one copy.

- **Saving:** changes save about a second after you make them, so Autosave is always on.
- **Several browsers:** parts changed in different browsers merge on their own. A part changed in two browsers at once asks which copy to keep.
- **Password:** with `SPELLBOOK_PASSWORD` set, the server asks for a password and keeps you signed in for 30 days. **Sign Out** is in Settings → Data & Backups. If you're signed out while working, Save says **Not saved** and a banner offers **Sign in**; your changes wait in the browser.

Setup, including Docker and a Synology NAS behind HTTPS, is in `remote-db/README.md`.

## Trash

Deleted commands, scripts, terms, notes and tomes go to **Trash**, in a section for each tab. Restore an item or delete it for good; each section has **Empty**, and **Empty Trash** clears everything. A restored note goes back where it was, with its Variables. Trash is saved in the data file.

## Keyboard Shortcuts

- **A**, then **C**, **S** or **T**: new command, script or term (outside a text box).
- **/**: search (outside a text box).
- **Esc**: close the open window without saving an unfinished form.
- **Alt+C**, **Alt+S**, **Alt+D**, **Alt+T**, **Alt+V** (in a note): the Insert buttons.
- **Ctrl+D**, **F2**, **Delete** (in the Compendium's tree): duplicate, rename or delete the selected node.

## For Developers: Tabs Are Modules

Each tab is a folder in `modules/`, listed in `modules/modules.js`; that list sets the tabs' starting order. Remove a name to remove the tab: any tab can go, Spells included. Turning a tab off in Settings does the same from the next start, without editing the list. To add one, make a folder with a `module.js` that calls `SpellBook.module({ id, title, routes, css, scripts, html, seeds })` (`js/core/pages.js` describes each field), then add its name to `modules/modules.js`. The markup lives in `module.js`, not an `.html` file, so Spell Book still runs from disk.

Rules for a module:

- Save settings in localStorage under a key starting with `spellbook_`, so they go into the data file.
- Don't use another tab's code directly. Use its **service**, `SpellBook.service('spells')` or `SpellBook.service('compendium')`, which is `null` when that tab isn't installed, and carry on without it. Without Spells, the Compendium shows cards from the copy saved in the note and hides the Insert Command, Script and Term buttons.

What a module can add:

- `SpellBook.settingsSection({ id, tab, label, order, render })`: a section in Settings, on a tab of its own.
- `SpellBook.transferPart({ … })`: a part of Import / Export.
- `SpellBook.exportFormat({ id, label, parts, write })`: a format in Import / Export.
- `SpellBook.settingGroup({ id, title, sub, keys, order })`: settings that Import / Export copies as one group.
- `SpellBook.tagSource({ id, tags })`: tags the tag editor suggests.
- `SpellBook.tutorial({ id, page, title, intro, steps })`: its tour and first-start question.
- `SpellBook.trash.section({ … })`: its section in Trash.
- `SpellBook.trackChanges({ key, label, units })`: counts its entries on Save.
- `SpellBook.places(…)` and `SpellBook.route(…)`: Back / Forward and its own addresses.

`modules/tools/` is a small example to start from.

## Project Files

```text
spell-book-experimental-v7.1/
├── index.html                 Top bar, shared windows, startup, this README
├── CHANGELOG-v8.md          What changed since v8 first came out
├── css/                       Shared styles
├── js/
│   ├── core/                  What every tab shares
│   │   ├── datafile.js        Data file, Autosave, backup and restore
│   │   ├── attachments.js     Files attached to notes: browser, folder, server
│   │   ├── folder-list.js     Tool and game folders: Choose Folder, Rescan, the server's list
│   │   ├── pages.js           Tabs, services and what modules can add
│   │   ├── router.js          Addresses, Back and Forward
│   │   ├── unsaved.js         The unsaved-change count on Save
│   │   ├── trash.js           Trash
│   │   ├── tutorial.js        Tours, first-start prompts, the Tutorial button
│   │   ├── tags.js            The tag editor
│   │   ├── reorder.js         Drag handles for tabs and tomes
│   │   ├── highlight.js       Syntax colors
│   │   ├── code-indent.js     Tab and Shift+Tab in code
│   │   ├── about.js           The About window
│   │   └── util.js            Small shared helpers
│   ├── settings.js            Settings and the Save button
│   └── transfer.js            Import / Export
├── modules/
│   ├── modules.js             The tabs, in order
│   ├── spells/                Commands, scripts, terms
│   ├── compendium/            Notes, templates, presets, variables, the archive, Markdown export
│   ├── tools/                 The tools, a folder each (tools-list.js lists them; _kit/ is shared)
│   └── games/                 The Games tab; each game is a folder (tic-tac-toe/)
├── remote-db/                 The optional database server (see its README.md)
├── data/                      Bundled data and theme presets
└── icons/                     Icons
```

## About This README

This guide is built into `index.html`, in `<script id="readme-source" type="text/x-readme">`, so the **About** window can show it even when Spell Book is opened from disk. Edit it there.

## Version History

**Version 8 — 20261121**

- **Tabs are modules:** `modules/`, sharing a core in `js/core/`. Tabs can be reordered, turned off in Settings, removed or added, and Spells is one of them.
- **New tabs:** **Tools** (man page importer, converters, interpreters, the ATT&CK matrix) and **Games** (HTML games in their own folders, with Tic-Tac-Toe).
- **Top bar:** one Save control (Save, Autosave, linking, Backup) with an unsaved-change count. Also Import / Export, Trash, and Tutorial, Settings and About as icons. Light / dark mode moved to Settings.
- **Every setting is in the data file**, Autosave included.
- **Import / Export** moved next to Save: pick parts or items, in JSON, CSV or Markdown.
- **Compendium:** templates (filter tables became template tables), Variables, images (notes moved to IndexedDB), note presets, Duplicate, note tags, fonts and sizes, Alt shortcuts, dragging between tomes, note width, Branch view (a note with every note inside it), stars, Select & Export, the Archive (sealing renamed: archived branches and tomes are locked and kept out of the way, in their own tab) and Export as Markdown.
- **Trash** for every tab. **Tutorials** for each tab, with a first-start question.
- **Database server:** password sign-in and a Docker setup.
- **Since the first v8 release:** every change, with its files, is in `CHANGELOG-v8.md`.

**Version 7.1 — 20261111**

- Options in the detail pane are sorted alphabetically.
- Compendium code blocks: leave one with Enter twice, Esc or Ctrl+Enter; pasted code blocks are drawn as code blocks; `git` and similar commands get bash colors.
- Backup file names carry the date and time.
- **Database server:** an optional PostgreSQL / MySQL server (`remote-db/`), with merging between browsers.
- One **Import / Export** window replaces the separate import and export buttons.
- Stylesheets split into `css/`.

**Version 7 — 20261105**

Added the Compendium (notes in tomes, sealing, cards and links to Spell Book entries, highlighted code blocks), Back and Forward buttons, live syntax colors in the command and script editors, settings for quick filters, Back / Forward and the Scratch pad, a new logo, and light mode readability fixes. Guides and Templates became Compendium tomes. Notes saved by Version 7 can't be read by older versions.

**Version 6 — 20261025**

Startup prefers the linked data file, then the full `spellbook-data.json`, then the individual JSON collections, with `.js` copies as a fallback. Small example commands, scripts and terms are bundled.

**Version 5 — 20261025**

Settings reorganized into Layout & Theme, Category Colors, Code Blocks, Typography, and Data & Backups. Added the quick-create chooser (**A**), required-field marks, and suggestions for platforms, languages and categories. New platforms become filters automatically. Shown-count fixes.

**Version 4 — 20260926**

Added Trash, the added / deleted counters, an import preview with Replace and Merge-by-ID, and the **/** and **A** shortcuts.

**Version 3 — 20260922**

A live filtered count, standard command ids, and better placeholder detection in the command builder.

**Version 2 — 20260920**

More platform filters (including Kibana and Arkime), and a favicon.