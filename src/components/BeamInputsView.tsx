import React, { useMemo, useState } from 'react';
import { Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { BeamStation, DesignParams } from '../types/beam';
import { useSideBarsForHeight } from '../lib/ec2Engine';

interface BeamInputsViewProps {
  stations: BeamStation[];
  selectedStory: string;
  params: DesignParams;
  onUpdateStation: (id: string, patch: Partial<BeamStation>) => void;
  onAddSpan: (axis: string, label: string, b: number, h: number, lengthCc: number, colI: number, colJ: number) => void;
  onDeleteSpan: (axis: string, label: string) => void;
  onResetDefault: () => void;
}

interface GroupedSpan {
  key: string;
  axis: string;
  label: string;
  stations: BeamStation[];
  hasOS: boolean;
  alMax: number;
}

export const BeamInputsView: React.FC<BeamInputsViewProps> = ({
  stations,
  selectedStory,
  params,
  onUpdateStation,
  onAddSpan,
  onDeleteSpan,
  onResetDefault,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'ok' | 'os' | 'torsion'>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newSpan, setNewSpan] = useState({
    axis: 'Axis 1',
    label: 'C-D',
    b: 300,
    h: 500,
    lengthCc: 6000,
    colI: params.colWidth,
    colJ: params.colWidth,
  });

  const groups = useMemo<GroupedSpan[]>(() => {
    const map = new Map<string, GroupedSpan>();
    for (const s of stations) {
      if (s.story !== selectedStory) continue;
      const key = `${s.axis}||${s.label}`;
      if (!map.has(key)) {
        map.set(key, { key, axis: s.axis, label: s.label, stations: [], hasOS: false, alMax: 0 });
      }
      const g = map.get(key)!;
      g.stations.push(s);
      if (s.isOS) g.hasOS = true;
      if (s.al > g.alMax) g.alMax = s.al;
    }
    return [...map.values()].filter((g) => {
      const q = search.trim().toLowerCase();
      if (q && !`${g.axis} ${g.label}`.toLowerCase().includes(q)) return false;
      if (statusFilter === 'os' && !g.hasOS) return false;
      if (statusFilter === 'ok' && g.hasOS) return false;
      if (statusFilter === 'torsion' && g.alMax <= 0) return false;
      return true;
    });
  }, [stations, selectedStory, search, statusFilter]);

  const handleSubmitNew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSpan.axis.trim() || !newSpan.label.trim()) return;
    onAddSpan(
      newSpan.axis.trim(),
      newSpan.label.trim(),
      Number(newSpan.b) || 300,
      Number(newSpan.h) || 500,
      Number(newSpan.lengthCc) || 5000,
      Number(newSpan.colI) || params.colWidth,
      Number(newSpan.colJ) || params.colWidth
    );
    setShowAddForm(false);
  };

  return (
    <div className="space-y-4">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Beam Inputs ({selectedStory})
          </h2>
          <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
            Showing {groups.length} beam span{groups.length === 1 ? '' : 's'} · Torsion steel split:{' '}
            {params.sideBarMode === 'auto-800'
              ? 'side bars for h ≥ 800 mm only (Al/3 each); else Al/2 top & bottom'
              : params.sideBarMode === 'yes'
                ? 'Al/3 top, Al/3 bottom, Al/3 side bars'
                : 'Al/2 top, Al/2 bottom (side bars omitted)'}{' '}
            · Edit any cell to update drawings live
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter axis or span..."
              className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md w-48 focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="inline-flex bg-slate-200/70 p-0.5 rounded-md">
            {(
              [
                ['all', 'All'],
                ['ok', 'Detailed'],
                ['torsion', 'Has Al'],
                ['os', 'O/S'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setStatusFilter(k)}
                className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                  statusFilter === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Add span
          </button>
          <button
            type="button"
            onClick={onResetDefault}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-white text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset sample
          </button>
        </div>
      </div>

      {/* Add span form */}
      {showAddForm && (
        <form
          onSubmit={handleSubmitNew}
          className="bg-white border border-slate-200 rounded-md p-4 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 items-end"
        >
          <label className="text-xs text-slate-600 flex flex-col gap-1">
            Axis
            <input
              type="text"
              value={newSpan.axis}
              onChange={(e) => setNewSpan({ ...newSpan, axis: e.target.value })}
              className="px-2 py-1.5 border border-slate-200 rounded text-xs font-mono text-slate-900"
            />
          </label>
          <label className="text-xs text-slate-600 flex flex-col gap-1">
            Span label
            <input
              type="text"
              value={newSpan.label}
              onChange={(e) => setNewSpan({ ...newSpan, label: e.target.value })}
              className="px-2 py-1.5 border border-slate-200 rounded text-xs font-mono text-slate-900"
            />
          </label>
          <label className="text-xs text-slate-600 flex flex-col gap-1">
            Width b (mm)
            <input
              type="number"
              value={newSpan.b}
              onChange={(e) => setNewSpan({ ...newSpan, b: Number(e.target.value) })}
              className="px-2 py-1.5 border border-slate-200 rounded text-xs font-mono text-slate-900 tabular-nums"
            />
          </label>
          <label className="text-xs text-slate-600 flex flex-col gap-1">
            Depth h (mm)
            <input
              type="number"
              value={newSpan.h}
              onChange={(e) => setNewSpan({ ...newSpan, h: Number(e.target.value) })}
              className="px-2 py-1.5 border border-slate-200 rounded text-xs font-mono text-slate-900 tabular-nums"
            />
          </label>
          <label className="text-xs text-slate-600 flex flex-col gap-1">
            L c-c (mm)
            <input
              type="number"
              value={newSpan.lengthCc}
              onChange={(e) => setNewSpan({ ...newSpan, lengthCc: Number(e.target.value) })}
              className="px-2 py-1.5 border border-slate-200 rounded text-xs font-mono text-slate-900 tabular-nums"
            />
          </label>
          <label className="text-xs text-slate-600 flex flex-col gap-1">
            Col I (mm)
            <input
              type="number"
              value={newSpan.colI}
              onChange={(e) => setNewSpan({ ...newSpan, colI: Number(e.target.value) })}
              className="px-2 py-1.5 border border-slate-200 rounded text-xs font-mono text-slate-900 tabular-nums"
            />
          </label>
          <label className="text-xs text-slate-600 flex flex-col gap-1">
            Col J (mm)
            <input
              type="number"
              value={newSpan.colJ}
              onChange={(e) => setNewSpan({ ...newSpan, colJ: Number(e.target.value) })}
              className="px-2 py-1.5 border border-slate-200 rounded text-xs font-mono text-slate-900 tabular-nums"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-medium bg-[#0a192f] text-white rounded hover:bg-[#143058] whitespace-nowrap"
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-2.5 py-1.5 text-xs font-medium bg-white border border-slate-200 text-slate-600 rounded hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Editable data grid */}
      <div className="bg-white border border-[#b7c7db] rounded-md overflow-x-auto shadow-xs">
        <table className="w-full border-collapse text-xs font-mono tabular-nums">
          <thead>
            <tr className="bg-[#0f2544] text-white border-b border-[#1c3557]">
              <th className="px-2.5 py-2 text-left font-sans font-semibold whitespace-nowrap">Axis · Span</th>
              <th className="px-2 py-2 text-left font-sans font-semibold">Zone</th>
              <th className="px-2 py-2 text-right font-sans font-semibold">b (mm)</th>
              <th className="px-2 py-2 text-right font-sans font-semibold">h (mm)</th>
              <th className="px-2 py-2 text-right font-sans font-semibold">L c-c</th>
              <th className="px-2 py-2 text-right font-sans font-semibold">Col I / J</th>
              <th className="px-2 py-2 text-right font-sans font-semibold">Ln</th>
              <th className="px-2 py-2 text-right font-sans font-semibold text-rose-300">As Top</th>
              <th className="px-2 py-2 text-right font-sans font-semibold text-sky-300">As Bot</th>
              <th className="px-2 py-2 text-right font-sans font-semibold text-emerald-300">Av/s</th>
              <th className="px-2 py-2 text-right font-sans font-semibold">At/s</th>
              <th className="px-2 py-2 text-right font-sans font-semibold text-amber-300">Al</th>
              <th className="px-2 py-2 text-right font-sans font-semibold">Side Req</th>
              <th className="px-2 py-2 text-right font-sans font-semibold">Design T / B</th>
              <th className="px-2 py-2 text-center font-sans font-semibold">Status</th>
              <th className="px-2 py-2 text-center font-sans font-semibold"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {groups.length === 0 ? (
              <tr>
                <td colSpan={16} className="px-4 py-8 text-center font-sans text-slate-500">
                  No beam spans match the current filter.
                </td>
              </tr>
            ) : (
              groups.map((g) => {
                const first = g.stations[0];
                const colI = (params.usePlanColumns && first.colWidthI) || params.colWidth;
                const colJ = (params.usePlanColumns && first.colWidthJ) || params.colWidth;
                const Ln = Math.max(400, Math.round(first.lengthCc - (colI / 2 + colJ / 2)));
                const colSrcLabel =
                  params.usePlanColumns && (first.colWidthI || first.colWidthJ) ? 'plan' : 'default';

                const updateSpanGeom = (patch: Partial<BeamStation>) => {
                  g.stations.forEach((st) => onUpdateStation(st.id, patch));
                };

                const useSide = useSideBarsForHeight(first.depth, params.sideBarMode);
                const divisor = useSide ? 3 : 2;

                return g.stations.map((st, idx) => {
                  const sideReq = useSide ? Math.round(st.al / 3) : 0;
                  const desT = Math.round(st.asTop + st.al / divisor);
                  const desB = Math.round(st.asBot + st.al / divisor);

                  return (
                    <tr
                      key={st.id}
                      className={`hover:bg-slate-50/70 ${idx === 0 ? 'border-t border-slate-200' : ''} ${
                        st.isOS ? 'bg-red-50/30' : ''
                      }`}
                    >
                      <td className="px-2.5 py-1.5 font-sans font-medium text-slate-900 whitespace-nowrap">
                        {idx === 0 ? (
                          <div>
                            <div>{g.axis}</div>
                            <div className="text-[11px] font-mono text-slate-500">{g.label}</div>
                          </div>
                        ) : null}
                      </td>
                      <td className="px-2 py-1.5 text-slate-700 whitespace-nowrap">{st.location}</td>
                      <td className="px-1.5 py-1 text-right">
                        {idx === 0 && (
                          <input
                            type="number"
                            value={first.width}
                            onChange={(e) => updateSpanGeom({ width: Number(e.target.value) || 300 })}
                            className="w-14 px-1 py-0.5 text-right border border-transparent hover:border-slate-300 focus:border-blue-600 rounded bg-transparent focus:bg-white"
                          />
                        )}
                      </td>
                      <td className="px-1.5 py-1 text-right">
                        {idx === 0 && (
                          <input
                            type="number"
                            value={first.depth}
                            onChange={(e) => updateSpanGeom({ depth: Number(e.target.value) || 500 })}
                            className="w-14 px-1 py-0.5 text-right border border-transparent hover:border-slate-300 focus:border-blue-600 rounded bg-transparent focus:bg-white"
                          />
                        )}
                      </td>
                      <td className="px-1.5 py-1 text-right">
                        {idx === 0 && (
                          <input
                            type="number"
                            value={first.lengthCc}
                            onChange={(e) => updateSpanGeom({ lengthCc: Number(e.target.value) || 5000 })}
                            className="w-16 px-1 py-0.5 text-right border border-transparent hover:border-slate-300 focus:border-blue-600 rounded bg-transparent focus:bg-white"
                          />
                        )}
                      </td>
                      <td className="px-1.5 py-1 text-right whitespace-nowrap">
                        {idx === 0 && (
                          <div className="inline-flex items-center gap-0.5">
                            <input
                              type="number"
                              value={colI}
                              title={`Support I column width (${colSrcLabel})`}
                              onChange={(e) =>
                                updateSpanGeom({
                                  colWidthI: Number(e.target.value) || params.colWidth,
                                  colSource: 'manual',
                                })
                              }
                              className="w-12 px-1 py-0.5 text-right border border-transparent hover:border-slate-300 focus:border-blue-600 rounded bg-transparent focus:bg-white"
                            />
                            <span className="text-slate-400">/</span>
                            <input
                              type="number"
                              value={colJ}
                              title={`Support J column width (${colSrcLabel})`}
                              onChange={(e) =>
                                updateSpanGeom({
                                  colWidthJ: Number(e.target.value) || params.colWidth,
                                  colSource: 'manual',
                                })
                              }
                              className="w-12 px-1 py-0.5 text-right border border-transparent hover:border-slate-300 focus:border-blue-600 rounded bg-transparent focus:bg-white"
                            />
                            <span className="text-[10px] font-sans text-slate-400 ml-0.5">
                              {colSrcLabel}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="px-2 py-1.5 text-right text-slate-600">
                        {idx === 0 ? Ln : ''}
                      </td>
                      <td className="px-1.5 py-1 text-right">
                        <input
                          type="number"
                          value={st.asTop}
                          onChange={(e) => onUpdateStation(st.id, { asTop: Number(e.target.value) || 0 })}
                          className="w-14 px-1 py-0.5 text-right border border-transparent hover:border-slate-300 focus:border-blue-600 rounded bg-transparent focus:bg-white"
                        />
                      </td>
                      <td className="px-1.5 py-1 text-right">
                        <input
                          type="number"
                          value={st.asBot}
                          onChange={(e) => onUpdateStation(st.id, { asBot: Number(e.target.value) || 0 })}
                          className="w-14 px-1 py-0.5 text-right border border-transparent hover:border-slate-300 focus:border-blue-600 rounded bg-transparent focus:bg-white"
                        />
                      </td>
                      <td className="px-1.5 py-1 text-right">
                        {st.isOS ? (
                          <button
                            type="button"
                            onClick={() => onUpdateStation(st.id, { isOS: false, vRebar: 300 })}
                            className="text-red-700 font-semibold hover:underline"
                            title="Click to clear O/S and set 300 mm²/m"
                          >
                            O/S
                          </button>
                        ) : (
                          <input
                            type="number"
                            value={st.vRebar}
                            onChange={(e) => onUpdateStation(st.id, { vRebar: Number(e.target.value) || 0 })}
                            className="w-16 px-1 py-0.5 text-right border border-transparent hover:border-slate-300 focus:border-blue-600 rounded bg-transparent focus:bg-white"
                          />
                        )}
                      </td>
                      <td className="px-1.5 py-1 text-right">
                        <input
                          type="number"
                          value={st.atS}
                          onChange={(e) => onUpdateStation(st.id, { atS: Number(e.target.value) || 0 })}
                          className="w-14 px-1 py-0.5 text-right border border-transparent hover:border-slate-300 focus:border-blue-600 rounded bg-transparent focus:bg-white"
                        />
                      </td>
                      <td className="px-1.5 py-1 text-right">
                        <input
                          type="number"
                          value={st.al}
                          onChange={(e) => onUpdateStation(st.id, { al: Number(e.target.value) || 0 })}
                          className="w-14 px-1 py-0.5 text-right border border-transparent hover:border-slate-300 focus:border-blue-600 rounded bg-transparent focus:bg-white"
                        />
                      </td>
                      <td className="px-2 py-1.5 text-right text-amber-800">
                        {sideReq > 0 ? sideReq : '—'}
                      </td>
                      <td className="px-2 py-1.5 text-right text-slate-700 whitespace-nowrap">
                        <span className="text-red-800">{desT}</span> /{' '}
                        <span className="text-blue-800">{desB}</span>
                      </td>
                      <td className="px-2 py-1.5 text-center font-sans whitespace-nowrap">
                        {idx === 0 && (
                          <span className={g.hasOS ? 'text-red-700 font-semibold' : 'text-green-700'}>
                            {g.hasOS ? 'O/S' : 'OK'}
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-1.5 text-center">
                        {idx === 0 && (
                          <button
                            type="button"
                            onClick={() => onDeleteSpan(g.axis, g.label)}
                            className="p-1 text-slate-400 hover:text-red-700"
                            title="Delete span"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                });
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
