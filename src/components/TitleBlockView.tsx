import React from 'react';
import { TitleBlockData } from '../types/beam';

interface TitleBlockViewProps {
  titleBlock: TitleBlockData;
  onChange: (patch: Partial<TitleBlockData>) => void;
}

export const TitleBlockView: React.FC<TitleBlockViewProps> = ({ titleBlock, onChange }) => {
  const fields: { key: keyof TitleBlockData; label: string; placeholder: string; type?: string }[] = [
    { key: 'project', label: 'Project name', placeholder: 'e.g. Reinforced Concrete Office Block' },
    { key: 'client', label: 'Client', placeholder: 'e.g. Municipality / Developer Name' },
    { key: 'drawingTitle', label: 'Drawing title', placeholder: 'Beam reinforcement details' },
    { key: 'drawingNumber', label: 'Drawing number prefix', placeholder: 'S-01' },
    { key: 'drawnBy', label: 'Drawn by', placeholder: 'Engineer initials / name' },
    { key: 'checkedBy', label: 'Checked by', placeholder: 'Checker initials / name' },
    { key: 'date', label: 'Issue date', placeholder: 'YYYY-MM-DD', type: 'date' },
  ];

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h2 className="font-display text-lg font-semibold text-slate-900">Drawing Title Block</h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Changes update every A2 landscape sheet title block immediately.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-md p-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {fields.map((f) => (
          <label
            key={f.key}
            className={`flex flex-col gap-1.5 text-xs font-medium text-slate-700 ${
              f.key === 'project' || f.key === 'drawingTitle' ? 'sm:col-span-2' : ''
            }`}
          >
            {f.label}
            <input
              type={f.type || 'text'}
              value={titleBlock[f.key]}
              placeholder={f.placeholder}
              onChange={(e) => onChange({ [f.key]: e.target.value })}
              className="px-3 py-2 text-sm font-normal text-slate-900 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-blue-600"
            />
          </label>
        ))}
      </div>

      {/* Live title block preview */}
      <div>
        <div className="text-xs font-medium text-slate-600 mb-2">Live preview</div>
        <div className="a2-title-block bg-white">
          <div className="a2-title-cell">
            <span className="k">Project</span>
            <span className="v">{titleBlock.project || '—'}</span>
          </div>
          <div className="a2-title-cell">
            <span className="k">Client</span>
            <span className="v">{titleBlock.client || '—'}</span>
          </div>
          <div className="a2-title-cell">
            <span className="k">Drawing title</span>
            <span className="v">{titleBlock.drawingTitle} — Axis 3</span>
          </div>
          <div className="a2-title-cell">
            <span className="k">Drawing no.</span>
            <span className="v">{titleBlock.drawingNumber}-1</span>
          </div>
          <div className="a2-title-cell">
            <span className="k">Drawn by</span>
            <span className="v">{titleBlock.drawnBy || '—'}</span>
          </div>
          <div className="a2-title-cell">
            <span className="k">Checked by</span>
            <span className="v">{titleBlock.checkedBy || '—'}</span>
          </div>
          <div className="a2-title-cell">
            <span className="k">Date</span>
            <span className="v">{titleBlock.date || '—'}</span>
          </div>
          <div className="a2-title-cell">
            <span className="k">Scale</span>
            <span className="v">Elevation 1:50, sections 1:25 · Sheet 1 of 2</span>
          </div>
        </div>
      </div>
    </div>
  );
};
