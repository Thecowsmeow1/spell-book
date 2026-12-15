/*
 * The HTTP codes table (from v7.3's tools-codes.js); ../_kit/codes.js draws it.
 */
;(() => {
  const { codeTable, read } = window.SpellBookCodes
  // ─── HTTP (IANA status code registry) ───────────────────────────────
  codeTable({
    title: 'HTTP codes',
    blurb: 'HTTP response status codes from the standard registry. Codes that single vendors add are not listed.',
    columns: ['Code', 'Name', 'Meaning'],
    placeholder: 'code or words, such as 404 or redirect',
    rows: read(`
      # 1xx Informational
      100 | Continue | Send the rest of the request
      101 | Switching Protocols | The server is changing protocol, such as to WebSocket
      102 | Processing | Still working on it (WebDAV)
      103 | Early Hints | Headers to preload before the final response
      # 2xx Success
      200 | OK | The request succeeded
      201 | Created | A new resource was created
      202 | Accepted | Accepted, not yet processed
      203 | Non-Authoritative Information | Changed by a proxy
      204 | No Content | Succeeded, nothing to send back
      205 | Reset Content | Clear the form or view
      206 | Partial Content | Part of the resource, for a range request
      207 | Multi-Status | Several results in one response (WebDAV)
      208 | Already Reported | Listed earlier in the response (WebDAV)
      226 | IM Used | The result of changes applied to the resource
      # 3xx Redirection
      300 | Multiple Choices | More than one possible response
      301 | Moved Permanently | Use the new address from now on
      302 | Found | Temporarily at another address
      303 | See Other | Fetch the result with GET from another address
      304 | Not Modified | The cached copy is still good
      305 | Use Proxy | Deprecated
      307 | Temporary Redirect | Like 302, keeping the method
      308 | Permanent Redirect | Like 301, keeping the method
      # 4xx Client error
      400 | Bad Request | The request is malformed
      401 | Unauthorized | Sign-in is needed or failed
      402 | Payment Required | Reserved
      403 | Forbidden | Not allowed, even if signed in
      404 | Not Found | No such resource
      405 | Method Not Allowed | The method isn’t accepted here
      406 | Not Acceptable | No response matches the Accept headers
      407 | Proxy Authentication Required | Sign in to the proxy
      408 | Request Timeout | The request took too long to arrive
      409 | Conflict | Clashes with the resource’s current state
      410 | Gone | Removed for good
      411 | Length Required | Content-Length is needed
      412 | Precondition Failed | A condition in the headers wasn’t met
      413 | Content Too Large | The request body is too big
      414 | URI Too Long | The address is too long
      415 | Unsupported Media Type | The body’s format isn’t accepted
      416 | Range Not Satisfiable | The requested range is outside the resource
      417 | Expectation Failed | The Expect header can’t be met
      418 | (Unused) | Reserved; known as the “I’m a teapot” joke
      421 | Misdirected Request | Sent to a server that can’t answer for it
      422 | Unprocessable Content | Well formed but not valid
      423 | Locked | The resource is locked (WebDAV)
      424 | Failed Dependency | An earlier action failed (WebDAV)
      425 | Too Early | Might be a replayed request
      426 | Upgrade Required | Switch to another protocol
      428 | Precondition Required | The request must be conditional
      429 | Too Many Requests | Rate limited
      431 | Request Header Fields Too Large | Headers are too big
      451 | Unavailable For Legal Reasons | Blocked for legal reasons
      # 5xx Server error
      500 | Internal Server Error | The server hit an unexpected error
      501 | Not Implemented | The method isn’t supported
      502 | Bad Gateway | A proxy got a bad reply from upstream
      503 | Service Unavailable | Overloaded or down for now
      504 | Gateway Timeout | A proxy got no reply from upstream in time
      505 | HTTP Version Not Supported | That HTTP version isn’t supported
      506 | Variant Also Negotiates | Content negotiation is misconfigured
      507 | Insufficient Storage | Not enough space (WebDAV)
      508 | Loop Detected | An endless loop (WebDAV)
      510 | Not Extended | Obsolete
      511 | Network Authentication Required | Sign in to the network first (captive portal)
    `),
  })
})()
