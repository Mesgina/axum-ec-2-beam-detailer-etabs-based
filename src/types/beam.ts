export type ZoneName = 'End-I' | 'Middle' | 'End-J';

export interface BeamStation {
  id: string;
  story: string;
  axis: string;
  label: string;
  location: string;
  asTop: number;
  asBot: number;
  vRebar: number;
  atS: number;
  al: number;
  lengthCc: number; // Center-to-center length (mm)
  depth: number; // h (mm)
  width: number; // b (mm)
  isOS: boolean;
  hasV: boolean;
  colWidthI?: number; // Column width at left support along beam axis (mm)
  colWidthJ?: number; // Column width at right support along beam axis (mm)
  colSizeI?: string; // e.g. "400×400"
  colSizeJ?: string; // e.g. "400×600"
  colSource?: 'plan-geometry' | 'plan-label' | 'manual';
}

export interface ZoneInput {
  t0: number; // Raw ETABS As top (mm²)
  b0: number; // Raw ETABS As bottom (mm²)
  t: number; // Design As top incl. Al/n3 (mm²)
  b: number; // Design As bottom incl. Al/n3 (mm²)
  v: number; // Av/s (mm²/m)
  at: number; // At/s (mm²/m)
  al: number; // Al (mm²)
  os: boolean;
  count: number;
}

export type BarDiaPreference = 'auto' | 8 | 10 | 12 | 14 | 16 | 20 | 24;
export type SideBarMode = 'auto-800' | 'yes' | 'no';
export type LayerAdjustMode = 'upsize-dia' | 'add-bars';

export interface DesignParams {
  fck: number; // MPa
  fyk: number; // MPa
  cover: number; // mm
  colWidth: number; // Default / fallback column width (mm)
  usePlanColumns: boolean; // Prefer column widths detected from DXF plan
  linkDia: number; // mm
  aggregate: number; // mm
  includeSideBars: boolean; // Effective fallback boolean (derived when sideBarMode is set)
  sideBarMode: SideBarMode; // 'auto-800': EC2 h >= 800 mm only; 'yes': always Al/3; 'no': always Al/2
  layerAdjustMode: LayerAdjustMode; // 'upsize-dia': increase bar diameter; 'add-bars': add extra bar(s)
  topContDia: BarDiaPreference; // Top throughout / continuous bar diameter
  topNegDia: BarDiaPreference; // Top negative (support extra) bar diameter
  botContDia: BarDiaPreference; // Bottom throughout / continuous bar diameter
  botExtraDia: BarDiaPreference; // Bottom midspan extra bar diameter
  sideBarDia: BarDiaPreference; // Torsion / deep-beam side bar diameter
}

export interface TitleBlockData {
  project: string;
  client: string;
  drawingTitle: string;
  drawnBy: string;
  checkedBy: string;
  drawingNumber: string;
  date: string;
}

export interface DetectedColumn {
  id: string;
  x: number; // m in DXF coords
  y: number; // m in DXF coords
  cx: number; // width along X in mm
  cy: number; // depth along Y in mm
  gridX?: string;
  gridY?: string;
  layer?: string;
  label?: string;
  source: 'geometry' | 'label';
}

export interface DxfPreviewBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label: string;
  axis: string;
  colI?: number;
  colJ?: number;
  hasOS?: boolean;
}

export interface DxfPlanPreview {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  xGrids: { pos: number; name: string }[];
  yGrids: { pos: number; name: string }[];
  beams: DxfPreviewBeam[];
  columns: DetectedColumn[];
  unitDetected: 'm' | 'mm';
}

export interface DxfParseReport {
  fileNames: string[];
  spansCount: number;
  xGridsCount: number;
  yGridsCount: number;
  columns: DetectedColumn[];
  geometryColumnsCount: number;
  labelColumnsCount: number;
  unitDetected: 'm' | 'mm';
  csv: string;
  warnings: string[];
  preview: DxfPlanPreview | null;
}

export interface LinkZoneResult {
  legs: number;
  s: number;
  outerW: number; // A0 = b - 2c
  outerH: number; // B = h - 2c
  innerW: number; // Ai (0 if 2-leg)
  num: number;
  cutLen: number;
  innerCutLen: number;
  hookLen: number;
  weightKg: number;
}

export interface LayerCheckResult {
  layers: number; // 1, 2, or 3+ if congested
  barsPerRow: number[]; // e.g. [5] or [5, 3]
  dSingle: number; // Assumed single-layer effective depth (mm)
  dActual: number; // Exact area-weighted effective depth of final bar layout (mm)
  centroidOffset: number; // Distance from tension face to steel centroid (mm)
  reqSingle: number; // Required As at single-layer dSingle (mm²)
  reqAdjusted: number; // Required As adjusted for final dActual (mm²)
  provArea: number; // Provided tension As (mm²)
  addedBars: number; // Extra bars added specifically due to 2-layer d reduction
  upsizedFromDia?: number; // Original bar diameter before 2-layer upsizing (mm)
  upsizedToDia?: number; // Higher bar diameter chosen to avoid adding bars (mm)
  capacityRatio: number; // M_Rd,actual / M_Ed
  overReinforced: boolean; // True if neutral axis exceeds EC2 ductility limit (x/d > 0.45)
  fit: boolean; // True if bars fit in <= 2 layers
  isManual?: boolean; // True if manually overridden by the engineer before export
}

export interface ManualBarChoice {
  n?: number;
  p?: number;
}

export interface RunBarOverrides {
  topCont?: ManualBarChoice; // Continuous top bars across the whole run (nt φ pt)
  botContDia?: number; // Continuous bottom bar diameter across the whole run (pb)
  spans?: Record<
    string, // span.id (e.g. 'A-B')
    {
      nb?: number; // Continuous bottom bar count for this span
      botExtra?: ManualBarChoice; // Bottom midspan extra (eb.n φ eb.p)
    }
  >;
  supports?: Record<
    string, // support index string ('0', '1', ...)
    {
      topNeg?: ManualBarChoice; // Top negative extra at this support (n φ p)
    }
  >;
}

export interface ExtraBars {
  n: number;
  p: number;
  fit: boolean;
  layerCheck?: LayerCheckResult;
}

export interface SupportExtra extends ExtraBars {
  lenLeft: number;
  lenRight: number;
  colWidth: number;
  colSize: string;
  colSource: 'plan-geometry' | 'plan-label' | 'manual';
  gridLabel: string;
  leftTopReq: number;
  rightTopReq: number;
  totalTopReq: number;
  throughProv: number;
  negReq: number;
  negProv: number;
  totalTopProv: number;
  topLayerCheck: LayerCheckResult;
}

export interface DetailedSpan {
  id: string;
  axis: string;
  clearSpan: number; // Ln (mm)
  lengthCc: number; // Center-to-center (mm)
  b: number;
  h: number;
  d: number;
  colI: number;
  colJ: number;
  colSizeI: string;
  colSizeJ: string;
  colSourceI: 'plan-geometry' | 'plan-label' | 'manual';
  colSourceJ: 'plan-geometry' | 'plan-label' | 'manual';
  zones: [ZoneInput, ZoneInput, ZoneInput];
  hasV: boolean;
  nt: number; // Continuous top bars count
  nb: number; // Continuous bottom bars count
  eb: ExtraBars; // Bottom midspan extras
  botLayerCheck: LayerCheckResult; // Midspan bottom layer & capacity check
  topContLayerCheck: LayerCheckResult; // Midspan top continuous layer & capacity check
  alMax: number; // Raw max Al across span
  alSideReq: number; // Al / 3 when side bars included, else 0
  sideDia: number; // mm (12 or 16)
  sidePerFace: number; // bars on EACH vertical side face
  links: [LinkZoneResult, LinkZoneResult, LinkZoneResult];
}

export interface BarScheduleRow {
  mark: string;
  category: 'top' | 'bottom' | 'side';
  n: number;
  p: number;
  L: number;
  note: string;
  a: number;
  b: number;
  weightKg: number;
}

export interface StirrupScheduleRow {
  spanId: string;
  zoneLabel: string;
  dia: number;
  spacing: number;
  legs: number;
  num: number;
  outerCutLen: number;
  innerCutLen: number;
  weightKg: number;
}

export interface ElevationBarCallout {
  category: 'top' | 'bottom' | 'side';
  label: string;
  xStart: number; // mm from left edge of left-most column
  xEnd: number;
  row: number;
  isLap?: boolean;
  lapLen?: number;
}

export interface DetailedRun {
  key: string;
  number: number;
  axis: string;
  story: string;
  spans: DetailedSpan[];
  supports: SupportExtra[];
  pt: number; // Continuous top bar diameter
  pb: number; // Continuous bottom bar diameter
  totalLength: number; // mm overall edge-to-edge of end columns
  maxDepth: number;
  totalSteelKg: number;
  totalStirrupKg: number;
  weightByDia: Record<number, number>;
  barSchedule: BarScheduleRow[];
  stirrupSchedule: StirrupScheduleRow[];
  topLaps: { x: number; len: number; name: string }[];
  botLaps: { x: number; len: number; name: string }[];
  contBarLabels: ElevationBarCallout[];
  warnings: string[];
  paramsSnapshot: DesignParams;
  assumedMidShear: boolean;
  lbd: (p: number, top: boolean, h: number) => number;
  lap: (p: number, top: boolean, h: number) => number;
  endLeg: (p: number, top: boolean, h: number, colW: number) => number;
}

export interface FailedBeamEntry {
  axis: string;
  spanId: string;
  story: string;
  b: number;
  h: number;
  lengthCc: number;
  colI: number;
  colJ: number;
  stations: BeamStation[];
  reason: string;
}

export interface AxisSummary {
  key: string;
  axis: string;
  label: string;
  spanCount: number;
  status: 'ok' | 'warning' | 'os';
  sectionSummary: string;
}

export interface BeamTableParseResult {
  stations: BeamStation[];
  stories: string[];
  hasColumnWidths: boolean;
}
