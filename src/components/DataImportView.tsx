import React, { useState } from 'react';
import { FileUp, Upload } from 'lucide-react';
import { DxfParseReport, DxfPlanPreview } from '../types/beam';

interface DataImportViewProps {
  rawCsv: string;
  onRawCsvChange: (val: string) => void;
  onApplyRawCsv: () => void;
  onUploadDxfFiles: (files: FileList) => Promise<void>;
  onUploadTextFile: (file: File) => Promise<void>;
  dxfReport: DxfParseReport | null;
  parseError: string | null;
}

const DxfPlanPreviewSvg: React.FC<{ preview: DxfPlanPreview }> = ({ preview }) => {
  const pad = 1.6;
  const minX = preview.minX - pad;
  const maxX = preview.maxX + pad;
  const minY = preview.minY - pad;
  const maxY = preview.maxY + pad;
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);
  const svgW = 760;
  const svgH = Math.max(260, Math.min(460, Math.round((spanY / spanX) * svgW)));
  const scale = Math.min((svgW - 40) / spanX, (svgH - 40) / spanY);
  const ox = (svgW - spanX * scale) / 2;
  const oy = (svgH - spanY * scale) / 2;

  const px = (x: number) => ox + (x - minX) * scale;
  const py = (y: number) => svgH - (oy + (y - minY) * scale);

  return (
    <svg
      viewBox={`0 0 ${svgW} ${svgH}`}
      className="w-full h-auto bg-slate-50 border border-slate-200 rounded-md"
    >
      {/* Grid lines */}
      {preview.xGrids.map((g) => (
        <g key={`xg-${g.name}`}>
          <line
            x1={px(g.pos)}
            y1={py(minY + 0.5)}
            x2={px(g.pos)}
            y2={py(maxY - 0.5)}
            stroke="#cbd5e1"
            strokeDasharray="4 4"
            strokeWidth="1"
          />
          <text
            x={px(g.pos)}
            y={py(maxY - 0.35)}
            textAnchor="middle"
            fontSize="10"
            fontFamily="monospace"
            fill="#475569"
          >
            {g.name}
          </text>
        </g>
      ))}
      {preview.yGrids.map((g) => (
        <g key={`yg-${g.name}`}>
          <line
            x1={px(minX + 0.5)}
            y1={py(g.pos)}
            x2={px(maxX - 0.5)}
            y2={py(g.pos)}
            stroke="#cbd5e1"
            strokeDasharray="4 4"
            strokeWidth="1"
          />
          <text
            x={px(minX + 0.35)}
            y={py(g.pos) + 3}
            textAnchor="end"
            fontSize="10"
            fontFamily="monospace"
            fill="#475569"
          >
            {g.name}
          </text>
        </g>
      ))}

      {/* Beams */}
      {preview.beams.map((b, i) => (
        <g key={`bm-${i}`}>
          <line
            x1={px(b.x1)}
            y1={py(b.y1)}
            x2={px(b.x2)}
            y2={py(b.y2)}
            stroke={b.hasOS ? '#b91c1c' : '#1d4ed8'}
            strokeWidth={b.hasOS ? 3 : 2.5}
          />
          <text
            x={(px(b.x1) + px(b.x2)) / 2}
            y={(py(b.y1) + py(b.y2)) / 2 - 5}
            textAnchor="middle"
            fontSize="8.5"
            fontFamily="monospace"
            fill={b.hasOS ? '#991b1b' : '#1e3a8a'}
          >
            {b.label}
            {b.hasOS ? ' (O/S)' : ''}
          </text>
        </g>
      ))}

      {/* Detected columns */}
      {preview.columns.map((c) => {
        const wPx = Math.max(8, (c.cx / 1000) * scale);
        const hPx = Math.max(8, (c.cy / 1000) * scale);
        return (
          <g key={c.id}>
            <rect
              x={px(c.x) - wPx / 2}
              y={py(c.y) - hPx / 2}
              width={wPx}
              height={hPx}
              fill={c.source === 'geometry' ? '#0f172a' : '#b45309'}
              fillOpacity="0.85"
              stroke="#ffffff"
              strokeWidth="1"
            />
            <text
              x={px(c.x)}
              y={py(c.y) + hPx / 2 + 10}
              textAnchor="middle"
              fontSize="8"
              fontFamily="monospace"
              fill="#0f172a"
            >
              {c.cx}×{c.cy}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

export const DataImportView: React.FC<DataImportViewProps> = ({
  rawCsv,
  onRawCsvChange,
  onApplyRawCsv,
  onUploadDxfFiles,
  onUploadTextFile,
  dxfReport,
  parseError,
}) => {
  const [dragging, setDragging] = useState(false);

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length) {
      await onUploadDxfFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900">
          Import ETABS Plans or Tables
        </h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Upload your section plan and reinforcement plan DXF files together (including columns). Column dimensions are read directly from closed polylines, 4-line rectangles, or column labels at grid intersections.
        </p>
      </div>

      {/* DXF Upload Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
        className={`bg-white border-2 border-dashed rounded-md p-6 transition-colors ${
          dragging ? 'border-blue-600 bg-blue-50/40' : 'border-slate-300'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Upload className="w-5 h-5 text-slate-500 mt-0.5 shrink-0" />
            <div>
              <div className="text-sm font-semibold text-slate-900">
                Upload ETABS DXF plans (with columns)
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Select the section plan (beam labels &amp; column outlines), total longitudinal reinforcement plan, and shear plus torsion plan (.dxf) together. Supports meters and millimeters automatically.
              </p>
            </div>
          </div>
          <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-blue-700 text-white rounded-md hover:bg-blue-800 cursor-pointer whitespace-nowrap">
            <FileUp className="w-4 h-4" />
            Select DXF files
            <input
              type="file"
              accept=".dxf"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) onUploadDxfFiles(e.target.files);
              }}
            />
          </label>
        </div>
      </div>

      {/* DXF Parse Report & Plan Preview */}
      {dxfReport && (
        <div className="bg-white border border-slate-200 rounded-md p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                DXF Import Report — {dxfReport.fileNames.join(', ')}
              </h3>
              <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                Units: {dxfReport.unitDetected} · {dxfReport.spansCount} spans ·{' '}
                {dxfReport.xGridsCount}×{dxfReport.yGridsCount} grids ·{' '}
                {dxfReport.columns.length} columns detected ({dxfReport.geometryColumnsCount} geometry,{' '}
                {dxfReport.labelColumnsCount} labels)
              </p>
            </div>
          </div>

          {dxfReport.warnings.length > 0 && (
            <div className="text-xs text-amber-900 bg-amber-50 border border-amber-300 rounded px-3 py-2">
              {dxfReport.warnings.join(' · ')}
            </div>
          )}

          {dxfReport.preview && (
            <div>
              <div className="flex items-center justify-between text-xs text-slate-600 mb-2">
                <span className="font-medium text-slate-800">Detected plan &amp; column layout</span>
                <span className="tabular-nums">
                  Blue: detailed beams · Red: O/S beams · Dark box: geometry column · Amber box: label column
                </span>
              </div>
              <DxfPlanPreviewSvg preview={dxfReport.preview} />
            </div>
          )}

          {dxfReport.columns.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-slate-800 mb-2">
                Detected columns ({dxfReport.columns.length})
              </div>
              <div className="max-h-48 overflow-y-auto border border-slate-200 rounded">
                <table className="w-full border-collapse text-xs font-mono tabular-nums">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="px-2.5 py-1.5 text-left font-sans font-semibold">Column</th>
                      <th className="px-2.5 py-1.5 text-left font-sans font-semibold">Grid</th>
                      <th className="px-2.5 py-1.5 text-right font-sans font-semibold">cx × cy (mm)</th>
                      <th className="px-2.5 py-1.5 text-left font-sans font-semibold">Source</th>
                      <th className="px-2.5 py-1.5 text-left font-sans font-semibold">Layer / Label</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dxfReport.columns.map((c) => (
                      <tr key={c.id}>
                        <td className="px-2.5 py-1">{c.id}</td>
                        <td className="px-2.5 py-1">
                          {c.gridX || '?'} / {c.gridY || '?'}
                        </td>
                        <td className="px-2.5 py-1 text-right font-semibold">
                          {c.cx} × {c.cy}
                        </td>
                        <td className="px-2.5 py-1 font-sans">
                          {c.source === 'geometry' ? 'Plan geometry' : 'Text label'}
                        </td>
                        <td className="px-2.5 py-1 text-slate-500">
                          {c.label || c.layer || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* CSV / TSV Paste & Upload */}
      <div className="bg-white border border-slate-200 rounded-md p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Or paste ETABS CSV / TSV beam design table
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Include the header row. Optional columns: <code className="font-mono">ColWidthI, ColWidthJ, ColSizeI, ColSizeJ</code> (mm).
            </p>
          </div>
          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap">
            Load CSV/TXT file
            <input
              type="file"
              accept=".csv,.txt"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.[0]) onUploadTextFile(e.target.files[0]);
              }}
            />
          </label>
        </div>

        <textarea
          value={rawCsv}
          onChange={(e) => onRawCsvChange(e.target.value)}
          spellCheck={false}
          className="w-full h-56 p-3 font-mono text-xs border border-slate-200 rounded-md bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600 tabular-nums"
        />

        {parseError && (
          <div className="text-xs text-red-800 bg-red-50 border border-red-200 rounded px-3 py-2">
            {parseError}
          </div>
        )}

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onApplyRawCsv}
            className="px-4 py-2 text-xs font-medium bg-[#0a192f] text-white rounded-md hover:bg-[#143058] whitespace-nowrap"
          >
            Read data &amp; update drawings
          </button>
        </div>
      </div>
    </div>
  );
};
