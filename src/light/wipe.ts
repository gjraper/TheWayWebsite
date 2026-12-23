/**
 * The page turn, painted: three broad strokes of night cover the screen (an edge of dawn runs
 * ahead of them), the page changes underneath, and the same strokes lift off the other side.
 * A single small shader, so it costs the same on every page and never clones the DOM.
 */
import { createGl, type Gl } from './gl'

const FRAGMENT = `precision highp float;
uniform vec2 r;uniform float a,b,s;uniform float z;
float h1(float n){return fract(sin(n)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float edge(vec2 u,float p,float lane){float w=n1(u.y*7.+lane*9.+z)*.1+n2(vec2(u.x*3.,u.y*150.+z))*.17+n2(vec2(u.x*9.,u.y*420.))*.05;return p*1.75-.36+w;}
void main(){
vec2 u=gl_FragCoord.xy/r;
float wob=n1(u.x*3.+z)*.05+n2(vec2(u.x*2.,u.y*60.))*.03;
float ly=(1.-u.y)*3.+(wob-.04)*4.;float lane=clamp(floor(ly),0.,2.);
float x=mix(1.-u.x,u.x,s);if(lane==1.)x=1.-x;x=clamp(x,0.,1.);
vec2 q=vec2(x,u.y);
float de=lane*.17;
float pa=clamp((a-de)/.66,0.,1.),pb=clamp((b-de)/.66,0.,1.);
pa=1.-pow(1.-pa,2.2);pb=pb*pb*(3.-2.*pb);
float in_=smoothstep(.0,.016,edge(q,pa,lane)-x);
float lead=smoothstep(.0,.016,edge(q,min(1.,pa*1.06+.03*step(.001,pa)),lane+4.)-x);
float out_=smoothstep(.0,.016,edge(q,pb,lane+8.)-x)*step(.0005,pb);
if(a>=1.){in_=1.;lead=1.;}if(a<=0.){in_=0.;lead=0.;}
float br=n2(vec2(x*5.+lane*7.,u.y*260.));
vec3 night=mix(vec3(.032,.078,.149),vec3(.055,.125,.225),br*.55+.12*lane);
vec3 dawn=mix(vec3(.95,.44,.2),vec3(1.,.72,.38),br);
float al=max(in_,lead)*(1.-out_);
vec3 c=mix(dawn,night,in_);
gl_FragColor=vec4(c*al,al);}`

export interface Wipe {
  /** Get the brush ready before anyone turns a page, while nothing else is going on. */
  prepare(): void
  /** Paint over the page. Resolves when the screen is covered. */
  cover(forward: boolean): Promise<void>
  /** Lift off. Resolves when the page is clear. */
  reveal(): Promise<void>
  cancel(): void
}

export const COVER_MS = 560
export const REVEAL_MS = 760
/** The strokes run across the screen, and along them nothing is finer than a sixtieth of it: so many pixels across are enough, on any screen. */
const ACROSS = 240

/** `live(false)`: there is nothing to paint with (any more), pages simply change. */
export function createWipe(canvas: HTMLCanvasElement, live: (on: boolean) => void): Wipe {
  let pass: Gl | null = null
  let raf = 0
  let token = 0
  let done: (() => void) | null = null
  /** While the paint is lifting: how far it has lifted off (0 = still covered). */
  let lifting = false
  let lifted = 0
  const resize = () => {
    const h = Math.round(window.innerHeight * Math.min(1, 1400 / window.innerWidth))
    if (canvas.width !== ACROSS || canvas.height !== h) { canvas.width = ACROSS; canvas.height = h }
    pass!.set('r', ACROSS, h)
  }
  function run(ms: number, draw: (p: number) => void): Promise<void> {
    cancelAnimationFrame(raf)
    done?.()
    const id = ++token
    return new Promise((resolve) => {
      done = resolve
      // The clock starts with the first frame that is really painted, and never skips more than
      // a few frames at once: work on the page underneath can delay a stroke, not swallow it.
      let clock = 0
      let before = 0
      const step = (now: number) => {
        if (id !== token) return
        if (before) clock += Math.min(50, now - before)
        before = now
        const p = ms ? Math.min(1, clock / ms) : 1
        draw(p)
        pass!.draw()
        if (p < 1) raf = requestAnimationFrame(step)
        else { done = null; resolve() }
      }
      raf = requestAnimationFrame(step)
      // rAF sleeps in background tabs: never leave a navigation waiting on it.
      window.setTimeout(() => { if (id === token && done === resolve) { draw(1); pass!.draw(); done = null; resolve() } }, ms + 1200)
    })
  }
  const prepare = () => { pass ??= createGl(canvas, [FRAGMENT], { alpha: true, premultipliedAlpha: true }, live) }
  return {
    prepare,
    cover(forward) {
      // Turned again before the paint was gone: it comes back down from where it is.
      if (done && lifting) {
        const from = lifted
        lifting = false
        return run(COVER_MS * from, p => pass!.set('b', lifted = from * (1 - p)))
      }
      prepare()
      if (!pass?.ready(true)) { live(false); return Promise.resolve() }
      pass.use(0)
      resize()
      canvas.style.visibility = 'visible'
      pass.set('s', forward ? 0 : 1)
      pass.set('z', forward ? 3.1 : 7.7)
      pass.set('b', 0)
      return run(COVER_MS, p => pass!.set('a', p))
    },
    reveal() {
      pass!.set('a', 1)
      lifting = true
      lifted = 0
      return run(REVEAL_MS, p => pass!.set('b', lifted = p)).then(() => { if (!done) { lifting = false; canvas.style.visibility = 'hidden' } })
    },
    cancel() { token++; cancelAnimationFrame(raf); done?.(); done = null; lifting = false; canvas.style.visibility = 'hidden' },
  }
}
