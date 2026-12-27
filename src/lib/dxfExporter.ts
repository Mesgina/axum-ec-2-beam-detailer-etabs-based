import { DetailedRun, FailedBeamEntry, TitleBlockData } from '../types/beam';
import { BeamGroup, KeyPlanData } from './beamGrouper';
import { useSideBarsForHeight } from './ec2Engine';

interface DxfLayer {
  name: string;
  color: number; // ACI color index
  ltype: 'CONTINUOUS' | 'DASHED';
}

const LAYERS: DxfLayer[] = [
  { name: 'BORDER', color: 7, ltype: 'CONTINUOUS' },
  { name: 'CONCRETE', color: 7, ltype: 'CONTINUOUS' },
  { name: 'REBAR_TOP', color: 1, ltype: 'CONTINUOUS' },
  { name: 'REBAR_BOT', color: 5, ltype: 'CONTINUOUS' },
  { name: 'REBAR_SIDE', color: 30, ltype: 'DASHED' },
  { name: 'STIRRUPS', color: 3, ltype: 'CONTINUOUS' },
  { name: 'DIMS', color: 8, ltype: 'CONTINUOUS' },
  { name: 'TEXT', color: 7, ltype: 'CONTINUOUS' },
  { name: 'ALERT_OS', color: 1, ltype: 'CONTINUOUS' },
];

class DxfWriter {
  private out: string[] = [];

  private pair(code: number, value: string | number) {
    this.out.push(String(code), String(value));
  }

  private num(n: number): string {
    return (Math.round(n * 100) / 100).toString();
  }

  private sanitizeText(t: string): string {
    // R12 ASCII DXF safety: replace special unicode symbols with CAD-friendly equivalents
    return t
      .replace(/φ/g, '%%c')
      .replace(/×/g, 'x')
      .replace(/—/g, '-')
      .replace(/–/g, '-')
      .replace(/·/g, ' | ')
      .replace(/²/g, '2')
      .replace(/[^\x20-\x7E]/g, ' ');
  }

  header(minX: number, minY: number, maxX: number, maxY: number) {
    this.pair(0, 'SECTION');
    this.pair(2, 'HEADER');
    this.pair(9, '$ACADVER');
    this.pair(1, 'AC1009');
    this.pair(9, '$INSUNITS');
    this.pair(70, 4); // Millimeters
    this.pair(9, '$EXTMIN');
    this.pair(10, this.num(minX));
    this.pair(20, this.num(minY));
    this.pair(30, '0');
    this.pair(9, '$EXTMAX');
    this.pair(10, this.num(maxX));
    this.pair(20, this.num(maxY));
    this.pair(30, '0');
    this.pair(0, 'ENDSEC');

    // TABLES section (LTYPE + LAYER)
    this.pair(0, 'SECTION');
    this.pair(2, 'TABLES');

    // LTYPE table
    this.pair(0, 'TABLE');
    this.pair(2, 'LTYPE');
    this.pair(70, 2);
    // CONTINUOUS
    this.pair(0, 'LTYPE');
    this.pair(2, 'CONTINUOUS');
    this.pair(70, 0);
    this.pair(3, 'Solid line');
    this.pair(72, 65);
    this.pair(73, 0);
    this.pair(40, '0');
    // DASHED
    this.pair(0, 'LTYPE');
    this.pair(2, 'DASHED');
    this.pair(70, 0);
    this.pair(3, 'Dashed __ __ __');
    this.pair(72, 65);
    this.pair(73, 2);
    this.pair(40, '180');
    this.pair(49, '120');
    this.pair(49, '-60');
    this.pair(0, 'ENDTAB');

    // LAYER table
    this.pair(0, 'TABLE');
    this.pair(2, 'LAYER');
    this.pair(70, LAYERS.length);
    for (const l of LAYERS) {
      this.pair(0, 'LAYER');
      this.pair(2, l.name);
      this.pair(70, 0);
      this.pair(62, l.color);
      this.pair(6, l.ltype);
    }
    this.pair(0, 'ENDTAB');

    this.pair(0, 'ENDSEC');

    // ENTITIES section start
    this.pair(0, 'SECTION');
    this.pair(2, 'ENTITIES');
  }

  finish(): string {
    this.pair(0, 'ENDSEC');
    this.pair(0, 'EOF');
    return this.out.join('\n') + '\n';
  }

  line(x1: number, y1: number, x2: number, y2: number, layer: string, color?: number) {
    this.pair(0, 'LINE');
    this.pair(8, layer);
    if (color !== undefined) this.pair(62, color);
    this.pair(10, this.num(x1));
    this.pair(20, this.num(y1));
    this.pair(30, '0');
    this.pair(11, this.num(x2));
    this.pair(21, this.num(y2));
    this.pair(31, '0');
  }

  rect(x: number, y: number, w: number, h: number, layer: string, color?: number) {
    this.line(x, y, x + w, y, layer, color);
    this.line(x + w, y, x + w, y + h, layer, color);
    this.line(x + w, y + h, x, y + h, layer, color);
    this.line(x, y + h, x, y, layer, color);
  }

  circle(cx: number, cy: number, r: number, layer: string, color?: number) {
    this.pair(0, 'CIRCLE');
    this.pair(8, layer);
    if (color !== undefined) this.pair(62, color);
    this.pair(10, this.num(cx));
    this.pair(20, this.num(cy));
    this.pair(30, '0');
    this.pair(40, this.num(Math.max(1, r)));
  }

  text(
    x: number,
    y: number,
    content: string,
    height: number,
    layer = 'TEXT',
    align: 'left' | 'center' | 'right' = 'left',
    color?: number,
    rotationDeg = 0
  ) {
    const clean = this.sanitizeText(content);
    if (!clean.trim()) return;
    this.pair(0, 'TEXT');
    this.pair(8, layer);
    if (color !== undefined) this.pair(62, color);
    this.pair(10, this.num(x));
    this.pair(20, this.num(y));
    this.pair(30, '0');
    this.pair(40, this.num(height));
    this.pair(1, clean);
    if (rotationDeg !== 0) {
      this.pair(50, this.num(rotationDeg));
    }
    if (align !== 'left') {
      // Horizontal alignment: 1=center, 2=right; vertical: 2=middle
      this.pair(72, align === 'center' ? 1 : 2);
      this.pair(73, 0);
      this.pair(11, this.num(x));
      this.pair(21, this.num(y));
      this.pair(31, '0');
    }
  }

  dim(x1: number, x2: number, y: number, label: string | number, txtH = 95) {
    const tick = 55;
    this.line(x1, y, x2, y, 'DIMS');
    this.line(x1 - tick * 0.7, y - tick * 0.7, x1 + tick * 0.7, y + tick * 0.7, 'DIMS');
    this.line(x2 - tick * 0.7, y - tick * 0.7, x2 + tick * 0.7, y + tick * 0.7, 'DIMS');
    this.text((x1 + x2) / 2, y + 35, String(label), txtH, 'DIMS', 'center');
  }
}

function drawTable(
  dxf: DxfWriter,
  x0: number,
  yTop: number,
  title: string,
  headers: string[],
  rows: string[][],
  colWidths: number[],
  rowH: number,
  txtH: number,
  titleH = 140,
  layer = 'TEXT'
): number {
  const totalW = colWidths.reduce((a, b) => a + b, 0);
  dxf.text(x0, yTop - titleH * 0.85, title, titleH, layer, 'left');
  let y = yTop - titleH * 1.4;

  // Header row
  dxf.rect(x0, y - rowH, totalW, rowH, 'BORDER');
  let cx = x0;
  headers.forEach((h, i) => {
    dxf.text(cx + 35, y - rowH * 0.68, h, txtH, layer, 'left');
    cx += colWidths[i];
    if (i < headers.length - 1) dxf.line(cx, y, cx, y - rowH, 'BORDER');
  });
  y -= rowH;

  // Data rows
  rows.forEach((r) => {
    dxf.rect(x0, y - rowH, totalW, rowH, 'BORDER');
    let rx = x0;
    r.forEach((cell, i) => {
      dxf.text(rx + 35, y - rowH * 0.68, cell, txtH * 0.92, layer, 'left');
      rx += colWidths[i];
      if (i < r.length - 1) dxf.line(rx, y, rx, y - rowH, 'BORDER');
    });
    y -= rowH;
  });

  return y;
}

function drawSingleRunDxf(
  dxf: DxfWriter,
  run: DetailedRun,
  titleBlock: TitleBlockData,
  originX: number,
  originY: number,
  groupMeta?: { mark: string; qty: number; axesLabel: string }
): { width: number; height: number } {
  const { spans, supports, pt, pb, totalLength, maxDepth, paramsSnapshot: p } = run;
  const c = p.cover;
  const lk = p.linkDia;
  const ag = p.aggregate;

  // Sheet dimensions in model-space millimeters (generously scaled so everything is 1:1 readable)
  const contentW = Math.max(totalLength + 2000, 14500);
  const pad = 700;

  // Vertical layout moving downward from originY
  let y = originY;

  // Run Title & Design Parameters header
  const runHeading = groupMeta
    ? `${groupMeta.mark}${groupMeta.qty > 1 ? ` (QTY: ${groupMeta.qty} SIMILAR)` : ''} - ${groupMeta.axesLabel}  (${titleBlock.drawingNumber}-${run.number})  |  ${titleBlock.project || 'AXUM EC2 Beam Detailer(ETABS IMPORTED)'}`
    : `${run.axis}  (${titleBlock.drawingNumber}-${run.number})  |  ${titleBlock.project || 'AXUM EC2 Beam Detailer(ETABS IMPORTED)'}`;
  dxf.text(
    originX,
    y - 260,
    runHeading,
    220,
    'TEXT',
    'left'
  );
  dxf.text(
    originX,
    y - 445,
    'AXUM EC2 Beam Detailer(ETABS IMPORTED)  |  Eng. Mesgina Gebreegziabiher Haftu - Lecturer at Mekelle University, Structural Engineer (MSc)',
    95,
    'DIMS',
    'left'
  );
  y -= 560;
  const sideModeLabel =
    p.sideBarMode === 'auto-800'
      ? 'Auto (h >= 800mm only)'
      : p.sideBarMode === 'yes'
        ? 'Included (Al/3 each face)'
        : 'Omitted (Al/2 to T&B)';
  dxf.text(
    originX,
    y,
    `fck=${p.fck} MPa | fyk=${p.fyk} MPa | cover=${p.cover} mm | link=%%c${p.linkDia} mm | agg=${p.aggregate} mm | Side bars: ${sideModeLabel}`,
    115,
    'TEXT',
    'left'
  );
  y -= 175;
  dxf.text(
    originX,
    y,
    `Bar pref: T-through=${p.topContDia === 'auto' ? 'Auto' : '%%c' + p.topContDia} | T-neg=${
      p.topNegDia === 'auto' ? 'Auto' : '%%c' + p.topNegDia
    } | B-cont=${p.botContDia === 'auto' ? 'Auto' : '%%c' + p.botContDia} | B-ext=${
      p.botExtraDia === 'auto' ? 'Auto' : '%%c' + p.botExtraDia
    }${p.sideBarMode !== 'no' ? ` | Side=${p.sideBarDia === 'auto' ? 'Auto' : '%%c' + p.sideBarDia}` : ''}`,
    105,
    'TEXT',
    'left'
  );
  y -= 190;
  dxf.text(
    originX,
    y,
    `Support columns: ${supports
      .map((s) => `${s.gridLabel}=${s.colWidth}mm${s.colSource !== 'manual' ? '(plan)' : ''}`)
      .join(' | ')}`,
    105,
    'DIMS',
    'left'
  );
  y -= 280;

  // Legend
  const lgY = y;
  dxf.line(originX, lgY, originX + 380, lgY, 'REBAR_TOP');
  dxf.text(originX + 440, lgY - 30, 'Top steel', 95, 'TEXT');
  dxf.line(originX + 1400, lgY, originX + 1780, lgY, 'REBAR_BOT');
  dxf.text(originX + 1840, lgY - 30, 'Bottom steel', 95, 'TEXT');
  dxf.line(originX + 3100, lgY, originX + 3480, lgY, 'REBAR_SIDE');
  dxf.text(originX + 3540, lgY - 30, 'Side bars (torsion)', 95, 'TEXT');
  dxf.line(originX + 5200, lgY, originX + 5580, lgY, 'STIRRUPS');
  dxf.text(originX + 5640, lgY - 30, 'Stirrups / links', 95, 'TEXT');
  y -= 1250;

  // ===== ELEVATION (1:1 mm model space!) =====
  const elevX0 = originX + 600;
  const yBot = y - maxDepth;
  const yTop = y;

  dxf.text(originX, yTop + 880, 'ELEVATION (1:1 mm)', 150, 'TEXT');

  // Span offsets (mm from left edge of first column)
  const xs: number[] = [];
  let cursor = supports[0].colWidth;
  spans.forEach((s, i) => {
    xs.push(cursor);
    cursor += s.clearSpan + supports[i + 1].colWidth;
  });

  // Columns
  supports.forEach((sup, i) => {
    const colLeft = i === 0 ? 0 : xs[i - 1] + spans[i - 1].clearSpan;
    const cx = elevX0 + colLeft;
    dxf.rect(cx, yBot - 450, sup.colWidth, maxDepth + 900, 'CONCRETE');
    dxf.text(cx + sup.colWidth / 2, yBot - 680, sup.gridLabel, 110, 'TEXT', 'center');
    dxf.text(
      cx + sup.colWidth / 2,
      yBot - 820,
      `${sup.colWidth}${sup.colSource !== 'manual' ? '*' : ''}`,
      85,
      'DIMS',
      'center'
    );
  });

  // Spans
  spans.forEach((s, i) => {
    const ax = elevX0 + xs[i];
    const bx = ax + s.clearSpan;
    const sBot = yTop - s.h;

    dxf.line(ax, yTop, bx, yTop, 'CONCRETE');
    dxf.line(ax, sBot, bx, sBot, 'CONCRETE');

    // Stirrups across 3 zones
    [0, 1, 2].forEach((j) => {
      const zStart = ax + [0, 0.25, 0.75][j] * s.clearSpan;
      const zW = [0.25, 0.5, 0.25][j] * s.clearSpan;
      const l = s.links[j];
      const step = Math.max(l.s, 50);
      for (let sx = zStart + 40; sx < zStart + zW - 20; sx += step) {
        dxf.line(sx, sBot + c, sx, yTop - c, 'STIRRUPS');
      }
      dxf.text(
        zStart + zW / 2,
        sBot - 150,
        `${l.legs}L %%c${lk}@${l.s}`,
        90,
        'STIRRUPS',
        'center'
      );
    });

    // Section cut lines I, M, J
    (
      [
        ['I', 0.06],
        ['M', 0.5],
        ['J', 0.94],
      ] as const
    ).forEach(([zn, f]) => {
      const cx = ax + f * s.clearSpan;
      dxf.line(cx, yTop + 120, cx, sBot - 220, 'DIMS');
      dxf.text(cx, sBot - 330, `${zn}-${i + 1}`, 90, 'TEXT', 'center');
    });

    // Span labels
    dxf.text(
      (ax + bx) / 2,
      sBot - 520,
      `${s.id}: ${s.b}x${s.h}, Ln=${s.clearSpan}`,
      115,
      'TEXT',
      'center'
    );
    dxf.text((ax + bx) / 2, yTop + 130, `${s.nt}%%c${pt} top through`, 110, 'REBAR_TOP', 'center');
    dxf.text((ax + bx) / 2, sBot - 710, `${s.nb}%%c${pb} bottom`, 110, 'REBAR_BOT', 'center');

    // Bottom extra bar
    if (s.eb.n > 0) {
      const s1 = ax + (i ? 0.1 : 0.08) * s.clearSpan;
      const s2 = bx - (i < spans.length - 1 ? 0.1 : 0.08) * s.clearSpan;
      dxf.line(s1, sBot + c + 70, s2, sBot + c + 70, 'REBAR_BOT');
      dxf.text(
        (ax + bx) / 2,
        sBot - 870,
        `+${s.eb.n}%%c${s.eb.p}, L=${((s2 - s1) / 1000).toFixed(2)}m`,
        95,
        'REBAR_BOT',
        'center'
      );
    }

    // Side bars for torsion
    if (s.sidePerFace > 0) {
      const midY = (yTop + sBot) / 2;
      dxf.line(ax + 30, midY, bx - 30, midY, 'REBAR_SIDE');
      dxf.text(
        (ax + bx) / 2,
        sBot - 1030,
        `Side bars: ${2 * s.sidePerFace}%%c${s.sideDia} (${s.sidePerFace}/face)`,
        95,
        'REBAR_SIDE',
        'center'
      );
    }

    // Zone & clear span dimension lines
    dxf.dim(ax, ax + 0.25 * s.clearSpan, yBot - 1260, Math.round(0.25 * s.clearSpan));
    dxf.dim(
      ax + 0.25 * s.clearSpan,
      ax + 0.75 * s.clearSpan,
      yBot - 1260,
      Math.round(0.5 * s.clearSpan)
    );
    dxf.dim(ax + 0.75 * s.clearSpan, bx, yBot - 1260, Math.round(0.25 * s.clearSpan));
    dxf.dim(ax, bx, yBot - 1480, s.clearSpan);
    dxf.dim(
      ax - supports[i].colWidth / 2,
      bx + supports[i + 1].colWidth / 2,
      yBot - 1700,
      Math.round(s.clearSpan + supports[i].colWidth / 2 + supports[i + 1].colWidth / 2)
    );
  });

  // Column width dims & overall dim
  supports.forEach((sup, i) => {
    const colLeft = elevX0 + (i === 0 ? 0 : xs[i - 1] + spans[i - 1].clearSpan);
    dxf.dim(colLeft, colLeft + sup.colWidth, yBot - 1480, sup.colWidth);
  });
  dxf.dim(elevX0, elevX0 + totalLength, yBot - 1940, `Overall ${Math.round(totalLength)}`);

  // Continuous main top & bottom steel with end bends
  const xStartBar = elevX0 + c;
  const xEndBar = elevX0 + totalLength - c;
  const topBarY = yTop - c - pt / 2;
  const botBarY = yBot + c + pb / 2;

  dxf.line(xStartBar, yBot + 60, xStartBar, topBarY, 'REBAR_TOP');
  dxf.line(xStartBar, topBarY, xEndBar, topBarY, 'REBAR_TOP');
  dxf.line(xEndBar, topBarY, xEndBar, yBot + 60, 'REBAR_TOP');

  dxf.line(xStartBar + 15, yTop - 60, xStartBar + 15, botBarY, 'REBAR_BOT');
  dxf.line(xStartBar + 15, botBarY, xEndBar - 15, botBarY, 'REBAR_BOT');
  dxf.line(xEndBar - 15, botBarY, xEndBar - 15, yTop - 60, 'REBAR_BOT');

  // Top & bottom laps (offset double line for visibility in CAD)
  run.topLaps.forEach((lp) => {
    const lx1 = elevX0 + lp.x - lp.len / 2;
    const lx2 = elevX0 + lp.x + lp.len / 2;
    dxf.line(lx1, topBarY + 25, lx2, topBarY + 25, 'REBAR_TOP');
    dxf.text(elevX0 + lp.x, yTop + 310, `Top lap ${lp.len}`, 95, 'REBAR_TOP', 'center');
  });
  run.botLaps.forEach((lp) => {
    const lx1 = elevX0 + lp.x - lp.len / 2;
    const lx2 = elevX0 + lp.x + lp.len / 2;
    dxf.line(lx1, botBarY - 25, lx2, botBarY - 25, 'REBAR_BOT');
    dxf.text(elevX0 + lp.x, yBot - 1140, `Bot lap ${lp.len}`, 95, 'REBAR_BOT', 'center');
  });

  // Support top extra bars
  supports.forEach((sup, i) => {
    if (!sup.n) return;
    const isStart = i === 0;
    const isEnd = i === supports.length - 1;
    const faceL = i ? elevX0 + xs[i - 1] + spans[i - 1].clearSpan : elevX0 + sup.colWidth;
    const faceR = i < spans.length ? elevX0 + xs[i] : elevX0 + totalLength - sup.colWidth;
    const refSpan = spans[i] || spans[i - 1];
    const bend = isStart || isEnd ? run.endLeg(sup.p, true, refSpan.h, sup.colWidth) : 0;
    const barLen =
      isStart || isEnd
        ? (sup.lenLeft || sup.lenRight) + sup.colWidth - c + bend
        : sup.lenLeft + sup.colWidth + sup.lenRight;
    const ex1 = isStart ? xStartBar + 35 : faceL - sup.lenLeft;
    const ex2 = isEnd ? xEndBar - 35 : faceR + sup.lenRight;
    const ey = topBarY - 55;
    if (isStart) dxf.line(ex1, yBot + 90, ex1, ey, 'REBAR_TOP');
    dxf.line(ex1, ey, ex2, ey, 'REBAR_TOP');
    if (isEnd) dxf.line(ex2, ey, ex2, yBot + 90, 'REBAR_TOP');
    dxf.text(
      (ex1 + ex2) / 2,
      yTop + 490,
      `+${sup.n}%%c${sup.p}, L=${(barLen / 1000).toFixed(2)}m${bend ? ` (bend ${bend})` : ''}`,
      95,
      'REBAR_TOP',
      'center'
    );
    if (sup.lenLeft > 0) dxf.dim(faceL - sup.lenLeft, faceL, yTop + 690, sup.lenLeft);
    if (sup.lenRight > 0) dxf.dim(faceR, faceR + sup.lenRight, yTop + 690, sup.lenRight);
  });

  // ===== CROSS SECTIONS (2x exaggerated for crisp DXF readability or 1:1 mm) =====
  // Draw sections at 1:1 mm! (scaled 1.5x visually inside CAD? Better: exact 1:1 mm for engineering accuracy!)
  y = yBot - 2450;
  dxf.text(originX, y + 180, 'SECTIONS & STIRRUPS (1:1 mm)', 150, 'TEXT');
  let secX = originX;
  const maxSecH = maxDepth;
  const secGap = 850;
  const rowMaxW = contentW - 400;

  spans.forEach((span, sIdx) => {
    ([0, 1, 2] as const).forEach((zIdx) => {
      const boxW = span.b + 950;
      if (secX - originX + boxW > rowMaxW && secX > originX) {
        secX = originX;
        y -= maxSecH + 1750;
      }

      const sx = secX;
      const syBot = y - span.h;
      const syTop = y;

      // Concrete outline & dims
      dxf.rect(sx, syBot, span.b, span.h, 'CONCRETE');
      dxf.text(sx + span.b / 2, syTop + 55, String(span.b), 85, 'DIMS', 'center');
      dxf.text(sx + span.b + 45, syBot + span.h / 2, String(span.h), 85, 'DIMS', 'left');

      // Outer link
      const l = span.links[zIdx];
      dxf.rect(sx + c, syBot + c, span.b - 2 * c, span.h - 2 * c, 'STIRRUPS');
      // Inner link if 4-leg
      if (l.legs === 4 && l.innerW > 0) {
        dxf.rect(sx + span.b / 2 - l.innerW / 2, syBot + c, l.innerW, span.h - 2 * c, 'STIRRUPS');
      }
      // Hook lines
      dxf.line(sx + c + 25, syTop - c, sx + c + 70, syTop - c - 45, 'STIRRUPS');
      dxf.line(sx + c, syTop - c - 25, sx + c + 45, syTop - c - 70, 'STIRRUPS');

      // Bar circles helper
      const sup = zIdx === 1 ? null : supports[sIdx + (zIdx === 2 ? 1 : 0)];
      const tn = sup ? sup.n : 0;
      const tp = sup ? sup.p : pt;
      const bn = zIdx === 1 ? span.eb.n : 0;
      const bp = span.eb.p;

      const drawLayer = (n0: number, p0: number, n1: number, p1: number, isTop: boolean) => {
        const all = [...Array(n0).fill(p0), ...Array(n1).fill(p1)];
        const pMax = Math.max(p0, n1 > 0 ? p1 : p0);
        const minClear = Math.max(pMax, ag + 5, 20);
        const maxPerRow = Math.max(1, Math.floor((span.b - 2 * c - 2 * lk + minClear) / (pMax + minClear)));
        const rows: number[][] = [];
        for (let i = 0; i < all.length; i += maxPerRow) rows.push(all.slice(i, i + maxPerRow));
        const m = c + lk;
        let rowOffset = 0;
        rows.forEach((row) => {
          const rowMaxDia = Math.max(...row);
          const off = m + rowOffset + rowMaxDia / 2;
          rowOffset += rowMaxDia + minClear;
          row.forEach((dia, idx) => {
            const r = Math.max(dia / 2, 8);
            const cx =
              sx +
              m +
              r +
              (row.length > 1
                ? (idx * (span.b - 2 * m - 2 * r)) / (row.length - 1)
                : (span.b - 2 * m) / 2 - r);
            const cy = isTop ? syTop - off : syBot + off;
            dxf.circle(cx, cy, r, isTop ? 'REBAR_TOP' : 'REBAR_BOT');
          });
        });
      };

      drawLayer(span.nt, pt, tn, tp, true);
      drawLayer(span.nb, pb, bn, bp, false);

      // Side bars (torsion)
      if (span.sidePerFace > 0) {
        const m = c + lk;
        const rSide = Math.max(span.sideDia / 2, 8);
        for (let q = 0; q < span.sidePerFace; q++) {
          const cy = syBot + (span.h * (q + 1)) / (span.sidePerFace + 1);
          dxf.circle(sx + m + rSide, cy, rSide, 'REBAR_SIDE');
          dxf.circle(sx + span.b - m - rSide, cy, rSide, 'REBAR_SIDE');
        }
      }

      // Section labels
      dxf.text(sx, syBot - 140, `${span.id} ${['I', 'Mid', 'J'][zIdx]}`, 85, 'TEXT');
      dxf.text(
        sx,
        syBot - 260,
        `T: ${span.nt}%%c${pt}${tn ? ` + ${tn}%%c${tp}` : ''}`,
        75,
        'REBAR_TOP'
      );
      dxf.text(
        sx,
        syBot - 375,
        `B: ${span.nb}%%c${pb}${bn ? ` + ${bn}%%c${bp}` : ''}`,
        75,
        'REBAR_BOT'
      );
      dxf.text(
        sx,
        syBot - 490,
        `Side: ${span.sidePerFace > 0 ? `${2 * span.sidePerFace}%%c${span.sideDia}` : 'None'}`,
        75,
        span.sidePerFace > 0 ? 'REBAR_SIDE' : 'DIMS'
      );
      dxf.text(sx, syBot - 605, `${l.legs}L %%c${lk}@${l.s}`, 75, 'STIRRUPS');
      const lc = zIdx === 1 ? span.botLayerCheck : sup?.topLayerCheck || span.topContLayerCheck;
      const upsizeTxt =
        lc && lc.upsizedFromDia && lc.upsizedToDia ? ` %%c${lc.upsizedFromDia}->${lc.upsizedToDia}` : '';
      if (lc && (lc.layers > 1 || upsizeTxt)) {
        dxf.text(
          sx,
          syBot - 715,
          `${lc.layers}L d=${lc.dActual}${lc.layers > 1 ? ` (1L:${lc.dSingle})` : ''}${upsizeTxt}${lc.addedBars > 0 ? ` +${lc.addedBars}%%c${zIdx === 1 ? bp : tp}` : ''}`,
          68,
          lc.addedBars > 0 || upsizeTxt || !lc.fit ? 'REBAR_SIDE' : 'DIMS'
        );
      }

      // Link detail mini-sketch directly below section
      const lyTop = syBot - 780;
      const lW = l.outerW;
      const lH = l.outerH;
      dxf.rect(sx, lyTop - lH, lW, lH, 'STIRRUPS');
      dxf.text(sx + lW / 2, lyTop + 30, String(l.outerW), 65, 'DIMS', 'center');
      dxf.text(sx + lW + 30, lyTop - lH / 2, String(l.outerH), 65, 'DIMS', 'left');
      dxf.text(
        sx,
        lyTop - lH - 110,
        `L=${l.cutLen}mm (2x${l.hookLen})${l.innerW ? ` + inner ${l.innerW}x${l.outerH}` : ''}`,
        65,
        'STIRRUPS'
      );

      secX += Math.max(span.b + secGap, 1500);
    });
  });

  y -= maxSecH + 1950;

  // ===== SCHEDULES & FULL INPUT TABLE =====
  // Bar Bending Schedule
  const barRows = run.barSchedule.map((r) => [
    r.mark,
    `${r.n}%%c${r.p}`,
    `${(r.L / 1000).toFixed(2)}m`,
    r.a || r.b ? `a=${r.a}, b=${r.b}, L0=${r.L - r.a - r.b}` : `straight ${r.L}`,
    r.weightKg.toFixed(1),
    r.note,
  ]);
  const barCols = [1650, 800, 750, 1750, 650, 2600];
  let yLeft = drawTable(
    dxf,
    originX,
    y,
    `BAR BENDING SCHEDULE (Main Steel Subtotal: ${run.totalSteelKg.toFixed(1)} kg)`,
    ['Mark', 'Bars', 'Length', 'Shape (mm)', 'kg', 'Position'],
    barRows,
    barCols,
    220,
    85,
    130
  );
  yLeft -= 150;
  dxf.text(
    originX,
    yLeft,
    `Totals by dia: ${Object.entries(run.weightByDia)
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .map(([d, kg]) => `%%c${d}: ${kg.toFixed(1)}kg`)
      .join(' | ')} | COMBINED: ${(run.totalSteelKg + run.totalStirrupKg).toFixed(1)} kg`,
    95,
    'TEXT'
  );

  // Stirrup Schedule + Input Table side-by-side if wide enough, otherwise below
  const rightX = originX + 8600;
  const stirrupRows = run.stirrupSchedule.map((st) => [
    `${st.spanId} ${st.zoneLabel}`,
    `%%c${st.dia}@${st.spacing}, ${st.legs}L`,
    `${st.num}${st.innerCutLen ? ' sets' : ''}`,
    `${st.outerCutLen}${st.innerCutLen ? '+' + st.innerCutLen : ''}`,
    st.weightKg.toFixed(1),
  ]);
  let yRight = drawTable(
    dxf,
    rightX,
    y,
    `STIRRUP SCHEDULE (Links Subtotal: ${run.totalStirrupKg.toFixed(1)} kg)`,
    ['Span, Zone', 'Bar & Spacing', 'Qty', 'Cut L (mm)', 'kg'],
    stirrupRows,
    [1300, 1300, 700, 1200, 650],
    220,
    85,
    130
  );
  yRight -= 260;

  // Complete Input Values Table
  const inputRows: string[][] = [];
  run.spans.forEach((s) => {
    const useSide = useSideBarsForHeight(s.h, p.sideBarMode);
    s.zones.forEach((z, j) => {
      inputRows.push([
        `${s.id} ${['I', 'Mid', 'J'][j]}`,
        `${s.b}x${s.h}, ${s.clearSpan}`,
        `${s.colI}/${s.colJ}`,
        String(z.t0),
        String(Math.round(z.t)),
        String(z.b0),
        String(Math.round(z.b)),
        String(z.v),
        String(z.at),
        String(z.al),
        String(useSide ? Math.round(z.al / 3) : 0),
      ]);
    });
  });
  yRight = drawTable(
    dxf,
    rightX,
    yRight,
    `INPUT VALUES FOR ${run.axis} (ETABS + DESIGN)`,
    ['Zone', 'bxh, Ln', 'Col I/J', 'T raw', 'T des', 'B raw', 'B des', 'Av/s', 'At/s', 'Al', 'Side'],
    inputRows,
    [950, 1100, 750, 580, 580, 580, 580, 620, 580, 580, 560],
    210,
    78,
    130
  );
  yRight -= 240;

  const colCheckRows = run.supports.map((sup) => [
    sup.gridLabel,
    String(Math.round(sup.leftTopReq)),
    String(Math.round(sup.rightTopReq)),
    String(Math.round(sup.totalTopReq)),
    `${run.spans[0].nt}%%c${run.pt} (${Math.round(sup.throughProv)})`,
    String(Math.round(sup.negReq)),
    sup.n > 0 ? `+${sup.n}%%c${sup.p} (${Math.round(sup.negProv)})` : '-',
    String(Math.round(sup.totalTopProv)),
  ]);
  yRight = drawTable(
    dxf,
    rightX,
    yRight,
    'COLUMN TOP STEEL CHECK (TOTAL = THROUGH + NEGATIVE)',
    ['Support', 'Left Req', 'Right Req', 'Max Req', 'Through Prov', 'Neg Req', 'Neg Prov', 'Total Prov'],
    colCheckRows,
    [900, 720, 720, 720, 1250, 720, 1250, 760],
    210,
    78,
    130
  );

  const bottomY = Math.min(yLeft, yRight) - 420;
  const totalBlockW = Math.max(contentW, 16500);
  const totalBlockH = originY - bottomY + 350;

  // Outer sheet border + title block
  dxf.rect(originX - pad / 2, bottomY - 520, totalBlockW + pad, totalBlockH + 520, 'BORDER');
  dxf.line(originX - pad / 2, bottomY, originX + totalBlockW + pad / 2, bottomY, 'BORDER');
  dxf.text(
    originX,
    bottomY - 220,
    `Project: ${titleBlock.project || '-'}  |  Client: ${titleBlock.client || '-'}  |  Drawing: ${
      titleBlock.drawingTitle
    } - ${run.axis}`,
    105,
    'TEXT'
  );
  dxf.text(
    originX,
    bottomY - 400,
    `Dwg No: ${titleBlock.drawingNumber}-${run.number}  |  Drawn: ${titleBlock.drawnBy || '-'}  |  Checked: ${
      titleBlock.checkedBy || '-'
    }  |  Date: ${titleBlock.date || '-'}  |  Units: mm`,
    100,
    'TEXT'
  );

  return { width: totalBlockW + pad, height: totalBlockH + 1000 };
}

function drawFailedSheetDxf(
  dxf: DxfWriter,
  failed: FailedBeamEntry[],
  titleBlock: TitleBlockData,
  originX: number,
  originY: number
): { width: number; height: number } {
  const rows: string[][] = [];
  failed.forEach((f) => {
    f.stations.forEach((st, idx) => {
      rows.push([
        idx === 0 ? `${f.axis} ${f.spanId}` : '',
        st.location,
        `${f.b}x${f.h}`,
        String(f.lengthCc),
        `${f.colI}/${f.colJ}`,
        String(st.asTop),
        String(st.asBot),
        st.isOS ? 'O/S' : String(st.vRebar),
        String(st.atS),
        String(st.al),
      ]);
    });
  });

  const endY = drawTable(
    dxf,
    originX,
    originY - 250,
    `FAILURE WARNING: ${failed.length} BEAM(S) OVER-STRESSED (O/S) IN ETABS - NOT DETAILED`,
    ['Axis / Span', 'Location', 'bxh', 'L c-c', 'Col I/J', 'As Top', 'As Bot', 'Av/s', 'At/s', 'Al'],
    rows,
    [2100, 1000, 950, 900, 950, 850, 850, 900, 850, 850],
    240,
    95,
    160,
    'ALERT_OS'
  );
  const h = originY - endY + 400;
  dxf.rect(originX - 300, endY - 200, 11000, h, 'ALERT_OS');
  dxf.text(
    originX,
    endY - 120,
    `Drawing: ${titleBlock.drawingNumber}-OS  |  NOT FOR CONSTRUCTION - Increase section size and re-run ETABS.`,
    105,
    'ALERT_OS'
  );
  return { width: 11200, height: h + 300 };
}

function drawKeyPlanDxf(
  dxf: DxfWriter,
  keyPlan: KeyPlanData,
  groups: BeamGroup[],
  failed: FailedBeamEntry[],
  titleBlock: TitleBlockData,
  originX: number,
  originY: number
): { width: number; height: number } {
  const spanX = Math.max(1, keyPlan.maxX - keyPlan.minX);
  const spanY = Math.max(1, keyPlan.maxY - keyPlan.minY);
  const planW = 9000;
  const scale = Math.min(planW / spanX, 6800 / spanY); // meters -> DXF sheet units (proportional plan)
  const planH = spanY * scale;

  dxf.text(
    originX,
    originY - 260,
    `BEAM LAYOUT & KEY PLAN  (${titleBlock.drawingNumber}-00)  |  ${titleBlock.project || 'AXUM EC2 Beam Detailer(ETABS IMPORTED)'}`,
    210,
    'TEXT'
  );
  dxf.text(
    originX,
    originY - 460,
    'AXUM EC2 Beam Detailer(ETABS IMPORTED)  |  Eng. Mesgina Gebreegziabiher Haftu - Lecturer at Mekelle University, Structural Engineer (MSc)',
    95,
    'DIMS'
  );

  const px0 = originX + 700;
  const pyBot = originY - 900 - planH;
  const mapX = (x: number) => px0 + (x - keyPlan.minX) * scale;
  const mapY = (y: number) => pyBot + (y - keyPlan.minY) * scale;

  // Grids
  keyPlan.xGrids.forEach((g) => {
    const gx = mapX(g.pos);
    dxf.line(gx, pyBot - 350, gx, pyBot + planH + 350, 'DIMS');
    dxf.circle(gx, pyBot + planH + 520, 170, 'BORDER');
    dxf.text(gx, pyBot + planH + 470, g.name, 120, 'TEXT', 'center');
  });
  keyPlan.yGrids.forEach((g) => {
    const gy = mapY(g.pos);
    dxf.line(px0 - 350, gy, px0 + spanX * scale + 350, gy, 'DIMS');
    dxf.circle(px0 - 520, gy, 170, 'BORDER');
    dxf.text(px0 - 520, gy - 50, g.name, 120, 'TEXT', 'center');
  });

  // Double-line beams with true proportional width and parallel-aligned text
  keyPlan.beams.forEach((b) => {
    const x1 = mapX(b.x1);
    const y1 = mapY(b.y1);
    const x2 = mapX(b.x2);
    const y2 = mapY(b.y2);
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;
    const hw = Math.max(45, ((b.bMm / 1000) * scale) / 2);
    const layer = b.isOS ? 'ALERT_OS' : b.isGrouped ? 'STIRRUPS' : 'REBAR_BOT';

    // Double outer lines representing beam width b
    dxf.line(x1 + nx * hw, y1 + ny * hw, x2 + nx * hw, y2 + ny * hw, layer);
    dxf.line(x1 - nx * hw, y1 - ny * hw, x2 - nx * hw, y2 - ny * hw, layer);

    // Parallel upright rotation angle in DXF degrees (-90 < ang <= 90)
    let ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    if (ang > 90) ang -= 180;
    if (ang <= -90) ang += 180;
    const offSign = dx < -1e-6 || (Math.abs(dx) <= 1e-6 && dy < 0) ? -1 : 1;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const tx = mx + nx * offSign * (hw + 55);
    const ty = my + ny * offSign * (hw + 55);
    const bx = mx - nx * offSign * (hw + 125);
    const by = my - ny * offSign * (hw + 125);

    dxf.text(tx, ty, `${b.mark} ${b.spanLabel}`, 90, layer, 'center', undefined, ang);
    dxf.text(bx, by, `${b.bMm}x${b.hMm}`, 75, 'TEXT', 'center', undefined, ang);
  });

  // Columns with cross diagonals and size text
  keyPlan.columns.forEach((c) => {
    const w = Math.max(120, (c.wMm / 1000) * scale);
    const h = Math.max(120, (c.hMm / 1000) * scale);
    const cx = mapX(c.x);
    const cy = mapY(c.y);
    dxf.rect(cx - w / 2, cy - h / 2, w, h, 'CONCRETE');
    dxf.line(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2, 'CONCRETE');
    dxf.line(cx + w / 2, cy - h / 2, cx - w / 2, cy + h / 2, 'CONCRETE');
    dxf.text(cx + w / 2 + 30, cy + h / 2 + 25, `${c.wMm}x${c.hMm}`, 68, 'DIMS');
  });

  // Beam index & grouping schedule to the right of the plan
  const tableX = px0 + spanX * scale + 1100;
  const rows: string[][] = groups.map((g, idx) => [
    g.mark,
    `x${g.qty}`,
    g.axesLabel,
    g.spansLabel,
    g.sectionLabel,
    `${titleBlock.drawingNumber}-${idx + 1}`,
    g.steelTotalKg.toFixed(1),
  ]);
  failed.forEach((f) => {
    rows.push(['O/S', 'x1', f.axis, f.spanId, `${f.b}x${f.h}`, `${titleBlock.drawingNumber}-OS`, '-']);
  });
  const endTableY = drawTable(
    dxf,
    tableX,
    originY - 700,
    `BEAM INDEX & GROUPING SCHEDULE (${groups.length} UNIQUE MARKS)`,
    ['Mark', 'Qty', 'Axes / Names', 'Span(s)', 'bxh', 'Sheet', 'Total kg'],
    rows,
    [650, 520, 2250, 1200, 950, 900, 820],
    220,
    85,
    130
  );

  const bottomY = Math.min(pyBot - 600, endTableY - 300);
  const totalW = Math.max(tableX - originX + 7500, 17500);
  const totalH = originY - bottomY + 250;
  dxf.rect(originX - 350, bottomY - 350, totalW + 700, totalH + 350, 'BORDER');
  return { width: totalW + 700, height: totalH + 600 };
}

export function exportRunsToDxf(
  runs: DetailedRun[],
  failed: FailedBeamEntry[],
  titleBlock: TitleBlockData,
  groups?: BeamGroup[],
  keyPlan?: KeyPlanData | null
): string {
  const dxf = new DxfWriter();
  const effectiveRuns = groups ? groups.map((g) => g.representative) : runs;
  const estW = Math.max(18500, ...effectiveRuns.map((r) => r.totalLength + 2500));
  const estH = (effectiveRuns.length + (failed.length ? 1 : 0) + (keyPlan ? 1 : 0)) * 12500;
  dxf.header(-500, -estH, estW, 1000);

  let curY = 0;
  if (keyPlan && groups) {
    const dims = drawKeyPlanDxf(dxf, keyPlan, groups, failed, titleBlock, 0, curY);
    curY -= dims.height + 1600;
  }

  if (failed.length) {
    const dims = drawFailedSheetDxf(dxf, failed, titleBlock, 0, curY);
    curY -= dims.height + 1600;
  }

  if (groups) {
    for (const g of groups) {
      const dims = drawSingleRunDxf(dxf, g.representative, titleBlock, 0, curY, {
        mark: g.mark,
        qty: g.qty,
        axesLabel: g.axesLabel,
      });
      curY -= dims.height + 1800;
    }
  } else {
    for (const run of runs) {
      const dims = drawSingleRunDxf(dxf, run, titleBlock, 0, curY);
      curY -= dims.height + 1800;
    }
  }

  return dxf.finish();
}
