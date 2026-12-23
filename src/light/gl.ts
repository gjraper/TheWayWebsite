/**
 * Tiny WebGL helper: full-screen fragment shaders, no library. They are compiled while the page goes
 * on: asking for the result at once would hold everything up until the driver is done.
 */
export interface Gl {
  gl: WebGLRenderingContext
  /** Compiled? null = not yet, false = never will be. `wait` = hold everything up for it. */
  ready(wait?: boolean): boolean | null
  /** Take up shader `i`: `set` and `draw` are about this one. */
  use(i: number): void
  /** Set a uniform by name (1–4 floats). */
  set(name: string, ...v: number[]): void
  /** Fill the canvas, or whatever else is being painted on, of this size. */
  draw(w?: number, h?: number): void
}

/** `live(false)` = the context was lost (GPU reset, memory reclaimed); `live(true)` = there is a new one, everything in it has to be made again. */
export function createGl(canvas: HTMLCanvasElement, fragments: string[], opts: WebGLContextAttributes, live: (on: boolean) => void): Gl | null {
  const gl = canvas.getContext('webgl', { antialias: false, depth: false, stencil: false, powerPreference: 'low-power', ...opts })
  if (!gl) return null
  let programs: WebGLProgram[] = []
  let used = 0
  let done: boolean | null = null
  let parallel: KHR_parallel_shader_compile | null = null
  const places = new Map<string, WebGLUniformLocation | null>()

  function build(gl: WebGLRenderingContext) {
    done = null
    places.clear()
    parallel = gl.getExtension('KHR_parallel_shader_compile')
    gl.getExtension('EXT_shader_texture_lod')
    programs = fragments.map((fragment) => {
      const program = gl.createProgram()!
      for (const [type, src] of [[gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'], [gl.FRAGMENT_SHADER, fragment]] as const) {
        const s = gl.createShader(type)!
        gl.shaderSource(s, src)
        gl.compileShader(s)
        gl.attachShader(program, s)
      }
      gl.bindAttribLocation(program, 0, 'p')
      gl.linkProgram(program)
      return program
    })
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
  }
  build(gl)
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); done = false; live(false) })
  canvas.addEventListener('webglcontextrestored', () => { build(gl); live(true) })
  return {
    gl,
    ready(wait) {
      if (done !== null) return done
      if (!wait && parallel && !programs.every(p => gl.getProgramParameter(p, parallel!.COMPLETION_STATUS_KHR))) return null
      done = programs.every(p => gl.getProgramParameter(p, gl.LINK_STATUS))
      if (import.meta.env.DEV && !done) console.error(programs.flatMap(p => [gl.getProgramInfoLog(p), ...gl.getAttachedShaders(p)!.map(s => gl.getShaderInfoLog(s))]).join('\n'))
      return done
    },
    use(i) { used = i; gl.useProgram(programs[i]!) },
    set(name, ...v) {
      const key = used + name
      if (!places.has(key)) places.set(key, gl.getUniformLocation(programs[used]!, name))
      const l = places.get(key)!
      if (v.length === 1) gl.uniform1f(l, v[0]!)
      else if (v.length === 2) gl.uniform2f(l, v[0]!, v[1]!)
      else if (v.length === 3) gl.uniform3f(l, v[0]!, v[1]!, v[2]!)
      else gl.uniform4f(l, v[0]!, v[1]!, v[2]!, v[3]!)
    },
    draw(w = canvas.width, h = canvas.height) {
      gl.viewport(0, 0, w, h)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
  }
}
