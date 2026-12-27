import {
  DetailedRun,
  DxfPlanPreview,
  FailedBeamEntry,
} from '../types/beam';

export interface BeamGroup {
  key: string;
  mark: string; // B1, B2, ...
  signature: string;
  representative: DetailedRun;
  members: DetailedRun[];
  qty: number;
  axesLabel: string; // e.g. "Axis B (4 to 3), Axis A'"
  spansLabel: string; // e.g. "4-3" or "A-B, B-C"
  sectionLabel: string; // e.g. "300×500"
  rebarSummary: string;
  steelPerRunKg: number;
  steelTotalKg: number;
}

export interface KeyPlanGridLine {
  name: string;
  pos: number; // meters
}

export interface KeyPlanBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  mark: string; // B1, B2, or O/S
  axis: string;
  spanLabel: string;
  section: string;
  bMm: number;
  hMm: number;
  lengthMm: number;
  isOS: boolean;
  isGrouped: boolean;
  qty: number;
}

export interface KeyPlanColumn {
  x: number;
  y: number;
  wMm: number;
  hMm: number;
}

export interface KeyPlanData {
  xGrids: KeyPlanGridLine[];
  yGrids: KeyPlanGridLine[];
  beams: KeyPlanBeam[];
  columns: KeyPlanColumn[];
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  source: 'dxf' | 'synthesized';
}

export function runSignature(run: DetailedRun): string {
  const spansKey = run.spans
    .map((s) =>
      [
        s.b,
        s.h,
        s.lengthCc,
        s.colI,
        s.colJ,
        s.nt,
        s.nb,
        s.eb.n,
        s.eb.p,
        s.sidePerFace,
        s.sideDia,
        ...s.links.map((l) => `${l.legs}L@${l.s}`),
      ].join(':')
    )
    .join('|');
  const supKey = run.supports
    .map((sup) => `${sup.n}d${sup.p}:${sup.lenLeft}:${sup.lenRight}:${sup.colWidth}`)
    .join('|');
  return `T${run.pt}|B${run.pb}|L${run.paramsSnapshot.linkDia}|${spansKey}||${supKey}`;
}

export function groupSimilarRuns(runs: DetailedRun[], enabled = true): BeamGroup[] {
  const buckets = new Map<string, DetailedRun[]>();

  for (const r of runs) {
    const sig = enabled ? runSignature(r) : `unique::${r.key}`;
    if (!buckets.has(sig)) buckets.set(sig, []);
    buckets.get(sig)!.push(r);
  }

  let idx = 1;
  const groups: BeamGroup[] = [];
  for (const [signature, members] of buckets.entries()) {
    const rep = members[0];
    const mark = `B${idx++}`;
    const qty = members.length;
    const steelPerRunKg = rep.totalSteelKg + rep.totalStirrupKg;
    const sectionLabel = [...new Set(rep.spans.map((s) => `${s.b}×${s.h}`))].join(' / ');
    const maxNeg = Math.max(...rep.supports.map((sup) => sup.n));
    const negDia = rep.supports.find((sup) => sup.n > 0)?.p || rep.pt;
    const topStr = `${rep.spans[0].nt}φ${rep.pt}${maxNeg > 0 ? ` + ${maxNeg}φ${negDia}` : ''}`;
    const maxBotExt = Math.max(...rep.spans.map((s) => s.eb.n));
    const botExtDia = rep.spans.find((s) => s.eb.n > 0)?.eb.p || rep.pb;
    const botStr = `${Math.min(...rep.spans.map((s) => s.nb))}φ${rep.pb}${
      maxBotExt > 0 ? ` + ${maxBotExt}φ${botExtDia}` : ''
    }`;
    const minSp = Math.min(...rep.spans.flatMap((s) => s.links.map((l) => l.s)));
    const maxSp = Math.max(...rep.spans.flatMap((s) => s.links.map((l) => l.s)));
    const linkStr =
      minSp === maxSp
        ? `φ${rep.paramsSnapshot.linkDia}@${minSp}`
        : `φ${rep.paramsSnapshot.linkDia}@${minSp}–${maxSp}`;

    groups.push({
      key: enabled ? `grp-${idx - 1}` : rep.key,
      mark,
      signature,
      representative: rep,
      members,
      qty,
      axesLabel: members.map((m) => m.axis).join(', '),
      spansLabel: rep.spans.map((s) => s.id).join(', '),
      sectionLabel,
      rebarSummary: `T: ${topStr} · B: ${botStr} · L: ${linkStr}`,
      steelPerRunKg,
      steelTotalKg: steelPerRunKg * qty,
    });
  }

  return groups;
}

function cleanAxisName(axis: string): string {
  // "Axis B (4 to 3)" -> "B", "Axis 3" -> "3", "Axis 1'" -> "1'"
  const m = axis.match(/^Axis\s+([^\s(]+)/i);
  return m ? m[1] : axis.trim();
}

function sortGridNames(names: string[], numericFirst: boolean): string[] {
  const parse = (n: string) => {
    const m = n.match(/^(\d+)('*)$/);
    if (m) return { isNum: true, num: Number(m[1]), prime: m[2].length, raw: n };
    const m2 = n.match(/^([A-Z])('*)$/i);
    if (m2) return { isNum: false, num: m2[1].toUpperCase().charCodeAt(0), prime: m2[2].length, raw: n };
    return { isNum: false, num: 999, prime: 0, raw: n };
  };
  return [...names].sort((a, b) => {
    const pa = parse(a);
    const pb = parse(b);
    if (pa.isNum && pb.isNum) {
      if (pa.num !== pb.num) return pb.num - pa.num; // 6,5,4,3,2,1 (top-to-bottom descending like ETABS)
      return pa.prime - pb.prime;
    }
    if (!pa.isNum && !pb.isNum) {
      if (pa.num !== pb.num) return pa.num - pb.num; // A, B, C left-to-right
      return pa.prime - pb.prime;
    }
    return numericFirst ? (pa.isNum ? -1 : 1) : pa.isNum ? 1 : -1;
  });
}

function isLetterAxis(name: string): boolean {
  return /^[A-Z]'+$|^[A-Z]$/i.test(name);
}

/**
 * Builds a complete Key Plan layout showing every beam mark, name, axis, and O/S status.
 * Uses exact DXF coordinates when a DXF plan is loaded, otherwise synthesizes a true-proportion
 * orthogonal framing grid from axis/span labels and center-to-center lengths.
 */
export function buildKeyPlanData(
  groups: BeamGroup[],
  failed: FailedBeamEntry[],
  dxfPreview?: DxfPlanPreview | null
): KeyPlanData {
  // Build lookup: `${axis}||${spanId}` -> { mark, isGrouped, qty, section, bMm, hMm, lengthMm, isOS }
  const lookup = new Map<
    string,
    {
      mark: string;
      isGrouped: boolean;
      qty: number;
      section: string;
      bMm: number;
      hMm: number;
      lengthMm: number;
      isOS: boolean;
    }
  >();
  for (const g of groups) {
    for (const m of g.members) {
      for (const s of m.spans) {
        lookup.set(`${m.axis}||${s.id}`, {
          mark: g.mark,
          isGrouped: g.qty > 1,
          qty: g.qty,
          section: `${s.b}×${s.h}`,
          bMm: s.b,
          hMm: s.h,
          lengthMm: s.lengthCc,
          isOS: false,
        });
      }
    }
  }
  failed.forEach((f, idx) => {
    lookup.set(`${f.axis}||${f.spanId}`, {
      mark: `O/S`,
      isGrouped: false,
      qty: 1,
      section: `${f.b}×${f.h}`,
      bMm: f.b,
      hMm: f.h,
      lengthMm: f.lengthCc,
      isOS: true,
    });
    // keep idx used if needed for deterministic key
    void idx;
  });

  // Path 1: Use exact DXF preview geometry when available & matches current spans
  if (dxfPreview && dxfPreview.beams.length > 0) {
    const matchedBeams: KeyPlanBeam[] = dxfPreview.beams.map((b) => {
      const info = lookup.get(`${b.axis}||${b.label}`);
      return {
        x1: b.x1,
        y1: b.y1,
        x2: b.x2,
        y2: b.y2,
        mark: info?.mark || (b.hasOS ? 'O/S' : '?'),
        axis: b.axis,
        spanLabel: b.label,
        section: info?.section || '',
        bMm: info?.bMm || 300,
        hMm: info?.hMm || 500,
        lengthMm: info?.lengthMm || Math.round(Math.hypot(b.x2 - b.x1, b.y2 - b.y1) * 1000),
        isOS: info ? info.isOS : Boolean(b.hasOS),
        isGrouped: info?.isGrouped || false,
        qty: info?.qty || 1,
      };
    });
    const matchedCount = matchedBeams.filter((b) => b.mark !== '?').length;
    if (matchedCount === lookup.size && matchedCount > 0) {
      return {
        xGrids: dxfPreview.xGrids,
        yGrids: dxfPreview.yGrids,
        beams: matchedBeams,
        columns: dxfPreview.columns.map((c) => ({
          x: c.x,
          y: c.y,
          wMm: c.cx,
          hMm: c.cy,
        })),
        minX: dxfPreview.minX,
        maxX: dxfPreview.maxX,
        minY: dxfPreview.minY,
        maxY: dxfPreview.maxY,
        source: 'dxf',
      };
    }
  }

  // Path 2: Synthesize orthogonal framing plan from beam stations (axis, span A-B, lengthCc)
  interface RawSeg {
    axis: string;
    axisShort: string;
    spanId: string;
    from: string;
    to: string;
    lenM: number;
    mark: string;
    section: string;
    bMm: number;
    hMm: number;
    isOS: boolean;
    isGrouped: boolean;
    qty: number;
    colI: number;
    colJ: number;
  }

  const segs: RawSeg[] = [];
  for (const g of groups) {
    for (const m of g.members) {
      for (const s of m.spans) {
        const parts = s.id.split('-');
        segs.push({
          axis: m.axis,
          axisShort: cleanAxisName(m.axis),
          spanId: s.id,
          from: parts[0] || 'I',
          to: parts[1] || 'J',
          lenM: s.lengthCc / 1000,
          mark: g.mark,
          section: `${s.b}×${s.h}`,
          bMm: s.b,
          hMm: s.h,
          isOS: false,
          isGrouped: g.qty > 1,
          qty: g.qty,
          colI: s.colI,
          colJ: s.colJ,
        });
      }
    }
  }
  for (const f of failed) {
    const parts = f.spanId.split('-');
    segs.push({
      axis: f.axis,
      axisShort: cleanAxisName(f.axis),
      spanId: f.spanId,
      from: parts[0] || 'I',
      to: parts[1] || 'J',
      lenM: f.lengthCc / 1000,
      mark: 'O/S',
      section: `${f.b}×${f.h}`,
      bMm: f.b,
      hMm: f.h,
      isOS: true,
      isGrouped: false,
      qty: 1,
      colI: f.colI,
      colJ: f.colJ,
    });
  }

  // Collect letter grid names (X direction) and numeric grid names (Y direction)
  const xNamesSet = new Set<string>();
  const yNamesSet = new Set<string>();
  const xSpacing = new Map<string, number>();
  const ySpacing = new Map<string, number>();

  for (const s of segs) {
    const axisIsLetter = isLetterAxis(s.axisShort);
    if (axisIsLetter) {
      xNamesSet.add(s.axisShort);
      yNamesSet.add(s.from);
      yNamesSet.add(s.to);
      ySpacing.set(`${s.from}-${s.to}`, s.lenM);
      ySpacing.set(`${s.to}-${s.from}`, s.lenM);
    } else {
      yNamesSet.add(s.axisShort);
      xNamesSet.add(s.from);
      xNamesSet.add(s.to);
      xSpacing.set(`${s.from}-${s.to}`, s.lenM);
      xSpacing.set(`${s.to}-${s.from}`, s.lenM);
    }
  }

  const xNames = sortGridNames([...xNamesSet], false);
  const yNames = sortGridNames([...yNamesSet], true);

  // Assign X coordinates: anchor main grids (A, B, C...) at exact span lengths first,
  // then insert primed sub-grids (A', B'...) inside their parent bay so A-B stays true length.
  const xPos = new Map<string, number>();
  const mainX = xNames.filter((n) => !n.includes("'"));
  const subX = xNames.filter((n) => n.includes("'"));
  let cx = 0;
  mainX.forEach((n, i) => {
    if (i > 0) {
      const prev = mainX[i - 1];
      const step = xSpacing.get(`${prev}-${n}`) ?? 5.5;
      cx += step;
    }
    xPos.set(n, cx);
  });
  subX.forEach((n) => {
    const base = n.replace(/'/g, '');
    const baseIdx = mainX.indexOf(base);
    const basePos = xPos.get(base);
    if (basePos !== undefined && baseIdx >= 0 && baseIdx + 1 < mainX.length) {
      const nextPos = xPos.get(mainX[baseIdx + 1])!;
      xPos.set(n, basePos + (nextPos - basePos) * 0.35);
    } else if (basePos !== undefined) {
      xPos.set(n, basePos + 2.5);
    } else {
      cx += 2.5;
      xPos.set(n, cx);
    }
  });

  // Assign Y coordinates (bottom to top so Axis 6 is at top, Axis 1' at bottom)
  const yPos = new Map<string, number>();
  let cy = 0;
  const yRev = [...yNames].reverse(); // bottom to top: 1', 1, 2, 3, 4, 5, 6
  yRev.forEach((n, i) => {
    if (i > 0) {
      const prev = yRev[i - 1];
      let step = ySpacing.get(`${prev}-${n}`);
      if (!step) step = prev.includes("'") || n.includes("'") ? 2.25 : 5.0;
      cy += step;
    }
    yPos.set(n, cy);
  });

  const beams: KeyPlanBeam[] = [];
  const colMap = new Map<string, KeyPlanColumn>();

  const registerCol = (x: number, y: number, wMm: number) => {
    const k = `${x.toFixed(2)},${y.toFixed(2)}`;
    if (!colMap.has(k)) {
      colMap.set(k, { x, y, wMm, hMm: wMm });
    }
  };

  for (const s of segs) {
    const axisIsLetter = isLetterAxis(s.axisShort);
    if (axisIsLetter) {
      const x = xPos.get(s.axisShort);
      const y1 = yPos.get(s.from);
      const y2 = yPos.get(s.to);
      if (x === undefined || y1 === undefined || y2 === undefined) continue;
      beams.push({
        x1: x,
        y1,
        x2: x,
        y2,
        mark: s.mark,
        axis: s.axis,
        spanLabel: s.spanId,
        section: s.section,
        bMm: s.bMm,
        hMm: s.hMm,
        lengthMm: Math.round(s.lenM * 1000),
        isOS: s.isOS,
        isGrouped: s.isGrouped,
        qty: s.qty,
      });
      registerCol(x, y1, s.colI);
      registerCol(x, y2, s.colJ);
    } else {
      const y = yPos.get(s.axisShort);
      const x1 = xPos.get(s.from);
      const x2 = xPos.get(s.to);
      if (y === undefined || x1 === undefined || x2 === undefined) continue;
      beams.push({
        x1,
        y1: y,
        x2,
        y2: y,
        mark: s.mark,
        axis: s.axis,
        spanLabel: s.spanId,
        section: s.section,
        bMm: s.bMm,
        hMm: s.hMm,
        lengthMm: Math.round(s.lenM * 1000),
        isOS: s.isOS,
        isGrouped: s.isGrouped,
        qty: s.qty,
      });
      registerCol(x1, y, s.colI);
      registerCol(x2, y, s.colJ);
    }
  }

  const xGrids: KeyPlanGridLine[] = xNames.map((n) => ({ name: n, pos: xPos.get(n) || 0 }));
  const yGrids: KeyPlanGridLine[] = yNames.map((n) => ({ name: n, pos: yPos.get(n) || 0 }));

  const minX = xGrids.length ? Math.min(...xGrids.map((g) => g.pos)) : 0;
  const maxX = xGrids.length ? Math.max(...xGrids.map((g) => g.pos)) : 10;
  const minY = yGrids.length ? Math.min(...yGrids.map((g) => g.pos)) : 0;
  const maxY = yGrids.length ? Math.max(...yGrids.map((g) => g.pos)) : 10;

  return {
    xGrids,
    yGrids,
    beams,
    columns: [...colMap.values()],
    minX,
    maxX,
    minY,
    maxY,
    source: 'synthesized',
  };
}
