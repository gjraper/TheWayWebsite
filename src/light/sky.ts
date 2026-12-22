/**
 * The sky — one living dawn behind the whole site (WebGL, ~3 KB, no library).
 *
 * `day` runs 0 → 1: half past five in the dark → nine o'clock on a clear morning. Sections say
 * which part of the morning they are with `data-sky="from,to"`; src/light/index.ts turns the
 * reader's scroll into a `day` and the sky eases towards it. Spec: docs/DESIGN.md §4.
 */
import { createPass, NOISE_GLSL } from './gl'

const FRAGMENT = `precision highp float;
uniform vec2 r;uniform float t,d;uniform vec2 m;uniform float q;
${NOISE_GLSL}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=mat2(.8,.6,-.6,.8)*p*2.03+vec2(17.3,9.1);a*=.5;}return s;}
vec3 k5(vec3 a,vec3 b,vec3 c,vec3 e,vec3 f,float x){x*=4.;
return x<1.?mix(a,b,x):x<2.?mix(b,c,x-1.):x<3.?mix(c,e,x-2.):mix(e,f,x-3.);}
float ridge(float x,float s,float f){return n1(x*f+s)*.55+n1(x*f*2.3+s*3.)*.28+n1(x*f*6.1+s)*.1+n1(x*f*23.+s)*.03*q;}
void main(){
vec2 u=gl_FragCoord.xy/r;float asp=r.x/r.y;
float hz=.17;float y=(u.y-hz)/(1.-hz);
vec3 top=k5(vec3(.016,.045,.105),vec3(.03,.085,.185),vec3(.075,.225,.42),vec3(.2,.47,.7),vec3(.36,.66,.86),d);
vec3 mid=k5(vec3(.035,.085,.165),vec3(.075,.18,.32),vec3(.27,.44,.58),vec3(.5,.71,.83),vec3(.65,.83,.92),d);
vec3 low=k5(vec3(.07,.15,.24),vec3(.42,.27,.28),vec3(.95,.62,.42),vec3(.93,.87,.78),vec3(.88,.94,.95),d);
vec3 hor=k5(vec3(.17,.2,.26),vec3(.95,.43,.2),vec3(1.,.78,.47),vec3(1.,.94,.8),vec3(.97,.98,.96),d);
float yy=clamp(y,0.,1.);
vec3 c=mix(hor,low,smoothstep(0.,.16,yy));c=mix(c,mid,smoothstep(.08,.46,yy));c=mix(c,top,smoothstep(.36,1.,yy));
// the sun: under the hills, then up
vec2 sun=vec2(.66+m.x*.012,hz-.05+smoothstep(.22,1.,d)*.5);
vec2 v=(u-sun)*vec2(asp,1.);float l=length(v);
float up=smoothstep(.14,.5,d);
vec3 warm=mix(vec3(1.,.42,.16),vec3(1.,.9,.68),smoothstep(.3,.75,d));
c+=warm*exp(-l*mix(5.,2.6,up))*(.12+.55*up)*(1.-.45*smoothstep(.7,1.,d));
c=mix(c,vec3(1.,.97,.88),smoothstep(.062,.05,l)*smoothstep(.3,.42,d)*(1.-smoothstep(.66,.86,d)*.85));
// long low clouds, lit from beneath
vec2 cp=vec2(u.x*asp*1.5+t*.008,u.y*6.4-t*.0016);
float f=fbm(cp+fbm(cp*.8+t*.005)*vec2(1.6,.7));
float cl=smoothstep(.5,.92,f)*smoothstep(.03,.24,y)*smoothstep(1.05,.42,y);
float lit=exp(-abs(v.x)*1.1)*(1.-yy);
vec3 cc=k5(vec3(.05,.09,.16),vec3(.5,.24,.2),vec3(1.,.68,.5),vec3(1.,.95,.88),vec3(1.),d);
c=mix(c,mix(mix(c,cc,.55),cc*1.06,lit),cl*mix(.55,.8,d));
// rays
float an=atan(v.y,v.x);float ray=n1(an*9.+t*.03)*n1(an*21.-t*.02);
c+=warm*ray*exp(-l*2.4)*up*(1.-smoothstep(.62,.95,d))*.3;
// stars go out one by one
vec2 sp=gl_FragCoord.xy/r.y*110.;vec2 si=floor(sp);float sh=h2(si);
float st=smoothstep(.975,1.,sh)*smoothstep(.42,.0,length(fract(sp)-.5))*(.55+.45*sin(t*1.3+sh*90.));
c+=st*smoothstep(.3,.8,u.y)*smoothstep(.02+fract(sh*77.)*.2,.0,d-.06)*.8;
// hill country: three ridges, haze between them
for(int i=0;i<3;i++){float fi=float(i);
float x=u.x*asp+m.x*.01*(fi+1.);
float hh=hz+.035-fi*.062+ridge(x+fi*7.3,fi*13.1+2.,1.1+fi*.7)*(.105-fi*.012)-.035;
float a=smoothstep(hh+1.6/r.y,hh-1.6/r.y,u.y);
vec3 far=mix(hor,low,.35);
vec3 near=k5(vec3(.012,.03,.065),vec3(.035,.06,.11),vec3(.09,.17,.23),vec3(.46,.61,.62),vec3(.62,.76,.74),d);
vec3 rc=mix(far*mix(.42,.86,d),near,.36+fi*.32);
rc=mix(rc,hor,smoothstep(.0,.16,hh-u.y)*.2*(1.-fi*.3)*smoothstep(.12,.6,d));
rc+=warm*exp(-abs(v.x)*2.2)*smoothstep(.03,.0,hh-u.y)*up*.22*(1.-fi*.25);
c=mix(c,rc,a);}
c+=(h2(gl_FragCoord.xy+fract(t))-.5)/170.;
gl_FragColor=vec4(c,1.);}`

export interface Sky {
  /** Where in the morning we are heading (0–1). */
  target: number
  /** Jump there at once (new page, reduced motion). */
  jump(day: number): void
  /** The canvas is on screen: only then does it draw. */
  visible: boolean
  pointer(x: number): void
  /** Draw if needed. `now` in ms. */
  frame(now: number, dt: number): void
  resize(): void
  readonly day: number
}

/** `live` hears when the sky is lost (the CSS sky takes over) and when it is back. */
export function createSky(canvas: HTMLCanvasElement, calm: () => boolean, live: (on: boolean) => void): Sky | null {
  const pass = createPass(canvas, FRAGMENT, { alpha: false }, (on) => {
    lost = !on
    if (on) { pass!.set('r', canvas.width, canvas.height); dirty = true }
    live(on)
  })
  if (!pass) return null
  let day = 0
  let px = 0
  let pxTarget = 0
  let scale = 0.7
  let last = 0
  let dirty = true
  let slow = 0
  let lost = false
  /** How this display ticks when nothing much happens (30 Hz in low-power modes, 60, 120 …). */
  const beats: number[] = []
  let tooLong = 21

  const sky: Sky = {
    target: 0,
    visible: true,
    get day() { return day },
    jump(v) { day = sky.target = v; dirty = true },
    pointer(x) { pxTarget = x },
    resize() {
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      const s = Math.min(window.devicePixelRatio || 1, 1.5) * scale
      const W = Math.max(2, Math.round(w * s))
      const H = Math.max(2, Math.round(h * s))
      if (canvas.width === W && canvas.height === H) return
      canvas.width = W
      canvas.height = H
      pass.set('r', W, H)
      dirty = true
    },
    frame(now, dt) {
      if (!sky.visible || lost) return
      const moving = Math.abs(sky.target - day) > 0.0008
      day = calm() ? sky.target : day + (sky.target - day) * (1 - Math.exp(-dt / 260))
      px += (pxTarget - px) * (1 - Math.exp(-dt / 500))
      // Clouds drift slowly: half the frames are enough when nobody is scrolling.
      if (!dirty && !moving && (calm() || now - last < 30)) return
      if (!moving && beats.length < 64 && beats.push(dt) === 64) tooLong = Math.max(21, beats.slice(24).sort((a, b) => a - b)[20]! * 1.4)
      if (moving && dt < 100) {
        // Can't hold the frame rate here? Paint fewer pixels: a sky forgives it.
        slow = slow * 0.94 + (dt > tooLong ? 0.06 : 0)
        if (slow > 0.55 && scale > 0.32) { scale *= 0.75; slow = 0; sky.resize() }
      }
      last = now
      dirty = false
      pass.set('t', calm() ? 40 : (now / 1000) % 4000)
      pass.set('d', day)
      pass.set('m', px, 0)
      pass.set('q', 1)
      pass.draw()
    },
  }
  sky.resize()
  return sky
}
