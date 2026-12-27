import {
  AxisSummary,
  BarDiaPreference,
  BarScheduleRow,
  BeamStation,
  BeamTableParseResult,
  DesignParams,
  DetailedRun,
  DetailedSpan,
  ElevationBarCallout,
  ExtraBars,
  FailedBeamEntry,
  LayerCheckResult,
  LinkZoneResult,
  ManualBarChoice,
  RunBarOverrides,
  SideBarMode,
  StirrupScheduleRow,
  SupportExtra,
  TitleBlockData,
  ZoneInput,
} from '../types/beam';

export const getRunOverrideId = (story: string, axis: string, spanIds: string[]): string =>
  `${story}::${axis}::${spanIds.join(',')}`;

export const useSideBarsForHeight = (h: number, mode: SideBarMode): boolean =>
  mode === 'yes' || (mode === 'auto-800' && h >= 800);

export const BAR_DIAMETERS = [8, 10, 12, 14, 16, 20, 24] as const;

export const barArea = (p: number): number => (Math.PI * p * p) / 4;
export const MIN_TOP_THROUGH_AREA = 2 * barArea(14); // 307.88 mm² ≈ 308 mm² (2φ14 minimum)
export const roundUp = (v: number, s = 50): number => Math.ceil(v / s) * s;

export function parseBeamTable(rawText: string): BeamTableParseResult {
  const stations: BeamStation[] = [];
  const storiesSet = new Set<string>();
  let hasColumnWidths = false;

  let m: {
    s: number;
    l: number;
    p: number;
    t: number;
    b: number;
    v: number;
    a: number;
    len: number;
    d: number;
    w: number;
    at: number;
    al: number;
    ci: number;
    cj: number;
    csi: number;
    csj: number;
    csrc: number;
  } | null = null;

  let rowIdx = 0;
  for (const line of rawText.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const delim = line.includes('\t') ? '\t' : ',';
    const x = line.split(delim).map((s) => s.replace(/"/g, '').trim());
    const h = x.map((s) => s.toLowerCase().replace(/[^a-z]/g, ''));
    const find = (re: RegExp) => h.findIndex((s) => re.test(s));

    if (find(/^(label|beam)$/) >= 0 && find(/location|station/) >= 0) {
      m = {
        s: find(/^story/),
        l: find(/^(label|beam)$/),
        p: find(/location|station/),
        t: find(/astop|topas/),
        b: find(/asbot|botas|asbottom/),
        v: find(/vrebar|aswsv|aswsl|avs/),
        a: find(/^(axis|grid)$/),
        len: find(/^(length|span)/),
        d: find(/^depth/),
        w: find(/^width/),
        at: find(/^ats/),
        al: find(/^al$/),
        ci: find(/^colwidthi$|^coli$/),
        cj: find(/^colwidthj$|^colj$/),
        csi: find(/^colsizei$/),
        csj: find(/^colsizej$/),
        csrc: find(/^colsource$/),
      };
      if (m.ci >= 0 || m.cj >= 0) hasColumnWidths = true;
      continue;
    }

    if (!m || !x[m.l]) continue;
    const hasNumeric = [m.t, m.b, m.v].some(
      (idx) => idx >= 0 && x[idx] !== '' && (!Number.isNaN(Number(x[idx])) || /o\/s/i.test(x[idx]))
    );
    if (!hasNumeric) continue;

    const story = (m.s >= 0 ? x[m.s] : '') || '-';
    storiesSet.add(story);
    const axis = (m.a >= 0 ? x[m.a] : '') || story;
    const vRaw = m.v >= 0 ? x[m.v] || '' : '';
    const isOS = /o\/s/i.test(vRaw);
    const colWI = m.ci >= 0 && Number(x[m.ci]) > 0 ? Number(x[m.ci]) : undefined;
    const colWJ = m.cj >= 0 && Number(x[m.cj]) > 0 ? Number(x[m.cj]) : undefined;
    const rawSrc = m.csrc >= 0 ? x[m.csrc] : '';
    const colSource: BeamStation['colSource'] =
      rawSrc === 'plan-geometry' || rawSrc === 'plan-label' || rawSrc === 'manual'
        ? rawSrc
        : colWI || colWJ
          ? 'plan-geometry'
          : undefined;

    stations.push({
      id: `st-${rowIdx++}`,
      story,
      axis,
      label: x[m.l],
      location: m.p >= 0 ? x[m.p] : 'Middle',
      asTop: m.t >= 0 ? Number(x[m.t]) || 0 : 0,
      asBot: m.b >= 0 ? Number(x[m.b]) || 0 : 0,
      vRebar: isOS ? 0 : m.v >= 0 ? Number(vRaw) || 0 : 0,
      atS: m.at >= 0 ? Number(x[m.at]) || 0 : 0,
      al: m.al >= 0 ? Number(x[m.al]) || 0 : 0,
      lengthCc: m.len >= 0 && Number(x[m.len]) > 0 ? Number(x[m.len]) : 5000,
      depth: m.d >= 0 && Number(x[m.d]) > 0 ? Number(x[m.d]) : 500,
      width: m.w >= 0 && Number(x[m.w]) > 0 ? Number(x[m.w]) : 300,
      isOS,
      hasV: m.v >= 0,
      colWidthI: colWI,
      colWidthJ: colWJ,
      colSizeI: m.csi >= 0 && x[m.csi] ? x[m.csi] : undefined,
      colSizeJ: m.csj >= 0 && x[m.csj] ? x[m.csj] : undefined,
      colSource,
    });
  }

  return {
    stations,
    stories: [...storiesSet],
    hasColumnWidths,
  };
}

export function stationsToCsv(stations: BeamStation[]): string {
  const header =
    'Story,Label,Axis,Location,As Top,As Bottom,VRebar,At/s,Al,Length,Depth,Width,ColWidthI,ColWidthJ,ColSizeI,ColSizeJ,ColSource';
  const lines = stations.map((s) =>
    [
      s.story,
      s.label,
      s.axis,
      s.location,
      s.asTop,
      s.asBot,
      s.isOS ? 'O/S' : s.vRebar,
      s.atS,
      s.al,
      s.lengthCc,
      s.depth,
      s.width,
      s.colWidthI ?? '',
      s.colWidthJ ?? '',
      s.colSizeI ?? '',
      s.colSizeJ ?? '',
      s.colSource ?? '',
    ].join(',')
  );
  return [header, ...lines].join('\n');
}

function buildZones(rows: BeamStation[], includeSideBars: boolean): [ZoneInput, ZoneInput, ZoneInput] {
  const nums = rows.map((r) => parseFloat(r.location));
  const validNums = nums.filter((n) => !Number.isNaN(n));
  const lo = validNums.length ? Math.min(...validNums) : 0;
  const hi = validNums.length ? Math.max(...validNums) : 1;

  const z: [ZoneInput, ZoneInput, ZoneInput] = [0, 1, 2].map(() => ({
    t0: 0,
    b0: 0,
    t: 0,
    b: 0,
    v: 0,
    at: 0,
    al: 0,
    os: false,
    count: 0,
  })) as [ZoneInput, ZoneInput, ZoneInput];

  rows.forEach((r, i) => {
    const s = r.location.toLowerCase();
    let j: 0 | 1 | 2;
    if (/mid/.test(s)) j = 1;
    else if (/(^|[-_ ])i$/.test(s)) j = 0;
    else if (/(^|[-_ ])j$/.test(s)) j = 2;
    else {
      const q = ((nums[i] || 0) - lo) / (hi - lo || 1);
      j = q < 0.25 ? 0 : q > 0.75 ? 2 : 1;
    }
    z[j].count++;
    if (r.isOS) z[j].os = true;
    z[j].t0 = Math.max(z[j].t0, r.asTop);
    z[j].b0 = Math.max(z[j].b0, r.asBot);
    z[j].v = Math.max(z[j].v, r.vRebar);
    z[j].at = Math.max(z[j].at, r.atS);
    z[j].al = Math.max(z[j].al, r.al);
  });

  const divisor = includeSideBars ? 3 : 2;
  z.forEach((q) => {
    q.t = q.t0 + q.al / divisor;
    q.b = q.b0 + q.al / divisor;
  });

  return z;
}

export function buildAndDetailStory(
  stations: BeamStation[],
  story: string,
  params: DesignParams,
  runOverrides?: Record<string, RunBarOverrides>
): {
  runs: DetailedRun[];
  failed: FailedBeamEntry[];
  axisSummaries: AxisSummary[];
} {
  const storyStations = stations.filter((s) => s.story === story);
  const byAxis = new Map<string, Map<string, BeamStation[]>>();

  for (const s of storyStations) {
    if (!byAxis.has(s.axis)) byAxis.set(s.axis, new Map());
    const spanMap = byAxis.get(s.axis)!;
    if (!spanMap.has(s.label)) spanMap.set(s.label, []);
    spanMap.get(s.label)!.push(s);
  }

  const runs: DetailedRun[] = [];
  const failed: FailedBeamEntry[] = [];
  const axisSummaries: AxisSummary[] = [];
  let runNo = 0;

  for (const [axis, spanMap] of byAxis.entries()) {
    const groups: { label: string; rows: BeamStation[] }[][] = [[]];
    for (const [label, rows] of spanMap.entries()) {
      const hasOS = rows.some((r) => r.isOS);
      const first = rows[0];
      const usePlan = params.usePlanColumns;
      const colI = (usePlan && first.colWidthI) || params.colWidth;
      const colJ = (usePlan && first.colWidthJ) || params.colWidth;

      if (hasOS) {
        failed.push({
          axis,
          spanId: label,
          story,
          b: first.width,
          h: first.depth,
          lengthCc: first.lengthCc,
          colI,
          colJ,
          stations: rows,
          reason: 'Over-stressed (O/S) in shear or torsion in ETABS analysis. Increase section depth/width or revise framing.',
        });
        axisSummaries.push({
          key: `os-${axis}-${label}`,
          axis,
          label: `${axis} · ${label}`,
          spanCount: 1,
          status: 'os',
          sectionSummary: `${first.width}×${first.depth}`,
        });
        groups.push([]);
      } else {
        groups[groups.length - 1].push({ label, rows });
      }
    }

    for (const group of groups) {
      if (!group.length) continue;
      const ovId = getRunOverrideId(story, axis, group.map((g) => g.label));
      const detailed = detailRun(axis, story, group, ++runNo, params, runOverrides?.[ovId]);
      runs.push(detailed);
      axisSummaries.push({
        key: detailed.key,
        axis,
        label:
          group.length === 1
            ? `${axis} · ${group[0].label}`
            : `${axis} · ${group.map((g) => g.label).join(', ')}`,
        spanCount: group.length,
        status: detailed.warnings.length > 0 ? 'warning' : 'ok',
        sectionSummary: [...new Set(detailed.spans.map((s) => `${s.b}×${s.h}`))].join(' / '),
      });
    }
  }

  return { runs, failed, axisSummaries };
}

function detailRun(
  axis: string,
  story: string,
  group: { label: string; rows: BeamStation[] }[],
  runNumber: number,
  params: DesignParams,
  override?: RunBarOverrides
): DetailedRun {
  const {
    fck,
    fyk,
    cover: c,
    colWidth: defaultCol,
    usePlanColumns,
    linkDia: lk,
    aggregate: ag,
    sideBarMode,
    layerAdjustMode = 'upsize-dia',
    topContDia,
    topNegDia,
    botContDia,
    botExtraDia,
    sideBarDia,
  } = params;
  const W: string[] = [];

  const fctm = 0.3 * fck ** (2 / 3);
  const fctd = (0.7 * fctm) / 1.5;
  const fyd = fyk / 1.15;

  const fcd = (0.85 * fck) / 1.5;
  const lambda = fck <= 50 ? 0.8 : Math.max(0.5, 0.8 - (fck - 50) / 400);
  const eta = fck <= 50 ? 1.0 : Math.max(0.7, 1.0 - (fck - 50) / 200);
  const xLimRatio = 0.45; // EC2 ductility limit without compression steel
  const kBal = lambda * xLimRatio * (1 - 0.5 * lambda * xLimRatio);

  const lbd = (p: number, top: boolean, h: number): number =>
    roundUp(Math.max((p / 4) * (fyd / (2.25 * (top && h > 250 ? 0.7 : 1) * fctd)), 10 * p, 100));

  const lap = (p: number, top: boolean, h: number): number =>
    roundUp(Math.max(1.5 * lbd(p, top, h), 15 * p, 200));

  const endLeg = (p: number, top: boolean, h: number, colW: number): number =>
    roundUp(Math.max(lbd(p, top, h) - (colW - c), 12 * p), 10);

  const perLayer = (p: number, b: number): number => {
    const s = Math.max(p, ag + 5, 20);
    return Math.max(1, Math.floor((b - 2 * c - 2 * lk + s) / (p + s)));
  };

  // Exact bar row placement & area-weighted effective depth (EC2 Cl. 8.2 clear spacing)
  const evaluateLayers = (b: number, h: number, n0: number, p0: number, n1: number, p1: number) => {
    const bars = [...Array(Math.max(0, n0)).fill(p0), ...Array(Math.max(0, n1)).fill(p1)];
    if (!bars.length) {
      const y0 = c + lk + p0 / 2;
      const d0 = Math.max(100, h - y0);
      return { layers: 1, barsPerRow: [0], dSingle: d0, dActual: d0, centroidOffset: y0, provArea: 0 };
    }
    const pMax = Math.max(...bars);
    const minClear = Math.max(pMax, ag + 5, 20);
    const maxPerRow = perLayer(pMax, b);
    const rows: number[][] = [];
    for (let i = 0; i < bars.length; i += maxPerRow) {
      rows.push(bars.slice(i, i + maxPerRow));
    }

    let sumA = 0;
    let sumYSingle = 0;
    let sumYActual = 0;
    let rowOffset = 0;

    for (const row of rows) {
      const rowMaxDia = Math.max(...row);
      const yRow = c + lk + rowOffset + rowMaxDia / 2;
      for (const dia of row) {
        const area = barArea(dia);
        sumA += area;
        sumYSingle += area * (c + lk + dia / 2);
        sumYActual += area * yRow;
      }
      rowOffset += rowMaxDia + minClear;
    }

    const ySingle = sumYSingle / sumA;
    // When all bars fit in 1 layer, keep dSingle === dActual exactly (no spurious capacity shift)
    const yActual = rows.length === 1 ? ySingle : sumYActual / sumA;
    const dSingle = Math.max(100, h - ySingle);
    const dActual = Math.max(100, h - yActual);

    return {
      layers: rows.length,
      barsPerRow: rows.map((r) => r.length),
      dSingle,
      dActual,
      centroidOffset: yActual,
      provArea: sumA,
    };
  };

  // EC2 flexural capacity check when effective depth drops from single-layer dSingle to final dActual.
  // Only the flexural steel (reqFlex) scales with lever arm; axial/torsion steel (reqAxial) stays constant.
  const computeFlexuralAdjustedReq = (
    b: number,
    reqFlex: number,
    reqAxial: number,
    dSingle: number,
    dActual: number,
    provArea: number
  ) => {
    const reqSingle = reqFlex + reqAxial;
    if (reqFlex <= 0.01 || dActual >= dSingle - 0.01) {
      return {
        reqAdjusted: reqSingle,
        overReinforced: false,
        capacityRatio: reqSingle > 0 ? provArea / reqSingle : 1,
      };
    }

    const fs1 = reqFlex * fyd;
    const s1 = Math.min(fs1 / (eta * fcd * b), lambda * xLimRatio * dSingle);
    const z1 = dSingle - 0.5 * s1;
    const mEd = fs1 * z1;

    const kVal = mEd / (eta * fcd * b * dActual * dActual);
    const overReinforced = kVal > kBal;
    const z2 = overReinforced
      ? dActual * (1 - 0.5 * lambda * xLimRatio)
      : dActual * 0.5 * (1 + Math.sqrt(Math.max(0, 1 - 2 * kVal)));
    const reqFlex2 = mEd / (fyd * z2);
    const reqAdjusted = reqFlex2 + reqAxial;

    const provFlex = Math.max(0, provArea - reqAxial);
    const sProv = Math.min((provFlex * fyd) / (eta * fcd * b), lambda * xLimRatio * dActual);
    const zProv = dActual - 0.5 * sProv;
    const mRdProv = provFlex * fyd * zProv;
    const capacityRatio = mEd > 0 ? mRdProv / mEd : 1;

    return { reqAdjusted, overReinforced, capacityRatio };
  };

  // Build spans with per-support column widths (from DXF plan when available)
  const rawSpans = group.map(({ label, rows }) => {
    const f = rows[0];
    const useSide = useSideBarsForHeight(f.depth, sideBarMode);
    const z = buildZones(rows, useSide);
    if (z.some((q) => q.count === 0)) {
      W.push(`${label}: one or more zones (End-I, Middle, End-J) had no station row.`);
    }
    const colI = (usePlanColumns && f.colWidthI) || defaultCol;
    const colJ = (usePlanColumns && f.colWidthJ) || defaultCol;
    const colSourceI: DetailedSpan['colSourceI'] =
      usePlanColumns && f.colWidthI ? f.colSource || 'plan-geometry' : 'manual';
    const colSourceJ: DetailedSpan['colSourceJ'] =
      usePlanColumns && f.colWidthJ ? f.colSource || 'plan-geometry' : 'manual';
    const colSizeI = usePlanColumns && f.colSizeI ? f.colSizeI : `${colI}×${colI}`;
    const colSizeJ = usePlanColumns && f.colSizeJ ? f.colSizeJ : `${colJ}×${colJ}`;
    const clearSpan = Math.max(400, Math.round(f.lengthCc - (colI / 2 + colJ / 2)));
    const alMax = Math.max(...z.map((q) => q.al));
    const alSideReq = useSide ? alMax / 3 : 0;

    return {
      id: label,
      axis,
      clearSpan,
      lengthCc: f.lengthCc,
      b: f.width,
      h: f.depth,
      colI,
      colJ,
      colSizeI,
      colSizeJ,
      colSourceI,
      colSourceJ,
      zones: z,
      hasV: rows.some((r) => r.hasV),
      alMax,
      alSideReq,
    };
  });

  // Harmonize interior support column widths
  const supportCols: { width: number; size: string; source: DetailedSpan['colSourceI']; gridLabel: string }[] = [];
  const allHaveDash = rawSpans.every((s) => s.id.includes('-'));
  for (let i = 0; i <= rawSpans.length; i++) {
    const left = rawSpans[i - 1];
    const right = rawSpans[i];
    let width = defaultCol;
    let size = `${defaultCol}×${defaultCol}`;
    let source: DetailedSpan['colSourceI'] = 'manual';

    if (left && right) {
      width = Math.max(left.colJ, right.colI);
      source =
        left.colSourceJ !== 'manual' ? left.colSourceJ : right.colSourceI !== 'manual' ? right.colSourceI : 'manual';
      size = left.colJ >= right.colI ? left.colSizeJ : right.colSizeI;
    } else if (right) {
      width = right.colI;
      size = right.colSizeI;
      source = right.colSourceI;
    } else if (left) {
      width = left.colJ;
      size = left.colSizeJ;
      source = left.colSourceJ;
    }

    const gridLabel = allHaveDash
      ? `Grid ${i ? rawSpans[i - 1].id.split('-')[1] : rawSpans[0].id.split('-')[0]}`
      : `C${i + 1}`;
    supportCols.push({ width, size, source, gridLabel });
  }

  // Recompute clear spans using harmonized support widths
  rawSpans.forEach((s, i) => {
    s.colI = supportCols[i].width;
    s.colJ = supportCols[i + 1].width;
    s.clearSpan = Math.max(400, Math.round(s.lengthCc - (s.colI / 2 + s.colJ / 2)));
  });

  const asmin = (s: { b: number; h: number }) =>
    Math.max((0.26 * fctm) / fyk, 0.0013) * s.b * Math.max(100, s.h - c - lk - 10);

  const extra = (
    req: number,
    reqAxial: number,
    b: number,
    h: number,
    n0: number,
    p0: number,
    who: string,
    preferred: BarDiaPreference = 'auto',
    manualChoice?: ManualBarChoice
  ): ExtraBars & { layerCheck: LayerCheckResult } => {
    const axial = Math.max(0, Math.min(req, reqAxial));
    const reqFlex = Math.max(0, req - axial);

    // Respect explicit manual bar count/diameter selection before export (still run exact 2-layer EC2 check!)
    if (manualChoice && (manualChoice.n !== undefined || manualChoice.p !== undefined)) {
      const rem = req - n0 * barArea(p0);
      const baseDia =
        manualChoice.p !== undefined
          ? manualChoice.p
          : preferred !== 'auto'
            ? preferred
            : p0;
      const nManual =
        manualChoice.n !== undefined
          ? Math.max(0, Math.round(manualChoice.n))
          : rem <= 0
            ? 0
            : Math.ceil((rem - 0.01) / barArea(baseDia));
      const layout = evaluateLayers(b, h, n0, p0, nManual, baseDia);
      const adj = computeFlexuralAdjustedReq(b, reqFlex, axial, layout.dSingle, layout.dActual, layout.provArea);
      const fit = layout.layers <= 2;
      const layerCheck: LayerCheckResult = {
        layers: layout.layers,
        barsPerRow: layout.barsPerRow,
        dSingle: Math.round(layout.dSingle),
        dActual: Math.round(layout.dActual),
        centroidOffset: Math.round(layout.centroidOffset),
        reqSingle: Math.round(req),
        reqAdjusted: Math.round(adj.reqAdjusted),
        provArea: Math.round(layout.provArea),
        addedBars: 0,
        capacityRatio: adj.capacityRatio,
        overReinforced: adj.overReinforced,
        fit,
        isManual: true,
      };
      if (layout.provArea < adj.reqAdjusted - 0.01) {
        W.push(
          `${who} (manual): provided ${layerCheck.provArea} mm² is below required ${layerCheck.reqAdjusted} mm² (${layerCheck.layers}L, d=${layerCheck.dActual} mm).`
        );
      }
      if (adj.overReinforced) {
        W.push(
          `${who} (manual): section exceeds EC2 ductility limit (x/d > 0.45) at d=${layerCheck.dActual} mm.`
        );
      }
      if (!fit) {
        W.push(
          `${who} (manual): ${n0}φ${p0} + ${nManual}φ${baseDia} requires ${layerCheck.layers} layers and does not fit in two layers.`
        );
      }
      return { n: nManual, p: baseDia, fit, layerCheck };
    }

    const evaluateCandidate = (p: number, allowUpsize: boolean) => {
      const rem = req - n0 * barArea(p0);
      const initN = rem <= 0 ? 0 : Math.ceil((rem - 0.01) / barArea(p));
      let curP = p;
      let n = initN;
      let addedBars = 0;
      let upsizedFromDia: number | undefined;
      let upsizedToDia: number | undefined;

      let layout = evaluateLayers(b, h, n0, p0, n, curP);
      let adj = computeFlexuralAdjustedReq(b, reqFlex, axial, layout.dSingle, layout.dActual, layout.provArea);

      // Step 1: If final layout uses 2+ layers and reduced effective depth drops capacity below demand
      if (layout.layers > 1 && layout.provArea < adj.reqAdjusted - 0.01) {
        if (allowUpsize && n > 0 && layerAdjustMode === 'upsize-dia') {
          const higherDias = BAR_DIAMETERS.filter((d) => d > p && d >= 12);
          let resolved: { p: number; n: number; layout: typeof layout; adj: typeof adj } | null = null;

          // Prefer a higher diameter that restores 1 layer or satisfies demand without increasing bar count
          for (const candP of higherDias) {
            const minCount = Math.max(1, Math.min(n, Math.ceil((rem - 0.01) / barArea(candP))));
            let chosenCand: { p: number; n: number; layout: typeof layout; adj: typeof adj } | null = null;
            for (let tryN = minCount; tryN <= n; tryN++) {
              const candLayout = evaluateLayers(b, h, n0, p0, tryN, candP);
              const candAdj = computeFlexuralAdjustedReq(
                b,
                reqFlex,
                axial,
                candLayout.dSingle,
                candLayout.dActual,
                candLayout.provArea
              );
              if (candLayout.provArea >= candAdj.reqAdjusted - 0.01) {
                chosenCand = { p: candP, n: tryN, layout: candLayout, adj: candAdj };
                break;
              }
            }
            if (chosenCand) {
              if (chosenCand.layout.layers === 1) {
                resolved = chosenCand;
                break;
              }
              if (!resolved) resolved = chosenCand;
            }
          }

          if (resolved) {
            upsizedFromDia = p;
            upsizedToDia = resolved.p;
            curP = resolved.p;
            n = resolved.n;
            layout = resolved.layout;
            adj = resolved.adj;
          } else if (higherDias.length > 0) {
            // Even max diameter (φ24) at same count fell short -> jump to max diameter before falling back to +bars
            const maxD = higherDias[higherDias.length - 1];
            upsizedFromDia = p;
            upsizedToDia = maxD;
            curP = maxD;
            layout = evaluateLayers(b, h, n0, p0, n, curP);
            adj = computeFlexuralAdjustedReq(b, reqFlex, axial, layout.dSingle, layout.dActual, layout.provArea);
          }
        }

        // Step 2: Add bar(s) if still under capacity (add-bars mode, continuous-only, or even φ24 fell short)
        while (layout.layers > 1 && layout.provArea < adj.reqAdjusted - 0.01 && addedBars < 20) {
          if (adj.overReinforced && addedBars >= 2) break;
          n++;
          addedBars++;
          layout = evaluateLayers(b, h, n0, p0, n, curP);
          adj = computeFlexuralAdjustedReq(b, reqFlex, axial, layout.dSingle, layout.dActual, layout.provArea);
        }
      }

      const fit = layout.layers <= 2;
      const layerCheck: LayerCheckResult = {
        layers: layout.layers,
        barsPerRow: layout.barsPerRow,
        dSingle: Math.round(layout.dSingle),
        dActual: Math.round(layout.dActual),
        centroidOffset: Math.round(layout.centroidOffset),
        reqSingle: Math.round(req),
        reqAdjusted: Math.round(adj.reqAdjusted),
        provArea: Math.round(layout.provArea),
        addedBars,
        upsizedFromDia,
        upsizedToDia,
        capacityRatio: adj.capacityRatio,
        overReinforced: adj.overReinforced,
        fit,
      };
      return { n, p: curP, fit, layerCheck };
    };

    const emitLayerWarnings = (res: { n: number; p: number; fit: boolean; layerCheck: LayerCheckResult }) => {
      const lc = res.layerCheck;
      if (lc.upsizedFromDia && lc.upsizedToDia && lc.addedBars === 0) {
        W.push(
          lc.layers === 1
            ? `${who}: upsized extra bars φ${lc.upsizedFromDia}→φ${lc.upsizedToDia} to keep 1 layer (d=${lc.dActual} mm, prov ${lc.provArea} mm²) instead of adding bars.`
            : `${who}: ${lc.layers} layers reduced effective depth (${lc.dSingle}→${lc.dActual} mm); upsized extra bars φ${lc.upsizedFromDia}→φ${lc.upsizedToDia} (req ${lc.reqSingle}→${lc.reqAdjusted} mm², prov ${lc.provArea} mm²) instead of adding bars.`
        );
      } else if (lc.upsizedFromDia && lc.upsizedToDia && lc.addedBars > 0) {
        W.push(
          `${who}: ${lc.layers} layers reduced effective depth (${lc.dSingle}→${lc.dActual} mm); upsized φ${lc.upsizedFromDia}→φ${lc.upsizedToDia} and added +${lc.addedBars}φ${res.p} (req ${lc.reqSingle}→${lc.reqAdjusted} mm², prov ${lc.provArea} mm²).`
        );
      } else if (lc.addedBars > 0) {
        W.push(
          `${who}: ${lc.layers} layers reduced effective depth (${lc.dSingle}→${lc.dActual} mm); +${lc.addedBars}φ${res.p} added (req ${lc.reqSingle}→${lc.reqAdjusted} mm², prov ${lc.provArea} mm²).`
        );
      }
      if (lc.overReinforced) {
        W.push(
          `${who}: section exceeds EC2 ductility limit (x/d > 0.45) at ${lc.layers}-layer d=${lc.dActual} mm — increase depth/width or provide compression steel.`
        );
      }
      if (!res.fit) {
        W.push(
          `${who}: ${n0}φ${p0} + ${res.n}φ${res.p} requires ${lc.layers} layers and does not fit in two layers — increase section or bar diameter.`
        );
      }
    };

    if (preferred !== 'auto') {
      const chosen = evaluateCandidate(preferred, true);
      emitLayerWarnings(chosen);
      return chosen;
    }

    const rem = req - n0 * barArea(p0);
    if (rem <= 0) {
      const base = evaluateCandidate(p0, false);
      emitLayerWarnings(base);
      return base;
    }

    let best: ({ n: number; p: number; fit: boolean; layerCheck: LayerCheckResult } & { sc: number }) | null = null;
    for (const p of BAR_DIAMETERS.filter((d) => d >= 12)) {
      const cand = evaluateCandidate(p, false);
      const lc = cand.layerCheck;
      const sc =
        (cand.fit ? 0 : 1e7) +
        (lc.overReinforced ? 1e6 : 0) +
        (lc.capacityRatio < 1 ? 5e5 : 0) +
        (layerAdjustMode === 'upsize-dia' ? lc.addedBars * 5000 + (lc.layers - 1) * 800 : 0) +
        lc.provArea +
        cand.n * 40 +
        Math.abs(p - p0) * 5;
      if (!best || sc < best.sc) best = { ...cand, sc };
    }
    const chosen = best!;
    emitLayerWarnings(chosen);
    return { n: chosen.n, p: chosen.p, fit: chosen.fit, layerCheck: chosen.layerCheck };
  };

  // Continuous bar diameters along the beam run (engineer preference or auto)
  const pickContDia = (
    reqVal: number,
    minDia = 12
  ): number =>
    BAR_DIAMETERS.filter((p) => p >= minDia).find((p) => 2 * barArea(p) >= reqVal - 0.01) || 24;

  // Top throughout: strictly based on midspan top reinforcement area across the run
  // (excludes support negative moments, asmin, and bottom steel fraction);
  // mandatory minimum 2φ14 (308 mm²) when below 308 mm²
  const maxMidTopData = Math.max(...rawSpans.map((s) => s.zones[1].t));
  let pt: number;
  let runNt: number;
  if (maxMidTopData < MIN_TOP_THROUGH_AREA - 0.01) {
    if (topContDia === 'auto' || topContDia < 14) {
      if (topContDia !== 'auto' && topContDia < 14) {
        W.push(
          `Top throughout: non-negative steel (${Math.round(maxMidTopData)} mm²) is below 308 mm²; mandatory minimum 2φ14 provided.`
        );
      }
      pt = 14;
      runNt = 2;
    } else {
      pt = topContDia;
      runNt = 2;
    }
  } else {
    pt = topContDia !== 'auto' ? topContDia : pickContDia(maxMidTopData, 14);
    runNt = Math.max(2, Math.ceil((maxMidTopData - 0.01) / barArea(pt)));
  }

  if (override?.topCont?.p !== undefined) {
    pt = override.topCont.p;
  }
  if (override?.topCont?.n !== undefined) {
    runNt = Math.max(2, Math.round(override.topCont.n));
    if (runNt * barArea(pt) < MIN_TOP_THROUGH_AREA - 0.01) {
      W.push(
        `Top throughout (manual): ${runNt}φ${pt} (${Math.round(runNt * barArea(pt))} mm²) is below mandatory minimum 308 mm² (2φ14).`
      );
    }
  } else if (override?.topCont?.p !== undefined) {
    runNt = Math.max(2, Math.ceil((Math.max(maxMidTopData, MIN_TOP_THROUGH_AREA) - 0.01) / barArea(pt)));
  }

  const botThroughReq = (s: (typeof rawSpans)[number]) =>
    Math.max(asmin(s), 0.25 * s.zones[1].b, s.zones[0].b, s.zones[2].b);
  const maxBotContReq = Math.max(
    ...rawSpans.map((s) => Math.max(asmin(s), 0.6 * s.zones[1].b, s.zones[0].b, s.zones[2].b))
  );
  const pb =
    override?.botContDia !== undefined
      ? override.botContDia
      : botContDia !== 'auto'
        ? botContDia
        : pickContDia(maxBotContReq);

  const hookLen = Math.max(10 * lk, 75);

  const spans: DetailedSpan[] = rawSpans.map((s) => {
    const spanOv = override?.spans?.[s.id];
    const nc = (req: number, p: number) => Math.max(2, Math.ceil((req - 0.01) / barArea(p)));
    const nt = runNt; // Uniform continuous top bars through entire beam run
    const useSide = useSideBarsForHeight(s.h, sideBarMode);
    const midAxial = useSide ? s.zones[1].al / 3 : s.zones[1].al / 2;

    // Check top continuous bars at midspan for 2-layer effective depth loss
    const topContLayout = evaluateLayers(s.b, s.h, nt, pt, 0, pt);
    const topMidReq = s.zones[1].t;
    const topContAdj = computeFlexuralAdjustedReq(
      s.b,
      Math.max(0, topMidReq - midAxial),
      Math.min(topMidReq, midAxial),
      topContLayout.dSingle,
      topContLayout.dActual,
      topContLayout.provArea
    );
    const topContLayerCheck: LayerCheckResult = {
      layers: topContLayout.layers,
      barsPerRow: topContLayout.barsPerRow,
      dSingle: Math.round(topContLayout.dSingle),
      dActual: Math.round(topContLayout.dActual),
      centroidOffset: Math.round(topContLayout.centroidOffset),
      reqSingle: Math.round(topMidReq),
      reqAdjusted: Math.round(topContAdj.reqAdjusted),
      provArea: Math.round(topContLayout.provArea),
      addedBars: 0,
      capacityRatio: topContAdj.capacityRatio,
      overReinforced: topContAdj.overReinforced,
      fit: topContLayout.layers <= 2,
      isManual: override?.topCont?.n !== undefined || override?.topCont?.p !== undefined,
    };
    if (topContLayout.provArea < topContAdj.reqAdjusted - 0.01) {
      W.push(
        `${s.id} top through: ${nt}φ${pt} (${Math.round(topContLayout.provArea)} mm²) is below midspan req ${Math.round(topContAdj.reqAdjusted)} mm² (${topContLayout.layers}L, d=${Math.round(topContLayout.dActual)} mm).`
      );
    }

    // Bottom continuous bars: also verify 2-layer effective depth if continuous bars alone span 2 layers
    const bReqCont = botThroughReq(s);
    const govSupAxial = useSide
      ? Math.max(s.zones[0].al, s.zones[2].al) / 3
      : Math.max(s.zones[0].al, s.zones[2].al) / 2;
    let nb = spanOv?.nb !== undefined ? Math.max(2, Math.round(spanOv.nb)) : nc(bReqCont, pb);
    let nbAdded = 0;
    let nbLayout = evaluateLayers(s.b, s.h, nb, pb, 0, pb);
    let nbAdj = computeFlexuralAdjustedReq(
      s.b,
      Math.max(0, bReqCont - govSupAxial),
      Math.min(bReqCont, govSupAxial),
      nbLayout.dSingle,
      nbLayout.dActual,
      nbLayout.provArea
    );
    if (spanOv?.nb === undefined) {
      while (nbLayout.layers > 1 && nbLayout.provArea < nbAdj.reqAdjusted - 0.01 && nbAdded < 20) {
        if (nbAdj.overReinforced && nbAdded >= 2) break;
        nb++;
        nbAdded++;
        nbLayout = evaluateLayers(s.b, s.h, nb, pb, 0, pb);
        nbAdj = computeFlexuralAdjustedReq(
          s.b,
          Math.max(0, bReqCont - govSupAxial),
          Math.min(bReqCont, govSupAxial),
          nbLayout.dSingle,
          nbLayout.dActual,
          nbLayout.provArea
        );
      }
      if (nbAdded > 0) {
        W.push(
          `${s.id} bottom continuous: ${nbLayout.layers} layers reduced d (${Math.round(nbLayout.dSingle)}→${Math.round(nbLayout.dActual)} mm); +${nbAdded}φ${pb} added.`
        );
      }
    } else if (nbLayout.provArea < nbAdj.reqAdjusted - 0.01) {
      W.push(
        `${s.id} bottom continuous (manual): ${nb}φ${pb} (${Math.round(nbLayout.provArea)} mm²) is below required ${Math.round(nbAdj.reqAdjusted)} mm².`
      );
    }
    if (nt > 2 * perLayer(pt, s.b)) {
      W.push(`${s.id} top through: ${nt}φ${pt} does not fit in two layers — increase diameter or width.`);
    }
    if (nb > 2 * perLayer(pb, s.b)) {
      W.push(`${s.id} bottom continuous: ${nb}φ${pb} does not fit in two layers — increase diameter or width.`);
    }

    const botMidReq = Math.max(s.zones[1].b, asmin(s));
    const eb = extra(botMidReq, midAxial, s.b, s.h, nb, pb, `${s.id} bottom`, botExtraDia, spanOv?.botExtra);
    const botLayerCheck = eb.layerCheck;

    s.zones.forEach((q, zi) => {
      if (Math.max(q.t, q.b) > 0.04 * s.b * s.h) {
        W.push(`${s.id} ${['I', 'Middle', 'J'][zi]}: required As exceeds 0.04 Ac.`);
      }
    });

    // Use actual midspan bottom effective depth (accounts for 2 layers if present) for shear stirrups
    const d = Math.max(100, botLayerCheck.dActual);
    const links = [0, 1, 2].map((j): LinkZoneResult => {
      const at = s.zones[j].at;
      const rm = ((0.08 * Math.sqrt(fck)) / fyk) * s.b * 1000;
      let legs = s.b - 2 * c > Math.min(0.75 * d, 600) ? 4 : 2;
      const calcSpacing = () =>
        Math.min(
          (barArea(lk) / Math.max(s.zones[j].v / legs + at, rm / legs)) * 1000,
          0.75 * d,
          at > 0 ? Math.min((s.b + s.h) / 4, s.b) : 300
        );
      let sp = calcSpacing();
      if (sp < 75) {
        legs = 4;
        sp = calcSpacing();
      }
      if (sp < 75) {
        W.push(`${s.id} ${['I', 'Mid', 'J'][j]}: link spacing below 75 mm — increase link diameter.`);
      }
      const sFinal = Math.max(25, Math.floor(sp / 25) * 25);
      const outerW = s.b - 2 * c;
      const outerH = s.h - 2 * c;
      const innerW = legs === 4 ? roundUp(outerW / 3, 10) : 0;
      const cutLen = 2 * (outerW + outerH) + 2 * hookLen;
      const innerCutLen = innerW ? 2 * (innerW + outerH) + 2 * hookLen : 0;
      const num = Math.ceil((j === 1 ? 0.5 : 0.25) * s.clearSpan / sFinal) + (j ? 0 : 1);
      const weightKg = num * ((cutLen + innerCutLen) / 1000) * barArea(lk) * 0.00785;
      return {
        legs,
        s: sFinal,
        outerW,
        outerH,
        innerW,
        num,
        cutLen,
        innerCutLen,
        hookLen,
        weightKg,
      };
    }) as [LinkZoneResult, LinkZoneResult, LinkZoneResult];

    if (!s.hasV) W.push(`${s.id}: no shear data found — minimum links provided.`);

    // Side / skin bars: EC2 rule (h >= 800 mm requires <= 300 mm spacing) and torsion Al/3 when active
    const sideDia = sideBarDia !== 'auto' ? sideBarDia : s.alSideReq > 226 ? 16 : 12;
    const sidePerFace = useSide
      ? Math.max(
          s.alSideReq > 0 ? Math.ceil(s.alSideReq / (2 * barArea(sideDia))) : 0,
          s.h >= 800 ? Math.ceil((s.h - 100) / 300) - 1 : 0
        )
      : 0;

    return {
      ...s,
      d,
      nt,
      nb,
      eb,
      botLayerCheck,
      topContLayerCheck,
      sideDia,
      sidePerFace,
      links,
    };
  });

  // Support top extras (Total top at column = max(left, right); Total = throughout + negative)
  // Also checks final 2-layer effective depth and adds extra bar(s) if capacity drops below demand.
  const supports: SupportExtra[] = [];
  const throughProv = runNt * barArea(pt);
  for (let i = 0; i <= spans.length; i++) {
    const left = spans[i - 1];
    const right = spans[i];
    const adj = [left, right].filter(Boolean) as DetailedSpan[];
    const leftTopReq = left ? left.zones[2].t : 0;
    const rightTopReq = right ? right.zones[0].t : 0;
    const totalTopReq = Math.max(leftTopReq, rightTopReq, ...adj.map(asmin));
    const leftAxial = left ? left.zones[2].al / (useSideBarsForHeight(left.h, sideBarMode) ? 3 : 2) : 0;
    const rightAxial = right ? right.zones[0].al / (useSideBarsForHeight(right.h, sideBarMode) ? 3 : 2) : 0;
    const govAxial = rightTopReq >= leftTopReq ? rightAxial : leftAxial;
    const bMin = Math.min(...adj.map((s) => s.b));
    const hMin = Math.min(...adj.map((s) => s.h));
    const supManual = override?.supports?.[String(i)]?.topNeg;
    const ex = extra(totalTopReq, govAxial, bMin, hMin, runNt, pt, `Support ${supportCols[i].gridLabel}`, topNegDia, supManual);
    const topLayerCheck = ex.layerCheck;
    const adjTotalTopReq = Math.max(totalTopReq, topLayerCheck.reqAdjusted);
    const negReq = Math.max(0, adjTotalTopReq - throughProv);
    const negProv = ex.n * barArea(ex.p);
    const totalTopProv = throughProv + negProv;
    const calcLen = (side: DetailedSpan) => {
      const sideLayout = evaluateLayers(side.b, side.h, runNt, pt, ex.n, ex.p);
      return roundUp(
        Math.max(0.3 * Math.max(...adj.map((s) => s.clearSpan)), 1.125 * sideLayout.dActual + lbd(ex.p, true, side.h))
      );
    };
    supports.push({
      ...ex,
      lenLeft: left && ex.n > 0 ? calcLen(left) : 0,
      lenRight: right && ex.n > 0 ? calcLen(right) : 0,
      colWidth: supportCols[i].width,
      colSize: supportCols[i].size,
      colSource: supportCols[i].source,
      gridLabel: supportCols[i].gridLabel,
      leftTopReq,
      rightTopReq,
      totalTopReq: adjTotalTopReq,
      throughProv,
      negReq,
      negProv,
      totalTopProv,
      topLayerCheck,
    });
  }

  // Span X offsets from left edge of first column
  const xs: number[] = [];
  let cursor = supports[0].colWidth;
  spans.forEach((s, i) => {
    xs.push(cursor);
    cursor += s.clearSpan + supports[i + 1].colWidth;
  });
  const totalLength = cursor;
  const maxDepth = Math.max(...spans.map((s) => s.h));

  // Build Bar Bending Schedule
  const barSchedule: BarScheduleRow[] = [];
  const addBar = (
    mark: string,
    category: 'top' | 'bottom' | 'side',
    n: number,
    p: number,
    L: number,
    note: string,
    a = 0,
    b = 0
  ) => {
    const cleanL = Math.round(L);
    const weightKg = n * (cleanL / 1000) * barArea(p) * 0.00785;
    barSchedule.push({ mark, category, n, p, L: cleanL, note, a: Math.round(a), b: Math.round(b), weightKg });
  };

  // Bottom midspan extras
  spans.forEach((s, i) => {
    if (s.eb.n > 0) {
      const stopL = Math.round((i ? 0.1 : 0.08) * s.clearSpan);
      const stopR = Math.round((i < spans.length - 1 ? 0.1 : 0.08) * s.clearSpan);
      addBar(
        `Bottom extra ${s.id}`,
        'bottom',
        s.eb.n,
        s.eb.p,
        s.clearSpan - stopL - stopR,
        `Stop ${stopL} & ${stopR} mm from faces`
      );
    }
  });

  // Continuous top and bottom bars with 12 m stock bar laps
  const topLaps: { x: number; len: number; name: string }[] = [];
  const botLaps: { x: number; len: number; name: string }[] = [];
  const contBarLabels: ElevationBarCallout[] = [];

  (
    [
      { p: pt, n: runNt, isTop: true, label: 'Top through' },
      { p: pb, n: Math.min(...spans.map((s) => s.nb)), isTop: false, label: 'Bottom continuous' },
    ] as const
  ).forEach(({ p, n, isTop, label }) => {
    const legLeft = endLeg(p, isTop, maxDepth, supports[0].colWidth);
    const legRight = endLeg(p, isTop, maxDepth, supports[supports.length - 1].colWidth);
    const Lp = lap(p, isTop, maxDepth);
    const endX = totalLength - c;
    const where = isTop ? 'midspan' : 'support';
    const cand = isTop
      ? spans.map((s, i) => xs[i] + s.clearSpan / 2)
      : spans.slice(1).map((_, i) => xs[i + 1] - supports[i + 1].colWidth / 2);

    let from = c;
    let piece = 1;
    let prevAt = '';
    while (true) {
      const firstLeg = piece === 1 ? legLeft : 0;
      const rest = endX - from + firstLeg + legRight;
      if (rest <= 12000) {
        addBar(
          `${label} ${piece}`,
          isTop ? 'top' : 'bottom',
          n,
          p,
          rest,
          prevAt ? `From lap at ${prevAt}` : 'Full length',
          firstLeg,
          legRight
        );
        contBarLabels.push({
          category: isTop ? 'top' : 'bottom',
          label: `${n}φ${p} ${isTop ? 'top' : 'bot'} #${piece}: L=${(rest / 1000).toFixed(2)}m`,
          xStart: from,
          xEnd: endX,
          row: piece % 2,
        });
        break;
      }

      let q = cand.filter((v) => v - Lp / 2 > from && v + Lp / 2 - from + firstLeg <= 12000).pop();
      let name: string;
      if (q !== undefined) {
        const idx = cand.indexOf(q);
        name = isTop ? `${where} ${spans[idx].id}` : `${supports[idx + 1].gridLabel}`;
      } else {
        q = from + 12000 - firstLeg - Lp / 2;
        name = `${Math.round(q)} mm from left`;
        W.push(`${label}: no ${where} within 12 m stock length; lap placed at ${name}.`);
      }

      const barLen = q + Lp / 2 - from + firstLeg;
      addBar(
        `${label} ${piece}`,
        isTop ? 'top' : 'bottom',
        n,
        p,
        barLen,
        `Lap ${Lp} mm at ${name}`,
        firstLeg,
        0
      );
      contBarLabels.push({
        category: isTop ? 'top' : 'bottom',
        label: `${n}φ${p} ${isTop ? 'top' : 'bot'} #${piece}: L=${(barLen / 1000).toFixed(2)}m`,
        xStart: from,
        xEnd: q,
        row: piece % 2,
      });

      if (isTop) topLaps.push({ x: q, len: Lp, name });
      else botLaps.push({ x: q, len: Lp, name });

      from = q - Lp / 2;
      prevAt = name;
      piece++;
    }
  });

  // Additional continuous bottom bars for heavier spans
  const minNb = Math.min(...spans.map((s) => s.nb));
  spans.forEach((s) => {
    if (s.nb > minNb) {
      addBar(
        `Bottom added ${s.id}`,
        'bottom',
        s.nb - minNb,
        pb,
        s.clearSpan + Math.max(10 * pb, s.colI / 2) + Math.max(10 * pb, s.colJ / 2),
        'Anchored into supports'
      );
    }
  });

  // Torsion side bars (grouped across contiguous spans sharing torsion steel)
  let sIdx = 0;
  while (sIdx < spans.length) {
    if (spans[sIdx].sidePerFace === 0) {
      sIdx++;
      continue;
    }
    const startIdx = sIdx;
    let maxSn = spans[sIdx].sidePerFace;
    let maxSd = spans[sIdx].sideDia;
    while (sIdx + 1 < spans.length && spans[sIdx + 1].sidePerFace > 0) {
      sIdx++;
      maxSn = Math.max(maxSn, spans[sIdx].sidePerFace);
      maxSd = Math.max(maxSd, spans[sIdx].sideDia);
    }
    const endIdx = sIdx;
    const xStart = startIdx === 0 ? c : xs[startIdx] - Math.min(supports[startIdx].colWidth - c, lbd(maxSd, false, spans[startIdx].h));
    const xEnd =
      endIdx === spans.length - 1
        ? totalLength - c
        : xs[endIdx] + spans[endIdx].clearSpan + Math.min(supports[endIdx + 1].colWidth - c, lbd(maxSd, false, spans[endIdx].h));
    const spanLen = xEnd - xStart;
    const Lp = lap(maxSd, false, maxDepth);
    const pieces = Math.max(1, Math.ceil((spanLen - Lp) / (12000 - Lp)));
    const eachLen = (spanLen + (pieces - 1) * Lp) / pieces;
    const spanNames = startIdx === endIdx ? spans[startIdx].id : `${spans[startIdx].id}..${spans[endIdx].id}`;
    addBar(
      `Side bars ${spanNames}`,
      'side',
      2 * maxSn * pieces,
      maxSd,
      eachLen,
      `${maxSn} per side face, lap ${Lp} mm (torsion)`
    );
    sIdx++;
  }

  // Top extra bars over supports
  supports.forEach((e, i) => {
    if (!e.n) return;
    const isStart = i === 0;
    const isEnd = i === supports.length - 1;
    const refSpan = spans[i] || spans[i - 1];
    const bend = isStart || isEnd ? endLeg(e.p, true, refSpan.h, e.colWidth) : 0;
    const Lbar = isStart || isEnd ? (e.lenLeft || e.lenRight) + e.colWidth - c + bend : e.lenLeft + e.colWidth + e.lenRight;
    const note = `${
      isStart
        ? `${e.lenRight} mm from right face`
        : isEnd
          ? `${e.lenLeft} mm from left face`
          : `${e.lenLeft} left, ${e.lenRight} right of faces`
    }; ${
      e.topLayerCheck.layers > 1 || e.topLayerCheck.upsizedToDia
        ? `${e.topLayerCheck.layers}L d=${e.topLayerCheck.dActual}${e.topLayerCheck.layers > 1 ? ` (1L:${e.topLayerCheck.dSingle})` : ''}${e.topLayerCheck.upsizedFromDia && e.topLayerCheck.upsizedToDia ? ` φ${e.topLayerCheck.upsizedFromDia}→φ${e.topLayerCheck.upsizedToDia}` : ''}${e.topLayerCheck.addedBars > 0 ? ` +${e.topLayerCheck.addedBars}φ${e.p}` : ''}; `
        : ''
    }total top req ${Math.round(e.totalTopReq)}, prov ${Math.round(e.totalTopProv)} mm²`;
    addBar(`Top negative ${e.gridLabel}`, 'top', e.n, e.p, Lbar, note, isStart ? bend : 0, isEnd ? bend : 0);
  });

  // Stirrup schedule
  const stirrupSchedule: StirrupScheduleRow[] = [];
  spans.forEach((s) => {
    (['I', 'Middle', 'J'] as const).forEach((zLabel, j) => {
      const q = s.links[j];
      stirrupSchedule.push({
        spanId: s.id,
        zoneLabel: zLabel,
        dia: lk,
        spacing: q.s,
        legs: q.legs,
        num: q.num,
        outerCutLen: q.cutLen,
        innerCutLen: q.innerCutLen,
        weightKg: q.weightKg,
      });
    });
  });

  // Totals by diameter
  const weightByDia: Record<number, number> = {};
  let totalSteelKg = 0;
  let totalStirrupKg = 0;
  for (const r of barSchedule) {
    weightByDia[r.p] = (weightByDia[r.p] || 0) + r.weightKg;
    totalSteelKg += r.weightKg;
  }
  for (const st of stirrupSchedule) {
    weightByDia[st.dia] = (weightByDia[st.dia] || 0) + st.weightKg;
    totalStirrupKg += st.weightKg;
  }

  return {
    key: `run-${runNumber}-${axis}`,
    number: runNumber,
    axis,
    story,
    spans,
    supports,
    pt,
    pb,
    totalLength,
    maxDepth,
    totalSteelKg,
    totalStirrupKg,
    weightByDia,
    barSchedule,
    stirrupSchedule,
    topLaps,
    botLaps,
    contBarLabels,
    warnings: [...new Set(W)],
    paramsSnapshot: { ...params },
    assumedMidShear: spans.some((s) => s.zones[1].v === 300),
    lbd,
    lap,
    endLeg,
  };
}

export function exportSchedulesToCsv(
  runs: DetailedRun[],
  failed: FailedBeamEntry[],
  titleBlock: TitleBlockData
): string {
  const lines: string[] = [];
  lines.push(`Project,"${titleBlock.project}"`);
  lines.push(`Drawing,"${titleBlock.drawingTitle}",Drawing No.,"${titleBlock.drawingNumber}",Date,"${titleBlock.date}"`);
  lines.push('');

  for (const run of runs) {
    lines.push(`BEAM RUN ${run.number}: ${run.axis}`);
    const modeText =
      run.paramsSnapshot.sideBarMode === 'auto-800'
        ? 'Auto (h>=800mm)'
        : run.paramsSnapshot.sideBarMode === 'yes'
          ? 'Included (Al/3)'
          : 'Omitted (Al/2)';
    lines.push(
      `Parameters: fck=${run.paramsSnapshot.fck} MPa, fyk=${run.paramsSnapshot.fyk} MPa, cover=${run.paramsSnapshot.cover} mm, link=φ${run.paramsSnapshot.linkDia}, aggregate=${run.paramsSnapshot.aggregate} mm, sideBars=${modeText}`
    );
    lines.push('INPUT VALUES');
    lines.push('Span,Zone,b (mm),h (mm),Clear Span Ln (mm),Col I (mm),Col J (mm),As Top Raw,As Top Design,As Bot Raw,As Bot Design,Av/s,At/s,Al,Side Bar Req');
    for (const s of run.spans) {
      const useSide = useSideBarsForHeight(s.h, run.paramsSnapshot.sideBarMode);
      s.zones.forEach((z, j) => {
        lines.push(
          [
            s.id,
            ['I', 'Middle', 'J'][j],
            s.b,
            s.h,
            s.clearSpan,
            s.colI,
            s.colJ,
            z.t0,
            Math.round(z.t),
            z.b0,
            Math.round(z.b),
            z.v,
            z.at,
            z.al,
            useSide ? Math.round(z.al / 3) : 0,
          ].join(',')
        );
      });
    }
    lines.push('BAR SCHEDULE');
    lines.push('Mark,Bars,Diameter (mm),Length (mm),Bend a (mm),Bend b (mm),Weight (kg),Position');
    for (const r of run.barSchedule) {
      lines.push([`"${r.mark}"`, r.n, r.p, r.L, r.a, r.b, r.weightKg.toFixed(1), `"${r.note}"`].join(','));
    }
    lines.push('STIRRUP SCHEDULE');
    lines.push('Span,Zone,Dia (mm),Legs,Spacing (mm),Qty,Outer Cut (mm),Inner Cut (mm),Weight (kg)');
    for (const st of run.stirrupSchedule) {
      lines.push(
        [st.spanId, st.zoneLabel, st.dia, st.legs, st.spacing, st.num, st.outerCutLen, st.innerCutLen, st.weightKg.toFixed(1)].join(',')
      );
    }
    lines.push('');
  }

  if (failed.length) {
    lines.push('OVER-STRESSED (O/S) BEAMS - NOT DETAILED');
    lines.push('Axis,Span,Location,b,h,Length cc,As Top,As Bot,VRebar,At/s,Al');
    for (const f of failed) {
      for (const st of f.stations) {
        lines.push(
          [f.axis, f.spanId, st.location, f.b, f.h, f.lengthCc, st.asTop, st.asBot, st.isOS ? 'O/S' : st.vRebar, st.atS, st.al].join(',')
        );
      }
    }
  }

  return lines.join('\n');
}
