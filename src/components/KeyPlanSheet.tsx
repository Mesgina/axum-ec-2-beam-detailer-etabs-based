import React from 'react';
import { BeamGroup, KeyPlanData } from '../lib/beamGrouper';
import { FailedBeamEntry } from '../types/beam';

interface KeyPlanSvgProps {
  plan: KeyPlanData;
  width?: number;
  height?: number;
}

export const KeyPlanSvg: React.FC<KeyPlanSvgProps> = ({ plan, width = 1040, height = 980 }) => {
  const padL = 74;
  const padR = 54;
  const padT = 62;
  const padB = 54;
  const spanX = Math.max(1, plan.maxX - plan.minX);
  const spanY = Math.max(1, plan.maxY - plan.minY);
  const drawW = width - padL - padR;
  const drawH = height - padT - padB;
  const scale = Math.min(drawW / spanX, drawH / spanY);
  const ox = padL + (drawW - spanX * scale) / 2;
  const oy = padT + (drawH - spanY * scale) / 2;

  const px = (x: number) => ox + (x - plan.minX) * scale;
  const py = (y: number) => height - (oy + (y - plan.minY) * scale);

  const gridTop = py(plan.maxY) - 24;
  const gridBot = py(plan.minY) + 24;
  const gridLeft = px(plan.minX) - 28;
  const gridRight = px(plan.maxX) + 24;

  return (
    <svg
      id="key-plan-svg"
      viewBox={`0 0 ${width} ${height}`}
      className="ec2-svg w-full h-full max-h-full bg-white"
      style={{ display: 'block' }}
    >
      {/* Grid lines X (vertical) */}
      {plan.xGrids.map((g, i) => {
        const gx = px(g.pos);
        return (
          <g key={`xg-${g.name}-${i}`}>
            <line
              x1={gx}
              y1={gridTop}
              x2={gx}
              y2={gridBot}
              stroke="#cbd5e1"
              strokeWidth="0.9"
              strokeDasharray="6 4"
            />
            <circle cx={gx} cy={gridTop - 14} r="13" fill="#ffffff" stroke="#334155" strokeWidth="1.2" />
            <text
              x={gx}
              y={gridTop - 10}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill="#0f172a"
            >
              {g.name}
            </text>
            <circle cx={gx} cy={gridBot + 14} r="13" fill="#ffffff" stroke="#64748b" strokeWidth="1" />
            <text
              x={gx}
              y={gridBot + 18}
              textAnchor="middle"
              fontSize="10.5"
              fill="#334155"
            >
              {g.name}
            </text>
          </g>
        );
      })}

      {/* Grid lines Y (horizontal) */}
      {plan.yGrids.map((g, i) => {
        const gy = py(g.pos);
        return (
          <g key={`yg-${g.name}-${i}`}>
            <line
              x1={gridLeft}
              y1={gy}
              x2={gridRight}
              y2={gy}
              stroke="#cbd5e1"
              strokeWidth="0.9"
              strokeDasharray="6 4"
            />
            <circle cx={gridLeft - 14} cy={gy} r="13" fill="#ffffff" stroke="#334155" strokeWidth="1.2" />
            <text
              x={gridLeft - 14}
              y={gy + 4}
              textAnchor="middle"
              fontSize="11"
              fontWeight="700"
              fill="#0f172a"
            >
              {g.name}
            </text>
          </g>
        );
      })}

      {/* Double-line Beams showing true proportional beam width */}
      {plan.beams.map((b, i) => {
        const x1 = px(b.x1);
        const y1 = py(b.y1);
        const x2 = px(b.x2);
        const y2 = py(b.y2);
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len = Math.max(1, Math.hypot(dx, dy));
        const nx = -dy / len;
        const ny = dx / len;
        // Proportional half-width in pixels (minimum 3.5px so double lines stay unmistakable)
        const hw = Math.max(3.5, ((b.bMm / 1000) * scale) / 2);

        const strokeColor = b.isOS ? '#b91c1c' : b.isGrouped ? '#0f766e' : '#1d4ed8';
        const fillColor = b.isOS ? '#fef2f2' : b.isGrouped ? '#f0fdfa' : '#eff6ff';

        // Double-line beam polygon corners
        const p1x = x1 + nx * hw;
        const p1y = y1 + ny * hw;
        const p2x = x2 + nx * hw;
        const p2y = y2 + ny * hw;
        const p3x = x2 - nx * hw;
        const p3y = y2 - ny * hw;
        const p4x = x1 - nx * hw;
        const p4y = y1 - ny * hw;

        // Compute parallel rotation angle kept upright (-90° < angle <= 90°)
        let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
        if (angle > 90) angle -= 180;
        if (angle <= -90) angle += 180;

        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        const shortSpan = len < 72;
        const mainText = shortSpan
          ? b.mark
          : `${b.mark} · ${b.spanLabel}`;
        const subText = shortSpan
          ? `${b.bMm}×${b.hMm}`
          : `${b.axis.replace(/^Axis\s+/i, 'Ax ')} · ${b.bMm}×${b.hMm}`;

        return (
          <g key={`kp-bm-${i}`}>
            {/* Beam width fill */}
            <polygon
              points={`${p1x},${p1y} ${p2x},${p2y} ${p3x},${p3y} ${p4x},${p4y}`}
              fill={fillColor}
              stroke="none"
            />
            {/* Double outer edge lines representing actual beam width */}
            <line
              x1={p1x}
              y1={p1y}
              x2={p2x}
              y2={p2y}
              stroke={strokeColor}
              strokeWidth="1.5"
              strokeDasharray={b.isOS ? '6 3' : undefined}
            />
            <line
              x1={p4x}
              y1={p4y}
              x2={p3x}
              y2={p3y}
              stroke={strokeColor}
              strokeWidth="1.5"
              strokeDasharray={b.isOS ? '6 3' : undefined}
            />
            {/* Faint centerline */}
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={strokeColor}
              strokeWidth="0.45"
              strokeOpacity="0.45"
              strokeDasharray="6 3"
            />
            {/* Text strictly parallel to the beam centerline, never upside-down */}
            <g transform={`translate(${mx}, ${my}) rotate(${angle})`}>
              <text
                x="0"
                y={-hw - 4.5}
                textAnchor="middle"
                fontSize={shortSpan ? '8' : '9'}
                fontWeight="700"
                fill={strokeColor}
                stroke="#ffffff"
                strokeWidth="2.5"
                paintOrder="stroke"
              >
                {mainText}
              </text>
              <text
                x="0"
                y={hw + 10.5}
                textAnchor="middle"
                fontSize={shortSpan ? '7.2' : '8'}
                fill="#1e293b"
                stroke="#ffffff"
                strokeWidth="2.5"
                paintOrder="stroke"
              >
                {subText}
              </text>
            </g>
          </g>
        );
      })}

      {/* Columns drawn on top of beam ends with exact proportional sizes */}
      {plan.columns.map((c, i) => {
        const w = Math.max(10, (c.wMm / 1000) * scale);
        const h = Math.max(10, (c.hMm / 1000) * scale);
        const cx = px(c.x);
        const cy = py(c.y);
        return (
          <g key={`kp-col-${i}`}>
            <rect
              x={cx - w / 2}
              y={cy - h / 2}
              width={w}
              height={h}
              fill="#cbd5e1"
              stroke="#0f172a"
              strokeWidth="1.5"
            />
            <line
              x1={cx - w / 2}
              y1={cy - h / 2}
              x2={cx + w / 2}
              y2={cy + h / 2}
              stroke="#334155"
              strokeWidth="0.65"
            />
            <line
              x1={cx + w / 2}
              y1={cy - h / 2}
              x2={cx - w / 2}
              y2={cy + h / 2}
              stroke="#334155"
              strokeWidth="0.65"
            />
            <text
              x={cx + w / 2 + 3}
              y={cy - h / 2 - 2}
              fontSize="6.8"
              fill="#0f172a"
              fontWeight="600"
              stroke="#ffffff"
              strokeWidth="2"
              paintOrder="stroke"
            >
              {c.wMm}×{c.hMm}
            </text>
          </g>
        );
      })}

      {/* Compact legend at bottom-left */}
      <g transform={`translate(${padL}, ${height - 14})`}>
        <rect x="0" y="-8.5" width="24" height="7" fill="#eff6ff" stroke="#1d4ed8" strokeWidth="1.2" />
        <text x="29" y="-1" fontSize="9.2" fill="#1e293b">
          Unique beam (double line = width b)
        </text>
        <rect x="230" y="-8.5" width="24" height="7" fill="#f0fdfa" stroke="#0f766e" strokeWidth="1.2" />
        <text x="259" y="-1" fontSize="9.2" fill="#1e293b">
          Grouped similar beam
        </text>
        <rect
          x="398"
          y="-8.5"
          width="24"
          height="7"
          fill="#fef2f2"
          stroke="#b91c1c"
          strokeWidth="1.2"
          strokeDasharray="4 2"
        />
        <text x="427" y="-1" fontSize="9.2" fill="#991b1b">
          Over-stressed (O/S)
        </text>
        <g transform="translate(555, -10)">
          <rect x="0" y="0" width="11" height="11" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.2" />
          <line x1="0" y1="0" x2="11" y2="11" stroke="#334155" strokeWidth="0.6" />
          <line x1="11" y1="0" x2="0" y2="11" stroke="#334155" strokeWidth="0.6" />
        </g>
        <text x="571" y="-1" fontSize="9.2" fill="#1e293b">
          Column (w×h mm)
        </text>
      </g>
    </svg>
  );
};

interface KeyPlanIndexProps {
  groups: BeamGroup[];
  failed: FailedBeamEntry[];
  drawingNo: string;
  compactMode: boolean;
  totalRunsCount: number;
  groupedEnabled: boolean;
  planSource: 'dxf' | 'synthesized';
}

export const KeyPlanIndexTable: React.FC<KeyPlanIndexProps> = ({
  groups,
  failed,
  drawingNo,
  compactMode,
  totalRunsCount,
  groupedEnabled,
  planSource,
}) => {
  const totalSteelAll = groups.reduce((acc, g) => acc + g.steelTotalKg, 0);
  const oldSheetCount = totalRunsCount * 2 + (failed.length > 0 ? 1 : 0);
  const newDetailSheets = groups.reduce(
    (acc, g) => acc + (compactMode && g.representative.spans.length <= 4 ? 1 : 2),
    0
  );
  const newTotalSheets = 1 + newDetailSheets + (failed.length > 0 ? 1 : 0);
  const saved = Math.max(0, oldSheetCount - newTotalSheets);

  return (
    <div className="flex flex-col gap-3 min-h-0 h-full">
      <div className="border-b border-slate-300 pb-1.5 flex items-baseline justify-between gap-2">
        <span className="text-xs font-bold text-slate-900">
          Beam index &amp; grouping schedule
        </span>
        <span className="text-[10px] font-mono tabular-nums text-slate-600">
          {groups.length} unique mark{groups.length === 1 ? '' : 's'} covering {totalRunsCount} beam run
          {totalRunsCount === 1 ? '' : 's'}
        </span>
      </div>

      <table className="w-full border-collapse text-[9.5px] font-mono tabular-nums">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-slate-400 px-1.5 py-1 text-left">Mark</th>
            <th className="border border-slate-400 px-1.5 py-1 text-center">Qty</th>
            <th className="border border-slate-400 px-1.5 py-1 text-left">Axis / beam names</th>
            <th className="border border-slate-400 px-1.5 py-1 text-left">Span(s)</th>
            <th className="border border-slate-400 px-1.5 py-1 text-left">b×h (mm)</th>
            <th className="border border-slate-400 px-1.5 py-1 text-left">Typical steel</th>
            <th className="border border-slate-400 px-1.5 py-1 text-center">Sheet</th>
            <th className="border border-slate-400 px-1.5 py-1 text-right">Total kg</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g, i) => (
            <tr key={g.key} className={g.qty > 1 ? 'bg-teal-50/50' : 'bg-white'}>
              <td className="border border-slate-400 px-1.5 py-1 font-bold text-slate-900">
                {g.mark}
              </td>
              <td className="border border-slate-400 px-1.5 py-1 text-center font-semibold">
                ×{g.qty}
              </td>
              <td className="border border-slate-400 px-1.5 py-1 font-sans">
                {g.axesLabel}
              </td>
              <td className="border border-slate-400 px-1.5 py-1">{g.spansLabel}</td>
              <td className="border border-slate-400 px-1.5 py-1">{g.sectionLabel}</td>
              <td className="border border-slate-400 px-1.5 py-1 text-[9px]">
                {g.rebarSummary}
              </td>
              <td className="border border-slate-400 px-1.5 py-1 text-center whitespace-nowrap">
                {drawingNo}-{i + 1}
              </td>
              <td className="border border-slate-400 px-1.5 py-1 text-right font-semibold">
                {g.steelTotalKg.toFixed(1)}
              </td>
            </tr>
          ))}
          {failed.map((f, i) => (
            <tr key={`os-row-${i}`} className="bg-red-50/50 text-red-900">
              <td className="border border-slate-400 px-1.5 py-1 font-bold">O/S</td>
              <td className="border border-slate-400 px-1.5 py-1 text-center">×1</td>
              <td className="border border-slate-400 px-1.5 py-1 font-sans">{f.axis}</td>
              <td className="border border-slate-400 px-1.5 py-1">{f.spanId}</td>
              <td className="border border-slate-400 px-1.5 py-1">
                {f.b}×{f.h}
              </td>
              <td className="border border-slate-400 px-1.5 py-1 font-sans">
                Over-stressed — not detailed
              </td>
              <td className="border border-slate-400 px-1.5 py-1 text-center whitespace-nowrap">
                {drawingNo}-OS
              </td>
              <td className="border border-slate-400 px-1.5 py-1 text-right">—</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="bg-slate-100 font-semibold">
            <td colSpan={7} className="border border-slate-400 px-1.5 py-1 text-right font-sans">
              Total project beam steel (incl. ×Qty for grouped runs)
            </td>
            <td className="border border-slate-400 px-1.5 py-1 text-right">
              {totalSteelAll.toFixed(1)}
            </td>
          </tr>
        </tfoot>
      </table>

      <div className="border border-slate-300 bg-slate-50 px-3 py-2 text-[10px] text-slate-700 leading-relaxed space-y-1 mt-auto">
        <div>
          <strong>Plan source:</strong>{' '}
          {planSource === 'dxf'
            ? 'Coordinates & columns imported directly from uploaded DXF plans.'
            : 'Synthesized orthogonal framing plan from beam axes, span labels, and center-to-center lengths.'}
        </div>
        <div>
          <strong>Paper summary:</strong> {newTotalSheets} A2 sheet{newTotalSheets === 1 ? '' : 's'} total (1 key plan + {newDetailSheets} detail sheet{newDetailSheets === 1 ? '' : 's'}
          {failed.length > 0 ? ' + 1 O/S report' : ''})
          {saved > 0
            ? ` — saves ${saved} A2 sheet${saved === 1 ? '' : 's'} vs. ungrouped 2-sheet printing (${oldSheetCount} sheets).`
            : '.'}
        </div>
        <div>
          <strong>Grouping rule:</strong>{' '}
          {groupedEnabled
            ? 'Only beam runs with identical section dimensions, span lengths, support widths, bar sizes, counts, curtailment lengths, and stirrup spacing share a single mark (B1, B2, …).'
            : 'Grouping disabled — each beam run is detailed separately.'}
        </div>
      </div>
    </div>
  );
};
