/**
 * Sign in with Google: OpenID Connect, code flow with PKCE.
 * Google proves who somebody is. Whether they may edit is decided in app.ts, by the list of editors.
 */
import { createHash, randomBytes } from 'node:crypto'
import { createRemoteJWKSet, customFetch, jwtVerify, type JWTPayload } from 'jose'
import { Fault, Refuse, log } from './errors.ts'
import type { User } from './types.ts'

export interface Auth {
  /** Where to send the browser, and what to remember in a cookie until it is back. */
  start(): { url: string; keep: Record<string, string> }
  /** Who came back. `keep` is what `start` asked to remember. */
  finish(url: URL, keep: Record<string, unknown>): Promise<User>
}

// From https://accounts.google.com/.well-known/openid-configuration
const SIGN_IN = 'https://accounts.google.com/o/oauth2/v2/auth'
const TOKEN = 'https://oauth2.googleapis.com/token'
const KEYS = 'https://www.googleapis.com/oauth2/v3/certs'
const ISSUERS = ['https://accounts.google.com', 'accounts.google.com']

const random = () => randomBytes(32).toString('base64url')
const again = () => new Refuse(400, 'The sign-in did not finish. Please try again.')

export function google(o: { id: string; secret: string; deskUrl: string; fetch?: typeof fetch }): Auth {
  const ask = o.fetch ?? fetch
  const back = `${o.deskUrl}/api/callback`
  const keys = createRemoteJWKSet(new URL(KEYS), { timeoutDuration: 5000, [customFetch]: ask })

  return {
    start() {
      const keep = { state: random(), nonce: random(), verifier: random() }
      const url = new URL(SIGN_IN)
      url.search = new URLSearchParams({
        client_id: o.id, redirect_uri: back, response_type: 'code', scope: 'openid email profile',
        state: keep.state, nonce: keep.nonce,
        code_challenge: createHash('sha256').update(keep.verifier).digest('base64url'), code_challenge_method: 'S256',
        // Always ask which account: computers at a church are shared.
        prompt: 'select_account',
      }).toString()
      return { url: url.href, keep }
    },

    async finish(url, keep) {
      const code = url.searchParams.get('code')
      if (typeof keep.state !== 'string' || url.searchParams.get('state') !== keep.state || !code) throw again()

      let idToken: unknown
      try {
        const r = await ask(TOKEN, {
          method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
          body: new URLSearchParams({ grant_type: 'authorization_code', code, client_id: o.id, client_secret: o.secret, redirect_uri: back, code_verifier: String(keep.verifier) }),
        })
        if (!r.ok) throw new Fault(`Google answered ${r.status} to the sign-in code`)
        idToken = ((await r.json()) as { id_token?: unknown }).id_token
      } catch (e) { log('sign-in', e); throw again() }

      let claims: JWTPayload
      try {
        claims = (await jwtVerify(String(idToken), keys, {
          algorithms: ['RS256'], issuer: ISSUERS, audience: o.id, requiredClaims: ['exp', 'iat', 'sub'], maxTokenAge: '10m', clockTolerance: 30,
        })).payload
      } catch (e) { log('sign-in', new Fault(`Google's token was refused (${(e as { code?: string }).code ?? 'no answer'})`)); throw again() }
      if (typeof keep.nonce !== 'string' || claims.nonce !== keep.nonce || (claims.azp !== undefined && claims.azp !== o.id)) {
        log('sign-in', new Fault("Google's token was meant for another sign-in")); throw again()
      }
      if (typeof claims.email !== 'string' || claims.email_verified !== true) throw new Refuse(403, 'Google has not confirmed the e-mail address of this account. Please use another account.')
      const email = claims.email.toLowerCase(), domain = email.split('@').at(-1)!
      // Only for these can Google say who has the address today. For any other, it was confirmed once, perhaps years ago.
      if (!['gmail.com', 'googlemail.com'].includes(domain) && (typeof claims.hd !== 'string' || claims.hd.toLowerCase() !== domain)) throw new Refuse(403, 'This kind of account cannot be used here. Please use a Gmail address (it ends in @gmail.com), or an address of an organization that has its e-mail at Google (Google Workspace).')
      return { email, name: typeof claims.name === 'string' ? claims.name : '' }
    },
  }
}
