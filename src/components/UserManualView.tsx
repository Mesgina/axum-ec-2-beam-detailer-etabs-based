import React from 'react';
import { BookOpen, Printer } from 'lucide-react';

interface SectionDef {
  id: string;
  title: string;
}

const TOC: SectionDef[] = [
  { id: 'quickstart', title: '1. Quick start workflow' },
  { id: 'import', title: '2. Importing ETABS tables & DXF plans' },
  { id: 'parameters', title: '3. Design parameters & bar preferences' },
  { id: 'ec2-rules', title: '4. EC2 detailing & 2-layer rules' },
  { id: 'editing', title: '5. Editing inputs & refreshing work' },
  { id: 'grouping', title: '6. All Drawings window, grouping & key plan' },
  { id: 'reading', title: '7. Reading symbols, colors & badges' },
  { id: 'export', title: '8. Printing A2 PDF & exporting DXF / CSV' },
  { id: 'troubleshooting', title: '9. Troubleshooting common messages' },
];

export const UserManualView: React.FC = () => {
  const scrollTo = (id: string) => {
    const el = document.getElementById(`manual-${id}`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 items-start">
      {/* Sticky Table of Contents */}
      <aside className="no-print w-full lg:w-64 shrink-0 bg-white border border-[#b7c7db] rounded-md overflow-hidden lg:sticky lg:top-4 shadow-xs">
        <div className="px-4 py-3 border-b border-[#1c3557] bg-[#0f2544] flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[#38bdf8]" />
          <span className="text-xs font-semibold text-white">Manual contents</span>
        </div>
        <nav className="divide-y divide-slate-100 text-xs">
          {TOC.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollTo(item.id)}
              className="w-full text-left px-4 py-2 text-[#1c3557] hover:bg-[#e6eef8] hover:text-[#0a192f] transition-colors"
            >
              {item.title}
            </button>
          ))}
        </nav>
      </aside>

      {/* Printable Manual Document */}
      <article className="flex-1 min-w-0 w-full bg-white border border-[#b7c7db] rounded-md p-6 md:p-10 space-y-8 text-sm text-slate-700 leading-relaxed shadow-xs print:border-0 print:p-0 print:shadow-none">
        {/* Header */}
        <header className="border-b-2 border-[#0f2544] pb-5 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1d4ed8] mb-1">
              User Manual
            </p>
            <h1 className="font-display text-2xl font-bold text-[#0a192f] tracking-tight">
              AXUM EC2 Beam Detailer(ETABS IMPORTED) — Engineer&apos;s Guide
            </h1>
            <p className="text-xs font-medium text-[#1c3557] mt-1">
              By Engineer Mesgina Gebreegziabiher Haftu — Lecturer at Mekelle University &amp;
              Structural Engineer (MSc)
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              Eurocode 2 (EN 1992-1-1) multi-span RC beam reinforcement detailing with DXF plan
              import, 2-layer effective depth checks, locked uniform top-through bars, per-sheet
              manual bar selection, <em>All Drawings</em> overview, grouping, key plan, A2 PDF
              printing, and AutoCAD R12 DXF export.
            </p>
            <p className="text-[11px] font-mono text-slate-400 mt-1">
              Revised edition · Reflects current toolbar, sheet controls, and EC2 detailing rules
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0a192f] border border-[#1c3557] rounded-md hover:bg-[#143058] transition-colors shrink-0"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Manual
          </button>
        </header>

        {/* 1. Quick Start */}
        <section id="manual-quickstart" className="scroll-mt-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-1.5">
            1. Quick start workflow
          </h2>
          <ol className="list-decimal list-inside space-y-1.5 text-slate-700">
            <li>
              <strong>Import data</strong> in the <em>Data Import</em> tab by uploading ETABS CSV/TSV
              tables, pasting spreadsheet rows, or uploading AutoCAD DXF framing &amp; reinforcement
              plans.
            </li>
            <li>
              <strong>Set materials &amp; bar preferences</strong> in the top parameter bar: choose
              story, <code>fck</code>, <code>fyk</code>, cover, aggregate size, column width, side-bar
              mode, preferred market bar diameters (<code>8–24 mm</code>), and the <strong>2-layer fix</strong>{' '}
              rule.
            </li>
            <li>
              <strong>Review &amp; fine-tune inputs</strong> in the <em>Beam Inputs</em> tab if any
              span, force, length, section, or column width needs adjustment, or click{' '}
              <strong>Refresh</strong> in the top bar anytime to recalculate existing work without
              losing edits or manual bar choices.
            </li>
            <li>
              <strong>Review drawings &amp; adjust bars before export</strong> using the{' '}
              <em>All Drawings</em> tab (1/2/3-column overview of every sheet in one window) or the{' '}
              <em>Drawings</em> tab (full A2 sheets). Check <em>Sheet 0</em> (Key Plan &amp; beam
              index), review any <code>Check</code>, <code>Manual</code>, or <code>O/S</code>{' '}
              badges, toggle <strong>Group similar beams</strong> and{' '}
              <strong>Compact (1 sheet/mark)</strong> / <strong>Standard (2 sheets/mark)</strong>,
              and expand <strong>Edit bars before export</strong> on any sheet to customize final bar
              counts and diameters.
            </li>
            <li>
              <strong>Confirm Title Block &amp; export</strong> via <em>Title Block</em> (pre-filled
              with <em>Eng. Mesgina Gebreegziabiher Haftu (MSc)</em> — edit project details as
              needed), then export using <strong>Print A2 PDF</strong>, <strong>All DXF</strong> /{' '}
              <strong>DXF (AutoCAD R12)</strong>, <strong>SVG</strong>, or{' '}
              <strong>CSV schedules</strong>.
            </li>
          </ol>
        </section>

        {/* 2. Importing Data */}
        <section id="manual-import" className="scroll-mt-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-1.5">
            2. Importing ETABS tables &amp; DXF plans
          </h2>
          <div className="space-y-3">
            <h3 className="font-semibold text-slate-900 text-xs uppercase tracking-wide">
              A. CSV / TSV / Excel Paste
            </h3>
            <p>
              Paste directly from Excel/ETABS or upload a <code>.csv</code> / <code>.tsv</code> /{' '}
              <code>.txt</code> file. Header names are matched flexibly (case-insensitive):
            </p>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-800">
                    <th className="border border-slate-300 px-2.5 py-1.5 text-left">Column header</th>
                    <th className="border border-slate-300 px-2.5 py-1.5 text-left">Unit / format</th>
                    <th className="border border-slate-300 px-2.5 py-1.5 text-left">Notes</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-[11px]">
                  <tr>
                    <td className="border border-slate-300 px-2.5 py-1">Story, Axis/Grid</td>
                    <td className="border border-slate-300 px-2.5 py-1">Text</td>
                    <td className="border border-slate-300 px-2.5 py-1 font-sans">Groups continuous beams into runs along each axis.</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-2.5 py-1">Label / Beam</td>
                    <td className="border border-slate-300 px-2.5 py-1">e.g. A-B, 4-3</td>
                    <td className="border border-slate-300 px-2.5 py-1 font-sans">Required. Defines span names &amp; Key Plan grid labels.</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-2.5 py-1">Location / Station</td>
                    <td className="border border-slate-300 px-2.5 py-1">End-I, Middle, End-J</td>
                    <td className="border border-slate-300 px-2.5 py-1 font-sans">Required. Numeric station positions are also accepted.</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-2.5 py-1">As Top, As Bottom</td>
                    <td className="border border-slate-300 px-2.5 py-1">mm²</td>
                    <td className="border border-slate-300 px-2.5 py-1 font-sans">Raw flexural tension steel areas at each station.</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-2.5 py-1">VRebar / Av/s</td>
                    <td className="border border-slate-300 px-2.5 py-1">mm²/m or O/S</td>
                    <td className="border border-slate-300 px-2.5 py-1 font-sans">Any span with <code>O/S</code> is separated into an O/S report and not detailed.</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-2.5 py-1">At/s, Al</td>
                    <td className="border border-slate-300 px-2.5 py-1">mm²/m, mm²</td>
                    <td className="border border-slate-300 px-2.5 py-1 font-sans">Optional torsion stirrup and longitudinal steel.</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-2.5 py-1">Length, Depth, Width</td>
                    <td className="border border-slate-300 px-2.5 py-1">mm</td>
                    <td className="border border-slate-300 px-2.5 py-1 font-sans">Center-to-center length, total depth <code>h</code>, and width <code>b</code>.</td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-2.5 py-1">ColWidthI/J, ColSizeI/J</td>
                    <td className="border border-slate-300 px-2.5 py-1">mm / w×h</td>
                    <td className="border border-slate-300 px-2.5 py-1 font-sans">Optional support column dimensions from plan detection.</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <h3 className="font-semibold text-slate-900 text-xs uppercase tracking-wide pt-2">
              B. AutoCAD DXF Plans (Multi-file upload)
            </h3>
            <ul className="list-disc list-inside space-y-1 text-slate-700">
              <li>
                Select all relevant DXF files together (section framing plan, total longitudinal
                reinforcement plan, and shear + torsion plan).
              </li>
              <li>
                Supports both <code>LINE</code> and <code>LWPOLYLINE</code> beam segments down to{' '}
                <strong>0.6 m</strong>, beam labels like <code>BM60X30</code> or{' '}
                <code>B60X30</code> (auto-converts cm to mm when values &lt; 200), and decimal shear
                values including values below 100 and <code>0.00</code>.
              </li>
              <li>
                Automatically detects column rectangles/labels and updates clear spans{' '}
                <code>Ln = Lcc − (colI/2 + colJ/2)</code> when <strong>Use plan columns</strong> is
                enabled.
              </li>
              <li>
                If a beam has longitudinal steel but is missing a readable <code>BM</code> label or
                shear text, it is <strong>still imported</strong> using safe defaults (
                <code>500×300</code> / <code>300 mm²/m</code> shear) with a clear warning listed in
                the import report.
              </li>
            </ul>
          </div>
        </section>

        {/* 3. Design Parameters */}
        <section id="manual-parameters" className="scroll-mt-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-1.5">
            3. Design parameters &amp; bar preferences
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="border border-slate-200 rounded p-3.5 bg-slate-50/70 space-y-1.5">
              <div className="font-semibold text-slate-900">Row 1 — Section &amp; materials</div>
              <ul className="list-disc list-inside space-y-1 text-slate-700">
                <li><strong>Story:</strong> switches the active story when multiple stories exist.</li>
                <li><strong>fck / fyk (MPa):</strong> concrete cylinder strength &amp; steel yield strength.</li>
                <li><strong>Cover (mm):</strong> nominal concrete cover to outside of stirrups.</li>
                <li><strong>Column width / Fallback col (mm):</strong> default width when no plan column is detected.</li>
                <li><strong>Use plan columns:</strong> uses DXF column widths per support when available.</li>
                <li><strong>Agg (mm):</strong> maximum aggregate size for EC2 clear bar spacing.</li>
                <li><strong>Side bars:</strong> <em>Auto (h ≥ 800 mm)</em>, <em>Include (Al/3 each)</em>, or <em>Omit (Al/2 top &amp; bot)</em>.</li>
              </ul>
            </div>
            <div className="border border-slate-200 rounded p-3.5 bg-slate-50/70 space-y-1.5">
              <div className="font-semibold text-slate-900">Row 2 — Engineer bar preferences</div>
              <ul className="list-disc list-inside space-y-1 text-slate-700">
                <li>
                  Market-available diameters only:{' '}
                  <code>8, 10, 12, 14, 16, 20, 24 mm</code> (stirrups: <code>8–16 mm</code>).
                </li>
                <li>
                  Set each part individually or leave on <strong>Auto</strong>: <em>Top throughout</em>,{' '}
                  <em>Top negative</em>, <em>Bottom throughout</em>, <em>Bottom extra</em>,{' '}
                  <em>Side bar</em>, and <em>Stirrups</em>.
                </li>
                <li>
                  <strong>2-layer fix:</strong>
                  <ul className="list-disc list-inside ml-4 mt-0.5 space-y-0.5">
                    <li>
                      <em>Higher φ (avoid +bars)</em> (default): steps up to a larger market diameter
                      with the same or fewer bars when 2+ layers reduce capacity.
                    </li>
                    <li>
                      <em>Add extra bar(s)</em>: keeps the chosen diameter and adds bar(s) instead.
                    </li>
                  </ul>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* 4. EC2 Rules */}
        <section id="manual-ec2-rules" className="scroll-mt-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-1.5">
            4. EC2 detailing &amp; 2-layer rules
          </h2>
          <ul className="list-disc list-inside space-y-1.5">
            <li>
              <strong>Uniform top-through reinforcement (mid = supports):</strong> sized strictly
              from the <strong>midspan top reinforcement area</strong> along the run (not support
              negative moments, <code>As,min</code>, or a fraction of bottom steel), with a mandatory
              minimum of <strong>2φ14 (308 mm²)</strong> whenever midspan top steel is below{' '}
              <code>308 mm²</code>. The <strong>exact same bar count and diameter</strong> (
              <code>nφd</code>) runs continuously across every midspan and every support in both
              automatic and manual modes — only the separate negative extra bars vary over supports.
              Elevations and DXF callouts label these bars <code>top through</code>, compact{' '}
              <em>Column top steel (Through + Neg)</em> tables display <code>nφd (area)</code>, and
              the sheet bar editor shows a locked <strong>Through</strong> column beside each
              support.
            </li>
            <li>
              <strong>Total top steel at columns:</strong> required total equals{' '}
              <code>max(left face, right face, As,min)</code>; provided total equals{' '}
              <code>Top through + Top negative</code>.
            </li>
            <li>
              <strong>Two-layer effective depth &amp; capacity check:</strong> computes exact EC2 Cl.
              8.2 bar rows with clear horizontal &amp; vertical spacing{' '}
              <code>max(φ, agg+5, 20 mm)</code> and exact area-weighted effective depth{' '}
              <code>d</code>. If 2+ layers drop flexural capacity below demand (keeping torsional
              tension <code>Al</code> unscaled), the engine applies your chosen{' '}
              <strong>2-layer fix</strong> mode, updates stirrup spacing (<code>0.75d</code>) and
              anchorage length (<code>1.125d + lbd</code>), and warns if <code>x/d &gt; 0.45</code> or
              bars exceed two layers.
            </li>
            <li>
              <strong>Stock length, laps &amp; anchorage:</strong> bars are split at{' '}
              <strong>12 m</strong> stock length using EC2 anchorage <code>lbd</code> and lap{' '}
              <code>1.5 × lbd</code>. Top laps are placed near midspan; bottom laps near supports.
            </li>
            <li>
              <strong>Shear &amp; skin bars:</strong> links use 2 or 4 legs rounded down to{' '}
              <code>25 mm</code> spacing increments (warning below <code>75 mm</code>). Side/skin bars
              are automatically added for <code>h ≥ 800 mm</code> at <code>≤ 300 mm</code> spacing
              when <em>Auto</em> mode is selected.
            </li>
          </ul>
        </section>

        {/* 5. Editing & Refreshing */}
        <section id="manual-editing" className="scroll-mt-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-1.5">
            5. Editing inputs &amp; refreshing work
          </h2>
          <ul className="list-disc list-inside space-y-1.5">
            <li>
              Open <strong>Beam Inputs</strong> to edit any station&apos;s top/bottom steel, shear,
              torsion, length, width, depth, or column widths inline. Changes update the drawings and
              schedules immediately.
            </li>
            <li>
              Use <strong>Add Span</strong> or the delete icon to add/remove spans, or{' '}
              <strong>Reset to Default</strong> inside <em>Beam Inputs</em> to restore the built-in
              sample dataset.
            </li>
            <li>
              Click the <strong>Refresh</strong> button in the top bar anytime to force a clean
              recalculation of all EC2 checks, grouping, key plan, and schedules{' '}
              <strong>without resetting your edits, manual bar selections, or DXF data</strong>. If
              you edited raw CSV text in <em>Data Import</em>, Refresh also re-parses it.
            </li>
            <li>
              Before final export, expand <strong>Edit bars before export</strong> above any sheet in{' '}
              <em>Drawings</em> to manually choose the exact bar count and market diameter (
              <code>8–24 mm</code>) for continuous <strong>Top through (mid = supports)</strong> and{' '}
              <strong>Bottom through</strong> bars, every support&apos;s negative extra bars (shown
              next to the locked <strong>Through</strong> column), and every midspan&apos;s bottom
              continuous count (<code>nb</code>) and extra bars. Each row shows live{' '}
              <code>Prov / Req</code> (<code>OK</code> / <code>LOW</code>) and 2-layer{' '}
              <code>Layer / d</code> (<code>&gt;2L</code> if over two layers) checks, updating the
              elevation, cross-sections, schedules, steel weights, PDF, and DXF/CSV immediately.
            </li>
            <li>
              Use <strong>Reset to auto</strong> inside a sheet&apos;s editor to revert just that
              mark, or <strong>Reset manual bars</strong> in the <em>Drawings</em> toolbar to clear
              all manual overrides. (<strong>Reset to Default</strong> in <em>Beam Inputs</em>{' '}
              restores the built-in dataset and clears manual overrides.)
            </li>
          </ul>
        </section>

        {/* 6. All Drawings, Grouping & Key Plan */}
        <section id="manual-grouping" className="scroll-mt-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-1.5">
            6. All Drawings window, grouping &amp; key plan
          </h2>
          <ul className="list-disc list-inside space-y-1.5">
            <li>
              <strong>All Drawings window (<em>All Drawings</em> tab):</strong> displays{' '}
              <em>Sheet 0</em> (Key Plan), every beam mark&apos;s elevation and cross-sections, and
              any <code>O/S</code> report together in one scrollable window. Switch between{' '}
              <strong>1</strong>, <strong>2</strong>, or <strong>3</strong> columns, check{' '}
              <code>Manual</code> / <code>Check</code> / <code>OK</code> badges at a glance, export{' '}
              <strong>All DXF</strong> or <strong>CSV</strong> directly, jump to{' '}
              <strong>Full Sheets</strong>, or click <strong>Open</strong> on any card to edit that
              specific A2 sheet.
            </li>
            <li>
              <strong>Group similar beams:</strong> merges runs that have identical section sizes,
              span lengths, support widths, bar diameters, counts, curtailment lengths, and stirrup
              spacing into one mark (e.g. <code>B3 ×2</code>). Total project steel in the index table
              multiplies each mark by its quantity.
            </li>
            <li>
              <strong>Sheet 0 — Key Plan &amp; beam index:</strong> displays the framing plan with{' '}
              <strong>double-line beams scaled to true width <code>b</code></strong>,{' '}
              <strong>upright text aligned parallel to each beam</strong>,{' '}
              <strong>cross-marked columns with <code>w×h</code> mm dimensions</strong>, grid bubbles,
              and a complete beam index schedule.
            </li>
            <li>
              <strong>Compact (1 sheet/mark) vs. Standard (2 sheets/mark):</strong> compact mode fits
              beam runs with <code>≤ 4 spans</code> onto one A2 sheet; runs with{' '}
              <code>&gt; 4 spans</code> automatically expand to 2 A2 sheets so elevations, sections,
              and schedules are never clipped. Standard mode always uses 2 A2 sheets per mark.
            </li>
          </ul>
        </section>

        {/* 7. Reading Symbols */}
        <section id="manual-reading" className="scroll-mt-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-1.5">
            7. Reading symbols, colors &amp; badges
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-800">
                  <th className="border border-slate-300 px-2.5 py-1.5 text-left">Indicator / notation</th>
                  <th className="border border-slate-300 px-2.5 py-1.5 text-left">Meaning</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-slate-300 px-2.5 py-1 font-semibold text-red-700">Red lines / bars</td>
                  <td className="border border-slate-300 px-2.5 py-1">Top longitudinal reinforcement (through &amp; negative extras).</td>
                </tr>
                <tr>
                  <td className="border border-slate-300 px-2.5 py-1 font-semibold text-blue-700">Blue lines / bars</td>
                  <td className="border border-slate-300 px-2.5 py-1">Bottom longitudinal reinforcement (continuous &amp; midspan extras).</td>
                </tr>
                <tr>
                  <td className="border border-slate-300 px-2.5 py-1 font-semibold text-amber-700">Amber dashed / bars</td>
                  <td className="border border-slate-300 px-2.5 py-1">Side / skin bars (torsion <code>Al/3</code> or <code>h ≥ 800 mm</code>).</td>
                </tr>
                <tr>
                  <td className="border border-slate-300 px-2.5 py-1 font-semibold text-green-700">Green lines / links</td>
                  <td className="border border-slate-300 px-2.5 py-1">Stirrups / shear-torsion links (2-leg or 4-leg).</td>
                </tr>
                <tr>
                  <td className="border border-slate-300 px-2.5 py-1 font-mono">OK / Check / O/S</td>
                  <td className="border border-slate-300 px-2.5 py-1">
                    <code>OK</code> = no warnings; <code>Check</code> = review note/warning on sheet;{' '}
                    <code>O/S</code> = over-stressed in analysis (not detailed).
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-300 px-2.5 py-1 font-mono">Manual</td>
                  <td className="border border-slate-300 px-2.5 py-1">
                    One or more bars on that sheet were manually set using{' '}
                    <em>Edit bars before export</em> (amber tag on the editor and{' '}
                    <em>All Drawings</em> card).
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-300 px-2.5 py-1 font-mono">LOW / &gt;2L</td>
                  <td className="border border-slate-300 px-2.5 py-1">
                    In <em>Edit bars before export</em>, <code>LOW</code> means provided steel is
                    below <code>reqAdjusted</code>; <code>&gt;2L</code> means the chosen bars do not
                    fit within two EC2 layers.
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-300 px-2.5 py-1 font-mono">top through</td>
                  <td className="border border-slate-300 px-2.5 py-1">
                    Continuous top reinforcement kept at the exact same bar count and diameter at
                    every midspan and support of the run.
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-300 px-2.5 py-1 font-mono">2L·d=526 φ20→φ24</td>
                  <td className="border border-slate-300 px-2.5 py-1">
                    2 layers with actual effective depth <code>526 mm</code>; bar diameter stepped up
                    from <code>φ20</code> to <code>φ24</code> to keep capacity without adding bars.
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-300 px-2.5 py-1 font-mono">2L·d=436 (+1φ16)</td>
                  <td className="border border-slate-300 px-2.5 py-1">
                    2 layers with actual <code>d = 436 mm</code>; one extra <code>φ16</code> added to
                    restore capacity (shown in <em>Add extra bar(s)</em> mode or above <code>φ24</code>).
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 8. Exporting */}
        <section id="manual-export" className="scroll-mt-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-1.5">
            8. Printing A2 PDF &amp; exporting DXF / CSV
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="border border-slate-200 rounded p-3.5 space-y-1">
              <div className="font-semibold text-slate-900">Print A2 PDF / Print Manual</div>
              <p>
                Click <strong>Print A2 PDF</strong> in the top bar (the button switches to{' '}
                <strong>Print Manual</strong> while viewing this guide). For drawings, set:{' '}
                <strong>Paper size: A2</strong>, <strong>Orientation: Landscape</strong>,{' '}
                <strong>Scale: 100% (Default)</strong>, <strong>Margins: None</strong>, and enable{' '}
                <strong>Background graphics</strong>.
              </p>
            </div>
            <div className="border border-slate-200 rounded p-3.5 space-y-1">
              <div className="font-semibold text-slate-900">Export DXF / All DXF (AutoCAD R12)</div>
              <p>
                Generates an <code>AC1009</code> DXF containing true <code>1:1 mm</code> model-space
                elevations &amp; cross-sections, double-line Key Plan with parallel rotated labels,
                branding for <em>AXUM EC2 Beam Detailer(ETABS IMPORTED)</em>, and organized layers (
                <code>CONCRETE</code>, <code>REBAR_TOP</code>, <code>REBAR_BOT</code>,{' '}
                <code>REBAR_SIDE</code>, <code>STIRRUPS</code>, <code>DIMS</code>,{' '}
                <code>TEXT</code>). Use <strong>All DXF</strong> inside <em>All Drawings</em> to
                export the full project in one click.
              </p>
            </div>
            <div className="border border-slate-200 rounded p-3.5 space-y-1">
              <div className="font-semibold text-slate-900">Export SVG</div>
              <p>Downloads the currently selected Key Plan or beam elevation as a crisp vector SVG.</p>
            </div>
            <div className="border border-slate-200 rounded p-3.5 space-y-1">
              <div className="font-semibold text-slate-900">Export CSV Schedules</div>
              <p>
                Exports all input values, bar bending schedules, stirrup schedules, weights, and any{' '}
                <code>O/S</code> beams for Excel or QS takeoff.
              </p>
            </div>
          </div>
        </section>

        {/* 9. Troubleshooting */}
        <section id="manual-troubleshooting" className="scroll-mt-4 space-y-3">
          <h2 className="text-base font-bold text-slate-900 border-b border-slate-200 pb-1.5">
            9. Troubleshooting common messages
          </h2>
          <ul className="list-disc list-inside space-y-1.5 text-slate-700">
            <li>
              <strong>A beam seems missing from DXF import:</strong> verify the DXF contains the
              corresponding section line (<code>LINE</code> or <code>LWPOLYLINE</code>, ≥ 0.6 m) and
              longitudinal text on matching spans. Review the warning list in <em>Data Import</em>{' '}
              for any assumed dimensions or shear values.
            </li>
            <li>
              <strong>Section exceeds EC2 ductility limit (<code>x/d &gt; 0.45</code>):</strong> the
              required tension steel is high relative to the concrete compression block at the actual
              layer depth. Consider increasing beam depth <code>h</code>, width <code>b</code>,{' '}
              <code>fck</code>, or providing compression reinforcement.
            </li>
            <li>
              <strong>Does not fit in two layers:</strong> try setting bar diameters to{' '}
              <code>Auto</code> or <code>φ20 / φ24</code>, enable <em>Higher φ (avoid +bars)</em>, or
              widen the beam section.
            </li>
            <li>
              <strong>Link spacing below 75 mm:</strong> increase stirrup diameter (e.g. from{' '}
              <code>φ8</code> to <code>φ10 / φ12</code>) or widen the beam section.
            </li>
            <li>
              <strong>Manual bar warning (<code>provided ... is below required</code>):</strong> your
              manually chosen bar count or diameter in <em>Edit bars before export</em> provides less
              steel area than required at the actual layer depth. Increase the bar count or market
              diameter until <code>Prov / Req</code> reads <code>OK</code>, or click{' '}
              <strong>Reset to auto</strong>.
            </li>
            <li>
              <strong>Over-stressed (O/S) beam:</strong> ETABS reported shear or torsion failure.
              Increase the beam section in your analysis model, re-run, and re-import (or update the
              row in <em>Beam Inputs</em>).
            </li>
          </ul>
        </section>

        <footer className="border-t border-slate-200 pt-4 text-xs text-slate-500 space-y-1">
          <div className="font-medium text-slate-700">
            AXUM EC2 Beam Detailer(ETABS IMPORTED) — Engineer Mesgina Gebreegziabiher Haftu, Lecturer at Mekelle
            University &amp; Structural Engineer (MSc)
          </div>
          <div>
            This software is a detailing aid based on EN 1992-1-1. Always verify all reinforcement,
            anchorage, deflection, crack-width, and ductility checks by a qualified structural
            engineer before construction.
          </div>
        </footer>
      </article>
    </div>
  );
};
