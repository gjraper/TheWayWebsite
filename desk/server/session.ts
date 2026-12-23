/** Signed cookies. What is in them can be read by their owner, but not changed. */
import { SignJWT, jwtVerify, type JWTPayload } from 'jose'
import type { Config } from './config.ts'

/** `session`: who is signed in. `sign-in`: what is needed between leaving for Google and coming back. */
export type Kind = 'session' | 'sign-in'
const SECONDS: Record<Kind, number> = { session: 12 * 60 * 60, 'sign-in': 10 * 60 }

export function cookies(config: Config) {
  const key = new TextEncoder().encode(config.secret)
  // __Host-: this address only, https only. A browser refuses that name on http://localhost (Safari does).
  const name = (kind: Kind) => `${config.local ? '' : '__Host-'}desk-${kind}`
  const cookie = (kind: Kind, value: string, seconds: number) =>
    `${name(kind)}=${value}; Path=/; Max-Age=${seconds}; HttpOnly; SameSite=Lax${config.local ? '' : '; Secure'}`

  return {
    async make(kind: Kind, payload: JWTPayload) {
      const token = await new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuer('desk').setAudience(kind)
        .setIssuedAt().setExpirationTime(`${SECONDS[kind]}s`).sign(key)
      return cookie(kind, token, SECONDS[kind])
    },
    clear: (kind: Kind) => cookie(kind, '', 0),
    /** What the cookie says, or null: none, changed, too old, or meant for something else. */
    async read(kind: Kind, request: Request): Promise<JWTPayload | null> {
      const token = (request.headers.get('cookie') ?? '').split(/;\s*/).find(c => c.startsWith(`${name(kind)}=`))?.slice(name(kind).length + 1)
      if (!token) return null
      try {
        return (await jwtVerify(token, key, { algorithms: ['HS256'], issuer: 'desk', audience: kind, requiredClaims: ['exp'] })).payload
      } catch { return null }
    },
  }
}
