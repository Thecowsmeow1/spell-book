/*
 * The tools on the Tools tab, one for each folder in modules/tools/
 * with an HTML page. Spell Book writes this file: Settings → Tools → Rescan
 * (after picking this folder once with Choose Tools Folder…). It can also be
 * edited by hand; a rescan replaces it. js/core/folder-list.js explains the
 * fields; tool.json in a tool's folder sets them.
 */
window.SPELLBOOK_TOOLS = [
  {
    "folder": "powershell",
    "title": "PowerShell",
    "description": "Cmdlet help and completion",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 0,
    "kit": true
  },
  {
    "folder": "attack",
    "title": "ATT&CK",
    "description": "MITRE ATT&CK Enterprise matrix, tied to your entries",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 5,
    "kit": true
  },
  {
    "folder": "bash",
    "title": "Bash",
    "description": "Linux commands and options",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 10,
    "kit": true
  },
  {
    "folder": "man-page-importer",
    "title": "Man page importer",
    "description": "Help text to a command",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 20,
    "needs": [
      "spells"
    ],
    "kit": true
  },
  {
    "folder": "number-converter",
    "title": "Number converter",
    "description": "Decimal, hex, octal, binary",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 30,
    "kit": true
  },
  {
    "folder": "packet-dissector",
    "title": "Packet dissector",
    "description": "Which hex is which header field",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 35,
    "kit": true
  },
  {
    "folder": "crontab-interpreter",
    "title": "Crontab interpreter",
    "description": "Schedules in plain English",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 40,
    "kit": true
  },
  {
    "folder": "regex-interpreter",
    "title": "Regex interpreter",
    "description": "Explain and test patterns",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 50,
    "kit": true
  },
  {
    "folder": "help-harvester",
    "title": "Help harvester",
    "description": "Collect a command’s help",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 60,
    "kit": true
  },
  {
    "folder": "ftp-codes",
    "title": "FTP codes",
    "description": "FTP server replies",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 70,
    "kit": true
  },
  {
    "folder": "http-codes",
    "title": "HTTP codes",
    "description": "Web status codes",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 80,
    "kit": true
  },
  {
    "folder": "smtp-codes",
    "title": "SMTP codes",
    "description": "Mail server replies",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 90,
    "kit": true
  },
  {
    "folder": "windows-event-codes",
    "title": "Windows Event Codes",
    "description": "Security events by criticality",
    "page": "index.html",
    "pages": [
      "index.html"
    ],
    "order": 100,
    "kit": true
  },
  {
    "folder": "cyberchef",
    "title": "CyberChef",
    "description": "GCHQ's web app for encoding, decoding, encryption, compression and data analysis",
    "page": "CyberChef_v11.7.0.html",
    "pages": [
      "CyberChef_v11.7.0.html"
    ],
    "order": 200
  }
]
