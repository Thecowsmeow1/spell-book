/*
 * Packet dissector: paste a packet's hex (tcpdump -X / -xx / -XX, Wireshark's
 * "Copy as Hex Dump", xxd, or plain hex) and see which bytes are which field.
 *
 * Layers it knows: Ethernet (with 802.1Q tags), ARP, IPv4 (options, header
 * checksum checked), IPv6 (extension headers), TCP (flags, options, checksum
 * checked), UDP, ICMP, ICMPv6, DNS (header and first question), TLS record
 * headers and HTTP (request or status line, each header, body). Anything
 * else is shown as payload.
 *
 * The hex view and the field list are linked: point at a field to light up
 * its bytes, or at a byte to light up its field. Its page: index.html;
 * styles: tool.css; helpers: ../_kit/tools-common.js.
 */
;(() => {
  const { el, tool } = window.SpellBookTools

  // ─── Reading the hex ────────────────────────────────────────────────
  // A line with an offset in front ("0x0010:", "0010", "00000010:") is a
  // dump line: its hex groups are read up to the ASCII column. Lines without
  // one (tcpdump's packet summary) are skipped when any line has one.
  const OFFSET = /^\s*(?:0x)?([0-9a-f]{4,8})(?::\s*|\s{2,}|\s(?=[0-9a-f]{2}\s))/i
  const GROUP = /^(?:[0-9a-f]{2})+$/i
  function readHex(text) {
    const lines = String(text).split(/\r?\n/)
    const dumped = lines.filter((line) => OFFSET.test(line))
    if (dumped.length) {
      const bytes = []
      for (const line of dumped) {
        const rest = line.replace(OFFSET, '')
        const chunks = rest.split(/\s{2,}/)
        let count = 0
        for (const chunk of chunks) {
          const groups = chunk.trim().split(/\s/)
          if (!chunk.trim() || !groups.every((g) => GROUP.test(g) && g.length <= 8)) break
          const hex = groups.join('')
          // A short ASCII column can look like hex ("ab"): it has one
          // character per byte read so far.
          if (count && groups.length === 1 && chunk.trim().length === count) break
          for (let i = 0; i < hex.length; i += 2) bytes.push(parseInt(hex.slice(i, i + 2), 16))
          count += hex.length / 2
          if (count >= 16 && chunks.length > 1) break
        }
      }
      return bytes
    }
    const hex = String(text)
      .replace(/0x/gi, '')
      .replace(/\\x/gi, '')
      .replace(/[\s:,.\-]/g, '')
    if (!hex) return []
    if (!/^[0-9a-f]+$/i.test(hex)) throw new Error('That isn’t hex: use tcpdump -X / -XX output, a hex dump, or plain hex digits.')
    if (hex.length % 2) throw new Error('An odd number of hex digits: a byte is missing a digit.')
    return hex.match(/../g).map((b) => parseInt(b, 16))
  }

  // ─── Helpers ────────────────────────────────────────────────────────
  const hex2 = (n) => n.toString(16).padStart(2, '0')
  const u16 = (b, i) => (b[i] << 8) | b[i + 1]
  const u32 = (b, i) => ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3]
  const mac = (b, i) => [...b.slice(i, i + 6)].map(hex2).join(':')
  const ipv4 = (b, i) => [...b.slice(i, i + 4)].join('.')
  function ipv6(b, i) {
    const words = []
    for (let k = 0; k < 16; k += 2) words.push(u16(b, i + k).toString(16))
    // The longest run of zero words becomes ::.
    let best = [-1, 0]
    for (let k = 0; k < 8; ) {
      if (words[k] !== '0') {
        k++
        continue
      }
      let end = k
      while (end < 8 && words[end] === '0') end++
      if (end - k > best[1] && end - k > 1) best = [k, end - k]
      k = end
    }
    if (best[0] < 0) return words.join(':')
    return `${words.slice(0, best[0]).join(':')}::${words.slice(best[0] + best[1]).join(':')}`
  }
  // The ones' complement sum of 16-bit words (checksums).
  function sum16(parts) {
    let sum = 0
    for (const part of parts) {
      for (let i = 0; i < part.length; i += 2) sum += (part[i] << 8) | (part[i + 1] || 0)
    }
    while (sum >> 16) sum = (sum & 0xffff) + (sum >> 16)
    return sum
  }
  const ascii = (b) => [...b].map((c) => (c >= 0x20 && c < 0x7f ? String.fromCharCode(c) : '.')).join('')

  const ETHERTYPES = { 0x0800: 'IPv4', 0x0806: 'ARP', 0x86dd: 'IPv6', 0x8100: '802.1Q VLAN', 0x88a8: '802.1ad', 0x8847: 'MPLS', 0x88cc: 'LLDP', 0x888e: '802.1X' }
  const PROTOCOLS = { 0: 'IPv6 hop-by-hop', 1: 'ICMP', 2: 'IGMP', 6: 'TCP', 17: 'UDP', 41: 'IPv6', 43: 'IPv6 routing', 44: 'IPv6 fragment', 47: 'GRE', 50: 'ESP', 51: 'AH', 58: 'ICMPv6', 59: 'no next header', 60: 'IPv6 destination options', 89: 'OSPF', 132: 'SCTP' }
  const PORTS = { 20: 'FTP data', 21: 'FTP', 22: 'SSH', 23: 'Telnet', 25: 'SMTP', 53: 'DNS', 67: 'DHCP server', 68: 'DHCP client', 69: 'TFTP', 80: 'HTTP', 88: 'Kerberos', 110: 'POP3', 123: 'NTP', 135: 'MS RPC', 137: 'NetBIOS name', 138: 'NetBIOS datagram', 139: 'NetBIOS session', 143: 'IMAP', 161: 'SNMP', 162: 'SNMP trap', 389: 'LDAP', 443: 'HTTPS', 445: 'SMB', 465: 'SMTPS', 514: 'Syslog', 587: 'SMTP submission', 636: 'LDAPS', 993: 'IMAPS', 995: 'POP3S', 1433: 'MS SQL', 3306: 'MySQL', 3389: 'RDP', 5353: 'mDNS', 5432: 'PostgreSQL', 5985: 'WinRM', 5986: 'WinRM HTTPS', 8080: 'HTTP alternate', 8443: 'HTTPS alternate' }
  const port = (n) => (PORTS[n] ? `${n} (${PORTS[n]})` : String(n))
  const ICMP_TYPES = { 0: 'Echo reply', 3: 'Destination unreachable', 4: 'Source quench', 5: 'Redirect', 8: 'Echo request', 9: 'Router advertisement', 10: 'Router solicitation', 11: 'Time exceeded', 12: 'Parameter problem', 13: 'Timestamp', 14: 'Timestamp reply' }
  const ICMP6_TYPES = { 1: 'Destination unreachable', 2: 'Packet too big', 3: 'Time exceeded', 4: 'Parameter problem', 128: 'Echo request', 129: 'Echo reply', 133: 'Router solicitation', 134: 'Router advertisement', 135: 'Neighbor solicitation', 136: 'Neighbor advertisement', 137: 'Redirect' }
  const TLS_TYPES = { 20: 'ChangeCipherSpec', 21: 'Alert', 22: 'Handshake', 23: 'Application data', 24: 'Heartbeat' }
  const TLS_VERSIONS = { 0x0300: 'SSL 3.0', 0x0301: 'TLS 1.0', 0x0302: 'TLS 1.1', 0x0303: 'TLS 1.2', 0x0304: 'TLS 1.3' }
  const HANDSHAKES = { 0: 'HelloRequest', 1: 'ClientHello', 2: 'ServerHello', 4: 'NewSessionTicket', 8: 'EncryptedExtensions', 11: 'Certificate', 12: 'ServerKeyExchange', 13: 'CertificateRequest', 14: 'ServerHelloDone', 15: 'CertificateVerify', 16: 'ClientKeyExchange', 20: 'Finished' }
  const DNS_TYPES = { 1: 'A', 2: 'NS', 5: 'CNAME', 6: 'SOA', 12: 'PTR', 15: 'MX', 16: 'TXT', 28: 'AAAA', 33: 'SRV', 255: 'ANY' }

  // ─── Dissecting ─────────────────────────────────────────────────────
  // A field: { layer, name, start, len, value, mask? } (mask: the bits of a
  // field that shares its byte, as "0100 ....").
  function dissect(b, startAt) {
    const fields = []
    const layers = []
    const notes = []
    let layer = ''
    const begin = (name) => {
      layer = name
      layers.push(name)
    }
    const add = (name, start, len, value, mask) => {
      if (start >= b.length) return false
      fields.push({ layer, name, start, len: Math.max(0, Math.min(len, b.length - start)), value: String(value), mask })
      return start + len <= b.length
    }
    const bits = (byte, hi, n) => {
      const s = byte.toString(2).padStart(8, '0')
      const shown = s.split('').map((c, k) => (k >= 7 - hi && k < 7 - hi + n ? c : '.'))
      return `${shown.slice(0, 4).join('')} ${shown.slice(4).join('')}`
    }
    const short = (at, need, what) => {
      if (at + need <= b.length) return false
      notes.push(`The capture ends inside the ${what} (${b.length - at} of ${need} bytes).`)
      return true
    }

    function payload(at, what = 'Payload') {
      if (at >= b.length) return
      begin(what === 'Payload' ? 'Payload' : what)
      const data = b.slice(at)
      add(what === 'Payload' ? 'Data' : what, at, data.length, `${data.length} ${data.length === 1 ? 'byte' : 'bytes'}: ${ascii(data.slice(0, 48))}${data.length > 48 ? '…' : ''}`)
    }

    function ethernet(at) {
      begin('Ethernet')
      if (short(at, 14, 'Ethernet header')) return payload(at)
      add('Destination MAC', at, 6, mac(b, at) + (b[at] & 1 ? (mac(b, at) === 'ff:ff:ff:ff:ff:ff' ? ' (broadcast)' : ' (multicast)') : ''))
      add('Source MAC', at + 6, 6, mac(b, at + 6))
      let p = at + 12
      while (u16(b, p) === 0x8100 || u16(b, p) === 0x88a8) {
        add('VLAN tag type', p, 2, `0x${u16(b, p).toString(16)} (${ETHERTYPES[u16(b, p)]})`)
        const tci = u16(b, p + 2)
        add('Priority', p + 2, 1, String(tci >> 13), bits(b[p + 2], 7, 3))
        add('Drop eligible', p + 2, 1, String((tci >> 12) & 1), bits(b[p + 2], 4, 1))
        add('VLAN ID', p + 2, 2, String(tci & 0xfff))
        p += 4
      }
      const type = u16(b, p)
      if (type < 0x0600) {
        add('Length (802.3)', p, 2, String(type))
        return payload(p + 2)
      }
      add('EtherType', p, 2, `0x${type.toString(16).padStart(4, '0')}${ETHERTYPES[type] ? ` (${ETHERTYPES[type]})` : ''}`)
      next(type, p + 2)
    }
    function next(ethertype, at) {
      if (ethertype === 0x0800) ip4(at)
      else if (ethertype === 0x86dd) ip6(at)
      else if (ethertype === 0x0806) arp(at)
      else payload(at)
    }

    function arp(at) {
      begin('ARP')
      if (short(at, 8, 'ARP message')) return payload(at)
      add('Hardware type', at, 2, u16(b, at) === 1 ? '1 (Ethernet)' : String(u16(b, at)))
      add('Protocol type', at + 2, 2, `0x${u16(b, at + 2).toString(16).padStart(4, '0')}${ETHERTYPES[u16(b, at + 2)] ? ` (${ETHERTYPES[u16(b, at + 2)]})` : ''}`)
      const hl = b[at + 4]
      const pl = b[at + 5]
      add('Hardware size', at + 4, 1, String(hl))
      add('Protocol size', at + 5, 1, String(pl))
      const op = u16(b, at + 6)
      add('Operation', at + 6, 2, `${op}${op === 1 ? ' (request)' : op === 2 ? ' (reply)' : ''}`)
      let p = at + 8
      const addr = (len, isMac) => (isMac && len === 6 ? mac(b, p) : len === 4 ? ipv4(b, p) : [...b.slice(p, p + len)].map(hex2).join(''))
      for (const [name, len, isMac] of [['Sender MAC', hl, true], ['Sender IP', pl, false], ['Target MAC', hl, true], ['Target IP', pl, false]]) {
        if (!add(name, p, len, addr(len, isMac))) return
        p += len
      }
      if (p < b.length) {
        begin('Padding')
        add('Padding', p, b.length - p, `${b.length - p} bytes`)
      }
    }

    function ip4(at) {
      begin('IPv4')
      if (short(at, 20, 'IPv4 header')) return payload(at)
      const ihl = (b[at] & 15) * 4
      add('Version', at, 1, String(b[at] >> 4), bits(b[at], 7, 4))
      add('Header length', at, 1, `${b[at] & 15} (${ihl} bytes)`, bits(b[at], 3, 4))
      add('DSCP', at + 1, 1, String(b[at + 1] >> 2), bits(b[at + 1], 7, 6))
      add('ECN', at + 1, 1, String(b[at + 1] & 3), bits(b[at + 1], 1, 2))
      const total = u16(b, at + 2)
      add('Total length', at + 2, 2, `${total} bytes`)
      add('Identification', at + 4, 2, `0x${u16(b, at + 4).toString(16).padStart(4, '0')} (${u16(b, at + 4)})`)
      const flags = b[at + 6] >> 5
      add('Flags', at + 6, 1, [flags & 2 ? "Don't fragment" : '', flags & 1 ? 'More fragments' : '', flags & 4 ? 'Reserved bit set' : ''].filter(Boolean).join(', ') || 'none', bits(b[at + 6], 7, 3))
      const frag = u16(b, at + 6) & 0x1fff
      add('Fragment offset', at + 6, 2, `${frag}${frag ? ` (${frag * 8} bytes)` : ''}`)
      add('Time to live', at + 8, 1, String(b[at + 8]))
      const proto = b[at + 9]
      add('Protocol', at + 9, 1, `${proto}${PROTOCOLS[proto] ? ` (${PROTOCOLS[proto]})` : ''}`)
      const header = b.slice(at, at + ihl)
      const check = u16(b, at + 10)
      const good = header.length === ihl && sum16([header]) === 0xffff
      add('Header checksum', at + 10, 2, `0x${check.toString(16).padStart(4, '0')} ${header.length < ihl ? '' : good ? '(correct)' : `(wrong: should be 0x${(0xffff - sum16([[...header.slice(0, 10), 0, 0, ...header.slice(12)]])).toString(16).padStart(4, '0')})`}`)
      add('Source IP', at + 12, 4, ipv4(b, at + 12))
      add('Destination IP', at + 16, 4, ipv4(b, at + 16))
      if (ihl > 20) add('Options', at + 20, ihl - 20, `${ihl - 20} bytes`)
      const end = Math.min(b.length, at + total)
      const pseudo = (len) => [...b.slice(at + 12, at + 20), 0, proto, len >> 8, len & 255]
      if (frag) return payload(at + ihl)
      upper(proto, at + ihl, end, pseudo)
      if (end < b.length) {
        begin('Padding')
        add('Padding (after the IP packet)', end, b.length - end, `${b.length - end} bytes`)
      }
    }

    function ip6(at) {
      begin('IPv6')
      if (short(at, 40, 'IPv6 header')) return payload(at)
      add('Version', at, 1, String(b[at] >> 4), bits(b[at], 7, 4))
      add('Traffic class', at, 2, String(((b[at] & 15) << 4) | (b[at + 1] >> 4)))
      add('Flow label', at + 1, 3, `0x${(((b[at + 1] & 15) << 16) | u16(b, at + 2)).toString(16).padStart(5, '0')}`)
      const len = u16(b, at + 4)
      add('Payload length', at + 4, 2, `${len} bytes`)
      let nh = b[at + 6]
      add('Next header', at + 6, 1, `${nh}${PROTOCOLS[nh] ? ` (${PROTOCOLS[nh]})` : ''}`)
      add('Hop limit', at + 7, 1, String(b[at + 7]))
      add('Source IP', at + 8, 16, ipv6(b, at + 8))
      add('Destination IP', at + 24, 16, ipv6(b, at + 24))
      let p = at + 40
      const end = Math.min(b.length, at + 40 + len)
      while ([0, 43, 44, 60].includes(nh) && p + 8 <= b.length) {
        begin(`IPv6 ${PROTOCOLS[nh].replace('IPv6 ', '')}`)
        const size = nh === 44 ? 8 : (b[p + 1] + 1) * 8
        add('Next header', p, 1, `${b[p]}${PROTOCOLS[b[p]] ? ` (${PROTOCOLS[b[p]]})` : ''}`)
        if (nh !== 44) add('Length', p + 1, 1, `${b[p + 1]} (${size} bytes)`)
        add('Data', p + 2, size - 2, `${size - 2} bytes`)
        nh = b[p]
        p += size
      }
      const pseudo = (n) => [...b.slice(at + 8, at + 40), 0, 0, n >> 8, n & 255, 0, 0, 0, nh]
      upper(nh, p, end, pseudo)
    }

    function upper(proto, at, end, pseudo) {
      if (proto === 6) tcp(at, end, pseudo)
      else if (proto === 17) udp(at, end, pseudo)
      else if (proto === 1) icmp(at, end, 'ICMP', ICMP_TYPES)
      else if (proto === 58) icmp(at, end, 'ICMPv6', ICMP6_TYPES, pseudo)
      else if (proto === 4) ip4(at)
      else if (proto === 41) ip6(at)
      else payload(at)
    }
    const checkOf = (at, end, pseudo, offset) => {
      if (end > b.length || !pseudo) return ''
      const seg = b.slice(at, end)
      if (u16(b, at + offset) === 0 && offset === 6) return '(none)'
      return sum16([pseudo(seg.length), seg]) === 0xffff ? '(correct)' : '(wrong, or offloaded to the network card)'
    }

    function tcp(at, end, pseudo) {
      begin('TCP')
      if (short(at, 20, 'TCP header')) return payload(at)
      const sp = u16(b, at)
      const dp = u16(b, at + 2)
      add('Source port', at, 2, port(sp))
      add('Destination port', at + 2, 2, port(dp))
      add('Sequence number', at + 4, 4, String(u32(b, at + 4)))
      add('Acknowledgment number', at + 8, 4, String(u32(b, at + 8)))
      const off = (b[at + 12] >> 4) * 4
      add('Data offset', at + 12, 1, `${b[at + 12] >> 4} (${off}-byte header)`, bits(b[at + 12], 7, 4))
      add('Reserved', at + 12, 1, String(b[at + 12] & 15), bits(b[at + 12], 3, 4))
      const f = b[at + 13]
      const names = ['FIN', 'SYN', 'RST', 'PSH', 'ACK', 'URG', 'ECE', 'CWR'].filter((_, k) => f & (1 << k))
      add('Flags', at + 13, 1, `0x${hex2(f)} (${names.join(', ') || 'none'})`, bits(f, 7, 8))
      add('Window', at + 14, 2, String(u16(b, at + 14)))
      add('Checksum', at + 16, 2, `0x${u16(b, at + 16).toString(16).padStart(4, '0')} ${checkOf(at, end, pseudo, 16)}`)
      add('Urgent pointer', at + 18, 2, String(u16(b, at + 18)))
      let p = at + 20
      while (p < at + off && p < b.length) {
        const kind = b[p]
        if (kind === 0) {
          add('Option: end of list', p, at + off - p, 'EOL and padding')
          break
        }
        if (kind === 1) {
          add('Option: no-op', p, 1, 'NOP')
          p++
          continue
        }
        const len = b[p + 1] || 2
        let value = `kind ${kind}, ${len} bytes`
        if (kind === 2) value = `MSS ${u16(b, p + 2)}`
        else if (kind === 3) value = `Window scale ${b[p + 2]} (×${2 ** b[p + 2]})`
        else if (kind === 4) value = 'SACK permitted'
        else if (kind === 5) value = `SACK ${len - 2} bytes of blocks`
        else if (kind === 8) value = `Timestamps: value ${u32(b, p + 2)}, echo ${u32(b, p + 6)}`
        const OPTION_NAMES = { 2: 'maximum segment size', 3: 'window scale', 4: 'SACK permitted', 5: 'SACK', 8: 'timestamps' }
        add(`Option: ${OPTION_NAMES[kind] || kind}`, p, len, value)
        p += len
      }
      app(at + off, end, sp, dp, 'tcp')
    }

    function udp(at, end, pseudo) {
      begin('UDP')
      if (short(at, 8, 'UDP header')) return payload(at)
      const sp = u16(b, at)
      const dp = u16(b, at + 2)
      add('Source port', at, 2, port(sp))
      add('Destination port', at + 2, 2, port(dp))
      add('Length', at + 4, 2, `${u16(b, at + 4)} bytes`)
      add('Checksum', at + 6, 2, `0x${u16(b, at + 6).toString(16).padStart(4, '0')} ${checkOf(at, end, pseudo, 6)}`)
      app(at + 8, end, sp, dp, 'udp')
    }

    function icmp(at, end, name, types, pseudo) {
      begin(name)
      if (short(at, 4, `${name} header`)) return payload(at)
      add('Type', at, 1, `${b[at]}${types[b[at]] ? ` (${types[b[at]]})` : ''}`)
      add('Code', at + 1, 1, String(b[at + 1]))
      const seg = b.slice(at, end)
      const ok = end <= b.length && (pseudo ? sum16([pseudo(seg.length), seg]) : sum16([seg])) === 0xffff
      add('Checksum', at + 2, 2, `0x${u16(b, at + 2).toString(16).padStart(4, '0')} ${end <= b.length ? (ok ? '(correct)' : '(wrong)') : ''}`)
      const echo = name === 'ICMP' ? [0, 8, 13, 14].includes(b[at]) : [128, 129].includes(b[at])
      if (echo && at + 8 <= b.length) {
        add('Identifier', at + 4, 2, String(u16(b, at + 4)))
        add('Sequence number', at + 6, 2, String(u16(b, at + 6)))
        return payload(at + 8)
      }
      if (at + 8 <= b.length) add('Rest of header', at + 4, 4, [...b.slice(at + 4, at + 8)].map(hex2).join(' '))
      // Errors carry the start of the packet that caused them.
      if (name === 'ICMP' && [3, 4, 5, 11, 12].includes(b[at]) && at + 28 <= b.length && b[at + 8] >> 4 === 4) {
        notes.push('The ICMP error quotes the packet that caused it: its IPv4 header follows.')
        return ip4(at + 8)
      }
      payload(at + 8)
    }

    // What the ports and the bytes say the data is.
    function app(at, end, sp, dp, kind) {
      if (at >= b.length || at >= end) return
      const data = b.slice(at, end)
      const text = String.fromCharCode(...data.slice(0, 2048))
      if (/^(GET|POST|PUT|DELETE|HEAD|OPTIONS|PATCH|CONNECT|TRACE) \S+ HTTP\/\d/.test(text) || /^HTTP\/\d(\.\d)? \d{3}/.test(text)) return http(at, end)
      if (data[0] >= 20 && data[0] <= 24 && data[1] === 3 && data[2] <= 4 && data.length >= 5) return tls(at, end)
      if ([53, 5353].includes(sp) || [53, 5353].includes(dp)) return dns(kind === 'tcp' ? at + 2 : at, end, kind === 'tcp' ? at : -1)
      payload(at)
    }

    function http(at, end) {
      begin('HTTP')
      let p = at
      const lineAt = (from) => {
        let k = from
        while (k < end && b[k] !== 10) k++
        const stop = k < end ? k + 1 : k
        let textEnd = k
        if (textEnd > from && b[textEnd - 1] === 13) textEnd--
        return { text: String.fromCharCode(...b.slice(from, textEnd)), next: stop, done: k >= end }
      }
      const first = lineAt(p)
      add(/^HTTP\//.test(first.text) ? 'Status line' : 'Request line', p, first.next - p, first.text)
      p = first.next
      while (p < end) {
        const line = lineAt(p)
        if (!line.text) {
          add('End of headers', p, line.next - p, 'blank line (CRLF)')
          p = line.next
          break
        }
        const colon = line.text.indexOf(':')
        add(colon > 0 ? line.text.slice(0, colon) : 'Header', p, line.next - p, colon > 0 ? line.text.slice(colon + 1).trim() : line.text)
        p = line.next
        if (line.done) break
      }
      if (p < end) add('Body', p, end - p, `${end - p} bytes: ${ascii(b.slice(p, Math.min(end, p + 48)))}${end - p > 48 ? '…' : ''}`)
    }

    function tls(at, end) {
      let p = at
      while (p + 5 <= end && p + 5 <= b.length) {
        begin('TLS record')
        const type = b[p]
        const len = u16(b, p + 3)
        add('Content type', p, 1, `${type} (${TLS_TYPES[type] || 'unknown'})`)
        add('Version', p + 1, 2, `0x${u16(b, p + 1).toString(16).padStart(4, '0')} (${TLS_VERSIONS[u16(b, p + 1)] || 'unknown'})`)
        add('Length', p + 3, 2, `${len} bytes`)
        if (type === 22 && p + 9 <= b.length && len >= 4) {
          add('Handshake type', p + 5, 1, `${b[p + 5]} (${HANDSHAKES[b[p + 5]] || 'unknown, or encrypted'})`)
          add('Handshake length', p + 6, 3, `${(b[p + 6] << 16) | u16(b, p + 7)} bytes`)
          add('Handshake data', p + 9, len - 4, `${len - 4} bytes`)
        } else add(type === 23 ? 'Encrypted data' : 'Data', p + 5, len, `${len} bytes`)
        p += 5 + len
      }
      if (p < Math.min(end, b.length)) payload(p)
    }

    function dns(at, end, lengthAt) {
      begin('DNS')
      if (lengthAt >= 0) add('Length (TCP)', lengthAt, 2, `${u16(b, lengthAt)} bytes`)
      if (short(at, 12, 'DNS header')) return
      add('Transaction ID', at, 2, `0x${u16(b, at).toString(16).padStart(4, '0')}`)
      const fl = u16(b, at + 2)
      const rcodes = ['no error', 'format error', 'server failure', 'no such name', 'not implemented', 'refused']
      add('Flags', at + 2, 2, `0x${fl.toString(16).padStart(4, '0')} (${fl & 0x8000 ? 'response' : 'query'}${fl & 0x0400 ? ', authoritative' : ''}${fl & 0x0200 ? ', truncated' : ''}${fl & 0x0100 ? ', recursion desired' : ''}${fl & 0x0080 ? ', recursion available' : ''}${fl & 0x8000 ? `, ${rcodes[fl & 15] || `rcode ${fl & 15}`}` : ''})`)
      const counts = ['Questions', 'Answers', 'Authority records', 'Additional records']
      counts.forEach((name, k) => add(name, at + 4 + k * 2, 2, String(u16(b, at + 4 + k * 2))))
      let p = at + 12
      if (u16(b, at + 4) > 0) {
        const labels = []
        const start = p
        while (p < b.length && b[p] !== 0 && labels.length < 64) {
          if ((b[p] & 0xc0) === 0xc0) {
            p += 1
            labels.push('(pointer)')
            break
          }
          labels.push(String.fromCharCode(...b.slice(p + 1, p + 1 + b[p])))
          p += 1 + b[p]
        }
        p++
        add('Question name', start, p - start, labels.join('.') || '(root)')
        add('Question type', p, 2, `${u16(b, p)}${DNS_TYPES[u16(b, p)] ? ` (${DNS_TYPES[u16(b, p)]})` : ''}`)
        add('Question class', p + 2, 2, u16(b, p + 2) === 1 ? '1 (IN)' : String(u16(b, p + 2)))
        p += 4
      }
      if (p < Math.min(end, b.length)) add('Records', p, Math.min(end, b.length) - p, `${Math.min(end, b.length) - p} bytes`)
    }

    // Where to start.
    let start = startAt
    if (start === 'auto') {
      const v = b[0] >> 4
      if (v === 4 && (b[0] & 15) >= 5 && u16(b, 2) >= 20 && u16(b, 2) <= b.length + 1500) start = 'ip'
      else if (v === 6 && b.length >= 40 && u16(b, 4) + 40 <= b.length + 1500) start = 'ip'
      else if (b.length >= 14 && ETHERTYPES[u16(b, 12)]) start = 'ethernet'
      else start = v === 4 || v === 6 ? 'ip' : 'ethernet'
    }
    if (start === 'ethernet') ethernet(0)
    else if (b[0] >> 4 === 6) ip6(0)
    else ip4(0)
    return { fields, layers, notes }
  }

  // ─── An example: an HTTP request, as tcpdump -X prints it ──────────
  function example() {
    const body = [...'GET /index.html HTTP/1.1\r\nHost: example.com\r\nUser-Agent: curl/8.5.0\r\nAccept: */*\r\n\r\n'].map((c) => c.charCodeAt(0))
    const tcpHead = [0xc3, 0x50, 0x00, 0x50, 0x5e, 0x1f, 0x27, 0x9a, 0x0b, 0x3c, 0x9d, 0x01, 0x80, 0x18, 0x01, 0xf6, 0, 0, 0, 0, 1, 1, 8, 10, 0x00, 0x2a, 0x51, 0x6e, 0x8b, 0x10, 0x3c, 0x02]
    const total = 20 + tcpHead.length + body.length
    const ip = [0x45, 0x00, total >> 8, total & 255, 0x1c, 0x46, 0x40, 0x00, 0x40, 0x06, 0, 0, 192, 168, 1, 23, 93, 184, 215, 14]
    const ipSum = 0xffff - sum16([ip])
    ip[10] = ipSum >> 8
    ip[11] = ipSum & 255
    const seg = [...tcpHead, ...body]
    const tcpSum = 0xffff - sum16([[...ip.slice(12, 20), 0, 6, seg.length >> 8, seg.length & 255], seg])
    seg[16] = tcpSum >> 8
    seg[17] = tcpSum & 255
    const all = [...ip, ...seg]
    const seq = u32(seg, 4)
    const lines = [`12:04:31.802611 IP 192.168.1.23.50000 > 93.184.215.14.80: Flags [P.], seq ${seq}:${seq + body.length}, ack ${u32(seg, 8)}, win 502, length ${body.length}`]
    for (let i = 0; i < all.length; i += 16) {
      const row = all.slice(i, i + 16)
      const groups = []
      for (let k = 0; k < row.length; k += 2) groups.push(row.slice(k, k + 2).map(hex2).join(''))
      lines.push(`\t0x${i.toString(16).padStart(4, '0')}:  ${groups.join(' ').padEnd(39)}  ${ascii(row)}`)
    }
    return lines.join('\n')
  }

  // ─── The page ───────────────────────────────────────────────────────
  const card = tool(
    'Packet dissector',
    'Paste a packet as hex: tcpdump -X, -xx or -XX output, Wireshark’s Copy as Hex Dump, xxd, or plain hex. Each byte is matched to its field in the Ethernet, ARP, IPv4, IPv6, TCP, UDP, ICMP, DNS, TLS and HTTP headers. Point at a field to see its bytes, or at a byte to see its field.',
  )
  card.classList.add('pd-tool')
  const box = el('textarea', 'pd-input')
  box.id = 'pd-hex'
  box.rows = 7
  box.spellcheck = false
  box.placeholder = '\t0x0000:  4500 0084 1c46 4000 4006 …  E....F@.@.'
  const label = el('label', 'pd-label')
  label.append(el('span', '', 'Hex'), box)
  const startPick = el('select')
  startPick.id = 'pd-start'
  ;[
    ['auto', 'Find out'],
    ['ethernet', 'Ethernet (tcpdump -XX, Wireshark)'],
    ['ip', 'IP (tcpdump -X)'],
  ].forEach(([value, text]) => {
    const o = el('option', '', text)
    o.value = value
    startPick.append(o)
  })
  const startLabel = el('label')
  startLabel.append(el('span', '', 'Starts with'), startPick)
  const exampleBtn = el('button', 'btn secondary sm', 'Example')
  exampleBtn.type = 'button'
  exampleBtn.title = 'Fill in an HTTP request as tcpdump -X prints it'
  const clearBtn = el('button', 'btn secondary sm', 'Clear')
  clearBtn.type = 'button'
  const controls = el('div', 'pd-controls')
  controls.append(startLabel, exampleBtn, clearBtn)
  const summary = el('div', 'pd-summary')
  const view = el('div', 'pd-view')
  const hexPane = el('div', 'pd-hex')
  hexPane.setAttribute('aria-label', 'Bytes')
  const tablePane = el('div', 'pd-fields')
  view.append(hexPane, tablePane)
  view.hidden = true
  card.append(label, controls, summary, view)

  let current = null // { bytes, fields, byteField }

  function draw() {
    const text = box.value
    summary.className = 'pd-summary'
    summary.textContent = ''
    view.hidden = true
    current = null
    if (!text.trim()) return
    let bytes
    try {
      bytes = readHex(text)
    } catch (err) {
      summary.className = 'pd-summary error'
      summary.textContent = err.message
      return
    }
    if (!bytes.length) {
      summary.className = 'pd-summary error'
      summary.textContent = 'No hex found.'
      return
    }
    const { fields, layers, notes } = dissect(bytes, startPick.value)
    const byteField = new Array(bytes.length).fill(-1)
    fields.forEach((f, i) => {
      for (let k = f.start; k < f.start + f.len; k++) if (byteField[k] === -1) byteField[k] = i
    })
    current = { bytes, fields, byteField }
    summary.textContent = `${bytes.length} bytes: ${layers.filter((l, i) => layers.indexOf(l) === i).join(' → ')}`
    notes.forEach((n) => summary.append(el('div', 'pd-note', n)))

    // Colors: one per layer, two shades so fields side by side differ.
    const layerIndex = new Map()
    fields.forEach((f) => {
      if (!layerIndex.has(f.layer)) layerIndex.set(f.layer, layerIndex.size % 8)
    })
    let shade = 0
    const shadeOf = fields.map((f, i) => (i && fields[i - 1].layer === f.layer && fields[i - 1].start !== f.start ? (shade = 1 - shade) : i && fields[i - 1].layer === f.layer ? shade : (shade = 0)))

    // Bytes: 16 to a row, offset and ASCII beside them.
    hexPane.replaceChildren()
    for (let row = 0; row < bytes.length; row += 16) {
      const line = el('div', 'pd-row')
      line.append(el('span', 'pd-off', row.toString(16).padStart(4, '0')))
      const hexes = el('span', 'pd-bytes')
      const chars = el('span', 'pd-ascii')
      for (let k = row; k < Math.min(row + 16, bytes.length); k++) {
        const f = byteField[k]
        const cls = f < 0 ? 'pd-b' : `pd-b pd-l${layerIndex.get(fields[f].layer)} pd-s${shadeOf[f]}`
        const byte = el('span', cls, hex2(bytes[k]))
        byte.dataset.i = k
        const ch = el('span', cls, ascii([bytes[k]]))
        ch.dataset.i = k
        if (k % 16 === 8) hexes.append(el('span', 'pd-gap'))
        hexes.append(byte)
        chars.append(ch)
      }
      line.append(hexes, chars)
      hexPane.append(line)
    }

    // Fields, under a heading per layer.
    const table = el('table', 'pd-table')
    const head = el('thead')
    const hr = el('tr')
    ;['Field', 'Bytes', 'Hex', 'Value'].forEach((h) => hr.append(el('th', '', h)))
    head.append(hr)
    const tbody = el('tbody')
    let lastLayer = null
    fields.forEach((f, i) => {
      if (f.layer !== lastLayer) {
        lastLayer = f.layer
        const lr = el('tr', `pd-layer pd-l${layerIndex.get(f.layer)}`)
        const cell = el('th', '', f.layer)
        cell.colSpan = 4
        lr.append(cell)
        tbody.append(lr)
      }
      const tr = el('tr', 'pd-field')
      tr.dataset.f = i
      const name = el('td', 'pd-name')
      name.append(el('span', `pd-swatch pd-l${layerIndex.get(f.layer)} pd-s${shadeOf[i]}`), document.createTextNode(f.name))
      const range = f.len === 1 ? `${f.start}` : `${f.start}–${f.start + f.len - 1}`
      const raw = [...bytes.slice(f.start, f.start + Math.min(f.len, 12))].map(hex2).join(' ') + (f.len > 12 ? ' …' : '')
      const hexCell = el('td', 'pd-raw', f.mask ? f.mask : raw)
      if (f.mask) hexCell.title = `Bits of ${raw}`
      tr.append(name, el('td', 'pd-at', range), hexCell, el('td', 'pd-value', f.value))
      tbody.append(tr)
    })
    table.append(head, tbody)
    tablePane.replaceChildren(table)
    view.hidden = false
  }

  // ─── Pointing ───────────────────────────────────────────────────────
  let lit = -1
  function light(index) {
    if (index === lit) return
    lit = index
    view.querySelectorAll('.pd-on').forEach((n) => n.classList.remove('pd-on'))
    if (!current || index < 0) return
    const f = current.fields[index]
    view.querySelectorAll('[data-i]').forEach((n) => {
      const k = Number(n.dataset.i)
      if (k >= f.start && k < f.start + f.len) n.classList.add('pd-on')
    })
    const row = tablePane.querySelector(`tr[data-f="${index}"]`)
    if (row) row.classList.add('pd-on')
  }
  view.addEventListener('pointerover', (e) => {
    if (!current) return
    const byte = e.target.closest('[data-i]')
    if (byte) return light(current.byteField[Number(byte.dataset.i)])
    const row = e.target.closest('tr[data-f]')
    if (row) return light(Number(row.dataset.f))
    light(-1)
  })
  view.addEventListener('pointerleave', () => light(-1))

  box.addEventListener('input', draw)
  startPick.addEventListener('change', draw)
  exampleBtn.addEventListener('click', () => {
    box.value = example()
    startPick.value = 'auto'
    box.dispatchEvent(new Event('input', { bubbles: true }))
  })
  clearBtn.addEventListener('click', () => {
    box.value = ''
    box.dispatchEvent(new Event('input', { bubbles: true }))
    box.focus()
  })
  // Values put back by a note come in after this runs.
  document.addEventListener('spellbook:tool', () => setTimeout(draw))
  setTimeout(draw, 300)

  window.PacketDissector = { readHex, dissect, example }
})()
