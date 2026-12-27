import React, { useEffect, useRef, useState } from 'react';
import { Download, Layers, Maximize2, Minus, Plus, RotateCcw } from 'lucide-react';
import { BeamGroup, KeyPlanData } from '../lib/beamGrouper';
import { exportRunsToDxf } from '../lib/dxfExporter';
import { useSideBarsForHeight } from '../lib/ec2Engine';
import { DetailedRun, FailedBeamEntry, RunBarOverrides, TitleBlockData } from '../types/beam';
import { BarShapeSvg, ElevationSvg, LinkDetailSvg, SectionSvg } from './DrawingSvg';
import { KeyPlanIndexTable, KeyPlanSvg } from './KeyPlanSheet';
import { SheetBarEditor } from './SheetBarEditor';

interface DrawingSheetsProps {
  groups: BeamGroup[];
  failed: FailedBeamEntry[];
  keyPlan: KeyPlanData;
  selectedKey: string | 'all' | 'key-plan';
  titleBlock: TitleBlockData;
  groupSimilar: boolean;
  onToggleGroupSimilar: (next: boolean) => void;
  compactMode: boolean;
  onToggleCompactMode: (next: boolean) => void;
  totalRunsCount: number;
  onExportCsv: () => void;
  overridesByRunId: Record<string, RunBarOverrides>;
  onUpdateGroupOverride: (
    group: BeamGroup,
    updater: (prev: RunBarOverrides | undefined) => RunBarOverrides | undefined
  ) => void;
  onResetGroupOverride: (group: BeamGroup) => void;
  onResetAllOverrides: () => void;
}

const SHEET_PX_WIDTH = 2245; // ~594mm at 96dpi

const TitleBlock: React.FC<{
  tb: TitleBlockData;
  axisLabel: string;
  drawingNo: string;
  scaleText: string;
  isOS?: boolean;
}> = ({ tb, axisLabel, drawingNo, scaleText, isOS }) => (
  <div className="a2-title-block">
    <div className="a2-title-cell">
      <span className="k">Project</span>
      <span className="v">{tb.project || '—'}</span>
    </div>
    <div className="a2-title-cell">
      <span className="k">Client</span>
      <span className="v">{tb.client || '—'}</span>
    </div>
    <div className="a2-title-cell">
      <span className="k">Drawing title</span>
      <span className="v">
        {tb.drawingTitle} — {axisLabel}
        {isOS ? ' — NOT FOR CONSTRUCTION (O/S)' : ''}
      </span>
    </div>
    <div className="a2-title-cell">
      <span className="k">Drawing no.</span>
      <span className="v">{drawingNo}</span>
    </div>
    <div className="a2-title-cell">
      <span className="k">Drawn by</span>
      <span className="v">{tb.drawnBy || '—'}</span>
    </div>
    <div className="a2-title-cell">
      <span className="k">Checked by</span>
      <span className="v">{tb.checkedBy || '—'}</span>
    </div>
    <div className="a2-title-cell">
      <span className="k">Date</span>
      <span className="v">{tb.date || '—'}</span>
    </div>
    <div className="a2-title-cell">
      <span className="k">Scale</span>
      <span className="v">{scaleText}</span>
    </div>
  </div>
);

const ScaledSheetWrapper: React.FC<{ scale: number; children: React.ReactNode }> = ({
  scale,
  children,
}) => {
  const heightPx = Math.round(1587 * scale); // ~420mm at 96dpi
  return (
    <div
      className="print-only-sheet-wrap mb-5 overflow-hidden"
      style={{
        width: `${Math.round(SHEET_PX_WIDTH * scale)}px`,
        height: `${heightPx}px`,
      }}
    >
      <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: '594mm', height: '420mm' }}>
        {children}
      </div>
    </div>
  );
};

const CompactEtabsTable: React.FC<{ run: DetailedRun; dense?: boolean }> = ({ run, dense }) => {
  const hasAt = run.spans.some((s) => s.zones.some((z) => z.at > 0));
  const hasAl = run.spans.some((s) => s.zones.some((z) => z.al > 0));
  const padCls = dense ? 'px-1.5 py-0.5' : 'px-2 py-0.5';
  const txtCls = dense ? 'text-[8.5px]' : 'text-[9.5px]';

  return (
    <div className={dense ? 'mb-0' : 'mb-1'}>
      <div className={`${dense ? 'text-[9.5px]' : 'text-[10.5px]'} font-bold text-slate-900 mb-0.5`}>
        Input (ETABS values)
      </div>
      <table className={`w-auto border-collapse ${txtCls} font-mono tabular-nums`}>
        <thead>
          <tr className="bg-slate-100">
            <th className={`border border-slate-400 ${padCls} text-left font-sans font-semibold`}>
              Span, zone
            </th>
            {run.spans.map((s) =>
              (['I', 'M', 'J'] as const).map((zLbl) => (
                <th
                  key={`${s.id}-${zLbl}`}
                  className={`border border-slate-400 ${padCls} text-right font-semibold whitespace-nowrap`}
                >
                  {s.id} {zLbl}
                </th>
              ))
            )}
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className={`border border-slate-400 ${padCls} font-sans font-medium text-red-800 whitespace-nowrap`}>
              As top mm²
            </td>
            {run.spans.map((s) =>
              s.zones.map((z, j) => (
                <td key={`${s.id}-t-${j}`} className={`border border-slate-400 ${padCls} text-right`}>
                  {z.t0}
                </td>
              ))
            )}
          </tr>
          <tr>
            <td className={`border border-slate-400 ${padCls} font-sans font-medium text-blue-800 whitespace-nowrap`}>
              As bottom mm²
            </td>
            {run.spans.map((s) =>
              s.zones.map((z, j) => (
                <td key={`${s.id}-b-${j}`} className={`border border-slate-400 ${padCls} text-right`}>
                  {z.b0}
                </td>
              ))
            )}
          </tr>
          <tr>
            <td className={`border border-slate-400 ${padCls} font-sans font-medium text-green-800 whitespace-nowrap`}>
              Shear+torsion mm²/m
            </td>
            {run.spans.map((s) =>
              s.zones.map((z, j) => (
                <td key={`${s.id}-v-${j}`} className={`border border-slate-400 ${padCls} text-right`}>
                  {z.v}
                </td>
              ))
            )}
          </tr>
          {hasAt && (
            <tr>
              <td className={`border border-slate-400 ${padCls} font-sans font-medium whitespace-nowrap`}>
                At/s mm²/m
              </td>
              {run.spans.map((s) =>
                s.zones.map((z, j) => (
                  <td key={`${s.id}-at-${j}`} className={`border border-slate-400 ${padCls} text-right`}>
                    {z.at}
                  </td>
                ))
              )}
            </tr>
          )}
          {hasAl && (
            <tr>
              <td className={`border border-slate-400 ${padCls} font-sans font-medium text-amber-800 whitespace-nowrap`}>
                Al mm²
              </td>
              {run.spans.map((s) =>
                s.zones.map((z, j) => (
                  <td key={`${s.id}-al-${j}`} className={`border border-slate-400 ${padCls} text-right`}>
                    {z.al}
                  </td>
                ))
              )}
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

const RunParamStrip: React.FC<{ group: BeamGroup }> = ({ group }) => {
  const run = group.representative;
  const ps = run.paramsSnapshot;
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-3 pb-1.5 border-b border-slate-300 text-[10.5px]">
      <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-0.5">
        <span className="font-bold text-sm text-slate-900">
          {group.mark}
          {group.qty > 1 && (
            <span className="ml-1.5 text-xs font-mono text-teal-800">
              (×{group.qty} similar)
            </span>
          )}
        </span>
        <span className="font-semibold text-slate-800">{group.axesLabel}</span>
        <span className="text-slate-600 font-mono tabular-nums">
          fck=<strong className="text-slate-900">{ps.fck}</strong> fyk=
          <strong className="text-slate-900">{ps.fyk}</strong> c=
          <strong className="text-slate-900">{ps.cover}</strong>mm link=
          <strong className="text-slate-900">φ{ps.linkDia}</strong> agg=
          <strong className="text-slate-900">{ps.aggregate}</strong>
        </span>
        <span className="text-slate-600 font-mono">
          Side bars:{' '}
          <strong className={ps.sideBarMode === 'no' ? 'text-slate-900' : 'text-amber-800'}>
            {ps.sideBarMode === 'auto-800'
              ? 'EC2: h ≥ 800 mm only'
              : ps.sideBarMode === 'yes'
                ? 'Included (Al/3)'
                : 'Omitted (Al/2)'}
          </strong>
        </span>
      </div>
      <div className="font-mono text-[9.5px] text-slate-600 tabular-nums">
        Supports:{' '}
        {run.supports
          .map((s) => `${s.gridLabel}: ${s.colWidth}mm${s.colSource !== 'manual' ? '*' : ''}`)
          .join(' · ')}
      </div>
    </div>
  );
};

const EngineeringBasisLine: React.FC<{ run: DetailedRun; group: BeamGroup }> = ({ run, group }) => {
  const ps = run.paramsSnapshot;
  return (
    <div className="pt-1.5 border-t border-slate-300 text-[9px] text-slate-600 leading-snug">
      Basis: EC2 8.4/8.7 (α6=1.5, αct=1.0). Top through steel ({run.spans[0].nt}φ{run.pt}) is identical at midspan and every support, sized from midspan top area with mandatory minimum 2φ14 (308 mm²).{' '}
      {ps.sideBarMode === 'auto-800'
        ? 'Side bars only for h ≥ 800 mm (≤ 300 mm spacing, Al/3 split); below 800 mm separate Al is split Al/2 top & bottom.'
        : ps.sideBarMode === 'yes'
          ? 'Torsion Al split equally (Al/3) to top, bottom, and side bars.'
          : 'Side bars omitted; torsion Al split Al/2 top & bottom.'}{' '}
      {group.qty > 1
        ? `Applies identically to ${group.qty} runs (${group.axesLabel}). Total steel across all ${group.qty} runs: ${group.steelTotalKg.toFixed(1)} kg. `
        : ''}
      {ps.layerAdjustMode === 'upsize-dia'
        ? 'Two-layer layouts re-check exact EC2 effective depth d and step up bar diameter (avoiding extra bars; adding bars only above φ24) if capacity drops below demand.'
        : 'Two-layer layouts re-check exact EC2 effective depth d and add bar(s) automatically if capacity drops below demand.'}{' '}
      All dims in mm. Verify before construction.
      {run.assumedMidShear ? ' Midspan Av/s 300 mm²/m assumed.' : ''}
    </div>
  );
};

export const DrawingSheets: React.FC<DrawingSheetsProps> = ({
  groups,
  failed,
  keyPlan,
  selectedKey,
  titleBlock,
  groupSimilar,
  onToggleGroupSimilar,
  compactMode,
  onToggleCompactMode,
  totalRunsCount,
  onExportCsv,
  overridesByRunId,
  onUpdateGroupOverride,
  onResetGroupOverride,
  onResetAllOverrides,
}) => {
  const hasAnyOverrides = Object.keys(overridesByRunId).length > 0;
  const containerRef = useRef<HTMLDivElement>(null);
  const [fitMode, setFitMode] = useState(true);
  const [manualScale, setManualScale] = useState(0.5);
  const [containerW, setContainerW] = useState(960);

  useEffect(() => {
    const update = () => {
      if (containerRef.current) {
        setContainerW(Math.max(320, containerRef.current.clientWidth - 24));
      }
    };
    update();
    const ro = new ResizeObserver(update);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  const fitScale = Math.min(1, containerW / SHEET_PX_WIDTH);
  const scale = fitMode ? fitScale : manualScale;

  const showKeyPlan = selectedKey === 'all' || selectedKey === 'key-plan';
  const visibleGroups =
    selectedKey === 'all'
      ? groups
      : selectedKey === 'key-plan' || selectedKey.startsWith('os-')
        ? []
        : groups.filter((g) => g.key === selectedKey);
  const visibleFailed =
    selectedKey === 'all'
      ? failed
      : selectedKey.startsWith('os-')
        ? failed.filter((f) => `os-${f.axis}-${f.spanId}` === selectedKey)
        : [];

  const sheetsForGroup = (g: BeamGroup) =>
    compactMode && g.representative.spans.length <= 4 ? 1 : 2;
  const totalSheetsVisible =
    (showKeyPlan ? 1 : 0) +
    visibleGroups.reduce((acc, g) => acc + sheetsForGroup(g), 0) +
    (visibleFailed.length > 0 ? 1 : 0);

  const downloadFirstElevationSvg = () => {
    const targetSvgId =
      selectedKey === 'key-plan'
        ? 'key-plan-svg'
        : visibleGroups[0]
          ? `elev-svg-${visibleGroups[0].key}`
          : 'key-plan-svg';
    const svgEl = document.getElementById(targetSvgId);
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    let source = serializer.serializeToString(svgEl);
    if (!source.includes('xmlns=')) {
      source = source.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    const styleBlock = `<style>.o{fill:none;stroke:#1e293b;stroke-width:1}.o-col{fill:#f1f5f9;stroke:#334155;stroke-width:1.1}.o-dim{fill:none;stroke:#475569;stroke-width:0.75}.o-cut{fill:none;stroke:#64748b;stroke-width:0.85;stroke-dasharray:4 3}.t{fill:none;stroke:#b91c1c;stroke-width:2}.t-lap{fill:none;stroke:#b91c1c;stroke-width:4.5}.b{fill:none;stroke:#1d4ed8;stroke-width:2}.b-lap{fill:none;stroke:#1d4ed8;stroke-width:4.5}.s{fill:none;stroke:#b45309;stroke-width:1.4;stroke-dasharray:6 3}.l{fill:none;stroke:#15803d;stroke-width:0.95}text{font-family:monospace;fill:#111827}</style>`;
    source = source.replace('>', `>${styleBlock}`);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${titleBlock.drawingNumber}-${targetSvgId}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadDxf = () => {
    const groupsToExport = selectedKey === 'all' ? groups : visibleGroups;
    const dxfContent = exportRunsToDxf(
      groupsToExport.map((g) => g.representative),
      visibleFailed,
      titleBlock,
      groupsToExport,
      showKeyPlan ? keyPlan : null
    );
    const blob = new Blob([dxfContent], { type: 'application/dxf;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const suffix =
      selectedKey === 'all'
        ? 'all-beams-keyplan'
        : selectedKey === 'key-plan'
          ? 'keyplan'
          : visibleGroups[0]
            ? visibleGroups[0].mark
            : 'OS-report';
    a.download = `${titleBlock.drawingNumber}-${suffix}.dxf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!showKeyPlan && !visibleGroups.length && !visibleFailed.length) {
    return (
      <div className="bg-white border border-slate-200 rounded-md p-10 text-center text-sm text-slate-600">
        No beam data is available for the selected axis or story. Upload ETABS DXF plans or paste beam design data in the Data Import tab.
      </div>
    );
  }

  return (
    <div ref={containerRef} className="w-full">
      {/* Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-[#b7c7db]">
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#334e6f] tabular-nums">
          <span>
            <strong className="text-[#0a192f]">{totalSheetsVisible} A2 sheet{totalSheetsVisible === 1 ? '' : 's'}</strong>
            {' · '}{groups.length} mark{groups.length === 1 ? '' : 's'} ({totalRunsCount} runs)
            {visibleFailed.length > 0 && ` · ${visibleFailed.length} O/S`}
          </span>

          <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer whitespace-nowrap pl-2 border-l border-slate-200">
            <input
              type="checkbox"
              checked={groupSimilar}
              onChange={(e) => onToggleGroupSimilar(e.target.checked)}
              className="rounded border-slate-300 text-teal-700"
            />
            <span>Group similar beams</span>
          </label>

          <button
            type="button"
            onClick={() => onToggleCompactMode(!compactMode)}
            className={`inline-flex items-center gap-1.5 px-2 py-1 text-xs font-medium rounded border whitespace-nowrap ${
              compactMode
                ? 'bg-teal-50 text-teal-900 border-teal-300'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
            title="Switch between 1-sheet compact A2 layout (saves paper) and 2-sheet full layout"
          >
            <Layers className="w-3 h-3" />
            {compactMode ? 'Compact (1 sheet/mark)' : 'Standard (2 sheets/mark)'}
          </button>

          {hasAnyOverrides && (
            <button
              type="button"
              onClick={onResetAllOverrides}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 whitespace-nowrap"
              title="Revert all manual per-sheet bar selections back to automatic EC2 detailing"
            >
              <RotateCcw className="w-3 h-3" />
              Reset manual bars
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center border border-slate-200 rounded-md bg-white">
            <button
              type="button"
              onClick={() => {
                setFitMode(false);
                setManualScale((s) => Math.max(0.25, +(s - 0.1).toFixed(2)));
              }}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-50"
              title="Zoom out"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-xs font-mono tabular-nums text-slate-700 min-w-[44px] text-center">
              {Math.round(scale * 100)}%
            </span>
            <button
              type="button"
              onClick={() => {
                setFitMode(false);
                setManualScale((s) => Math.min(1.2, +(s + 0.1).toFixed(2)));
              }}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-50"
              title="Zoom in"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setFitMode(true)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap ${
              fitMode
                ? 'bg-[#0a192f] text-white border-[#0a192f]'
                : 'bg-white text-[#1c3557] border-[#b7c7db] hover:bg-[#e6eef8]'
            }`}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Fit width
          </button>
          <button
            type="button"
            onClick={downloadDxf}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-blue-700 bg-blue-700 text-white hover:bg-blue-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            DXF
          </button>
          <button
            type="button"
            onClick={downloadFirstElevationSvg}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            SVG
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            CSV Schedules
          </button>
        </div>
      </div>

      {/* SHEET 0: BEAM LAYOUT & KEY PLAN */}
      {showKeyPlan && (
        <ScaledSheetWrapper scale={scale}>
          <div className="a2-sheet">
            <div className="a2-sheet-body">
              <div className="flex items-baseline justify-between border-b border-slate-300 pb-1.5">
                <div>
                  <span className="text-sm font-bold text-slate-900">
                    Beam layout &amp; key plan — marks, names &amp; axes
                  </span>
                  <span className="ml-3 text-[11px] font-mono text-slate-600">
                    {keyPlan.source === 'dxf' ? 'Imported DXF geometry' : 'Framing grid synthesized from beam data'}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-slate-700">
                  {groups.length} marks · {totalRunsCount} beam runs
                  {failed.length > 0 ? ` · ${failed.length} O/S` : ''}
                </span>
              </div>

              <div className="grid grid-cols-12 gap-5 items-stretch flex-1 min-h-0">
                <div className="col-span-7 border border-slate-300 p-2 min-h-0 flex items-center justify-center">
                  <KeyPlanSvg plan={keyPlan} />
                </div>
                <div className="col-span-5 min-h-0 flex flex-col">
                  <KeyPlanIndexTable
                    groups={groups}
                    failed={failed}
                    drawingNo={titleBlock.drawingNumber}
                    compactMode={compactMode}
                    totalRunsCount={totalRunsCount}
                    groupedEnabled={groupSimilar}
                    planSource={keyPlan.source}
                  />
                </div>
              </div>
            </div>
            <TitleBlock
              tb={titleBlock}
              axisLabel="Beam Layout Key Plan & Schedule Index"
              drawingNo={`${titleBlock.drawingNumber}-00`}
              scaleText="NTS · Key Plan"
            />
          </div>
        </ScaledSheetWrapper>
      )}

      {/* Over-stressed O/S failure warning sheet */}
      {visibleFailed.length > 0 && (
        <ScaledSheetWrapper scale={scale}>
          <div className="a2-sheet">
            <div className="a2-sheet-body">
              <div className="border-2 border-red-700 bg-red-50/40 p-6">
                <h3 className="text-xl font-bold text-red-800 mb-2">
                  Failure warning: {visibleFailed.length} beam{visibleFailed.length === 1 ? '' : 's'} over-stressed (O/S) in ETABS — not detailed
                </h3>
                <p className="text-sm text-slate-800 mb-5">
                  The beams listed below reported over-stressed shear/torsion (O/S) during structural analysis. Increase the concrete section or revise the framing, re-run ETABS, and upload updated files. Full input values for each beam are shown below.
                </p>

                <table className="w-full border-collapse text-xs font-mono tabular-nums">
                  <thead>
                    <tr className="bg-red-100/70 text-slate-900">
                      <th className="border border-slate-400 px-2.5 py-1.5 text-left">Axis / Span</th>
                      <th className="border border-slate-400 px-2.5 py-1.5 text-left">Location</th>
                      <th className="border border-slate-400 px-2.5 py-1.5 text-right">b×h (mm)</th>
                      <th className="border border-slate-400 px-2.5 py-1.5 text-right">L c-c (mm)</th>
                      <th className="border border-slate-400 px-2.5 py-1.5 text-right">Col I / J (mm)</th>
                      <th className="border border-slate-400 px-2.5 py-1.5 text-right">As Top (mm²)</th>
                      <th className="border border-slate-400 px-2.5 py-1.5 text-right">As Bot (mm²)</th>
                      <th className="border border-slate-400 px-2.5 py-1.5 text-right">Av/s (mm²/m)</th>
                      <th className="border border-slate-400 px-2.5 py-1.5 text-right">At/s (mm²/m)</th>
                      <th className="border border-slate-400 px-2.5 py-1.5 text-right">Al (mm²)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleFailed.map((f) =>
                      f.stations.map((st, idx) => (
                        <tr key={`${f.axis}-${f.spanId}-${idx}`} className="bg-white">
                          <td className="border border-slate-400 px-2.5 py-1">
                            {idx === 0 ? `${f.axis} · ${f.spanId}` : ''}
                          </td>
                          <td className="border border-slate-400 px-2.5 py-1">{st.location}</td>
                          <td className="border border-slate-400 px-2.5 py-1 text-right">
                            {f.b}×{f.h}
                          </td>
                          <td className="border border-slate-400 px-2.5 py-1 text-right">{f.lengthCc}</td>
                          <td className="border border-slate-400 px-2.5 py-1 text-right">
                            {f.colI} / {f.colJ}
                          </td>
                          <td className="border border-slate-400 px-2.5 py-1 text-right">{st.asTop}</td>
                          <td className="border border-slate-400 px-2.5 py-1 text-right">{st.asBot}</td>
                          <td className="border border-slate-400 px-2.5 py-1 text-right font-semibold text-red-700">
                            {st.isOS ? 'O/S' : st.vRebar}
                          </td>
                          <td className="border border-slate-400 px-2.5 py-1 text-right">{st.atS}</td>
                          <td className="border border-slate-400 px-2.5 py-1 text-right">{st.al}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <TitleBlock
              tb={titleBlock}
              axisLabel="Over-stressed (O/S) Input Report"
              drawingNo={`${titleBlock.drawingNumber}-OS`}
              scaleText="NTS · Failure Summary"
              isOS
            />
          </div>
        </ScaledSheetWrapper>
      )}

      {/* Detailed beam groups */}
      {visibleGroups.map((group) => {
        const groupSheetIdx = groups.indexOf(group) + 1;
        const run = group.representative;
        const ps = run.paramsSnapshot;
        const hasPlanCols = run.supports.some((s) => s.colSource !== 'manual');
        const totalCombinedKg = run.totalSteelKg + run.totalStirrupKg;
        const titleAxisLabel =
          group.qty > 1
            ? `${group.mark} (×${group.qty}) — ${group.axesLabel}`
            : `${group.mark} — ${group.axesLabel}`;

        if (compactMode && run.spans.length <= 4) {
          /* COMPACT 1-SHEET A2 PER GROUP (1-4 spans so nothing ever clips) */
          return (
            <React.Fragment key={group.key}>
              <SheetBarEditor
                group={group}
                overridesByRunId={overridesByRunId}
                onUpdateGroupOverride={onUpdateGroupOverride}
                onResetGroupOverride={onResetGroupOverride}
              />
              <ScaledSheetWrapper scale={scale}>
                <div className="a2-sheet">
                  <div className="a2-sheet-body" style={{ gap: '2.5mm' }}>
                  <RunParamStrip group={group} />

                  {run.warnings.length > 0 && (
                    <div className="border border-amber-500 bg-amber-50/70 px-2.5 py-1 text-[9.5px] text-slate-900">
                      <strong className="text-amber-900">Check: </strong>
                      {run.warnings.join(' · ')}
                    </div>
                  )}

                  {/* Top band: Compact ETABS table + Elevation */}
                  <div className="flex flex-col gap-1">
                    <div className="flex items-start justify-between gap-4">
                      <CompactEtabsTable run={run} dense />
                      <div className="text-[9.5px] font-mono text-slate-700 bg-slate-50 border border-slate-300 px-2.5 py-1 shrink-0">
                        <div>
                          <strong>{group.mark}</strong> · Qty: <strong>×{group.qty}</strong> · {group.sectionLabel}
                        </div>
                        <div>
                          Per run: <strong>{totalCombinedKg.toFixed(1)} kg</strong>
                          {group.qty > 1 && ` · All ×${group.qty}: ${group.steelTotalKg.toFixed(1)} kg`}
                        </div>
                      </div>
                    </div>

                    <div className="w-full overflow-hidden">
                      <ElevationSvg run={run} id={`elev-svg-${group.key}`} />
                    </div>
                  </div>

                  {/* Middle band: Sections & stirrups 1:25 */}
                  <div className="border-t border-slate-200 pt-1 overflow-hidden">
                    <div className="text-[10px] font-bold text-slate-900 mb-1">
                      Sections and stirrups 1:25
                    </div>
                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 items-start">
                      {run.spans.map((span, sIdx) => (
                        <div key={span.id} className="inline-flex gap-2 items-start">
                          {([0, 1, 2] as const).map((zIdx) => (
                            <div key={zIdx} className="flex flex-col items-start">
                              <SectionSvg run={run} span={span} spanIndex={sIdx} zoneIndex={zIdx} />
                              <LinkDetailSvg link={span.links[zIdx]} dia={ps.linkDia} />
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Bottom band: Bar Schedule + Stirrup Schedule + Column Top Check side-by-side */}
                  <div className="grid grid-cols-12 gap-3 border-t border-slate-300 pt-1.5 flex-1 min-h-0 overflow-hidden items-start">
                    <div className="col-span-5 flex flex-col gap-1.5">
                      <div className="flex items-baseline justify-between">
                        <span className="text-[10px] font-bold text-slate-900">Bar bending schedule</span>
                        <span className="text-[9px] font-mono text-slate-700">
                          Main: <strong>{run.totalSteelKg.toFixed(1)} kg</strong>/run
                        </span>
                      </div>
                      <table className="w-full border-collapse text-[8.5px] font-mono tabular-nums">
                        <thead>
                          <tr className="bg-slate-100">
                            <th className="border border-slate-400 px-1 py-0.5 text-left">Mark</th>
                            <th className="border border-slate-400 px-1 py-0.5 text-left">Bars &amp; L</th>
                            <th className="border border-slate-400 px-1 py-0.5 text-left">Shape</th>
                            <th className="border border-slate-400 px-1 py-0.5 text-right">kg</th>
                            <th className="border border-slate-400 px-1 py-0.5 text-left">Position</th>
                          </tr>
                        </thead>
                        <tbody>
                          {run.barSchedule.map((r, i) => (
                            <tr key={i}>
                              <td className="border border-slate-400 px-1 py-0.5 font-medium">{r.mark}</td>
                              <td className="border border-slate-400 px-1 py-0.5 whitespace-nowrap">
                                {r.n}φ{r.p}, {(r.L / 1000).toFixed(2)}m
                              </td>
                              <td className="border border-slate-400 px-0.5 py-0">
                                <BarShapeSvg row={r} />
                              </td>
                              <td className="border border-slate-400 px-1 py-0.5 text-right">
                                {r.weightKg.toFixed(1)}
                              </td>
                              <td className="border border-slate-400 px-1 py-0.5 font-sans text-[8px] text-slate-700">
                                {r.note}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="col-span-4 flex flex-col gap-1">
                      <div className="flex items-baseline justify-between">
                        <span className="text-[10px] font-bold text-slate-900">Stirrup schedule</span>
                        <span className="text-[9px] font-mono text-slate-700">
                          Links: <strong>{run.totalStirrupKg.toFixed(1)} kg</strong>/run
                        </span>
                      </div>
                      <table className="w-full border-collapse text-[8.5px] font-mono tabular-nums">
                        <thead>
                          <tr className="bg-slate-100">
                            <th className="border border-slate-400 px-1 py-0.5 text-left">Span, zone</th>
                            <th className="border border-slate-400 px-1 py-0.5 text-left">Links</th>
                            <th className="border border-slate-400 px-1 py-0.5 text-right">Qty</th>
                            <th className="border border-slate-400 px-1 py-0.5 text-right">Cut (mm)</th>
                            <th className="border border-slate-400 px-1 py-0.5 text-right">kg</th>
                          </tr>
                        </thead>
                        <tbody>
                          {run.stirrupSchedule.map((st, i) => (
                            <tr key={i}>
                              <td className="border border-slate-400 px-1 py-0.5">
                                {st.spanId} {st.zoneLabel}
                              </td>
                              <td className="border border-slate-400 px-1 py-0.5 whitespace-nowrap">
                                φ{st.dia}@{st.spacing}, {st.legs}L
                              </td>
                              <td className="border border-slate-400 px-1 py-0.5 text-right">{st.num}</td>
                              <td className="border border-slate-400 px-1 py-0.5 text-right whitespace-nowrap">
                                {st.outerCutLen}
                                {st.innerCutLen > 0 ? `+${st.innerCutLen}` : ''}
                              </td>
                              <td className="border border-slate-400 px-1 py-0.5 text-right">
                                {st.weightKg.toFixed(1)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="col-span-3 flex flex-col gap-1.5">
                      <span className="text-[10px] font-bold text-slate-900">
                        Column top steel (Through + Neg)
                      </span>
                      <table className="w-full border-collapse text-[8.5px] font-mono tabular-nums">
                        <thead>
                          <tr className="bg-slate-100">
                            <th className="border border-slate-400 px-1 py-0.5 text-left">Sup</th>
                            <th className="border border-slate-400 px-1 py-0.5 text-right">L/R req</th>
                            <th className="border border-slate-400 px-1 py-0.5 text-right">Thr</th>
                            <th className="border border-slate-400 px-1 py-0.5 text-right">Neg</th>
                            <th className="border border-slate-400 px-1 py-0.5 text-right">Total</th>
                            <th className="border border-slate-400 px-1 py-0.5 text-right">Layer/d</th>
                          </tr>
                        </thead>
                        <tbody>
                          {run.supports.map((sup, i) => {
                            const lc = sup.topLayerCheck;
                            return (
                              <tr key={i}>
                                <td className="border border-slate-400 px-1 py-0.5 font-medium">
                                  {sup.gridLabel}
                                </td>
                                <td className="border border-slate-400 px-1 py-0.5 text-right whitespace-nowrap">
                                  {Math.round(sup.leftTopReq)}/{Math.round(sup.rightTopReq)}
                                </td>
                                <td className="border border-slate-400 px-1 py-0.5 text-right whitespace-nowrap">
                                  {run.spans[0].nt}φ{run.pt} ({Math.round(sup.throughProv)})
                                </td>
                                <td className="border border-slate-400 px-1 py-0.5 text-right">
                                  {sup.n > 0 ? Math.round(sup.negProv) : '—'}
                                </td>
                                <td className="border border-slate-400 px-1 py-0.5 text-right font-semibold text-red-800">
                                  {Math.round(sup.totalTopProv)}
                                </td>
                                <td
                                  className={`border border-slate-400 px-1 py-0.5 text-right whitespace-nowrap ${
                                    lc.addedBars > 0 || lc.upsizedToDia
                                      ? 'font-semibold text-amber-800'
                                      : lc.layers > 1
                                        ? 'text-teal-800'
                                        : 'text-slate-600'
                                  }`}
                                >
                                  {lc.layers}L·{lc.dActual}
                                  {lc.upsizedFromDia && lc.upsizedToDia ? ` φ${lc.upsizedFromDia}→${lc.upsizedToDia}` : ''}
                                  {lc.addedBars > 0 ? `+${lc.addedBars}` : ''}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>

                      <div className="border border-slate-300 bg-slate-50 px-2 py-1 text-[8.5px] font-mono tabular-nums space-y-0.5">
                        <div className="font-sans font-semibold text-slate-900">
                          Weight by diameter (per run)
                        </div>
                        <div className="flex flex-wrap gap-x-2.5 gap-y-0.5">
                          {Object.entries(run.weightByDia)
                            .sort((a, b) => Number(a[0]) - Number(b[0]))
                            .map(([dia, kg]) => (
                              <span key={dia}>
                                φ{dia}: <strong>{kg.toFixed(1)}</strong>
                              </span>
                            ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <EngineeringBasisLine run={run} group={group} />
                </div>
                <TitleBlock
                  tb={titleBlock}
                  axisLabel={titleAxisLabel}
                  drawingNo={`${titleBlock.drawingNumber}-${groupSheetIdx}`}
                  scaleText={`Compact A2 · Elev 1:50, Sec 1:25 · Qty ×${group.qty}`}
                />
              </div>
            </ScaledSheetWrapper>
            </React.Fragment>
          );
        }

        /* STANDARD 2-SHEET A2 PER GROUP */
        return (
          <React.Fragment key={group.key}>
            <SheetBarEditor
              group={group}
              overridesByRunId={overridesByRunId}
              onUpdateGroupOverride={onUpdateGroupOverride}
              onResetGroupOverride={onResetGroupOverride}
            />
            <ScaledSheetWrapper scale={scale}>
              <div className="a2-sheet">
                <div className="a2-sheet-body">
                  <RunParamStrip group={group} />

                  {run.warnings.length > 0 && (
                    <div className="border border-amber-500 bg-amber-50/70 px-3 py-1.5 text-[10.5px] text-slate-900">
                      <strong className="text-amber-900">Check: </strong>
                      {run.warnings.join(' · ')}
                    </div>
                  )}

                  <CompactEtabsTable run={run} />

                  <div>
                    <div className="text-[11px] font-bold text-slate-900 mb-1">
                      Elevation 1:50 {hasPlanCols ? '(* column width read from DXF plan)' : ''}
                    </div>
                    <div className="overflow-hidden">
                      <ElevationSvg run={run} id={`elev-svg-${group.key}`} />
                    </div>
                  </div>

                  <div className="flex-1 min-h-0 overflow-hidden">
                    <div className="text-[11px] font-bold text-slate-900 mb-1.5">
                      Sections and stirrups 1:25
                    </div>
                    <div className="flex flex-wrap gap-x-8 gap-y-3 items-start">
                      {run.spans.map((span, sIdx) => (
                        <div key={span.id} className="inline-flex gap-3 items-start">
                          {([0, 1, 2] as const).map((zIdx) => (
                            <div key={zIdx} className="flex flex-col items-start">
                              <SectionSvg run={run} span={span} spanIndex={sIdx} zoneIndex={zIdx} />
                              <LinkDetailSvg link={span.links[zIdx]} dia={ps.linkDia} />
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>

                  <EngineeringBasisLine run={run} group={group} />
                </div>
                <TitleBlock
                  tb={titleBlock}
                  axisLabel={titleAxisLabel}
                  drawingNo={`${titleBlock.drawingNumber}-${groupSheetIdx}`}
                  scaleText={`Elevation 1:50, sections 1:25 · Sheet 1 of 2 · Qty ×${group.qty}`}
                />
              </div>
            </ScaledSheetWrapper>

            <ScaledSheetWrapper scale={scale}>
              <div className="a2-sheet">
                <div className="a2-sheet-body">
                  <div className="grid grid-cols-12 gap-5 items-start h-full min-h-0">
                    <div className="col-span-6 flex flex-col gap-3">
                      <div className="flex items-baseline justify-between border-b border-slate-300 pb-1">
                        <span className="text-xs font-bold text-slate-900">
                          Bar bending schedule ({group.mark} · Qty ×{group.qty})
                        </span>
                        <span className="text-[10.5px] font-mono tabular-nums text-slate-700">
                          Main subtotal: <strong>{run.totalSteelKg.toFixed(1)} kg</strong>/run
                        </span>
                      </div>
                      <table className="w-full border-collapse text-[10px] font-mono tabular-nums">
                        <thead>
                          <tr className="bg-slate-100">
                            <th className="border border-slate-400 px-2 py-1 text-left">Mark</th>
                            <th className="border border-slate-400 px-2 py-1 text-left">Bars &amp; length</th>
                            <th className="border border-slate-400 px-1.5 py-1 text-left">Shape (mm)</th>
                            <th className="border border-slate-400 px-2 py-1 text-right">kg</th>
                            <th className="border border-slate-400 px-2 py-1 text-left">Position</th>
                          </tr>
                        </thead>
                        <tbody>
                          {run.barSchedule.map((r, i) => (
                            <tr key={i}>
                              <td className="border border-slate-400 px-2 py-0.5 font-medium">{r.mark}</td>
                              <td className="border border-slate-400 px-2 py-0.5 whitespace-nowrap">
                                {r.n}φ{r.p}, L={(r.L / 1000).toFixed(2)}m
                              </td>
                              <td className="border border-slate-400 px-1 py-0.5">
                                <BarShapeSvg row={r} />
                              </td>
                              <td className="border border-slate-400 px-2 py-0.5 text-right">
                                {r.weightKg.toFixed(1)}
                              </td>
                              <td className="border border-slate-400 px-2 py-0.5 font-sans text-[9.5px] text-slate-700">
                                {r.note}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>

                      <div className="border border-slate-400 p-2.5 bg-slate-50/60">
                        <div className="text-[10.5px] font-bold text-slate-900 mb-1.5">
                          Steel weight summary (main bars + stirrups)
                        </div>
                        <div className="flex flex-wrap gap-x-5 gap-y-1 text-[10.5px] font-mono tabular-nums">
                          {Object.entries(run.weightByDia)
                            .sort((a, b) => Number(a[0]) - Number(b[0]))
                            .map(([dia, kg]) => (
                              <span key={dia}>
                                φ{dia}: <strong>{kg.toFixed(1)} kg</strong>
                              </span>
                            ))}
                          <span className="ml-auto text-slate-900">
                            Per run: <strong>{totalCombinedKg.toFixed(1)} kg</strong>
                            {group.qty > 1 && ` · ×${group.qty} = ${group.steelTotalKg.toFixed(1)} kg`}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="col-span-6 flex flex-col gap-4">
                      <div>
                        <div className="flex items-baseline justify-between border-b border-slate-300 pb-1 mb-2">
                          <span className="text-xs font-bold text-slate-900">Stirrup schedule</span>
                          <span className="text-[10.5px] font-mono tabular-nums text-slate-700">
                            Links subtotal: <strong>{run.totalStirrupKg.toFixed(1)} kg</strong>/run
                          </span>
                        </div>
                        <table className="w-full border-collapse text-[10px] font-mono tabular-nums">
                          <thead>
                            <tr className="bg-slate-100">
                              <th className="border border-slate-400 px-2 py-1 text-left">Span, zone</th>
                              <th className="border border-slate-400 px-2 py-1 text-left">Bar &amp; spacing</th>
                              <th className="border border-slate-400 px-2 py-1 text-right">Qty</th>
                              <th className="border border-slate-400 px-2 py-1 text-right">Cut length (mm)</th>
                              <th className="border border-slate-400 px-2 py-1 text-right">kg</th>
                            </tr>
                          </thead>
                          <tbody>
                            {run.stirrupSchedule.map((st, i) => (
                              <tr key={i}>
                                <td className="border border-slate-400 px-2 py-0.5">
                                  {st.spanId} {st.zoneLabel}
                                </td>
                                <td className="border border-slate-400 px-2 py-0.5">
                                  φ{st.dia}@{st.spacing}, {st.legs} legs
                                </td>
                                <td className="border border-slate-400 px-2 py-0.5 text-right">
                                  {st.num}
                                  {st.innerCutLen > 0 ? ' sets' : ''}
                                </td>
                                <td className="border border-slate-400 px-2 py-0.5 text-right">
                                  {st.outerCutLen}
                                  {st.innerCutLen > 0 ? ` + ${st.innerCutLen}` : ''}
                                </td>
                                <td className="border border-slate-400 px-2 py-0.5 text-right">
                                  {st.weightKg.toFixed(1)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div>
                        <div className="border-b border-slate-300 pb-1 mb-2 flex items-baseline justify-between">
                          <span className="text-xs font-bold text-slate-900">
                            Input values for {group.axesLabel}
                          </span>
                          <span className="text-[10px] font-mono text-slate-600">
                            Al split:{' '}
                            {ps.sideBarMode === 'auto-800'
                              ? 'h ≥ 800: 1/3 each · h < 800: 1/2 T & B'
                              : ps.sideBarMode === 'yes'
                                ? '1/3 T · 1/3 B · 1/3 Side'
                                : '1/2 T · 1/2 B'}
                          </span>
                        </div>
                        <table className="w-full border-collapse text-[9.5px] font-mono tabular-nums">
                          <thead>
                            <tr className="bg-slate-100">
                              <th className="border border-slate-400 px-1.5 py-1 text-left">Span, zone</th>
                              <th className="border border-slate-400 px-1.5 py-1 text-right">b×h, Ln</th>
                              <th className="border border-slate-400 px-1.5 py-1 text-right">Col I/J</th>
                              <th className="border border-slate-400 px-1.5 py-1 text-right">As top raw</th>
                              <th className="border border-slate-400 px-1.5 py-1 text-right">As top des</th>
                              <th className="border border-slate-400 px-1.5 py-1 text-right">As bot raw</th>
                              <th className="border border-slate-400 px-1.5 py-1 text-right">As bot des</th>
                              <th className="border border-slate-400 px-1.5 py-1 text-right">Av/s</th>
                              <th className="border border-slate-400 px-1.5 py-1 text-right">At/s</th>
                              <th className="border border-slate-400 px-1.5 py-1 text-right">Al</th>
                              <th className="border border-slate-400 px-1.5 py-1 text-right">Side req</th>
                            </tr>
                          </thead>
                          <tbody>
                            {run.spans.map((s) =>
                              s.zones.map((z, j) => (
                                <tr key={`${s.id}-${j}`}>
                                  <td className="border border-slate-400 px-1.5 py-0.5 font-medium">
                                    {s.id} {['I', 'Mid', 'J'][j]}
                                  </td>
                                  <td className="border border-slate-400 px-1.5 py-0.5 text-right whitespace-nowrap">
                                    {s.b}×{s.h}, {s.clearSpan}
                                  </td>
                                  <td className="border border-slate-400 px-1.5 py-0.5 text-right whitespace-nowrap">
                                    {s.colI}/{s.colJ}
                                  </td>
                                  <td className="border border-slate-400 px-1.5 py-0.5 text-right">{z.t0}</td>
                                  <td className="border border-slate-400 px-1.5 py-0.5 text-right font-semibold text-red-800">
                                    {Math.round(z.t)}
                                  </td>
                                  <td className="border border-slate-400 px-1.5 py-0.5 text-right">{z.b0}</td>
                                  <td className="border border-slate-400 px-1.5 py-0.5 text-right font-semibold text-blue-800">
                                    {Math.round(z.b)}
                                  </td>
                                  <td className="border border-slate-400 px-1.5 py-0.5 text-right">{z.v}</td>
                                  <td className="border border-slate-400 px-1.5 py-0.5 text-right">{z.at}</td>
                                  <td className="border border-slate-400 px-1.5 py-0.5 text-right">{z.al}</td>
                                  <td className="border border-slate-400 px-1.5 py-0.5 text-right font-semibold text-amber-800">
                                    {useSideBarsForHeight(s.h, ps.sideBarMode) ? Math.round(z.al / 3) : 0}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>

                      <div>
                        <div className="border-b border-slate-300 pb-1 mb-1.5 flex items-baseline justify-between">
                          <span className="text-xs font-bold text-slate-900">
                            Column top steel check (Total = Through + Negative)
                          </span>
                          <span className="text-[9.5px] font-mono text-slate-600">
                            Max of left &amp; right faces
                          </span>
                        </div>
                        <table className="w-full border-collapse text-[9.5px] font-mono tabular-nums">
                          <thead>
                            <tr className="bg-slate-100">
                              <th className="border border-slate-400 px-1.5 py-1 text-left">Support</th>
                              <th className="border border-slate-400 px-1.5 py-1 text-right">Left req</th>
                              <th className="border border-slate-400 px-1.5 py-1 text-right">Right req</th>
                              <th className="border border-slate-400 px-1.5 py-1 text-right">Max req</th>
                              <th className="border border-slate-400 px-1.5 py-1 text-right">Through prov</th>
                              <th className="border border-slate-400 px-1.5 py-1 text-right">Neg req</th>
                              <th className="border border-slate-400 px-1.5 py-1 text-right">Neg prov</th>
                              <th className="border border-slate-400 px-1.5 py-1 text-right">Total prov</th>
                              <th className="border border-slate-400 px-1.5 py-1 text-right">Layers / d</th>
                            </tr>
                          </thead>
                          <tbody>
                            {run.supports.map((sup, i) => {
                              const lc = sup.topLayerCheck;
                              return (
                                <tr key={i}>
                                  <td className="border border-slate-400 px-1.5 py-0.5 font-medium">
                                    {sup.gridLabel}
                                  </td>
                                  <td className="border border-slate-400 px-1.5 py-0.5 text-right">
                                    {Math.round(sup.leftTopReq)}
                                  </td>
                                  <td className="border border-slate-400 px-1.5 py-0.5 text-right">
                                    {Math.round(sup.rightTopReq)}
                                  </td>
                                  <td className="border border-slate-400 px-1.5 py-0.5 text-right font-semibold">
                                    {Math.round(sup.totalTopReq)}
                                  </td>
                                  <td className="border border-slate-400 px-1.5 py-0.5 text-right whitespace-nowrap">
                                    {run.spans[0].nt}φ{run.pt} ({Math.round(sup.throughProv)})
                                  </td>
                                  <td className="border border-slate-400 px-1.5 py-0.5 text-right">
                                    {Math.round(sup.negReq)}
                                  </td>
                                  <td className="border border-slate-400 px-1.5 py-0.5 text-right whitespace-nowrap">
                                    {sup.n > 0 ? `+${sup.n}φ${sup.p} (${Math.round(sup.negProv)})` : '—'}
                                  </td>
                                  <td className="border border-slate-400 px-1.5 py-0.5 text-right font-semibold text-red-800">
                                    {Math.round(sup.totalTopProv)}
                                  </td>
                                  <td
                                    className={`border border-slate-400 px-1.5 py-0.5 text-right whitespace-nowrap ${
                                      lc.addedBars > 0 || lc.upsizedToDia
                                        ? 'font-semibold text-amber-800'
                                        : lc.layers > 1
                                          ? 'text-teal-800'
                                          : 'text-slate-600'
                                    }`}
                                  >
                                    {lc.layers}L · d={lc.dActual}
                                    {lc.layers > 1 ? ` (1L:${lc.dSingle})` : ''}
                                    {lc.upsizedFromDia && lc.upsizedToDia ? ` φ${lc.upsizedFromDia}→${lc.upsizedToDia}` : ''}
                                    {lc.addedBars > 0 ? ` +${lc.addedBars}φ${sup.p}` : ''}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </div>
                <TitleBlock
                  tb={titleBlock}
                  axisLabel={titleAxisLabel}
                  drawingNo={`${titleBlock.drawingNumber}-${groupSheetIdx}`}
                  scaleText={`NTS · Sheet 2 of 2 · Qty ×${group.qty}`}
                />
              </div>
            </ScaledSheetWrapper>
          </React.Fragment>
        );
      })}
    </div>
  );
};
