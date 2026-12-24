/**
 * The land under the sky: North Austin, looking south at first light. Long low hills, downtown on the
 * horizon, and before it a sea of tree tops with flat roofs and small houses in it. Spec: docs/DESIGN.md §4.
 *
 * It never moves; only the hour does. So it is painted once, finely, into two pictures that hold no colours
 * but facts: how much light a place catches, what it is made of, how much air lies before it, whether there
 * is a lamp and when that goes out. When the hour has moved, those become colours: three look-ups a pixel.
 * It is painted a row at a time, one a frame, from the horizon to the viewer, so that nothing has to wait for it.
 */
import { createGl } from './gl'
import { FAR, hourOf } from './sky'

/**
 * With the tower of the university and the houses of West Campus beside downtown? `false` is the backdrop without them
 * ("version B"), complete: nothing else has to be changed. docs/decisions/0010-north-austin-backdrop.md
 */
const WITH_CAMPUS = true

/** The rows of trees, from the viewer to the horizon: how far below it a row stands, how big its crowns are, how much air lies before it. */
const ROWS = Array.from({ length: 10 }, (_, i) => ({ z: 0.27 * 0.735 ** i, air: 0.02 + 0.8 * (i / 9) ** 1.35 }))

/** Downtown from the north, after a photograph. A building is: row (0 = behind, 1 = in front, 2 = low), left edge, width, height, tone (0 dark … 9 bright glass), and 1 if floodlights stand before it at night. */
const CITY = '0 0 34 130 7,0 34 14 124 4,0 50 36 72 3,0 125 46 46 8,0 133 28 50 8,0 183 35 108 6,0 234 41 82 2,0 297 46 113 6,0 331 12 117 5,0 353 19 96 4,0 363 20 110 6,0 369 8 118 6,0 398 27 139 8,0 406 11 142 8,1 424 27 71 8,0 440 47 107 4,0 458 18 116 3,1 495 23 66 2,1 518 12 48 5,0 531 18 94 6,0 534 14 98 7,0 553 2 119 7,1 548 32 92 9,1 580 8 84 7,0 588 11 58 6,1 601 16 53 3,0 617 20 67 2,1 622 15 71 4,0 639 12 91 4,0 660 18 90 5,1 642 18 64 9,1 645 12 78 9,1 648 6 88 9,0 678 19 111 9,0 697 4 104 8,1 701 8 66 3,1 725 59 72 8,1 728 5 75 8,1 776 6 75 8,1 783 29 35 5,0 820 16 58 7,1 836 43 44 2,1 870 71 38 5,2 1 48 22 6,2 61 60 14 5,2 183 36 28 5,2 232 44 32 9,2 282 21 36 9,2 308 36 34 7,2 346 25 26 1,2 391 74 20 5,2 516 40 26 8,2 561 24 24 6,2 591 60 20 7,2 656 48 24 8,2 721 66 12 8,2 809 40 14 6,2 861 80 20 3'
const SPAN = 941
const TALL = 142
const COLS = 2048
/**
 * What stands to the right of downtown for someone who looks from here: the tower of the university and the houses of West Campus,
 * as high beside downtown as they are in truth, about half. The tower is its eight steps: hall, foot, shaft, deck, clocks, the foot of the belfry, the belfry, its cap.
 * At night it is lit as after a football game that was won: the shaft white, the top orange. A detail for those who know the town.
 */
const CAMPUS = '0 939 29 19 6,0 946 14 22 6,0 947 12 53 6 1,0 946.7 12.6 55 6 1,0 947.8 10.4 58.5 6 1,0 949.5 7 60.5 6 1,0 949.8 6.4 66 6 1,0 950.2 5.6 67.5 6 1,0 978 21 41 5,0 1000 24 54 7,1 990 25 33 3,0 1028 21 45 4,1 1019 25 29 8,0 1053 26 38 6,1 1069 26 27 5,2 952 40 12 4,2 972 50 15 6,2 1030 48 11 7,2 1080 28 9 4'
const CAMPUS_SPAN = 1108
/** The tower's shaft begins above the hall's roof and ends where the deck, the first of its top, juts out. */
const SHAFT = [22 / TALL, 53.5 / TALL]

/** Their outline as a picture, a line for each row of buildings: how high it is there, its tone, which building, and 255, or 128 if it is floodlit. Pure. */
export function outline(campus: boolean): Uint8Array {
  const out = new Uint8Array(COLS * 4 * 4), span = campus ? CAMPUS_SPAN : SPAN
  const draw = (list: string, from: number) => list.split(',').forEach((building, id) => {
    const [row = 0, x = 0, w = 0, h = 0, tone = 0, light = 0] = building.split(' ').map(Number)
    for (let i = Math.round((x / span) * COLS); i < Math.min(COLS, ((x + w) / span) * COLS); i++) {
      const at = (row * COLS + i) * 4
      if (out[at]! < (h / TALL) * 255) out.set([(h / TALL) * 255, tone * 28, ((id + from) * 37) % 256, light ? 128 : 255], at)
    }
  })
  draw(CITY, 0)
  if (campus) draw(CAMPUS, 90)
  return out
}

/**
 * Chance, as a picture of 256 × 256 × 4 bytes. (Every driver has its own idea of the sine of a big number, so noise
 * worked out in the shader, as the sky's is, would plant other trees and build other houses on every machine.) Pure.
 */
export function chance(): Uint8Array {
  const out = new Uint8Array(256 * 256 * 4)
  for (let i = 0, seed = 78753; i < out.length; i++) out[i] = (seed = (seed * 16807) % 2147483647) >> 8
  return out
}

/** Each place is told twice. `k` 0: light, matter (0 leaves … 1 a pale wall), air (0 near … 1 far). `k` 1: a lamp, when it goes out (or, above .5, which floodlight it is: .7 white, .9 orange), the edge that catches the sun. */
const FACTS = `precision highp float;
uniform highp sampler2D z;uniform vec2 r;uniform float k;
vec2 p;float e,left;vec4 A,B;
vec4 N(vec2 v){return texture2D(z,(v+.5)/256.);}
float cut(float d){return clamp(.5-d/e*.5,0.,1.);}
float box(float a,float b,float w,float x){return clamp((x-a)/w,0.,1.)*clamp((b-x)/w,0.,1.);}
void lay(float a,vec3 v,vec3 w){float b=a*left;A+=b*vec4(v,1);B+=b*vec4(w,1);left-=b;}
void here(){p=gl_FragCoord.xy/r.y;e=.6/r.y;left=1.;A=B=vec4(0);}`

/**
 * One row: trees, houses and offices among them, more trees behind. Each row has 16 lines of `chance` to itself:
 * six for the clumps of its trees and one for the trees, twice, and two for the houses.
 */
const ROW = `${FACTS}
uniform vec4 o;
float grain(vec2 v){vec2 i=floor(v),f=fract(v);return N(i+f*f*(3.-2.*f)).x;}
void crown(vec2 m,float R,vec2 id,float tone,float air){
vec2 v=(p-m)/R;if(abs(v.x)>1.2||v.y>1.2)return;
float d=9.,l=0.;
for(int i=0;i<6;i++){vec4 c=N(id+vec2(0,i));float s=.4+.2*c.x;vec2 z=(v-vec2((c.y-.5)*1.2,(c.z-.45)*.9))/s;float g=(length(z)-1.)*s;d=min(d,g);l=max(l,(1.-smoothstep(-.3,.08,g))*(.55+.45*z.y));}
if(v.y<0.)d=min(d,abs(v.x)-.8);
vec2 w=v*8.+id*vec2(23,9);float t=.6*grain(w)+.4*grain(mat2(1.6,1.2,-1.2,1.6)*w+3.7);d+=(t-.5)*.2;
lay(cut(d*R),vec3(clamp(l*.75+.22*v.y+.34*(t-.45),0.,1.)*mix(1.,.72,smoothstep(.02,.045,R)),.13*tone*tone,air),vec3(0,0,smoothstep(-.28,0.,d)*smoothstep(-.1,.7,v.y)));}
void trees(float y,float s,float air){
float R=o.y,q=R*1.35,h=o.x*.37+s*.0625,C=floor(p.x/q+h);
for(int i=-1;i<2;i++){float j=C+float(i);vec4 a=N(vec2(j,o.x*16.+s+6.));
crown(vec2((j+.5+(a.x-.5)*.6-h)*q,y+(a.y-.6)*R*.55),R*(.7+.35*a.z),vec2(j,o.x*16.+s),a.w,air);}}
void house(float x,float w,float top,vec4 b,vec2 id,bool gable){
if(abs(x)>w+e||p.y>top+o.y)return;
float R=o.y,t=x/w,v=N(id+vec2(floor((t+1.)*1.5+b.y*.7)*31.,0)).x,d=top-p.y+(gable?R*.55*(1.-abs(t)):(v-.5)*R*.7),
roof=gable?1.-cut(p.y-top):cut(d-R*.15);
vec2 g=vec2(x/(R*.3),d/(R*.36)),f=fract(g);vec4 c=N(floor(g)+id*7.);
float pane=(gable||b.z<.62?box(.2,.75,.1,f.x):1.)*box(.3,.8,.1,f.y)*(1.-roof)*smoothstep(1.2*e,2.5*e,R*.36),lit=smoothstep(o.z,o.z+R*.75,p.y);
lay(cut(-d)*cut(abs(x)-w),vec3(mix(.3+.5*v-.3*pane,gable?.05+.2*v:1.,roof)*(.3+.7*lit),(.86+.14*v-.3*pane)*lit,o.w),
vec3(pane*step(.8,c.x)*(.5+.5*v)*smoothstep(1.,5.,o.x),.14+.3*c.y,(1.-smoothstep(0.,R*.16,d))*.8));}
void main(){here();
float R=o.y,W=R*(o.x<4.?9.:7.),h=o.x*3.7,b=floor(p.x/W+h);
trees(o.z,0.,o.w);
for(int i=-1;i<2;i++){float j=b+float(i);vec2 id=vec2(j,o.x*16.+7.);vec4 a=N(id),c=N(id+vec2(0,8));bool g=a.x<(o.x<4.?.9:.25);
if(a.y<(o.x<1.?0.:o.x<4.?.42:.66))house(p.x-(j+.5+(a.z-.5)*.5-h)*W,R*(g?.8+.5*a.w:1.6+1.6*a.w),o.z+R*(g?.75+.25*c.x:1.3+1.4*c.x),c,id,g);}
trees(o.z+R*.4,8.,o.w+.02);
if(p.y<o.z+R*.3)lay(1.,vec3(0,0,o.w),vec3(0));
gl_FragColor=k<.5?A:B;}`

/** Downtown, by its outline `n`, and behind it the hills in the west with three masts. `c`: its left edge, width, foot and height. */
const TOWN = `${FACTS}
uniform sampler2D n;uniform vec4 c;
void main(){here();
float x=(p.x-c.x)/c.y,t=p.x*r.y/r.x;
if(x>0.&&x<1.)for(int i=2;i>=0;i--){vec4 q=texture2D(n,vec2(x,(float(i)+.5)/4.));float d=c.z+q.r*c.w-p.y;
if(q.a>0.){vec2 g=vec2(p.x/.0023,d/.0029),f=fract(g);g=floor(g);float id=floor(q.b*255.+.5),pane=box(.1,.9,.25,f.x)*box(.1,.9,.3,f.y)*step(.002,d),y=(p.y-c.z)/c.w;vec4 a=N(g+vec2(id*7.,id*13.));
lay(cut(-d),vec3(.5+.5*q.g-.22*pane+.12*N(vec2(id,3)).x,.35+.6*q.g,.7-.1*float(i)),vec3(q.a<.9&&y>${SHAFT[0]}?vec2(1.-.3*pane,y>${SHAFT[1]}?.9:.7):vec2(pane*step(N(vec2(g.y,id)).y>.86?.35:.72,a.x)*(.35+.65*a.y),.1+.34*a.z),1.-smoothstep(0.,.0035,d)));}}
for(int i=0;i<3;i++)if(p.y<${FAR}+.03-.006*float(i))lay(cut(abs(p.x-(.13+.29*float(i))*r.x/r.y))*.55,vec3(.2,.1,.7),vec3(0));
float h=${FAR}-.003+.022*t*t*min(1.,r.x/r.y)+.005*sin(p.x*3.1+.4)*t+.0011*sin(p.x*19.)+.0009*N(vec2(floor(p.x*160.),4)).x-p.y;
lay(cut(-h),vec3(.4,0,.86),vec3(0,0,1.-smoothstep(0.,.004,h)));
gl_FragColor=k<.5?A:B;}`

/** Facts into colours, for the hour `d`. */
const TINT = `precision highp float;
uniform sampler2D n,b,z;uniform vec3 r;uniform float d;uniform vec3 far,dark,leaf,wall,lamp,white,top,rim;uniform vec4 sun;
void main(){
vec2 u=gl_FragCoord.xy/r.xz;vec4 A=texture2D(n,u);float a=max(A.a,.004);vec3 v=A.rgb/a,w=texture2D(b,u).rgb/a;
vec3 c=mix(mix(mix(dark,leaf,v.x),wall*(.45+.55*v.x),v.y),far,v.z);
c+=w.x*(w.y<.5?lamp*(1.-smoothstep(w.y-.06,w.y,d)):w.y<.8?white:top)+rim*(exp(-abs(u.x-sun.x)*r.x/r.y*2.2)*w.z*(1.-.4*v.z));
gl_FragColor=vec4(c+(texture2D(z,gl_FragCoord.xy/256.).x-.5)/170.,1.)*A.a;}`

const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i]! - v) * t)
/** A colour through the morning, from its value at d = 0, ¼, ½, ¾ and 1. */
const through = (d: number, ...c: number[][]) => { const i = Math.min(3, Math.floor(d * 4)); return mix(c[i]!, c[i + 1]!, d * 4 - i) }

/** The colours of the land at this hour, by the name the shader knows them by. The sun and the air are the sky's. Pure. */
export function landOf(d: number): Record<string, number[]> {
  const { far, rim, sun } = hourOf(d)
  const night = 1 - Math.min(1, Math.max(0, (d - .2) / .2))
  // The sections with dark words begin at d = .7. By then the mist must have made the trees pale: it is a little ahead of the sun.
  const e = d + 0.05 * Math.max(0, Math.min((d - 0.5) / 0.2, (1 - d) / 0.3))
  return {
    sun: sun!, far: far!, rim: rim!,
    dark: through(e, [.004, .010, .022], [.010, .018, .034], [.022, .052, .060], [.420, .550, .460], [.500, .640, .520]),
    leaf: through(e, [.016, .034, .062], [.040, .056, .080], [.110, .180, .150], [.600, .730, .500], [.700, .820, .560]),
    wall: through(e, [.026, .044, .080], [.110, .098, .120], [.420, .340, .300], [.930, .880, .790], [.990, .980, .950]),
    lamp: [.8, .6, .33],
    // The floodlights go out as the day comes: gone at .4. The orange is the university's (#BF5700).
    white: [.38, .36, .31].map(v => v * night), top: [.62, .27, .0].map(v => v * night),
  }
}

export interface Land {
  /** `scale`: pixels of land for one of the page. */
  resize(scale: number): void
  /** Draw if needed; while a page turns (`busy`) nothing new is built, only what is there takes on the hour. True while there is more to come. */
  frame(now: number, day: number, busy: boolean): boolean
}

/** `whole` = how high the window is, in px of the page: the canvas is only its foot. `live` hears when there is a land to be seen, and when it has to be painted anew. */
export function createLand(canvas: HTMLCanvasElement, whole: () => number, live: (on: boolean) => void): Land | null {
  type Facts = { at: WebGLTexture[]; w: number; h: number }
  /** What is shown, and what is being painted (its next row; −1 = the town). */
  let facts: Facts | null = null
  let next: Facts & { row: number } | null = null
  let painted = -1
  let last = 0
  const pass = createGl(canvas, [TOWN, ROW, TINT], { alpha: true }, () => { facts = next = dice = null; painted = -1; live(false) })
  if (!pass) return null
  const { gl } = pass

  /** A picture on unit `unit`. `filter`: hard texels, or soft ones that go round and round. */
  function picture(unit: number, w: number, h: number, data: Uint8Array | null = null, filter: number = gl.NEAREST) {
    const t = gl.createTexture()!, wrap = filter === gl.LINEAR ? gl.REPEAT : gl.CLAMP_TO_EDGE
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, t)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v)
    return t
  }
  /** Units: 0 and 1 the facts that are being shown, 2 chance, 3 whatever is being made. */
  let dice: WebGLTexture | null = null
  const drop = (f: Facts | null) => f?.at.forEach(t => gl.deleteTexture(t))
  /** The window's height in pixels of the land. (Asked for only when the size may be another: while one scrolls, the question alone would cost as much as the painting.) */
  let tall = 0

  /** The next row into both pictures. */
  function paint(f: Facts & { row: number }) {
    const town = f.row === ROWS.length, H = tall, wide = f.w / H, frame = gl.createFramebuffer()
    const { z, air } = ROWS[f.row] ?? { z: 0.03, air: 0 }
    // Only as much as it can cover: down to where the next row begins, up to its highest roof.
    const from = Math.max(0, Math.floor((FAR - z / 0.735) * H)), to = town ? f.h : Math.ceil((FAR - z * 0.28) * H)
    let plan: WebGLTexture | null = null
    dice ??= picture(2, 256, 256, chance(), gl.LINEAR)
    pass!.use(town ? 0 : 1)
    pass!.unit('z', 2)
    pass!.set('r', f.w, H)
    if (town) {
      plan = picture(3, COLS, 4, outline(WITH_CAMPUS))
      pass!.unit('n', 3)
      // Downtown stands where the sun comes up: on a wide screen more of it to the right, as for someone who looks south from here; on a phone as far left as it must to be there as a whole.
      const more = WITH_CAMPUS ? CAMPUS_SPAN / SPAN : 1, w = Math.min(0.56, wide * 0.88 / more)
      pass!.set('c', Math.min(wide * 0.985 - w * more, Math.max(wide * 0.8 - w / 2, wide * 0.1 / more)), w * more, FAR - 0.008, (w / SPAN) * TALL)
    } else pass!.set('o', f.row, z * 0.2, FAR - z, air)
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame)
    f.at.forEach((t, k) => {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0)
      if (town) gl.clear(gl.COLOR_BUFFER_BIT)
      gl.enable(gl.BLEND)
      gl.enable(gl.SCISSOR_TEST)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      gl.scissor(0, from, f.w, to - from)
      pass!.set('k', k)
      pass!.draw(f.w, f.h)
      gl.disable(gl.SCISSOR_TEST)
      gl.disable(gl.BLEND)
    })
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    gl.deleteFramebuffer(frame)
    if (plan) gl.deleteTexture(plan)
    f.row--
  }

  const land: Land = {
    resize(scale) {
      const w = Math.max(2, Math.round(canvas.clientWidth * scale)), high = canvas.clientHeight, h = Math.max(2, Math.round(high * scale))
      tall = h * whole() / high
      if (canvas.width === w && canvas.height === h) return
      canvas.width = w
      canvas.height = h
      painted = -1
      drop(next)
      next = null
    },
    frame(now, day, busy) {
      const ready = pass.ready()
      if (!ready) return ready === null
      const { width: w, height: h } = canvas
      if (!next && !busy && (facts?.w !== w || facts.h !== h)) next = { at: [picture(3, w, h), picture(3, w, h)], w, h, row: ROWS.length }
      if (next && !busy) {
        paint(next)
        if (next.row < 0) { drop(facts); if (!facts) live(true); facts = next; next = null; painted = -1 }
      }
      const ran = Math.abs(day - painted)
      if (facts && (painted < 0 || (ran > 0.0004 && now - last > 30))) {
        last = now
        painted = day
        pass.use(2)
        facts.at.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t) })
        pass.unit('b', 1)
        pass.unit('z', 2)
        pass.set('r', w, tall, h)
        pass.set('d', day)
        for (const [name, v] of Object.entries(landOf(day))) pass.set(name, ...v)
        pass.draw()
      }
      return (!!next && !busy) || ran > 0.0004
    },
  }
  return land
}
