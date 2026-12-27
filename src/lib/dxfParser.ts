import { DetectedColumn, DxfParseReport, DxfPreviewBeam } from '../types/beam';

interface LineSeg {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  layer: string;
}

interface PolyShape {
  pts: [number, number][];
  closed: boolean;
  layer: string;
}

interface RawTextEntity {
  t: string;
  x: number;
  y: number;
  r: 0 | 1; // 0 horizontal, 1 vertical
  H: number;
  layer: string;
}

interface GlyphItem {
  t: string;
  r: 0 | 1;
  H: number;
  u0: number;
  u1: number;
  v: number;
}

// Vector stroke font dictionary from ETABS DXF exports
const GL: Record<string, number[][]> = {
  '1': [[0, 0, 33, 0], [17, 0, 17, 100], [17, 100, 0, 67]],
  '4': [[0, 0, 17, 0], [8, 0, 8, 100], [8, 100, -33, 33], [-33, 33, 17, 33]],
  '2': [[0, 0, 8, 17], [8, 17, 33, 17], [33, 17, 42, 0], [42, 0, 42, -17], [42, -17, -8, -67], [-8, -67, -8, -83], [-8, -83, 42, -83]],
  '.': [[0, 0, 8, 0], [8, 0, 8, 17], [8, 17, 0, 17], [0, 17, 0, 0]],
  '8': [[0, 0, 33, 0], [33, 0, 42, 17], [42, 17, 42, 33], [42, 33, 25, 50], [25, 50, 8, 50], [8, 50, 0, 67], [0, 67, 0, 83], [0, 83, 8, 100], [8, 100, 25, 100], [25, 100, 33, 83], [33, 83, 33, 67], [33, 67, 25, 50], [8, 50, -8, 33], [-8, 33, -8, 17], [-8, 17, 0, 0]],
  '5': [[0, 0, 8, -17], [8, -17, 42, -17], [42, -17, 50, 0], [50, 0, 50, 17], [50, 17, 42, 33], [42, 33, 8, 33], [8, 33, 8, 83], [8, 83, 42, 83]],
  '-': [[0, 0, 50, 0]],
  '7': [[0, 0, 50, 100], [50, 100, 8, 100], [8, 100, 0, 83]],
  '0': [[0, 0, 33, 0], [33, 0, 42, 17], [42, 17, 42, 83], [42, 83, 33, 100], [33, 100, 0, 100], [0, 100, -8, 83], [-8, 83, -8, 17], [-8, 17, 0, 0], [0, 17, 33, 83]],
  '6': [[0, 0, -25, -33], [-25, -33, -33, -50], [-33, -50, -42, -67], [-42, -67, -42, -83], [-42, -83, -33, -100], [-33, -100, 0, -100], [0, -100, 8, -83], [8, -83, 8, -67], [8, -67, 0, -50], [0, -50, -33, -50]],
  '9': [[0, 0, 33, 33], [33, 33, 50, 67], [50, 67, 50, 83], [50, 83, 42, 100], [42, 100, 8, 100], [8, 100, 0, 83], [0, 83, 0, 67], [0, 67, 8, 50], [8, 50, 42, 50]],
  '3': [[0, 0, 8, -17], [8, -17, 42, -17], [42, -17, 50, 0], [50, 0, 50, 17], [50, 17, 42, 33], [42, 33, 25, 33], [42, 33, 50, 50], [50, 50, 50, 67], [50, 67, 42, 83], [42, 83, 17, 83], [17, 83, 8, 67]],
  'O': [[0, 0, 0, 67], [0, 67, 8, 83], [8, 83, 42, 83], [42, 83, 50, 67], [50, 67, 50, 0], [50, 0, 42, -17], [42, -17, 8, -17], [8, -17, 0, 0]],
  '/': [[0, 0, 50, 100]],
  'S': [[0, 0, 8, -17], [8, -17, 42, -17], [42, -17, 50, 0], [50, 0, 50, 17], [50, 17, 42, 33], [42, 33, 8, 33], [8, 33, 0, 50], [0, 50, 0, 67], [0, 67, 8, 83], [8, 83, 33, 83], [33, 83, 42, 67]],
  'B': [[0, 0, 0, 100], [0, 100, 33, 100], [33, 100, 42, 83], [42, 83, 42, 67], [42, 67, 33, 50], [33, 50, 42, 50], [42, 50, 50, 33], [50, 33, 50, 17], [50, 17, 42, 0], [42, 0, 0, 0], [0, 50, 33, 50]],
  'M': [[0, 0, 0, 100], [0, 100, 25, 50], [25, 50, 50, 100], [50, 100, 50, 0]],
  'X': [[0, 0, 50, 100], [0, 100, 50, 0]],
  'A': [[0, 0, 0, 50], [0, 50, 25, 100], [25, 100, 50, 50], [50, 50, 50, 0], [0, 33, 50, 33]],
  'C': [[0, 0, -8, 17], [-8, 17, -33, 17], [-33, 17, -42, 0], [-42, 0, -42, -67], [-42, -67, -33, -83], [-33, -83, 0, -83], [0, -83, 8, -67]],
};

function stripMtext(raw: string): string {
  return raw
    .replace(/\\P/gi, ' ')
    .replace(/\{\\[^{}]*;/g, '')
    .replace(/\\[A-Za-z][^;]*;/g, '')
    .replace(/[{}]/g, '')
    .trim();
}

function parseDxfFile(content: string): {
  lines: LineSeg[];
  polys: PolyShape[];
  texts: RawTextEntity[];
} {
  const L = content.split(/\r?\n/).map((s) => s.trim());
  const lines: LineSeg[] = [];
  const polys: PolyShape[] = [];
  const texts: RawTextEntity[] = [];

  let inEntities = false;
  let cur: Record<string, string | number[]> | null = null;
  let lwXs: number[] = [];
  let lwYs: number[] = [];
  let polyVerts: [number, number][] | null = null;
  let polyClosed = false;
  let polyLayer = '';

  const flushEntity = () => {
    if (!cur) return;
    const type = String(cur.type || '');
    const layer = String(cur['8'] || '');
    if (type === 'LINE') {
      const x1 = Number(cur['10']);
      const y1 = Number(cur['20']);
      const x2 = Number(cur['11']);
      const y2 = Number(cur['21']);
      if ([x1, y1, x2, y2].every(Number.isFinite)) {
        lines.push({ x1, y1, x2, y2, layer });
      }
    } else if (type === 'LWPOLYLINE') {
      const pts: [number, number][] = [];
      for (let k = 0; k < Math.min(lwXs.length, lwYs.length); k++) {
        pts.push([lwXs[k], lwYs[k]]);
      }
      const flags = Number(cur['70'] || 0);
      if (pts.length >= 3) {
        polys.push({ pts, closed: (flags & 1) === 1, layer });
      }
      lwXs = [];
      lwYs = [];
    } else if (type === 'POLYLINE') {
      polyVerts = [];
      polyClosed = (Number(cur['70'] || 0) & 1) === 1;
      polyLayer = layer;
    } else if (type === 'VERTEX' && polyVerts) {
      const vx = Number(cur['10']);
      const vy = Number(cur['20']);
      if (Number.isFinite(vx) && Number.isFinite(vy)) {
        polyVerts.push([vx, vy]);
      }
    } else if (type === 'SEQEND' && polyVerts) {
      if (polyVerts.length >= 3) {
        polys.push({ pts: polyVerts, closed: polyClosed, layer: polyLayer });
      }
      polyVerts = null;
    } else if (type === 'TEXT' || type === 'MTEXT') {
      const raw = String(cur['1'] || '');
      const clean = type === 'MTEXT' ? stripMtext(raw) : raw.trim();
      const x = Number(cur['10']);
      const y = Number(cur['20']);
      const rot = Number(cur['50'] || 0);
      const H = Number(cur['40'] || 0.25);
      if (clean && Number.isFinite(x) && Number.isFinite(y)) {
        const normRot = ((rot % 360) + 360) % 360;
        const r: 0 | 1 =
          (normRot > 45 && normRot < 135) || (normRot > 225 && normRot < 315) ? 1 : 0;
        texts.push({ t: clean.toUpperCase(), x, y, r, H: H > 0 ? H : 0.25, layer });
      }
    }
  };

  for (let i = 0; i + 1 < L.length; i += 2) {
    const k = L[i];
    const v = L[i + 1];
    if (k === '2' && v === 'ENTITIES') {
      inEntities = true;
      continue;
    }
    if (k === '0' && v === 'ENDSEC' && inEntities) {
      flushEntity();
      cur = null;
      inEntities = false;
      continue;
    }
    if (!inEntities) continue;
    if (k === '0') {
      flushEntity();
      cur = { type: v };
      lwXs = [];
      lwYs = [];
    } else if (cur) {
      if (cur.type === 'LWPOLYLINE' && k === '10') {
        lwXs.push(Number(v));
      } else if (cur.type === 'LWPOLYLINE' && k === '20') {
        lwYs.push(Number(v));
      } else if (cur[k] === undefined) {
        cur[k] = v;
      } else if (k === '1' && cur.type === 'MTEXT') {
        cur[k] = String(cur[k]) + v;
      }
    }
  }
  flushEntity();

  return { lines, polys, texts };
}

function readGlyphText(lines: LineSeg[]): GlyphItem[] {
  const S = lines.map((l) => [l.x1, l.y1, l.x2, l.y2]);
  const T = Object.entries(GL).sort((a, b) => b[1].length - a[1].length);
  const out: GlyphItem[] = [];
  let cur: GlyphItem | null = null;
  const uv = (r: 0 | 1, x: number, y: number): [number, number] => (r ? [y, -x] : [x, y]);

  for (let i = 0; i < S.length; ) {
    let hit: (GlyphItem & { n: number }) | null = null;
    for (const [ch, t] of T) {
      const n = t.length;
      if (i + n > S.length) continue;
      const a = S[i];
      const t0 = t[0];
      const tl = Math.hypot(t0[2], t0[3]);
      const al = Math.hypot(a[2] - a[0], a[3] - a[1]);
      for (const r of [0, 1] as const) {
        const prevItem: GlyphItem | null = cur;
        const H: number = n > 1 ? (al / tl) * 100 : prevItem && prevItem.r === r ? prevItem.H : 0;
        if (!H || H > 1.2) continue;
        const s = H / 100;
        const [ou, ov] = uv(r, a[0], a[1]);
        const matched = t.every((q, j) => {
          const g = S[i + j];
          const p = uv(r, g[0], g[1]);
          const e = uv(r, g[2], g[3]);
          const tol = (n > 1 ? 0.07 : 0.15) * H;
          return (
            Math.hypot(p[0] - ou - q[0] * s, p[1] - ov - q[1] * s) < tol &&
            Math.hypot(e[0] - ou - q[2] * s, e[1] - ov - q[3] * s) < tol
          );
        });
        if (!matched) continue;
        const P = S.slice(i, i + n).flatMap((g) => [uv(r, g[0], g[1]), uv(r, g[2], g[3])]);
        const U = P.map((p) => p[0]);
        const V = P.map((p) => p[1]);
        const gl: GlyphItem & { n: number } = {
          t: ch,
          n,
          r,
          H,
          u0: Math.min(...U),
          u1: Math.max(...U),
          v: (Math.min(...V) + Math.max(...V)) / 2,
        };
        if (
          n === 1 &&
          (!prevItem ||
            !(
              gl.u0 - prevItem.u1 < 2 * H &&
              gl.u0 > prevItem.u1 - 0.3 * H &&
              Math.abs(gl.v - prevItem.v) < 0.7 * H
            ))
        ) {
          continue;
        }
        hit = gl;
        break;
      }
      if (hit) break;
    }
    if (!hit) {
      i++;
      continue;
    }
    i += hit.n;
    if (
      cur &&
      cur.r === hit.r &&
      Math.abs(cur.H - hit.H) < 0.15 * cur.H &&
      Math.abs(cur.v - hit.v) < 0.7 * cur.H &&
      hit.u0 > cur.u1 - 0.4 * cur.H &&
      hit.u0 - cur.u1 < 2.2 * cur.H
    ) {
      cur.t += hit.t;
      cur.u1 = hit.u1;
    } else {
      cur = { t: hit.t, r: hit.r, H: hit.H, u0: hit.u0, u1: hit.u1, v: hit.v };
      out.push(cur);
    }
  }
  return out;
}

function roundColMm(meters: number): number {
  const mm = meters * 1000;
  return Math.round(mm / 10) * 10;
}

function isReasonableColDim(m: number): boolean {
  return m >= 0.15 && m <= 2.2;
}

/**
 * Reconstruct axis-aligned rectangular column candidates from closed polylines
 * and from sets of 4 short LINE segments.
 */
function detectColumnRectangles(
  lines: LineSeg[],
  polys: PolyShape[]
): { cx: number; cy: number; w: number; h: number; layer: string }[] {
  const candidates: { cx: number; cy: number; w: number; h: number; layer: string }[] = [];

  const pushIfUnique = (cx: number, cy: number, w: number, h: number, layer: string) => {
    if (!isReasonableColDim(w) || !isReasonableColDim(h)) return;
    if (Math.max(w, h) / Math.min(w, h) > 6) return;
    const dup = candidates.find(
      (c) =>
        Math.hypot(c.cx - cx, c.cy - cy) < 0.12 &&
        Math.abs(c.w - w) < 0.08 &&
        Math.abs(c.h - h) < 0.08
    );
    if (!dup) {
      candidates.push({ cx, cy, w, h, layer });
    } else if (/col/i.test(layer) && !/col/i.test(dup.layer)) {
      dup.layer = layer;
    }
  };

  // 1. From closed polylines (LWPOLYLINE / POLYLINE)
  for (const p of polys) {
    const pts = p.pts;
    if (pts.length < 4 || pts.length > 6) continue;
    const isClosed =
      p.closed ||
      Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.02;
    if (!isClosed) continue;
    const xs = pts.map((pt) => pt[0]);
    const ys = pts.map((pt) => pt[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const w = maxX - minX;
    const h = maxY - minY;
    // Check points roughly lie on bounding rectangle corners (avoid weird polygons)
    const onBox = pts.every(
      ([x, y]) =>
        (Math.abs(x - minX) < 0.04 || Math.abs(x - maxX) < 0.04) &&
        (Math.abs(y - minY) < 0.04 || Math.abs(y - maxY) < 0.04)
    );
    if (onBox) {
      pushIfUnique((minX + maxX) / 2, (minY + maxY) / 2, w, h, p.layer);
    }
  }

  // 2. From individual short horizontal/vertical LINE segments forming rectangles
  const hSegs: { y: number; x1: number; x2: number; layer: string }[] = [];
  const vSegs: { x: number; y1: number; y2: number; layer: string }[] = [];
  for (const l of lines) {
    const dx = Math.abs(l.x2 - l.x1);
    const dy = Math.abs(l.y2 - l.y1);
    const len = Math.hypot(dx, dy);
    if (!isReasonableColDim(len)) continue;
    if (dy < 0.015 && dx >= 0.15) {
      hSegs.push({
        y: (l.y1 + l.y2) / 2,
        x1: Math.min(l.x1, l.x2),
        x2: Math.max(l.x1, l.x2),
        layer: l.layer,
      });
    } else if (dx < 0.015 && dy >= 0.15) {
      vSegs.push({
        x: (l.x1 + l.x2) / 2,
        y1: Math.min(l.y1, l.y2),
        y2: Math.max(l.y1, l.y2),
        layer: l.layer,
      });
    }
  }

  const tol = 0.025;
  for (let i = 0; i < hSegs.length; i++) {
    const b = hSegs[i];
    const w = b.x2 - b.x1;
    for (let j = i + 1; j < hSegs.length; j++) {
      const t = hSegs[j];
      if (Math.abs(t.x1 - b.x1) > tol || Math.abs(t.x2 - b.x2) > tol) continue;
      const h = Math.abs(t.y - b.y);
      if (!isReasonableColDim(h)) continue;
      const y1 = Math.min(b.y, t.y);
      const y2 = Math.max(b.y, t.y);
      const hasLeft = vSegs.some(
        (v) =>
          Math.abs(v.x - b.x1) < tol && Math.abs(v.y1 - y1) < tol && Math.abs(v.y2 - y2) < tol
      );
      const hasRight = vSegs.some(
        (v) =>
          Math.abs(v.x - b.x2) < tol && Math.abs(v.y1 - y1) < tol && Math.abs(v.y2 - y2) < tol
      );
      if (hasLeft && hasRight) {
        const layer = /col/i.test(b.layer) ? b.layer : t.layer;
        pushIfUnique((b.x1 + b.x2) / 2, (y1 + y2) / 2, w, h, layer);
      }
    }
  }

  return candidates;
}

function parseColumnLabelDimensions(text: string): { wMm: number; hMm: number } | null {
  // Ignore beam labels like BM600X300 or B300X600
  if (/^BM\d/i.test(text)) return null;
  const m =
    text.match(/^(?:COL|C)\s*\d*\s*[:\-]?\s*(\d{3,4})\s*[X×]\s*(\d{3,4})/i) ||
    text.match(/^(\d{3,4})\s*[X×]\s*(\d{3,4})$/i);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[2]);
  if (a >= 150 && a <= 2200 && b >= 150 && b <= 2200) {
    return { wMm: a, hMm: b };
  }
  return null;
}

export function parseDxfPlans(files: { name: string; text: string }[]): DxfParseReport {
  const parsed = files.map((f) => parseDxfFile(f.text));
  const rawLines = parsed.flatMap((p) => p.lines);
  const rawPolys = parsed.flatMap((p) => p.polys);
  const rawTexts = parsed.flatMap((p) => p.texts);
  const warnings: string[] = [];

  // Detect DXF unit (meters vs millimeters)
  const maxDim = Math.max(
    0,
    ...rawLines.map((l) => Math.hypot(l.x2 - l.x1, l.y2 - l.y1))
  );
  const unitDetected: 'm' | 'mm' = maxDim > 100 ? 'mm' : 'm';
  const sc = unitDetected === 'mm' ? 0.001 : 1;

  // Scale geometry into meters for uniform parsing
  const allLines: LineSeg[] = rawLines.map((l) => ({
    x1: l.x1 * sc,
    y1: l.y1 * sc,
    x2: l.x2 * sc,
    y2: l.y2 * sc,
    layer: l.layer,
  }));
  const allPolys: PolyShape[] = rawPolys.map((p) => ({
    pts: p.pts.map(([x, y]) => [x * sc, y * sc] as [number, number]),
    closed: p.closed,
    layer: p.layer,
  }));
  const allNativeTexts: RawTextEntity[] = rawTexts.map((t) => ({
    ...t,
    x: t.x * sc,
    y: t.y * sc,
    H: t.H * sc,
  }));

  // Read exploded vector glyph text from each file separately (matching original ETABS flow)
  const glyphTexts: GlyphItem[] = parsed.flatMap((p) =>
    readGlyphText(
      p.lines.map((l) => ({
        x1: l.x1 * sc,
        y1: l.y1 * sc,
        x2: l.x2 * sc,
        y2: l.y2 * sc,
        layer: l.layer,
      }))
    )
  );

  // Merge native TEXT/MTEXT entities into the same u/v coordinate format
  const txt: GlyphItem[] = [...glyphTexts];
  for (const nt of allNativeTexts) {
    const u = nt.r ? nt.y : nt.x;
    const v = nt.r ? -nt.x : nt.y;
    const rawTrimmed = nt.t.trim();
    const parts = rawTrimmed.split(/\s+/).filter(Boolean);
    const hasMultipleValues =
      parts.length > 1 && parts.every((p) => /^\d+(\.\d+)?$|^O\/S$/i.test(p));
    if (hasMultipleValues) {
      const totalLen = Math.max(1, rawTrimmed.length);
      const totalW = totalLen * nt.H * 0.6;
      const uStart = u - totalW * 0.1;
      let cursor = 0;
      for (const part of parts) {
        const idx = rawTrimmed.indexOf(part, cursor);
        const startFrac = idx / totalLen;
        const endFrac = (idx + part.length) / totalLen;
        txt.push({
          t: part.toUpperCase(),
          r: nt.r,
          H: nt.H,
          u0: uStart + startFrac * totalW,
          u1: uStart + endFrac * totalW,
          v,
        });
        cursor = idx + part.length;
      }
    } else {
      const approxW = rawTrimmed.length * nt.H * 0.6;
      txt.push({
        t: rawTrimmed.replace(/\s+/g, ''),
        r: nt.r,
        H: nt.H,
        u0: u - approxW * 0.1,
        u1: u + approxW * 0.9,
        v,
      });
    }
  }

  // Axis-parallel lines from both LINE and LWPOLYLINE entities (beams & grids)
  const ln: { r: 0 | 1; v: number; a: number; b: number; layer: string }[] = [];
  const pushSeg = (x1: number, y1: number, x2: number, y2: number, layer: string) => {
    if (Math.abs(y1 - y2) < 0.01 && Math.abs(x2 - x1) > 0.6) {
      ln.push({
        r: 0,
        v: y1,
        a: Math.min(x1, x2),
        b: Math.max(x1, x2),
        layer,
      });
    } else if (Math.abs(x1 - x2) < 0.01 && Math.abs(y2 - y1) > 0.6) {
      ln.push({
        r: 1,
        v: -x1,
        a: Math.min(y1, y2),
        b: Math.max(y1, y2),
        layer,
      });
    }
  };
  for (const l of allLines) {
    pushSeg(l.x1, l.y1, l.x2, l.y2, l.layer);
  }
  for (const poly of allPolys) {
    const n = poly.pts.length;
    const count = poly.closed ? n : n - 1;
    for (let k = 0; k < count; k++) {
      const p1 = poly.pts[k];
      const p2 = poly.pts[(k + 1) % n];
      pushSeg(p1[0], p1[1], p2[0], p2[1], poly.layer);
    }
  }

  const buildGrid = (r: 0 | 1) => {
    const filtered = ln.filter((l) => l.r === r);
    const m = filtered.length ? Math.max(...filtered.map((l) => l.b - l.a)) : 0;
    const g = [
      ...new Set(
        filtered
          .filter((l) => l.b - l.a > 0.8 * m)
          .map((l) => Math.round((r ? -l.v : l.v) * 100) / 100)
      ),
    ].sort((a, b) => a - b);
    const names = g.map((p, i) => {
      const hit = txt.find(
        (t) =>
          !t.r &&
          (r ? /^[A-Z]$/ : /^\d+$/).test(t.t) &&
          Math.abs((r ? (t.u0 + t.u1) / 2 : t.v) - p) < 0.5
      );
      return hit ? hit.t : r ? String.fromCharCode(65 + i) : 'G' + (i + 1);
    });
    names.forEach((n, i) => {
      while (names.indexOf(names[i]) < i) names[i] += "'";
    });
    return { g, names };
  };

  const G: [{ g: number[]; names: string[] }, { g: number[]; names: string[] }] = [
    buildGrid(0), // y grids
    buildGrid(1), // x grids
  ];

  if (!G[0].g.length || !G[1].g.length) {
    warnings.push('Could not identify orthogonal structural grid lines in the uploaded DXF files.');
    return {
      fileNames: files.map((f) => f.name),
      spansCount: 0,
      xGridsCount: G[1].g.length,
      yGridsCount: G[0].g.length,
      columns: [],
      geometryColumnsCount: 0,
      labelColumnsCount: 0,
      unitDetected,
      csv: '',
      warnings,
      preview: null,
    };
  }

  // Filter beam lines to inside grid bounds
  const beamLn = ln.filter((l) => {
    const g = G[l.r ? 1 : 0].g;
    const p = l.r ? -l.v : l.v;
    return p >= g[0] - 0.05 && p <= g[g.length - 1] + 0.05;
  });

  // Detect columns from geometry (polylines & 4-line rectangles) AND from text labels
  const geomCols = detectColumnRectangles(allLines, allPolys);
  const detectedColumns: DetectedColumn[] = [];
  let colIdx = 1;

  const findNearestGridName = (pos: number, axis: 0 | 1): string | undefined => {
    let best: { name: string; d: number } | null = null;
    G[axis].g.forEach((gPos, i) => {
      const d = Math.abs(gPos - pos);
      if (d < 0.7 && (!best || d < best.d)) {
        best = { name: G[axis].names[i], d };
      }
    });
    return best ? (best as { name: string }).name : undefined;
  };

  // Add geometry columns
  for (const gc of geomCols) {
    // Must be inside grid bounding box (with small margin)
    const inX = gc.cx >= G[1].g[0] - 1.0 && gc.cx <= G[1].g[G[1].g.length - 1] + 1.0;
    const inY = gc.cy >= G[0].g[0] - 1.0 && gc.cy <= G[0].g[G[0].g.length - 1] + 1.0;
    if (!inX || !inY) continue;
    // Prefer column-layered shapes or shapes near grid/beam lines
    const nearXLine = beamLn.some((l) => l.r === 1 && Math.abs(-l.v - gc.cx) < gc.w * 0.7 + 0.15);
    const nearYLine = beamLn.some((l) => l.r === 0 && Math.abs(l.v - gc.cy) < gc.h * 0.7 + 0.15);
    const onColLayer = /col/i.test(gc.layer);
    if (!onColLayer && !(nearXLine && nearYLine)) continue;

    detectedColumns.push({
      id: `COL-${colIdx++}`,
      x: gc.cx,
      y: gc.cy,
      cx: roundColMm(gc.w),
      cy: roundColMm(gc.h),
      gridX: findNearestGridName(gc.cx, 1),
      gridY: findNearestGridName(gc.cy, 0),
      layer: gc.layer || undefined,
      source: 'geometry',
    });
  }

  // Add / enrich column dimensions from text labels
  for (const t of txt) {
    const dims = parseColumnLabelDimensions(t.t);
    if (!dims) continue;
    const x = t.r ? -t.v : (t.u0 + t.u1) / 2;
    const y = t.r ? (t.u0 + t.u1) / 2 : t.v;
    const inX = x >= G[1].g[0] - 1.2 && x <= G[1].g[G[1].g.length - 1] + 1.2;
    const inY = y >= G[0].g[0] - 1.2 && y <= G[0].g[G[0].g.length - 1] + 1.2;
    if (!inX || !inY) continue;

    const existing = detectedColumns.find((c) => Math.hypot(c.x - x, c.y - y) < 0.9);
    if (existing) {
      existing.label = t.t;
      continue;
    }
    // Check if near any grid intersection
    const gxIdx = G[1].g.findIndex((p) => Math.abs(p - x) < 0.85);
    const gyIdx = G[0].g.findIndex((p) => Math.abs(p - y) < 0.85);
    if (gxIdx >= 0 || gyIdx >= 0) {
      const snapX = gxIdx >= 0 ? G[1].g[gxIdx] : x;
      const snapY = gyIdx >= 0 ? G[0].g[gyIdx] : y;
      detectedColumns.push({
        id: `COL-${colIdx++}`,
        x: snapX,
        y: snapY,
        cx: dims.wMm,
        cy: dims.hMm,
        gridX: gxIdx >= 0 ? G[1].names[gxIdx] : undefined,
        gridY: gyIdx >= 0 ? G[0].names[gyIdx] : undefined,
        label: t.t,
        source: 'label',
      });
    }
  }

  // Helper to lookup column at a given (x, y) point in meters
  const findColAt = (x: number, y: number): DetectedColumn | undefined => {
    let best: { col: DetectedColumn; d: number } | null = null;
    for (const c of detectedColumns) {
      const d = Math.hypot(c.x - x, c.y - y);
      const radius = Math.max(c.cx, c.cy) / 1000 * 0.8 + 0.45;
      if (d <= radius && (!best || d < best.d)) {
        best = { col: c, d };
      }
    }
    return best?.col;
  };

  // Match beam section labels (BM<h>X<b> or B<h>X<b>) first, then attach reinforcement & shear+torsion tokens
  interface BeamLabel {
    r: 0 | 1;
    v: number;
    c: number;
    h: number;
    b: number;
  }
  const lab: BeamLabel[] = [];
  for (const t of txt) {
    const m = t.t.match(/^BM(\d+)X(\d+)/i) || t.t.match(/^B(\d{2,4})X(\d{2,4})/i);
    if (!m) continue;
    const c = (t.u0 + t.u1) / 2;
    let best: { d: number; l: (typeof beamLn)[number] } | null = null;
    for (const l of beamLn) {
      if (l.r !== t.r || c < l.a - 0.5 || c > l.b + 0.5) continue;
      const d = Math.abs(t.v - l.v);
      if (d < 1.1 && (!best || d < best.d)) best = { d, l };
    }
    if (best) {
      const rawH = Number(m[1]);
      const rawB = Number(m[2]);
      lab.push({
        r: t.r,
        v: best.l.v,
        c,
        h: rawH > 0 && rawH < 200 ? rawH * 10 : rawH,
        b: rawB > 0 && rawB < 200 ? rawB * 10 : rawB,
      });
    }
  }

  interface TokenItem {
    u: number;
    H: number;
    x: string;
  }
  interface BeamSpanElem {
    r: 0 | 1;
    pos: number;
    i: number;
    v: number;
    os?: boolean;
    T: TokenItem[];
    B: TokenItem[];
    V: TokenItem[];
  }

  // Fallback anchors from beamLn when a beam has reinforcement text without a readable BM label
  const anchorLines: { r: 0 | 1; v: number }[] = lab.map((l) => ({ r: l.r, v: l.v }));
  for (const l of beamLn) {
    if (!anchorLines.some((a) => a.r === l.r && Math.abs(a.v - l.v) < 0.15)) {
      if (l.b - l.a > 0.6) anchorLines.push({ r: l.r, v: l.v });
    }
  }

  const el: Record<string, BeamSpanElem> = {};
  for (const t of txt) {
    const tok = [...t.t.matchAll(/\d+\.\d\d|O\/S|\d+/g)];
    if (!tok.length || /[BMX]/i.test(t.t)) continue;
    const isShear = /\.\d\d|O\/S/.test(t.t);
    for (const q of tok) {
      // Keep all decimal shear values (including 0.00 or <100) and O/S; only skip stray small integers on shear lines
      if (isShear && q[0] !== 'O/S' && !/\.\d\d/.test(q[0]) && Number(q[0]) < 100) continue;
      const idx = q.index ?? 0;
      const u = t.u0 + ((idx + q[0].length / 2) / t.t.length) * (t.u1 - t.u0);
      let best: { d: number; v: number } | null = null;
      // Prefer BM-labeled beam lines first
      for (const l of lab) {
        if (l.r !== t.r) continue;
        const d = Math.abs(t.v - l.v);
        if (d < 1.0 && (!best || d < best.d)) best = { d, v: l.v };
      }
      // Fallback to unlabeled structural beam line if no BM label is close
      if (!best) {
        for (const l of anchorLines) {
          if (l.r !== t.r) continue;
          const d = Math.abs(t.v - l.v);
          if (d < 0.75 && (!best || d < best.d)) best = { d, v: l.v };
        }
      }
      if (!best) continue;
      const along = G[t.r ? 0 : 1];
      const i = along.g.findIndex((p, j) => j + 1 < along.g.length && u > p - 0.15 && u < along.g[j + 1] + 0.15);
      if (i < 0) continue;
      const pos = t.r ? -best.v : best.v;
      const k = `${t.r}|${pos.toFixed(1)}|${i}`;
      const side: 'T' | 'B' | 'V' = isShear ? 'V' : t.v > best.v ? 'T' : 'B';
      const e = (el[k] ??= { r: t.r, pos, i, v: best.v, T: [], B: [], V: [] });
      if (q[0] === 'O/S') e.os = true;
      e[side].push({ u, H: t.H, x: q[0] });
    }
  }

  const odd: string[] = [];
  const mergeTokens = (a: TokenItem[], id: string): { os: boolean; x: [number, number, number] } | null => {
    if (!a.length) return null;
    const H: TokenItem[][] = [];
    const isOddTok = (q: TokenItem) => q.x === '0' || q.x === 'O/S';
    for (const q of a.filter((item) => !isOddTok(item)).sort((x, y) => x.H - y.H)) {
      const g = H[H.length - 1];
      if (g && q.H < g[0].H * 1.15) g.push(q);
      else H.push([q]);
    }
    for (const q of a.filter(isOddTok)) {
      const g = H.find((grp) => grp.length % 3 !== 0);
      if (g) g.push(q);
      else if (H[0]) H[0].push(q);
      else H.push([q]);
    }
    if (a.length <= 3 && H.length) H.splice(0, H.length, a);

    const tr: { a: number; b: number; x: string[] }[] = [];
    for (const g of H) {
      g.sort((x, y) => x.u - y.u);
      if (g.length % 3 !== 0) odd.push(`${id} (partial count: ${g.length} values)`);
      if (g.length >= 3) {
        for (let i = 0; i + 2 < g.length; i += 3) {
          tr.push({ a: g[i].u, b: g[i + 2].u, x: g.slice(i, i + 3).map((q) => q.x) });
        }
      } else if (g.length === 2) {
        tr.push({ a: g[0].u, b: g[1].u, x: [g[0].x, String(Math.max(Number(g[0].x) || 0, Number(g[1].x) || 0)), g[1].x] });
      } else if (g.length === 1) {
        tr.push({ a: g[0].u, b: g[0].u, x: [g[0].x, g[0].x, g[0].x] });
      }
    }
    tr.sort((x, y) => x.a + x.b - (y.a + y.b));
    const merged: { a: number; b: number; x: string[] }[] = [];
    for (const t of tr) {
      const p = merged[merged.length - 1];
      if (p && t.a < p.b && t.b > p.a) {
        p.x = p.x.map((v, j) =>
          v === 'O/S' || t.x[j] === 'O/S' ? 'O/S' : String(Math.max(Number(v) || 0, Number(t.x[j]) || 0))
        );
        odd.push(`${id} (two overlapping sets, larger values used)`);
      } else {
        merged.push(t);
      }
    }
    const flat = merged.flatMap((t) => t.x);
    if (!flat.length) return null;
    const os = flat.includes('O/S');
    const nums = flat.map((v) => Number(v) || 0);
    return {
      os,
      x: [nums[0], nums.length > 2 ? Math.max(0, ...nums.slice(1, -1)) : Math.max(nums[0], nums[nums.length - 1]), nums[nums.length - 1]],
    };
  };

  const linesByAxis: Record<string, BeamSpanElem[]> = {};
  for (const e of Object.values(el)) {
    (linesByAxis[`${e.r}|${e.pos.toFixed(1)}`] ??= []).push(e);
  }

  const rows = [
    'Story,Label,Axis,Location,As Top,As Bottom,VRebar,At/s,Al,Length,Depth,Width,ColWidthI,ColWidthJ,ColSizeI,ColSizeJ,ColSource',
  ];
  const previewBeams: DxfPreviewBeam[] = [];

  for (const E of Object.values(linesByAxis)) {
    E.sort((a, b) => a.i - b.i);
    const { r, pos } = E[0];
    const along = G[r ? 0 : 1];
    const across = G[r ? 1 : 0];
    const k = across.g.findIndex((p) => Math.abs(p - pos) < 0.1);
    const name =
      k >= 0
        ? across.names[k]
        : (across.names[across.g.filter((p) => p < pos).length - 1] || '?') + "'";
    const chains: BeamSpanElem[][] = [];
    for (const e of E) {
      const c = chains[chains.length - 1];
      if (c && c[c.length - 1].i === e.i - 1) c.push(e);
      else chains.push([e]);
    }
    for (const c of chains) {
      const axis =
        'Axis ' +
        name +
        (chains.length > 1
          ? ` (${along.names[c[0].i]} to ${along.names[c[c.length - 1].i + 1]})`
          : '');
      for (const e of c) {
        const spanLabel = `${along.names[e.i]}-${along.names[e.i + 1]}`;
        const id = `${axis} ${spanLabel}`;
        const Traw = mergeTokens(e.T, id);
        const Braw = mergeTokens(e.B, id);
        const Vraw = mergeTokens(e.V, id);
        if (!Traw && !Braw) {
          continue; // Pure noise / grid line with no longitudinal steel
        }
        const T = Traw || { os: false, x: [0, 0, 0] as [number, number, number] };
        const B = Braw || { os: false, x: [0, 0, 0] as [number, number, number] };
        const V = Vraw || { os: Boolean(e.os), x: [300, 300, 300] as [number, number, number] };
        if (!Traw) odd.push(`${id} (no top steel text found — 0 assumed, verify)`);
        if (!Braw) odd.push(`${id} (no bottom steel text found — 0 assumed, verify)`);
        if (!Vraw) odd.push(`${id} (no shear text found — 300 mm²/m assumed, verify)`);
        const s = lab.find(
          (l) => l.r === r && l.v === e.v && l.c > along.g[e.i] && l.c < along.g[e.i + 1]
        );
        const lo = along.g[e.i];
        const hi = along.g[e.i + 1];
        const x1 = r === 0 ? lo : pos;
        const y1 = r === 0 ? pos : lo;
        const x2 = r === 0 ? hi : pos;
        const y2 = r === 0 ? pos : hi;
        const colI = findColAt(x1, y1);
        const colJ = findColAt(x2, y2);
        const colWI = colI ? (r === 0 ? colI.cx : colI.cy) : '';
        const colWJ = colJ ? (r === 0 ? colJ.cx : colJ.cy) : '';
        const colSizeI = colI ? `${colI.cx}×${colI.cy}` : '';
        const colSizeJ = colJ ? `${colJ.cx}×${colJ.cy}` : '';
        const colSrc =
          colI || colJ
            ? colI?.source === 'geometry' || colJ?.source === 'geometry'
              ? 'plan-geometry'
              : 'plan-label'
            : '';
        const hasOS = V.os || Boolean(e.os);

        previewBeams.push({
          x1,
          y1,
          x2,
          y2,
          label: spanLabel,
          axis,
          colI: colWI ? Number(colWI) : undefined,
          colJ: colWJ ? Number(colWJ) : undefined,
          hasOS,
        });

        ['End-I', 'Middle', 'End-J'].forEach((p, j) =>
          rows.push(
            [
              'DXF',
              spanLabel,
              axis,
              p,
              T.x[j],
              B.x[j],
              hasOS && j === 2 ? 'O/S' : V.x[j],
              0,
              0,
              Math.round((hi - lo) * 1000),
              s?.h || 500,
              s?.b || 300,
              colWI,
              colWJ,
              colSizeI,
              colSizeJ,
              colSrc,
            ].join(',')
          )
        );
      }
    }
  }

  for (const n of [...new Set(odd)]) warnings.push(n);

  const spansCount = (rows.length - 1) / 3;
  const geomCount = detectedColumns.filter((c) => c.source === 'geometry').length;
  const labelCount = detectedColumns.filter((c) => c.source === 'label').length;

  if (!spansCount) {
    warnings.push('No beam reinforcement values were recognized in the uploaded DXF files.');
  }
  if (!detectedColumns.length) {
    warnings.push(
      'No column rectangles or column labels were found in the plan; fallback column width will be used.'
    );
  }

  const minX = Math.min(...G[1].g, ...detectedColumns.map((c) => c.x - c.cx / 2000));
  const maxX = Math.max(...G[1].g, ...detectedColumns.map((c) => c.x + c.cx / 2000));
  const minY = Math.min(...G[0].g, ...detectedColumns.map((c) => c.y - c.cy / 2000));
  const maxY = Math.max(...G[0].g, ...detectedColumns.map((c) => c.y + c.cy / 2000));

  return {
    fileNames: files.map((f) => f.name),
    spansCount,
    xGridsCount: G[1].g.length,
    yGridsCount: G[0].g.length,
    columns: detectedColumns,
    geometryColumnsCount: geomCount,
    labelColumnsCount: labelCount,
    unitDetected,
    csv: rows.join('\n'),
    warnings,
    preview: {
      minX,
      maxX,
      minY,
      maxY,
      xGrids: G[1].g.map((pos, i) => ({ pos, name: G[1].names[i] })),
      yGrids: G[0].g.map((pos, i) => ({ pos, name: G[0].names[i] })),
      beams: previewBeams,
      columns: detectedColumns,
      unitDetected,
    },
  };
}
