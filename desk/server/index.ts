/** What runs on Vercel: every /api call of the Desk (see build.mjs). */
import type { IncomingMessage, ServerResponse } from 'node:http'
import { createDesk } from './app.ts'
import { readSettings } from './config.ts'
import { Fault, log } from './errors.ts'
import { github } from './github.ts'
import { google } from './google.ts'
import { SECURITY } from './headers.ts'
import { send, toRequest } from './node.ts'

/** Without good settings there is no Desk at all, only this sentence (rule 9). The log names the setting. */
export function fromSettings(env: Record<string, string | undefined>): (request: Request) => Promise<Response> {
  const s = readSettings(env)
  if (!('wrong' in s)) return createDesk({ store: github(s.github), auth: google({ ...s.google, deskUrl: s.deskUrl }), config: s })
  return async () => {
    log('settings', new Fault(`missing or not good enough: ${s.wrong.join(', ')}. See desk/.env.example`))
    return Response.json({ error: 'The Desk is not set up completely yet. Please tell the person who looks after the church website.' }, { status: 503, headers: { ...SECURITY, 'Cache-Control': 'no-store' } })
  }
}

let desk: ReturnType<typeof fromSettings> | undefined
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  desk ??= fromSettings(process.env)
  try { await send(await desk(toRequest(req, 'https')), res) } catch (e) {
    log('request', e)
    if (!res.headersSent) res.writeHead(400, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
    res.end('{"error":"The Desk could not read this request."}')
  }
}
