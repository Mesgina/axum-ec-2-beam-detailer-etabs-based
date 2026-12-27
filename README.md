# AXUM EC2 Beam Detailer(ETABS IMPORTED)

**Author:** Engineer Mesgina Gebreegziabiher Haftu  
**Title:** Lecturer at Mekelle University · Structural Engineer (MSc)  
**Design Standard:** Eurocode 2 (EN 1992-1-1)

A browser-based multi-span reinforced concrete beam detailing application with AutoCAD DXF plan import, automatic column detection, exact 2-layer effective-depth checking, manual per-section bar editing, similar-beam grouping, Key Plan generation, A2 PDF printing, and AutoCAD R12 (`AC1009`) DXF export.

## Key Features

- **Data Import:** Paste/upload ETABS CSV/TSV tables or upload multi-file AutoCAD DXF plans (section framing, longitudinal reinforcement, and shear + torsion plans) including `LINE` / `LWPOLYLINE` beams, `BM<h>X<b>` / `B<h>X<b>` labels, short spans (≥ 0.6 m), decimal shear values (including `< 100` and `0.00`), and automatic column detection.
- **Market Bar Diameters:** Uses `8, 10, 12, 14, 16, 20, 24 mm` (stirrups `8–16 mm`).
- **Top Throughout Rule:** Uniform bar count and diameter across every midspan and support of a run, sized strictly from midspan top reinforcement with mandatory minimum `2φ14` (`308 mm²`).
- **Column Top Steel:** `Total req = max(left face, right face, As,min)` and `Total prov = Through + Negative`.
- **EC2 Two-Layer Effective Depth Check:** Exact row layout (`max(φ, agg+5, 20 mm)` clear gap) and area-weighted `d`, scaling flexural demand only (keeping torsion `Al` unscaled). Includes a **2-layer fix** selector: **Higher φ (avoid +bars)** or **Add extra bar(s)**.
- **Per-Sheet Bar Editing Before Export:** Expand **Edit bars before export** above any sheet to pick exact counts and diameters for continuous bars, support negatives, and midspan bottoms with live `Prov / Req` and `d` checks.
- **Similar-Beam Grouping & Key Plan (`Sheet 0`):** Groups identical runs under shared marks (`B1 ×Qty`), draws double-line beams scaled to true width `b` with parallel upright text and `w×h` labeled columns, and auto-expands runs longer than 4 spans to 2 A2 sheets in compact mode.
- **Refresh Button:** Recalculates existing work without losing edits or DXF data.
- **In-App User Manual:** Printable **Manual** tab covering the complete workflow and troubleshooting.
- **Exports:** A2 Landscape PDF, AutoCAD R12 DXF (true 1:1 mm elevations/sections + Key Plan), vector SVG, and CSV schedules.

## Running Locally

Requires Node.js 18+.

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

## Building for Production

```bash
npm run lint
npm run build
npm run preview
```

## Printing A2 PDF

1. Click **Print A2 PDF** in the top bar.
2. Select **Paper size: A2**, **Orientation: Landscape**, **Scale: 100%**, **Margins: None**.
3. Enable **Background graphics**.

## Disclaimer

AXUM EC2 Beam Detailer(ETABS IMPORTED) is a detailing aid based on EN 1992-1-1. All outputs should be reviewed and verified by a qualified structural engineer before construction.
