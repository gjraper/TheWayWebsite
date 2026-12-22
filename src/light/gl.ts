/** Tiny WebGL helper: one full-screen triangle and a fragment shader. No library. */
export interface Pass {
  gl: WebGLRenderingContext
  /** Set a uniform by name (1–4 floats). */
  set(name: string, ...v: number[]): void
  draw(): void
}

/** `live(false)` = the context was lost (GPU reset, memory reclaimed); `live(true)` = rebuilt, draw again. */
export function createPass(canvas: HTMLCanvasElement, fragment: string, opts: WebGLContextAttributes, live: (on: boolean) => void): Pass | null {
  const gl = canvas.getContext('webgl', { antialias: false, depth: false, stencil: false, powerPreference: 'low-power', ...opts })
  if (!gl) return null
  let program: WebGLProgram
  function build(gl: WebGLRenderingContext): boolean {
    program = gl.createProgram()!
    const shaders = ([
      [gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const).map(([type, src]) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      gl.attachShader(program, s)
      return s
    })
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      if (import.meta.env.DEV) console.error(shaders.map(s => gl.getShaderInfoLog(s)).join('\n'))
      return false
    }
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    const position = gl.getAttribLocation(program, 'p')
    gl.enableVertexAttribArray(position)
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
    return true
  }
  if (!build(gl)) return null
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); live(false) })
  canvas.addEventListener('webglcontextrestored', () => { locations.clear(); if (build(gl)) live(true) })
  const locations = new Map<string, WebGLUniformLocation | null>()
  return {
    gl,
    set(name, ...v) {
      if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name))
      const l = locations.get(name)!
      if (!l) return
      if (v.length === 1) gl.uniform1f(l, v[0]!)
      else if (v.length === 2) gl.uniform2f(l, v[0]!, v[1]!)
      else if (v.length === 3) gl.uniform3f(l, v[0]!, v[1]!, v[2]!)
      else gl.uniform4f(l, v[0]!, v[1]!, v[2]!, v[3]!)
    },
    draw() {
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
  }
}

export const NOISE_GLSL = `
float h1(float n){return fract(sin(n)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
`
