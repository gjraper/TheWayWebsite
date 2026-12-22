/** Between Node's (req, res) and the web's Request and Response. */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { Readable } from 'node:stream'

/** `scheme` is what the browser used; Vercel ends https before the function. */
export function toRequest(req: IncomingMessage, scheme: 'https' | 'http'): Request {
  const headers = new Headers()
  for (const [k, v] of Object.entries(req.headers)) if (v !== undefined && !k.startsWith(':')) headers.set(k, Array.isArray(v) ? v.join(', ') : v)
  const body = req.method === 'GET' || req.method === 'HEAD' ? undefined : (Readable.toWeb(req) as ReadableStream<Uint8Array>)
  // Joined as text: as a relative address, "//evil.example/api" would name another host.
  return new Request(`${scheme}://${req.headers.host}${req.url}`, { method: req.method, headers, body, duplex: 'half' } as RequestInit)
}

export async function send(from: Response, res: ServerResponse) {
  res.statusCode = from.status
  from.headers.forEach((v, k) => { if (k !== 'set-cookie') res.setHeader(k, v) })
  const cookies = from.headers.getSetCookie()
  if (cookies.length) res.setHeader('Set-Cookie', cookies)
  res.end(Buffer.from(await from.arrayBuffer()))
}
