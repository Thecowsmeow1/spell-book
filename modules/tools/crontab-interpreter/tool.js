/*
 * The Crontab interpreter (from v7.3's tools.js). Its page: index.html; the helpers it
 * uses: ../_kit/tools-common.js.
 */
;(() => {
  const { el, labelled, input, tool, output, fail, copyToClipboard, copyButton } = window.SpellBookTools
  const grid = document.getElementById('tools-grid')
  // ── Crontab interpreter ────────────────────────────────────────────
  {
    const card = tool(
      'Crontab interpreter',
      'Paste a schedule (the five fields, or a whole crontab line) to read it in English and see the next runs in local time.',
    )
    const box = input('*/5 * * * * /usr/bin/check.sh', '')
    box.classList.add('mono')
    const row = el('div', 'tool-row')
    row.append(labelled('Schedule', box))
    card.append(row)
    const out = output(card)
    const NAMES = {
      month: ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'],
      dow: ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
    }
    const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
    const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    const FIELDS = [
      { key: 'minute', min: 0, max: 59 },
      { key: 'hour', min: 0, max: 23 },
      { key: 'dom', min: 1, max: 31 },
      { key: 'month', min: 1, max: 12, names: NAMES.month, nameBase: 1 },
      { key: 'dow', min: 0, max: 7, names: NAMES.dow, nameBase: 0 },
    ]
    const SPECIAL = {
      '@yearly': '0 0 1 1 *',
      '@annually': '0 0 1 1 *',
      '@monthly': '0 0 1 * *',
      '@weekly': '0 0 * * 0',
      '@daily': '0 0 * * *',
      '@midnight': '0 0 * * *',
      '@hourly': '0 * * * *',
    }
    const number = (text, field) => {
      const t = text.toLowerCase()
      if (field.names) {
        const i = field.names.indexOf(t.slice(0, 3))
        if (i >= 0 && t.length === 3) return i + field.nameBase
      }
      if (!/^\d+$/.test(t)) throw new Error(`"${text}" is not a number for the ${field.key} field.`)
      return Number(t)
    }
    // One field → { any, star, values: Set, parts: [{from,to,step,all}] }
    // star: it starts with *, as */2 does (see dayMatches).
    const parseField = (text, field) => {
      const parts = []
      const values = new Set()
      text.split(',').forEach((piece) => {
        if (!piece) throw new Error(`Empty list entry in the ${field.key} field.`)
        const [rangeText, stepText] = piece.split('/')
        const step = stepText === undefined ? 1 : Number(stepText)
        if (!(step >= 1) || !Number.isInteger(step)) throw new Error(`Bad step "${stepText}" in the ${field.key} field.`)
        let from
        let to
        let all = false
        if (rangeText === '*' || rangeText === '?') {
          from = field.min
          to = field.max
          all = true
        } else if (rangeText.includes('-')) {
          const [a, b] = rangeText.split('-')
          from = number(a, field)
          to = number(b, field)
        } else {
          from = number(rangeText, field)
          to = stepText === undefined ? from : field.max
        }
        if (from < field.min || to > field.max || from > to) throw new Error(`"${piece}" is outside ${field.min}-${field.max} for the ${field.key} field.`)
        parts.push({ from, to, step, all, text: piece })
        for (let v = from; v <= to; v += step) values.add(field.key === 'dow' && v === 7 ? 0 : v)
      })
      return { any: parts.length === 1 && parts[0].all && parts[0].step === 1, star: /^[*?]/.test(text), values, parts }
    }
    const parseCron = (line) => {
      let text = line.trim()
      if (!text) return null
      const special = text.split(/\s+/)[0].toLowerCase()
      if (special === '@reboot') return { reboot: true }
      if (SPECIAL[special]) text = SPECIAL[special] + text.slice(special.length)
      const tokens = text.split(/\s+/)
      if (tokens.length < 5) throw new Error('A schedule needs five fields: minute hour day-of-month month day-of-week.')
      const fields = {}
      FIELDS.forEach((f, i) => {
        fields[f.key] = parseField(tokens[i], f)
      })
      return { fields, command: tokens.slice(5).join(' ') }
    }
    const two = (n) => String(n).padStart(2, '0')
    const nameOf = (field, v) => (field === 'month' ? MONTHS[v - 1] : field === 'dow' ? DAYS[v % 7] : String(v))
    const list = (items) => (items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`)
    const describeField = (key, parsed, unit, plural) => {
      if (parsed.any) return ''
      const pieces = parsed.parts.map((p) => {
        const name = (v) => nameOf(key, v)
        if (p.all && p.step > 1) return `every ${p.step}${ordinalSuffix(p.step)} ${unit}`
        if (p.step > 1) return `every ${p.step}${ordinalSuffix(p.step)} ${unit} from ${name(p.from)} through ${name(p.to)}`
        if (p.from !== p.to) return `every ${unit} from ${name(p.from)} through ${name(p.to)}`
        return name(p.from)
      })
      const plain = parsed.parts.every((p) => p.step === 1 && p.from === p.to)
      return plain ? `${plural && parsed.parts.length > 1 ? plural : unit} ${list(pieces)}` : list(pieces)
    }
    const ordinalSuffix = (n) => (n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th')
    const describe = (cron) => {
      if (cron.reboot) return 'At every reboot.'
      const f = cron.fields
      const parts = []
      const single = (p) => p.parts.length === 1 && p.parts[0].step === 1 && p.parts[0].from === p.parts[0].to
      if (single(f.minute) && single(f.hour)) {
        parts.push(`At ${two(f.hour.parts[0].from)}:${two(f.minute.parts[0].from)}`)
      } else {
        const m = f.minute.any ? 'every minute' : describeField('minute', f.minute, 'minute', 'minutes')
        parts.push(`At ${m}`)
        if (!f.hour.any) parts.push(`past ${describeField('hour', f.hour, 'hour', 'hours')}`)
      }
      const dom = describeField('dom', f.dom, 'day-of-month', 'days-of-month')
      const dow = f.dow.any ? '' : describeField('dow', f.dow, 'day', 'days').replace(/^days? /, '')
      if (dom && dow) parts.push(`on ${dom} and on ${dow} (${f.dom.star || f.dow.star ? 'both have to match' : 'either matches'})`)
      else if (dom) parts.push(`on ${dom}`)
      else if (dow) parts.push(`on ${dow}`)
      if (!f.month.any) parts.push(`in ${describeField('month', f.month, 'month', 'months').replace(/^months? /, '')}`)
      return `${parts.join(' ')}.`
    }
    // Next runs: walk days, then hours, then minutes, matching the sets.
    const nextRuns = (cron, count = 5) => {
      if (cron.reboot) return []
      const f = cron.fields
      const runs = []
      const now = new Date()
      let day = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      const dayMatches = (d) => {
        const monthOk = f.month.values.has(d.getMonth() + 1)
        if (!monthOk) return false
        const domOk = f.dom.values.has(d.getDate())
        const dowOk = f.dow.values.has(d.getDay())
        // As cron does it: a day has to match both when either field starts
        // with * (* itself matches every day), or else either one.
        return f.dom.star || f.dow.star ? domOk && dowOk : domOk || dowOk
      }
      const hours = [...f.hour.values].sort((a, b) => a - b)
      const minutes = [...f.minute.values].sort((a, b) => a - b)
      for (let i = 0; i < 366 * 5 && runs.length < count; i += 1) {
        if (dayMatches(day)) {
          for (const h of hours) {
            for (const m of minutes) {
              const t = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m)
              if (t > now) {
                runs.push(t)
                if (runs.length >= count) break
              }
            }
            if (runs.length >= count) break
          }
        }
        day = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)
      }
      return runs
    }
    const render = () => {
      try {
        const cron = parseCron(box.value)
        if (!cron) {
          out.textContent = ''
          return
        }
        out.className = 'tool-output'
        out.replaceChildren()
        out.append(el('div', '', describe(cron)))
        if (cron.command) out.append(el('div', 'notes', `Runs: ${cron.command}`))
        const runs = nextRuns(cron)
        if (runs.length) {
          const title = el('div', 'notes', 'Next runs (local time):')
          out.append(title)
          const ul = el('ul', 'usage-list')
          runs.forEach((d) => ul.append(el('li', '', d.toLocaleString([], { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }))))
          out.append(ul)
        } else if (!cron.reboot) {
          out.append(el('div', 'notes', 'No run in the next five years (impossible date?).'))
        }
      } catch (err) {
        fail(out, err.message)
      }
    }
    box.addEventListener('input', render)
    window.__cronDescribe = (line) => describe(parseCron(line)) // smoke tests
  }
})()
