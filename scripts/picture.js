// The hourglass picture, drawn as if with a pen whose tip is still finishing the outline.
// Shapes are signed distance functions in a unit box (y pointing down): negative inside,
// positive outside. The picture can be placed at any size, so icons and Launch Screens
// share one drawing. Uses only Node's built-in modules.

import { deflateSync, crc32 } from 'node:zlib';

export const BACKGROUND = [0x1c, 0x23, 0x2e];
export const INK = [0xc8, 0xd0, 0xdb];

// The hourglass: two triangles meeting at the neck.
const LEFT = 0;
const RIGHT = 0.8;
const MIDDLE = (LEFT + RIGHT) / 2;
const NECK = [MIDDLE, 0.5];
const TOP = [[LEFT, 0], [RIGHT, 0], NECK];
const BOTTOM = [NECK, [RIGHT, 1], [LEFT, 1]];

const OUTLINE = 0.095; // stroke width
const STREAM = OUTLINE / 3;
const SAND_GAP = 0.03; // between the sand and the inside of the outline
const TOP_SAND_LEVEL = 0.2; // the top triangle is filled below this
const PILE_PEAK = 0.76; // the bottom pile's top in the middle
const PILE_EDGE = 0.9; // and at the sides

// The pen is drawing the base, from left to right. It has got this far along it; the rest
// of the base is still missing.
const DRAWN = 0.58;
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const PEN_POINT = lerp(BOTTOM[2], BOTTOM[1], DRAWN);

const STROKES = [
  [TOP[0], TOP[1]],
  [TOP[1], NECK],
  [NECK, TOP[0]],
  [NECK, BOTTOM[1]],
  [BOTTOM[2], PEN_POINT],
  [BOTTOM[2], NECK],
];

// The pen comes in from the lower right: a chisel tip, a collar, then a bit of the barrel.
const PEN_ANGLE = (55 * Math.PI) / 180; // below horizontal, pointing away from the tip
const PEN_WIDTH = 0.13;
const TIP_LENGTH = 0.11;
const COLLAR = 0.025;
const BARREL_LENGTH = 0.22;

function penShape() {
  const along = [Math.cos(PEN_ANGLE), Math.sin(PEN_ANGLE)];
  const across = [-along[1], along[0]];
  const at = (a, c) => [
    PEN_POINT[0] + along[0] * a + across[0] * c,
    PEN_POINT[1] + along[1] * a + across[1] * c,
  ];
  const half = PEN_WIDTH / 2;
  const nib = OUTLINE / 2; // the chisel's flat end, about as wide as the line it draws
  return {
    tip: [at(0, -nib), at(0, nib), at(TIP_LENGTH, half), at(TIP_LENGTH, -half)],
    barrel: [
      at(TIP_LENGTH + COLLAR, -half),
      at(TIP_LENGTH + COLLAR, half),
      at(TIP_LENGTH + COLLAR + BARREL_LENGTH, half),
      at(TIP_LENGTH + COLLAR + BARREL_LENGTH, -half),
    ],
  };
}
const PEN = penShape();

function distToSegment([px, py], [[ax, ay], [bx, by]]) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function insidePolygon([px, py], points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function polygon(p, points) {
  let d = Infinity;
  for (let i = 0; i < points.length; i++) {
    d = Math.min(d, distToSegment(p, [points[i], points[(i + 1) % points.length]]));
  }
  return insidePolygon(p, points) ? -d : d;
}

// Signed distance from p to the whole picture.
function picture(p) {
  let d = Infinity;
  for (const stroke of STROKES) d = Math.min(d, distToSegment(p, stroke) - OUTLINE / 2);

  const inset = OUTLINE / 2 + SAND_GAP;
  const topSand = Math.max(polygon(p, TOP) + inset, TOP_SAND_LEVEL - p[1]);
  const pileTop = PILE_PEAK + (PILE_EDGE - PILE_PEAK) * Math.min(1, Math.abs(p[0] - MIDDLE) / (RIGHT - MIDDLE));
  const pile = Math.max(polygon(p, BOTTOM) + inset, pileTop - p[1]);
  const stream = distToSegment(p, [NECK, [MIDDLE, PILE_PEAK]]) - STREAM / 2;

  // The pen is drawn over the outline, with a thin gap of background around it.
  const pen = Math.min(polygon(p, PEN.tip), polygon(p, PEN.barrel));
  const aroundPen = pen - SAND_GAP;

  d = Math.min(d, topSand, pile, stream);
  d = Math.max(d, -aroundPen);
  return Math.min(d, pen);
}

// The picture's extent in the unit box, found by sampling, so it can be centered as a whole.
const BOUNDS = (() => {
  const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  const step = 0.005;
  for (let y = -0.5; y <= 1.5; y += step) {
    for (let x = -0.5; x <= 1.5; x += step) {
      if (picture([x, y]) <= 0) {
        box.left = Math.min(box.left, x);
        box.right = Math.max(box.right, x);
        box.top = Math.min(box.top, y);
        box.bottom = Math.max(box.bottom, y);
      }
    }
  }
  return box;
})();

// Renders the picture centered on a width × height background, its whole extent (pen
// included) `pictureHeight` pixels tall. Returns PNG bytes.
export function render(width, height, pictureHeight) {
  const scale = pictureHeight / (BOUNDS.bottom - BOUNDS.top);
  const originX = width / 2 - ((BOUNDS.left + BOUNDS.right) / 2) * scale;
  const originY = height / 2 - ((BOUNDS.top + BOUNDS.bottom) / 2) * scale;
  const pixel = 1 / scale;

  const rows = [];
  for (let y = 0; y < height; y++) {
    const row = Buffer.alloc(1 + width * 3); // leading 0 = PNG filter type "none"
    for (let x = 0; x < width; x++) {
      const p = [(x + 0.5 - originX) / scale, (y + 0.5 - originY) / scale];
      const coverage = Math.max(0, Math.min(1, 0.5 - picture(p) / pixel));
      for (let ch = 0; ch < 3; ch++) {
        row[1 + x * 3 + ch] = Math.round(BACKGROUND[ch] + (INK[ch] - BACKGROUND[ch]) * coverage);
      }
    }
    rows.push(row);
  }
  return encodePng(width, height, Buffer.concat(rows));
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function encodePng(width, height, raw) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // color type: RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
