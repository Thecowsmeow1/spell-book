/*
 * The FTP codes table (from v7.3's tools-codes.js); ../_kit/codes.js draws it.
 */
;(() => {
  const { codeTable, read } = window.SpellBookCodes
  // ─── FTP (RFC 959, 2228, 2428) ──────────────────────────────────────
  codeTable({
    title: 'FTP codes',
    blurb: 'FTP server reply codes (RFC 959, with the security and IPv6 extensions of RFC 2228 and 2428). Servers word the text their own way.',
    columns: ['Code', 'Meaning'],
    placeholder: 'code or words, such as 530 or passive',
    rows: read(`
      # 1xx Preliminary
      110 | Restart marker reply
      120 | Service ready in a few minutes
      125 | Data connection already open; transfer starting
      150 | File status okay; about to open the data connection
      # 2xx Success
      200 | Command okay
      202 | Command not implemented, not needed at this site
      211 | System status, or help reply
      212 | Directory status
      213 | File status
      214 | Help message
      215 | System type
      220 | Service ready for new user
      221 | Service closing the control connection
      225 | Data connection open; no transfer in progress
      226 | Closing data connection; the file action succeeded
      227 | Entering passive mode
      228 | Entering long passive mode
      229 | Entering extended passive mode
      230 | User logged in
      232 | User logged in, authorized by the security data exchange
      234 | Security mechanism accepted (AUTH)
      235 | Security data exchange completed
      250 | Requested file action completed
      257 | Path name created, or the current directory
      # 3xx More needed
      331 | User name okay; password needed
      332 | Account needed for login
      334 | Security mechanism accepted; security data needed
      335 | Security data acceptable; more needed
      350 | File action waiting for further information
      # 4xx Temporary failure
      421 | Service not available; closing the control connection
      425 | Cannot open the data connection
      426 | Connection closed; transfer aborted
      430 | Invalid user name or password (used by some servers)
      434 | Requested host unavailable
      450 | File action not taken; file unavailable (such as busy)
      451 | Action aborted: local error in processing
      452 | Action not taken: not enough storage
      # 5xx Permanent failure
      500 | Syntax error; command not recognized
      501 | Syntax error in parameters
      502 | Command not implemented
      503 | Bad sequence of commands
      504 | Command not implemented for that parameter
      522 | Network protocol not supported
      530 | Not logged in
      532 | Account needed for storing files
      533 | Protection level denied for policy reasons
      534 | Request denied for policy reasons
      535 | Security check failed
      536 | Protection level not supported by the security mechanism
      550 | Action not taken; file unavailable (such as not found or no access)
      551 | Action aborted: page type unknown
      552 | File action aborted: storage allocation exceeded
      553 | Action not taken: file name not allowed
    `),
  })
})()
