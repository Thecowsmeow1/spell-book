/*
 * The games on the Games tab, one for each folder in modules/games/
 * with an HTML page. Spell Book writes this file: Settings → Games → Rescan
 * (after picking this folder once with Choose Games Folder…). It can also be
 * edited by hand; a rescan replaces it. js/core/folder-list.js explains the
 * fields; game.json in a game's folder sets them.
 */
window.SPELLBOOK_GAMES = [
  {
    "folder": "tic-tac-toe",
    "title": "Tic-Tac-Toe",
    "description": "Three in a row against the computer, at three levels.",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 10
  },
  {
    "folder": "minesweeper",
    "title": "Minesweeper",
    "description": "Clear the minefield using logic, at three difficulty levels.",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 20
  },
  {
    "folder": "solitaire-klondike",
    "title": "Solitaire",
    "description": "Classic Klondike Solitaire with single and three-card draw modes.",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 30
  },
  {
    "folder": "solitaire-spider",
    "title": "Spider Solitaire",
    "description": "Build descending suit sequences across three difficulty levels.",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 40
  },
  {
    "folder": "solitaire-freecell",
    "title": "FreeCell Solitaire",
    "description": "Move all cards to the foundation using free cells strategically.",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 50
  },
  {
    "folder": "solitaire-pyramid",
    "title": "Pyramid Solitaire",
    "description": "Remove pairs of cards that add up to 13 to clear the pyramid.",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 60
  },
  {
    "folder": "solitaire-scorpion",
    "title": "Scorpion Solitaire",
    "description": "Arrange cards in descending order to clear the tableau.",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 70
  },
  {
    "folder": "solitaire-tripeaks",
    "title": "TriPeaks Solitaire",
    "description": "Clear three peaks of cards by selecting cards one higher or lower.",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 80
  },
  {
    "folder": "mahjong",
    "title": "Mahjong",
    "description": "Match pairs of tiles to clear the board in this classic game.",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 90
  },
  {
    "folder": "bbt",
    "title": "The Adventure of BBT - ALPHA",
    "description": "Help Big Bad Tony navigate IQT and earn the favor of Princess Seraphina.",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 100
  }
]
