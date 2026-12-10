/*
 * The games on the Games tab, in order. Each one is a folder in
 * modules/games/ that holds an index.html (and anything else the game needs,
 * linked by relative paths).
 *
 * To add a game: put its folder here, next to tic-tac-toe, and add a line:
 *   { folder: 'my-game', title: 'My Game', description: 'One line about it.' }
 * Only `folder` is needed; the title defaults to the folder's name.
 *
 * Browsers can't list a folder's files, so a game shows only once it is in
 * this list. games.js explains how a game can save its scores.
 */
window.SPELLBOOK_GAMES = [
  {
    folder: 'tic-tac-toe',
    title: 'Tic-Tac-Toe',
    description: 'Three in a row against the computer, at three levels.',
  },
  {
    folder: 'minesweeper',
    title: 'Minesweeper',
    description: 'Clear the minefield using logic, at three difficulty levels.',
  },
  {
    folder: 'solitaire-klondike',
    title: 'Solitaire',
    description: 'Classic Klondike Solitaire with single and three-card draw modes.',
  },
  {
    folder: 'solitaire-spider',
    title: 'Spider Solitaire',
    description: 'Build descending suit sequences across three difficulty levels.',
  },
  {
    folder: 'solitaire-freecell',
    title: 'FreeCell Solitaire',
    description: 'Move all cards to the foundation using free cells strategically.',
  },
  {
    folder: 'solitaire-pyramid',
    title: 'Pyramid Solitaire',
    description: 'Remove pairs of cards that add up to 13 to clear the pyramid.',
  },
  {
    folder: 'solitaire-scorpion',
    title: 'Scorpion Solitaire',
    description: 'Arrange cards in descending order to clear the tableau.',
  },
  {
    folder: 'solitaire-tripeaks',
    title: 'TriPeaks Solitaire',
    description: 'Clear three peaks of cards by selecting cards one higher or lower.',
  },
  {
    folder: 'mahjong',
    title: 'Mahjong',
    description: 'Match pairs of tiles to clear the board in this classic game.',
  },
  {
    folder: 'bbt',
    title: 'The Adventure of BBT - ALPHA',
    description: 'Help Big Bad Tony navigate IQT and earn the favor of Princess Seraphina.'
  },
]