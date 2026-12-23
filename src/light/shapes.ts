/**
 * The shapes the line can write on its way down the page: a cross and a few notes. Each is ONE
 * stroke of the pen, so the line runs into it, writes it and runs on; nothing is laid on top.
 *
 * A stroke is a list of [x, y, half-width], all in heights of the shape, from its middle. The
 * width is the pressure of the brush: a hairline where the pen only travels, a full stroke where it
 * writes, pressed right down for the head of a note. Pure; unit-tested. Spec: DESIGN.md §4.
 */
export type ShapeName = 'cross' | 'quarter' | 'eighth' | 'pair' | 'duet' | 'half' | 'clef'
export type Stroke = (readonly [x: number, y: number, w: number])[]
interface Shape {
  /** How the line comes in from the right; `left` = the same from the left (left out: this shape wants a line from the right). */
  in: Stroke
  left?: Stroke
  body: Stroke
  /** A second pen. It is set down where the body begins and writes this while the line writes the body: the two come down the page together. */
  second?: Stroke
  /** How it leaves towards the right; towards the left it leaves mirrored. */
  out: Stroke
}

/** The pen only travels. */
const AIR = 0.007
/** A stem. */
const STEM = 0.024

/** Mirrored about the upright line at x. */
const mirror = (s: Stroke, x: number): Stroke => s.map(([px, y, w]) => [2 * x - px, y, w])

/** The head of a note: the brush pressed down in a leaning oval round (x, y), towards the right (1) or the left (−1). */
const head = (x: number, y: number, dir: 1 | -1): Stroke =>
  [-1, -0.88, -0.6, -0.2, 0.2, 0.6, 0.88, 1].map(t => [x + dir * t * 0.126, y - dir * t * 0.049, Math.max(STEM * 0.7, 0.088 * Math.sqrt(1 - t * t))])

/** Down on to the top of a stem at x. */
const above = (x: number, y: number): Stroke => [[x + 0.24, y - 0.1, AIR], [x + 0.1, y - 0.075, AIR], [x + 0.02, y - 0.03, AIR]]
/** Out from under a head at (x, y). */
const under = (x: number, y: number): Stroke => [[x, y, AIR], [x + 0.06, y + 0.1, AIR], [x + 0.21, y + 0.15, AIR]]

export const SHAPES: Record<ShapeName, Shape> = {
  // Down the upright to the crossing, out along both arms, back, and down to the foot.
  cross: {
    in: above(0, -0.5),
    left: mirror(above(0, -0.5), 0),
    body: [
      [0.002, -0.504, AIR], [0, -0.5, 0.036], [0, -0.46, 0.041], [0, -0.35, 0.039], [0, -0.23, 0.038], [-0.02, -0.19, 0.03],
      [-0.16, -0.186, 0.03], [-0.29, -0.18, 0.034], [-0.312, -0.179, 0.034], [-0.29, -0.182, 0.034], [-0.16, -0.188, 0.034], [0, -0.194, 0.034],
      [0.16, -0.2, 0.034], [0.3, -0.206, 0.033], [0.322, -0.207, 0.033], [0.3, -0.204, 0.03], [0.16, -0.194, 0.03], [0.02, -0.18, 0.03],
      [0, -0.14, 0.038], [0, 0.1, 0.039], [0, 0.38, 0.043], [0, 0.46, 0.042], [0, 0.5, 0.038], [0.002, 0.504, AIR],
    ],
    out: [[0.002, 0.515, AIR], [0.1, 0.56, AIR], [0.24, 0.6, AIR]],
  },
  // Down the stem and into the head.
  quarter: {
    in: above(0.09, -0.5),
    left: mirror(above(0.09, -0.5), 0.09),
    body: [[0.09, -0.5, STEM], [0.088, -0.2, STEM * 0.9], [0.086, 0.1, STEM], [0.084, 0.31, STEM], ...head(-0.045, 0.4, -1)],
    out: under(-0.2, 0.5),
  },
  // In along the flag, down the stem, and the head.
  eighth: {
    in: [[0.64, -0.12, AIR], [0.6, 0.08, AIR], [0.46, 0.17, AIR], [0.34, 0.1, AIR]],
    left: [[-0.34, -0.62, AIR], [0.1, -0.7, AIR], [0.46, -0.52, AIR], [0.6, -0.16, AIR], [0.57, 0.08, AIR], [0.44, 0.15, AIR], [0.34, 0.09, AIR]],
    body: [
      [0.315, 0, 0.012], [0.31, -0.08, 0.02], [0.265, -0.19, 0.034], [0.17, -0.3, 0.046], [0.095, -0.41, 0.036], [0.077, -0.5, 0.02],
      [0.073, -0.4, STEM], [0.07, 0, STEM * 0.9], [0.07, 0.3, STEM], ...head(-0.06, 0.4, -1),
    ],
    out: under(-0.215, 0.5),
  },
  // The first head, up, along the beam, down, and the second head. From the right it is led in over the top, like a slur.
  pair: {
    in: [[0.46, -0.66, AIR], [0, -0.7, AIR], [-0.46, -0.5, AIR], [-0.7, -0.05, AIR], [-0.72, 0.35, AIR], [-0.6, 0.5, AIR]],
    left: [[-0.8, 0.5, AIR], [-0.6, 0.5, AIR]],
    body: [
      ...head(-0.36, 0.4, 1), [-0.232, 0.31, STEM], [-0.23, 0, STEM * 0.9], [-0.23, -0.36, STEM], [-0.215, -0.405, 0.046], [0, -0.435, 0.052], [0.255, -0.47, 0.046],
      [0.275, -0.42, STEM], [0.275, 0, STEM * 0.9], [0.275, 0.25, STEM], ...head(0.147, 0.34, -1),
    ],
    out: under(-0.008, 0.44),
  },
  // The same two notes by two pens: the line comes in at the top right and divides, one side each comes
  // down with the reader, and the line goes on from the foot of the right one.
  duet: {
    in: [[0.5, -0.61, AIR], [0.42, -0.535, AIR], [0.335, -0.488, AIR]],
    body: [[0.262, -0.47, 0.044], [0.275, -0.41, STEM], [0.275, 0, STEM * 0.9], [0.275, 0.25, STEM], ...head(0.147, 0.34, -1)],
    second: [[0, -0.435, 0.052], [-0.215, -0.405, 0.046], [-0.23, -0.35, STEM], [-0.23, 0, STEM * 0.9], [-0.23, 0.31, STEM], ...head(-0.36, 0.4, -1)],
    out: [[0.05, 0.392, AIR], [0.14, 0.385, AIR], [0.235, 0.392, AIR], [0.32, 0.45, AIR], [0.4, 0.56, AIR]],
  },
  // Down the stem and once round an open head.
  half: {
    in: above(0.1, -0.5),
    left: mirror(above(0.1, -0.5), 0.1),
    body: [
      [0.1, -0.5, STEM], [0.1, 0, STEM * 0.9], [0.1, 0.33, STEM],
      [0.03, 0.455, 0.03], [-0.1, 0.485, 0.034], [-0.165, 0.42, 0.022], [-0.1, 0.32, 0.032], [0.02, 0.285, 0.036], [0.105, 0.33, 0.02],
    ],
    out: [[0.17, 0.46, AIR], [0.28, 0.58, AIR]],
  },
  // In along the line of G, round the curl, up over the top, straight down and into the last dot.
  clef: {
    in: [[0.6, 0.12, AIR], [0.4, 0.17, AIR], [0.2, 0.175, AIR]],
    body: [
      [0, 0.2, 0.012], [-0.05, 0.15, 0.018], [0.01, 0.085, 0.024], [0.1, 0.13, 0.032], [0.09, 0.25, 0.034],
      [-0.02, 0.3, 0.03], [-0.15, 0.24, 0.036], [-0.18, 0.1, 0.04], [-0.1, -0.04, 0.034], [0.03, -0.17, 0.026], [0.1, -0.31, 0.03],
      [0.09, -0.44, 0.026], [0.045, -0.5, 0.014], [-0.005, -0.4, 0.024], [0, -0.24, 0.03], [0.035, 0, 0.024], [0.07, 0.28, 0.02],
      [0.072, 0.42, 0.022], [0.01, 0.5, 0.02], [-0.07, 0.48, 0.036], [-0.085, 0.425, 0.042], [-0.13, 0.45, 0.016],
    ],
    out: [[-0.15, 0.54, AIR], [-0.08, 0.64, AIR], [0.06, 0.68, AIR]],
  },
}

/**
 * The whole stroke of a shape for a line that comes from the left or the right and goes on to either.
 * With a `second` pen: it writes that while the line is between points `from` and `to`.
 */
export function strokeOf(name: ShapeName, fromLeft: boolean, toLeft: boolean): { line: Stroke; second?: Stroke; from: number; to: number } {
  const s = SHAPES[name]
  const lead = (fromLeft && s.left) || s.in
  return { line: [...lead, ...s.body, ...(toLeft ? mirror(s.out, s.out[0]![0]) : s.out)], second: s.second, from: lead.length, to: lead.length + s.body.length - 1 }
}
