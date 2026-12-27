import React, { useState } from 'react';
import { ChevronDown, ChevronRight, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { BeamGroup } from '../lib/beamGrouper';
import { BAR_DIAMETERS, getRunOverrideId } from '../lib/ec2Engine';
import { ManualBarChoice, RunBarOverrides } from '../types/beam';

interface SheetBarEditorProps {
  group: BeamGroup;
  overridesByRunId: Record<string, RunBarOverrides>;
  onUpdateGroupOverride: (group: BeamGroup, updater: (prev: RunBarOverrides | undefined) => RunBarOverrides | undefined) => void;
  onResetGroupOverride: (group: BeamGroup) => void;
}

const MARKET_MAIN_DIAS = BAR_DIAMETERS.filter((d) => d >= 8);

function countOverrides(ov?: RunBarOverrides): number {
  if (!ov) return 0;
  let count = 0;
  if (ov.topCont && (ov.topCont.n !== undefined || ov.topCont.p !== undefined)) count++;
  if (ov.botContDia !== undefined) count++;
  if (ov.spans) {
    for (const s of Object.values(ov.spans)) {
      if (s.nb !== undefined) count++;
      if (s.botExtra && (s.botExtra.n !== undefined || s.botExtra.p !== undefined)) count++;
    }
  }
  if (ov.supports) {
    for (const sup of Object.values(ov.supports)) {
      if (sup.topNeg && (sup.topNeg.n !== undefined || sup.topNeg.p !== undefined)) count++;
    }
  }
  return count;
}

export const SheetBarEditor: React.FC<SheetBarEditorProps> = ({
  group,
  overridesByRunId,
  onUpdateGroupOverride,
  onResetGroupOverride,
}) => {
  const [open, setOpen] = useState(false);
  const run = group.representative;
  const runId = getRunOverrideId(run.story, run.axis, run.spans.map((s) => s.id));
  const ov = overridesByRunId[runId];
  const activeCount = countOverrides(ov);

  const patchTopCont = (patch: ManualBarChoice) => {
    onUpdateGroupOverride(group, (prev) => ({
      ...prev,
      topCont: {
        n: patch.n !== undefined ? patch.n : prev?.topCont?.n ?? run.spans[0].nt,
        p: patch.p !== undefined ? patch.p : prev?.topCont?.p ?? run.pt,
      },
    }));
  };

  const patchBotContDia = (dia: number) => {
    onUpdateGroupOverride(group, (prev) => ({
      ...prev,
      botContDia: dia,
    }));
  };

  const patchSpanNb = (spanId: string, nb: number) => {
    onUpdateGroupOverride(group, (prev) => ({
      ...prev,
      spans: {
        ...prev?.spans,
        [spanId]: {
          ...prev?.spans?.[spanId],
          nb: Math.max(2, Math.round(nb)),
        },
      },
    }));
  };

  const patchSpanBotExtra = (spanId: string, fallbackN: number, fallbackP: number, patch: ManualBarChoice) => {
    onUpdateGroupOverride(group, (prev) => {
      const existing = prev?.spans?.[spanId]?.botExtra;
      return {
        ...prev,
        spans: {
          ...prev?.spans,
          [spanId]: {
            ...prev?.spans?.[spanId],
            botExtra: {
              n: patch.n !== undefined ? Math.max(0, Math.round(patch.n)) : existing?.n ?? fallbackN,
              p: patch.p !== undefined ? patch.p : existing?.p ?? fallbackP,
            },
          },
        },
      };
    });
  };

  const patchSupportTopNeg = (supIdx: number, fallbackN: number, fallbackP: number, patch: ManualBarChoice) => {
    const key = String(supIdx);
    onUpdateGroupOverride(group, (prev) => {
      const existing = prev?.supports?.[key]?.topNeg;
      return {
        ...prev,
        supports: {
          ...prev?.supports,
          [key]: {
            topNeg: {
              n: patch.n !== undefined ? Math.max(0, Math.round(patch.n)) : existing?.n ?? fallbackN,
              p: patch.p !== undefined ? patch.p : existing?.p ?? fallbackP,
            },
          },
        },
      };
    });
  };

  return (
    <div className="no-print mb-2 bg-white border border-[#b7c7db] rounded-md overflow-hidden text-xs shadow-xs">
      <div className="px-3 py-1.5 bg-[#0f2544] flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 font-medium text-white hover:text-[#7dd3fc] transition-colors"
        >
          {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          <SlidersHorizontal className="w-3.5 h-3.5 text-[#38bdf8]" />
          <span>
            Edit bars before export — <strong className="font-mono">{group.mark}</strong> ({group.axesLabel})
          </span>
          {group.qty > 1 && (
            <span className="text-[11px] font-mono text-teal-300">×{group.qty} runs</span>
          )}
          {activeCount > 0 && (
            <span className="px-1.5 py-0.5 text-[10px] font-mono font-semibold bg-amber-400/20 text-amber-200 border border-amber-300/40 rounded">
              {activeCount} manual
            </span>
          )}
        </button>

        {activeCount > 0 && (
          <button
            type="button"
            onClick={() => onResetGroupOverride(group)}
            className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-white bg-[#1c3557] border border-[#355a8c] rounded hover:bg-[#24436e] transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            Reset to auto
          </button>
        )}
      </div>

      {open && (
        <div className="p-3 border-t border-slate-200 space-y-3">
          {/* Continuous bars for whole sheet/run */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pb-2 border-b border-slate-100">
            <span className="font-semibold text-slate-700">Continuous bars:</span>

            <div className="inline-flex items-center gap-1.5 text-red-800">
              <span>Top through (mid = supports)</span>
              <input
                type="number"
                min={2}
                max={20}
                value={run.spans[0].nt}
                onChange={(e) => patchTopCont({ n: Math.max(2, Number(e.target.value) || 2) })}
                className="w-12 px-1.5 py-0.5 font-mono tabular-nums text-slate-900 bg-slate-50 border border-slate-300 rounded focus:outline-none focus:border-blue-600"
              />
              <span>φ</span>
              <select
                value={run.pt}
                onChange={(e) => patchTopCont({ p: Number(e.target.value) })}
                className="px-1.5 py-0.5 font-mono text-slate-900 bg-slate-50 border border-slate-300 rounded focus:outline-none focus:border-blue-600"
              >
                {MARKET_MAIN_DIAS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="inline-flex items-center gap-1.5 text-blue-800">
              <span>Bottom through φ</span>
              <select
                value={run.pb}
                onChange={(e) => patchBotContDia(Number(e.target.value))}
                className="px-1.5 py-0.5 font-mono text-slate-900 bg-slate-50 border border-slate-300 rounded focus:outline-none focus:border-blue-600"
              >
                {MARKET_MAIN_DIAS.map((d) => (
                  <option key={d} value={d}>
                    φ{d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3">
            {/* Supports: Top Negative Extra */}
            <div>
              <div className="text-[11px] font-semibold text-red-900 mb-1">
                Support sections — Top through (same as mid) + negative extra
              </div>
              <table className="w-full border-collapse text-[11px] font-mono tabular-nums">
                <thead>
                  <tr className="bg-slate-100 text-slate-700">
                    <th className="border border-slate-300 px-2 py-1 text-left font-sans">Support</th>
                    <th className="border border-slate-300 px-2 py-1 text-center font-sans">Through</th>
                    <th className="border border-slate-300 px-2 py-1 text-left font-sans">Neg bars (n × φ)</th>
                    <th className="border border-slate-300 px-2 py-1 text-right font-sans">Prov / Req</th>
                    <th className="border border-slate-300 px-2 py-1 text-right font-sans">Layer / d</th>
                  </tr>
                </thead>
                <tbody>
                  {run.supports.map((sup, idx) => {
                    const lc = sup.topLayerCheck;
                    const ok = lc.provArea >= lc.reqAdjusted - 0.5;
                    return (
                      <tr key={`sup-ed-${idx}`} className={lc.isManual ? 'bg-amber-50/50' : 'bg-white'}>
                        <td className="border border-slate-300 px-2 py-1 font-medium text-slate-900">
                          {sup.gridLabel}
                        </td>
                        <td className="border border-slate-300 px-2 py-1 text-center text-red-800 whitespace-nowrap">
                          {run.spans[0].nt}φ{run.pt}
                        </td>
                        <td className="border border-slate-300 px-2 py-1">
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={20}
                              value={sup.n}
                              onChange={(e) =>
                                patchSupportTopNeg(idx, sup.n, sup.p, {
                                  n: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-11 px-1 py-0.5 bg-white border border-slate-300 rounded text-right"
                            />
                            <span>φ</span>
                            <select
                              value={sup.p}
                              onChange={(e) =>
                                patchSupportTopNeg(idx, sup.n, sup.p, { p: Number(e.target.value) })
                              }
                              className="px-1 py-0.5 bg-white border border-slate-300 rounded"
                            >
                              {MARKET_MAIN_DIAS.map((d) => (
                                <option key={d} value={d}>
                                  {d}
                                </option>
                              ))}
                            </select>
                          </div>
                        </td>
                        <td
                          className={`border border-slate-300 px-2 py-1 text-right whitespace-nowrap ${
                            ok ? 'text-green-800' : 'font-semibold text-red-700'
                          }`}
                        >
                          {lc.provArea}/{lc.reqAdjusted} {!ok ? 'LOW' : 'OK'}
                        </td>
                        <td
                          className={`border border-slate-300 px-2 py-1 text-right whitespace-nowrap ${
                            !lc.fit ? 'font-semibold text-red-700' : 'text-slate-600'
                          }`}
                        >
                          {lc.layers}L·{lc.dActual}
                          {!lc.fit ? ' >2L' : ''}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Spans: Midspan Bottom Continuous & Extra */}
            <div>
              <div className="text-[11px] font-semibold text-blue-900 mb-1">
                Midspan sections — Bottom continuous + extra
              </div>
              <table className="w-full border-collapse text-[11px] font-mono tabular-nums">
                <thead>
                  <tr className="bg-slate-100 text-slate-700">
                    <th className="border border-slate-300 px-2 py-1 text-left font-sans">Span</th>
                    <th className="border border-slate-300 px-2 py-1 text-left font-sans">Cont (nb)</th>
                    <th className="border border-slate-300 px-2 py-1 text-left font-sans">Extra (n × φ)</th>
                    <th className="border border-slate-300 px-2 py-1 text-right font-sans">Prov / Req</th>
                    <th className="border border-slate-300 px-2 py-1 text-right font-sans">Layer / d</th>
                  </tr>
                </thead>
                <tbody>
                  {run.spans.map((sp) => {
                    const lc = sp.botLayerCheck;
                    const ok = lc.provArea >= lc.reqAdjusted - 0.5;
                    return (
                      <tr key={`sp-ed-${sp.id}`} className={lc.isManual ? 'bg-amber-50/50' : 'bg-white'}>
                        <td className="border border-slate-300 px-2 py-1 font-medium text-slate-900">
                          {sp.id}
                        </td>
                        <td className="border border-slate-300 px-2 py-1 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              min={2}
                              max={20}
                              value={sp.nb}
                              onChange={(e) => patchSpanNb(sp.id, Number(e.target.value) || 2)}
                              className="w-11 px-1 py-0.5 bg-white border border-slate-300 rounded text-right"
                            />
                            <span className="text-slate-500">φ{run.pb}</span>
                          </div>
                        </td>
                        <td className="border border-slate-300 px-2 py-1">
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={20}
                              value={sp.eb.n}
                              onChange={(e) =>
                                patchSpanBotExtra(sp.id, sp.eb.n, sp.eb.p, {
                                  n: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-11 px-1 py-0.5 bg-white border border-slate-300 rounded text-right"
                            />
                            <span>φ</span>
                            <select
                              value={sp.eb.p}
                              onChange={(e) =>
                                patchSpanBotExtra(sp.id, sp.eb.n, sp.eb.p, {
                                  p: Number(e.target.value),
                                })
                              }
                              className="px-1 py-0.5 bg-white border border-slate-300 rounded"
                            >
                              {MARKET_MAIN_DIAS.map((d) => (
                                <option key={d} value={d}>
                                  {d}
                                </option>
                              ))}
                            </select>
                          </div>
                        </td>
                        <td
                          className={`border border-slate-300 px-2 py-1 text-right whitespace-nowrap ${
                            ok ? 'text-green-800' : 'font-semibold text-red-700'
                          }`}
                        >
                          {lc.provArea}/{lc.reqAdjusted} {!ok ? 'LOW' : 'OK'}
                        </td>
                        <td
                          className={`border border-slate-300 px-2 py-1 text-right whitespace-nowrap ${
                            !lc.fit ? 'font-semibold text-red-700' : 'text-slate-600'
                          }`}
                        >
                          {lc.layers}L·{lc.dActual}
                          {!lc.fit ? ' >2L' : ''}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <p className="text-[10.5px] text-slate-500">
            Changes update elevation, cross-sections, 2-layer effective depth checks, stirrup spacing,
            anchorage lengths, bar bending schedule, steel weights, PDF print, and DXF/CSV exports
            immediately. This panel is hidden when printing.
          </p>
        </div>
      )}
    </div>
  );
};
