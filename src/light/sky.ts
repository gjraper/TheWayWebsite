/**
 * The sky — one living dawn behind the whole site (WebGL, no library).
 *
 * `day` runs 0 → 1: half past five in the dark → nine o'clock on a clear morning. Sections say
 * which part of the morning they are with `data-sky="from,to"`; src/light/index.ts turns the
 * reader's scroll into a `day` and the sky eases towards it. Spec: docs/DESIGN.md §4.
 *
 * What makes it cheap: the clouds and the outline of the hills are noise that never changes, only the
 * place it is read from moves. It is painted once into a small picture (NOISE) and looked up from there.
 * What depends on the hour alone is worked out here, once per paint (`hourOf`), not once per pixel.
 */
import { createGl, type Gl } from './gl'
import { createPace, LEVELS } from './pace'

/** The noise picture: 64 texels to one unit of cloud, 16 × 8 units. Its lowest rows hold the three ridges and the grain of the sun's rays. */
const NOISE_W = 1024
const NOISE_H = 512
/** The clouds drift for this long (s), then the same way back: further the picture does not reach. */
const DRIFT = 600

/**
 * `cell` is value noise with its far corners shielded by max(). A driver that merges the product into fract() would get
 * quite other numbers for them than without, and so other clouds than there have always been.
 */
const NOISE = `precision highp float;
float rest(vec2 p){p+=dot(p,p+45.32);return fract(p.x*p.y);}
float cell(vec2 p){vec2 k=vec2(123.34,456.21),i=floor(p),a=fract(i*k),b=fract(max(floor(i+1.5)*k,-1e6)),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(rest(a),rest(vec2(b.x,a.y)),f.x),mix(rest(vec2(a.x,b.y)),rest(b),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*cell(p);p=mat2(.8,.6,-.6,.8)*p*2.03+vec2(17.3,9.1);a*=.5;}return s;}
void main(){
float v=255.*fbm((gl_FragCoord.xy-.5)/64.+vec2(0,.1));gl_FragColor=vec4(floor(v)/255.,fract(v),0,1);}` // two bytes, so that nothing shows steps

/**
 * From front to back: three ranges of hills, the nearest first, so that what one hides is never worked out. Then what is
 * `left`: the air, the sun (behind the hills, then up), long low clouds lit from beneath, its rays, and the stars, which go out one by one.
 * (What a global begins with is set in main(): Safari's driver forgets the values written beside their names.)
 */
const SKY = `#extension GL_EXT_shader_texture_lod:enable
precision highp float;
uniform highp sampler2D n;uniform vec2 r;uniform float t,w,hills;uniform vec2 m;
uniform vec3 top,mid,low,hor,cloud,glow,ray,rim,h0,h1c,h2c;uniform vec4 sun,q;
#ifdef GL_EXT_shader_texture_lod
#define T(p) dot(texture2DLodEXT(n,p,0.).rg,vec2(1.,1./255.))
#else
#define T(p) dot(texture2D(n,p).rg,vec2(1.,1./255.))
#endif
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float fbm(vec2 p){return T((p*64.-vec2(-.5,5.9))/vec2(${NOISE_W},${NOISE_H}));}
float grain(float x){float i=floor(x),f=fract(x);return T(vec2((i+f*f*(3.-2.*f)+${NOISE_W / 2}.5)/${NOISE_W}.,3.5/${NOISE_H}.));}
vec2 u,v;float side,left;vec3 c;
void hill(float i,vec3 o){
if(left<=0.)return;
float x=(u.x*r.x/r.y+m.x*.01*(i+1.)+.05)/w;
float h=.17-i*.062+T(vec2((x*${NOISE_W - 1}.+.5)/${NOISE_W}.,(i+.5)/${NOISE_H}.))*(.105-i*.012)-u.y;
float a=min(1.,hills*3.7)*smoothstep(-1.6/r.y,1.6/r.y,h);
o=mix(o,hor,smoothstep(0.,.16,h)*q.w*(1.-i*.3))+rim*(side*side*(1.-smoothstep(0.,.03,h))*(1.-i*.25));
c+=left*a*o;left*=1.-a;}
void main(){
left=1.;c=vec3(0);u=gl_FragCoord.xy/r;u.y-=.02*(1.-hills);v=(u-sun.xy)*vec2(r.x/r.y,1.);side=exp(-abs(v.x)*1.1);
if(hills>0.&&u.y<.271+1.6/r.y){hill(2.,h2c);hill(1.,h1c);hill(0.,h0);}
if(left>0.){
float y=(u.y-.17)/.83,yy=clamp(y,0.,1.),l=length(v);
vec3 s=mix(mix(mix(hor,low,smoothstep(0.,.16,yy)),mid,smoothstep(.08,.46,yy)),top,smoothstep(.36,1.,yy));
s+=glow*exp(-l*sun.z);
s=mix(s,vec3(1.,.97,.88),(1.-smoothstep(.05,.062,l))*sun.w);
vec2 p=vec2(u.x*r.x/r.y*1.5+t*.008,u.y*6.4-t*.0016);
float f=smoothstep(.5,.92,fbm(p+fbm(p*.8+t*.005)*vec2(1.6,.7)))*smoothstep(.03,.24,y)*(1.-smoothstep(.42,1.05,y));
s=mix(s,mix(mix(s,cloud,.55),cloud*1.06,side*(1.-yy)),f*q.x);
if(q.y>0.){float an=atan(v.y,v.x);s+=ray*(grain(an*9.+t*.03)*grain(an*21.-t*.02)*exp(-l*2.4));}
if(q.z>0.&&u.y>.3){vec2 p=gl_FragCoord.xy/r.y*110.;float h=h2(floor(p));
if(h>.975)s+=smoothstep(.975,1.,h)*(1.-smoothstep(0.,.42,length(fract(p)-.5)))*(.55+.45*sin(t*1.3+h*90.))*smoothstep(.3,.8,u.y)*(1.-smoothstep(0.,.02+fract(h*77.)*.2,.22-q.z))*.8;}
c+=left*s;}
gl_FragColor=vec4(c+(h2(gl_FragCoord.xy+fract(t))-.5)/170.,1.);}`

export interface Sky {
  /** Where in the morning we are heading (0–1). */
  target: number
  /** Jump there at once (new page, reduced motion). */
  jump(day: number): void
  /** The canvas is on screen: only then does it draw. */
  visible: boolean
  /** The page is being turned: the machine has better things to do than to move clouds. */
  busy: boolean
  pointer(x: number): void
  /**
   * Are the hills there (1), or is there a land in their place (0; land.ts)? The change takes 1.1 s: the hills go in the last 0.3, when the land
   * has faded in before them (base.css), and all the while the sky rises to it, or its horizon would hide the strongest strip of the glow.
   */
  hills: number
  /** How finely it is painted here: an index into LEVELS (pace.ts). */
  readonly level: number
  /** Draw if needed. `ms` since the last frame, or since the loop woke up; `dt` the same, but never a leap. True while there is more to come, even if the reader does nothing. */
  frame(now: number, dt: number, ms: number): boolean
  resize(): void
  readonly day: number
}

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i]! - v) * t)
/** A colour through the morning, from its value at d = 0, ¼, ½, ¾ and 1. */
const through = (d: number, ...c: number[][]) => { const i = Math.min(3, Math.floor(d * 4)); return mix(c[i]!, c[i + 1]!, d * 4 - i) }

/** Everything in the picture that depends on nothing but the hour, by the name the shader knows it by. Pure. */
export function hourOf(d: number, pointer = 0): Record<string, number[]> {
  const low = through(d, [.07, .15, .24], [.42, .27, .28], [.95, .62, .42], [.93, .87, .78], [.88, .94, .95])
  const hor = through(d, [.17, .2, .26], [.95, .43, .2], [1, .78, .47], [1, .94, .8], [.97, .98, .96])
  const near = through(d, [.012, .03, .065], [.035, .06, .11], [.09, .17, .23], [.46, .61, .62], [.62, .76, .74])
  const far = mix(hor, low, .35).map(v => v * (.42 + .44 * d))
  const up = smooth(.14, .5, d)
  const warm = mix([1, .42, .16], [1, .9, .68], smooth(.3, .75, d))
  const lit = (k: number) => warm.map(v => v * k)
  const rays = up * (1 - smooth(.62, .95, d)) * .3
  return {
    top: through(d, [.016, .045, .105], [.03, .085, .185], [.075, .225, .42], [.2, .47, .7], [.36, .66, .86]),
    mid: through(d, [.035, .085, .165], [.075, .18, .32], [.27, .44, .58], [.5, .71, .83], [.65, .83, .92]),
    low, hor,
    cloud: through(d, [.05, .09, .16], [.5, .24, .2], [1, .68, .5], [1, .95, .88], [1, 1, 1]),
    glow: lit((.12 + .55 * up) * (1 - .45 * smooth(.7, 1, d))),
    ray: lit(rays),
    rim: lit(up * .22),
    h0: mix(far, near, .36), h1c: mix(far, near, .68), h2c: near,
    // where it stands, how far it shines, how much of its disc is seen
    sun: [.66 + pointer * .012, .12 + smooth(.22, 1, d) * .5, 5 - 2.4 * up, smooth(.3, .42, d) * (1 - smooth(.66, .86, d) * .85)],
    // how thick the clouds are, are there rays, stars (> 0 while there are any), haze in the valleys
    q: [.55 + .25 * d, rays, .28 - d, smooth(.12, .6, d) * .2],
  }
}

/**
 * The lowest rows of the noise picture, for a window `w` times as wide as it is high: the outlines of the three ridges and the
 * grain of the rays, two bytes a value. Worked out here and not by the chip, which has its own idea of the sine of a big
 * number: every machine had other hills, and in Safari they had steps. Pure.
 */
export function ridges(w: number): Uint8Array {
  const h = (n: number) => { const v = Math.sin(n) * 43758.5453; return v - Math.floor(v) }
  const n1 = (x: number) => { const i = Math.floor(x), f = x - i; return h(i) + (h(i + 1) - h(i)) * f * f * (3 - 2 * f) }
  const out = new Uint8Array(NOISE_W * 16)
  for (let i = 0; i < 4; i++) for (let j = 0; j < NOISE_W; j++) {
    // These starts give the hills the design was made with.
    const s = [430105.9, 36190.1, 588928.9][i]!
    const x = ((j / (NOISE_W - 1)) * w - 0.05 + i * 7.3) * (1.1 + i * 0.7)
    const v = 255 * (i < 3 ? n1(x + s) * 0.55 + n1(x * 2.3 + s * 3) * 0.28 + n1(x * 6.1 + s) * 0.1 + n1(x * 23 + s) * 0.03 : h(j - NOISE_W / 2))
    out.set([v, (v % 1) * 255], (i * NOISE_W + j) * 4)
  }
  return out
}

/** `live` hears when the sky is lost (the CSS sky takes over) and when it is back. */
export function createSky(canvas: HTMLCanvasElement, calm: () => boolean, live: (on: boolean) => void): Sky | null {
  const open = (opts?: WebGLContextAttributes) => createGl(canvas, [NOISE, SKY], { alpha: false, ...opts }, (on) => {
    lost = !on
    noise = null
    shaped = 0
    dirty = true
    show(false)
    live(on)
  })
  let gl = open({ failIfMajorPerformanceCaveat: true })
  /** No graphics chip to do it: the same sky, painted small, and again only when the hour has moved. Its clouds stand still. */
  const still = !gl
  gl ??= open()
  if (!gl) return null
  const pass = gl
  const pace = createPace(still ? LEVELS.length - 1 : 0)
  let level = pace.level
  let hold = 0
  let day = 0
  let painted = -1
  let hills = 1
  let px = 0
  let pxTarget = 0
  let time = 40
  let last = 0
  let dirty = true
  let shown = false
  let lost = false
  /** The noise, and the shape of window (width / height) it was painted for. */
  let noise: ((shape: number) => void) | null = null
  let shaped = 0

  /** Never seen before it is painted: until then the CSS sky is there (base.css). */
  function show(on: boolean) {
    canvas.toggleAttribute('data-up', shown = on)
  }
  show(false)
  pace.excuse(1500) // everything is still loading

  /** What does a paint take this chip? Three times, while nothing moves, it has to finish one while we wait. The shortest counts. */
  let answers: number[] = []
  let asked = 0
  function ask() {
    const { gl } = pass, pixel = new Uint8Array(4)
    const finish = () => { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); return performance.now() }
    const start = finish() // all it had to do before
    pass.draw()
    if (answers.push(finish() - start) < 3) return
    pace.cost(Math.min(...answers))
    answers = []
  }

  const sky: Sky = {
    target: 0,
    visible: true,
    busy: false,
    hills: 1,
    get day() { return day },
    get level() { return level },
    jump(v) { day = sky.target = v; dirty = true; pace.excuse(600) },
    pointer(x) { pxTarget = x },
    resize() {
      const s = Math.min(window.devicePixelRatio || 1, 1.5) * LEVELS[level]!.scale
      const W = Math.max(2, Math.round(canvas.clientWidth * s))
      const H = Math.max(2, Math.round(canvas.clientHeight * s))
      if (canvas.width === W && canvas.height === H) return
      canvas.width = W
      canvas.height = H
      dirty = true
    },
    frame(now, dt, ms) {
      if (shown && !sky.visible) hills = sky.hills
      if (lost || (shown && !sky.visible)) return false
      const ready = pass.ready()
      if (!ready) { if (ready === false) { lost = true; live(false) } return !lost }
      const alive = !still && !calm()
      const moving = Math.abs(sky.target - day) > 0.0008 || (alive && Math.abs(pxTarget - px) > 0.02)
      day = calm() ? sky.target : day + (sky.target - day) * (1 - Math.exp(-dt / 260))
      if (hills !== sky.hills) { hills += Math.sign(sky.hills - hills) * Math.min(Math.abs(sky.hills - hills), shown ? dt / 1100 : 1); dirty = true }
      if (alive) px += (pxTarget - px) * (1 - Math.exp(-dt / 500))
      if (moving && !sky.busy && ms < 1000) pace.frame(ms)
      if (level !== pace.level) {
        // Giving the canvas a new size waits until the chip has done all it was given (130 ms were seen), so let it catch up first.
        hold ||= now + 120
        if (now < hold) return true
        hold = 0
        level = pace.level
        sky.resize()
      }
      const { every } = LEVELS[level]!
      const ran = Math.abs(day - painted)
      if (!dirty) {
        if (sky.busy) return false
        // Clouds drift slowly: 15 times a second is enough for them, and every second frame for the hour, unless it runs.
        // A still sky waits until there is a difference to be seen.
        if (alive ? now - last < (moving ? every : 60) && (level || ran < 0.008) : now - last < every || ran < (moving ? 0.004 : 0.0004)) return alive || moving
      }
      last = now
      dirty = false
      painted = day
      if (alive) time = DRIFT - Math.abs(DRIFT - ((now / 1000) % (2 * DRIFT)))
      const shape = canvas.width / canvas.height
      if (Math.abs(shape - shaped) > 0.01) { noise ??= createNoise(pass); noise(shaped = shape) }
      pass.set('r', canvas.width, canvas.height)
      pass.set('t', time)
      pass.set('m', px, 0)
      pass.set('hills', hills)
      for (const [name, v] of Object.entries(hourOf(day, px))) pass.set(name, ...v)
      pass.draw()
      if (!shown) { show(true); asked = now }
      if (pace.unsure && alive && !moving && now - asked > 500) { asked = now; ask() }
      return alive || moving || hills !== sky.hills
    },
  }
  sky.resize()
  return sky
}

/** The noise picture: its clouds are painted at once, what comes back puts the ridges in, for a sky `shape` times as wide as it is high. */
function createNoise({ gl, use, set, draw }: Gl): (shape: number) => void {
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, NOISE_W, NOISE_H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v)
  gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer())
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
  use(0)
  draw(NOISE_W, NOISE_H)
  gl.bindFramebuffer(gl.FRAMEBUFFER, null)
  use(1)
  return (shape) => {
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NOISE_W, 4, gl.RGBA, gl.UNSIGNED_BYTE, ridges(shape + 0.1))
    set('w', shape + 0.1)
  }
}
