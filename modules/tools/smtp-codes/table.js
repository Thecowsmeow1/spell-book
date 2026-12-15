/*
 * The SMTP codes table (from v7.3's tools-codes.js); ../_kit/codes.js draws it.
 */
;(() => {
  const { codeTable, read } = window.SpellBookCodes
  // ─── SMTP (RFC 5321, 4954, 7504; enhanced codes RFC 3463) ───────────
  codeTable({
    title: 'SMTP codes',
    blurb: 'Mail server reply codes, and common enhanced status codes (the x.y.z numbers in bounce messages). 4xx is temporary; 5xx is permanent.',
    columns: ['Code', 'Meaning'],
    placeholder: 'code or words, such as 550 or 5.7.1',
    rows: read(`
      # 2xx Success
      211 | System status, or help reply
      214 | Help message
      220 | Service ready
      221 | Service closing the connection
      235 | Authentication succeeded
      250 | Requested action completed
      251 | User not local; the server will forward it
      252 | Cannot verify the user, but will accept the message and try
      # 3xx More needed
      334 | Authentication challenge: send the next part
      354 | Start sending the message; end with a line holding only a dot
      # 4xx Temporary failure
      421 | Service not available; closing the connection
      432 | A password transition is needed
      450 | Mailbox unavailable for now (busy or blocked temporarily)
      451 | Action aborted: local error in processing
      452 | Not enough system storage, or too many recipients
      454 | Temporary authentication failure
      455 | Server cannot accommodate the parameters right now
      # 5xx Permanent failure
      500 | Syntax error; command not recognized
      501 | Syntax error in parameters
      502 | Command not implemented
      503 | Bad sequence of commands
      504 | Command parameter not implemented
      521 | This host does not accept mail
      530 | Authentication required
      534 | Authentication mechanism is too weak
      535 | Authentication credentials invalid
      538 | Encryption required for this authentication mechanism
      550 | Mailbox unavailable (not found, or rejected by policy)
      551 | User not local; try the address given
      552 | Storage allocation exceeded
      553 | Mailbox name not allowed
      554 | Transaction failed
      555 | MAIL FROM or RCPT TO parameters not recognized
      556 | The domain does not accept mail
      # Enhanced status codes
      4.2.2 | Mailbox full (temporary)
      4.4.1 | No answer from the receiving host
      4.4.7 | Delivery time expired
      4.7.0 | Temporary security or policy problem
      5.1.1 | Bad destination mailbox address (no such user)
      5.1.2 | Bad destination system address (domain problem)
      5.2.1 | Mailbox disabled, not accepting messages
      5.2.2 | Mailbox full
      5.2.3 | Message too long for the mailbox
      5.3.4 | Message too big for the system
      5.4.4 | Unable to route
      5.5.1 | Invalid command
      5.7.1 | Delivery not authorized; message refused
      5.7.8 | Authentication credentials invalid
      5.7.26 | Several authentication checks failed (such as SPF and DKIM)
    `),
  })
})()
