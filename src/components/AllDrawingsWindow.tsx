import React, { useState } from 'react';
import { Download, ExternalLink, Grid2x2, Grid3x3, Printer, Rows3 } from 'lucide-react';
import { BeamGroup, KeyPlanData } from '../lib/beamGrouper';
import { exportRunsToDxf } from '../lib/dxfExporter';
import { FailedBeamEntry, TitleBlockData } from '../types/beam';
import { ElevationSvg, SectionSvg } from './DrawingSvg';
import { KeyPlanSvg } from './KeyPlanSheet';

interface AllDrawingsWindowProps {
  groups: BeamGroup[];
  failed: FailedBeamEntry[];
  keyPlan: KeyPlanData;
  titleBlock: TitleBlockData;
  totalRunsCount: number;
  compactMode: boolean;
  onOpenSheet: (key: string | 'key-plan') => void;
  onExportCsv: () => void;
}

type GridCols = 1 | 2 | 3;

export const AllDrawingsWindow: React.FC<AllDrawingsWindowProps> = ({
  groups,
  failed,
  keyPlan,
  titleBlock,
  totalRunsCount,
  compactMode,
  onOpenSheet,
  onExportCsv,
}) => {
  const [cols, setCols] = useState<GridCols>(2);

  const totalSheets =
    1 +
    groups.reduce((acc, g) => acc + (compactMode && g.representative.spans.length <= 4 ? 1 : 2), 0) +
    (failed.length > 0 ? 1 : 0);

  const gridClass =
    cols === 1
      ? 'grid-cols-1'
      : cols === 2
        ? 'grid-cols-1 xl:grid-cols-2'
        : 'grid-cols-1 md:grid-cols-2 2xl:grid-cols-3';

  const handleExportAllDxf = () => {
    const dxfContent = exportRunsToDxf(
      groups.map((g) => g.representative),
      failed,
      titleBlock,
      groups,
      keyPlan
    );
    const blob = new Blob([dxfContent], { type: 'application/dxf;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${titleBlock.drawingNumber}-all-drawings.dxf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      {/* Control Strip */}
      <div className="no-print bg-[#f4f7fb] border border-[#b7c7db] rounded-md px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-[#334e6f] tabular-nums">
          <strong className="text-[#0a192f]">All drawings in one window</strong>
          {' · '}
          {1 + groups.length + (failed.length > 0 ? 1 : 0)} cards ({totalSheets} A2 sheet
          {totalSheets === 1 ? '' : 's'}, {groups.length} marks covering {totalRunsCount} runs
          {failed.length > 0 ? `, ${failed.length} O/S` : ''})
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center border border-[#b7c7db] rounded-md overflow-hidden bg-white">
            <button
              type="button"
              onClick={() => setCols(1)}
              title="1 column (large view)"
              className={`px-2 py-1.5 text-xs inline-flex items-center gap-1 ${
                cols === 1 ? 'bg-[#0a192f] text-white' : 'text-[#1c3557] hover:bg-[#e6eef8]'
              }`}
            >
              <Rows3 className="w-3.5 h-3.5" />1
            </button>
            <button
              type="button"
              onClick={() => setCols(2)}
              title="2 columns"
              className={`px-2 py-1.5 text-xs inline-flex items-center gap-1 border-l border-[#b7c7db] ${
                cols === 2 ? 'bg-[#0a192f] text-white' : 'text-[#1c3557] hover:bg-[#e6eef8]'
              }`}
            >
              <Grid2x2 className="w-3.5 h-3.5" />2
            </button>
            <button
              type="button"
              onClick={() => setCols(3)}
              title="3 columns (overview)"
              className={`px-2 py-1.5 text-xs inline-flex items-center gap-1 border-l border-[#b7c7db] ${
                cols === 3 ? 'bg-[#0a192f] text-white' : 'text-[#1c3557] hover:bg-[#e6eef8]'
              }`}
            >
              <Grid3x3 className="w-3.5 h-3.5" />3
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportAllDxf}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-blue-700 bg-blue-700 text-white hover:bg-blue-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            All DXF
          </button>
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => onOpenSheet('key-plan')}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Full Sheets
          </button>
        </div>
      </div>

      {/* Responsive All-Drawings Grid */}
      <div className={`grid ${gridClass} gap-4`}>
        {/* Sheet 0: Key Plan */}
        <div className="bg-white border border-[#b7c7db] rounded-md overflow-hidden flex flex-col shadow-xs">
          <div className="px-3 py-2 border-b border-[#1c3557] bg-[#0f2544] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">
                {titleBlock.drawingNumber}-00 · Beam Layout &amp; Key Plan
              </div>
              <div className="text-[10.5px] font-mono text-[#93b4d8]">
                {keyPlan.beams.length} beams · {keyPlan.columns.length} columns ·{' '}
                {keyPlan.source === 'dxf' ? 'DXF plan' : 'Synthesized framing'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenSheet('key-plan')}
              className="no-print inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-white bg-[#1c3557] border border-[#355a8c] rounded hover:bg-[#24436e] shrink-0"
            >
              Open
              <ExternalLink className="w-3 h-3" />
            </button>
          </div>
          <div className="p-2 bg-white flex-1 flex items-center justify-center min-h-[240px]">
            <KeyPlanSvg plan={keyPlan} width={960} height={680} />
          </div>
        </div>

        {/* Every Beam Mark Card */}
        {groups.map((group, i) => {
          const run = group.representative;
          const hasWarn = run.warnings.length > 0;
          const totalKg = run.totalSteelKg + run.totalStirrupKg;
          const hasManual =
            run.spans.some((s) => s.botLayerCheck.isManual || s.topContLayerCheck.isManual) ||
            run.supports.some((s) => s.topLayerCheck.isManual);
          return (
            <div
              key={group.key}
              className="bg-white border border-[#b7c7db] rounded-md overflow-hidden flex flex-col shadow-xs"
            >
              <div className="px-3 py-2 border-b border-[#1c3557] bg-[#0f2544] flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate flex items-center gap-1.5">
                    <span className="font-mono">
                      {titleBlock.drawingNumber}-{i + 1}
                    </span>
                    <span className="text-[#6d8db5]">·</span>
                    <span className="font-mono text-[#7dd3fc]">{group.mark}</span>
                    {group.qty > 1 && (
                      <span className="font-mono text-[10.5px] text-teal-300">×{group.qty}</span>
                    )}
                    <span className="truncate font-semibold text-[#e2ebf5]">{group.axesLabel}</span>
                  </div>
                  <div className="text-[10.5px] font-mono tabular-nums text-[#93b4d8] truncate">
                    {group.sectionLabel} · {group.spansLabel} · {totalKg.toFixed(1)} kg/run
                    {group.qty > 1 ? ` (×${group.qty}=${group.steelTotalKg.toFixed(1)} kg)` : ''}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {hasManual && (
                    <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold bg-amber-400/20 text-amber-200 border border-amber-300/40 rounded">
                      Manual
                    </span>
                  )}
                  <span
                    className={`px-1.5 py-0.5 text-[10px] font-mono font-semibold rounded ${
                      hasWarn
                        ? 'bg-amber-400/20 text-amber-200 border border-amber-300/40'
                        : 'bg-emerald-400/20 text-emerald-200 border border-emerald-300/40'
                    }`}
                  >
                    {hasWarn ? 'Check' : 'OK'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenSheet(group.key)}
                    className="no-print inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-white bg-[#1c3557] border border-[#355a8c] rounded hover:bg-[#24436e]"
                  >
                    Open
                    <ExternalLink className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="p-2.5 space-y-2 flex-1 flex flex-col">
                {/* Elevation preview */}
                <div className="overflow-x-auto border border-slate-100 rounded p-1 bg-white">
                  <ElevationSvg run={run} id={`overview-elev-${group.key}`} />
                </div>

                {/* Cross-sections preview strip */}
                <div className="overflow-x-auto pb-1">
                  <div className="inline-flex gap-2 items-start">
                    {run.spans.map((span, sIdx) =>
                      ([0, 1, 2] as const).map((zIdx) => (
                        <div key={`${span.id}-${zIdx}`} className="shrink-0 scale-90 origin-top-left">
                          <SectionSvg run={run} span={span} spanIndex={sIdx} zoneIndex={zIdx} />
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Key reinforcement summary line */}
                <div className="mt-auto pt-1.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono text-slate-700">
                  <span>{group.rebarSummary}</span>
                  {hasWarn && (
                    <span className="text-amber-800 font-sans truncate max-w-full" title={run.warnings.join(' · ')}>
                      {run.warnings.length} note{run.warnings.length === 1 ? '' : 's'} to check
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {/* Over-stressed (O/S) Report Card */}
        {failed.length > 0 && (
          <div className="bg-white border border-red-300 rounded-md overflow-hidden flex flex-col">
            <div className="px-3 py-2 border-b border-red-200 bg-red-50 flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-red-900">
                  {titleBlock.drawingNumber}-OS · Over-stressed (O/S) Report
                </div>
                <div className="text-[10.5px] font-mono text-red-700">
                  {failed.length} span{failed.length === 1 ? '' : 's'} not detailed — revise section
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenSheet(`os-${failed[0].axis}-${failed[0].spanId}`)}
                className="no-print inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-800 bg-white border border-red-200 rounded hover:bg-red-50 shrink-0"
              >
                Open
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
            <div className="p-3 overflow-x-auto">
              <table className="w-full border-collapse text-[10.5px] font-mono tabular-nums">
                <thead>
                  <tr className="bg-red-50 text-red-900">
                    <th className="border border-red-200 px-2 py-1 text-left font-sans">Axis</th>
                    <th className="border border-red-200 px-2 py-1 text-left font-sans">Span</th>
                    <th className="border border-red-200 px-2 py-1 text-right font-sans">b×h</th>
                    <th className="border border-red-200 px-2 py-1 text-right font-sans">Lcc</th>
                    <th className="border border-red-200 px-2 py-1 text-left font-sans">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {failed.map((f, i) => (
                    <tr key={`ov-os-${i}`}>
                      <td className="border border-red-200 px-2 py-1 font-sans">{f.axis}</td>
                      <td className="border border-red-200 px-2 py-1">{f.spanId}</td>
                      <td className="border border-red-200 px-2 py-1 text-right">
                        {f.b}×{f.h}
                      </td>
                      <td className="border border-red-200 px-2 py-1 text-right">{f.lengthCc}</td>
                      <td className="border border-red-200 px-2 py-1 font-semibold text-red-700">
                        O/S
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
