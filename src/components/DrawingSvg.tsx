import React from 'react';
import { BarScheduleRow, DetailedRun, DetailedSpan, LinkZoneResult } from '../types/beam';

function DimLine({ x1, x2, y, label }: { x1: number; x2: number; y: number; label: string | number }) {
  return (
    <g>
      <line className="o-dim" x1={x1} y1={y} x2={x2} y2={y} />
      <line className="o-dim" x1={x1 - 2.5} y1={y + 2.5} x2={x1 + 2.5} y2={y - 2.5} />
      <line className="o-dim" x1={x2 - 2.5} y1={y + 2.5} x2={x2 + 2.5} y2={y - 2.5} />
      <text x={(x1 + x2) / 2} y={y - 2.5} textAnchor="middle" fontSize="8">
        {label}
      </text>
    </g>
  );
}

export const ElevationSvg: React.FC<{ run: DetailedRun; id?: string }> = ({ run, id }) => {
  const { spans, supports, pt, pb, totalLength, maxDepth, paramsSnapshot: p } = run;
  const c = p.cover;
  const lk = p.linkDia;
  const padX = 36;
  const drawW = 1000;
  const k = drawW / totalLength;
  const hh = Math.max(46, maxDepth * k);
  const y0 = 96;
  const yb = y0 + hh;
  const X = (mm: number) => mm * k + padX;
  const fmtM = (mm: number) => (mm / 1000).toFixed(2);

  // Compute span start x (mm)
  const xs: number[] = [];
  let cursor = supports[0].colWidth;
  spans.forEach((s, i) => {
    xs.push(cursor);
    cursor += s.clearSpan + supports[i + 1].colWidth;
  });

  // Natural physical width at 1:50 scale on A2 sheet (clamped nicely if extra long)
  const mmWidthAt1to50 = (totalLength + 2 * (padX / k)) / 50;
  const svgWidthMm = Math.min(548, Math.max(240, mmWidthAt1to50));
  const viewH = yb + 195;

  return (
    <svg
      id={id}
      className="ec2-svg"
      viewBox={`0 0 ${drawW + padX * 2} ${viewH}`}
      style={{ width: `${svgWidthMm}mm`, maxWidth: '100%', height: 'auto' }}
    >
      {/* Legend top-left */}
      <g transform={`translate(${padX}, 12)`} fontSize="8">
        <line className="t" x1="0" y1="0" x2="22" y2="0" />
        <text x="27" y="3">Top bars</text>
        <line className="b" x1="88" y1="0" x2="110" y2="0" />
        <text x="115" y="3">Bottom bars</text>
        <line className="s" x1="190" y1="0" x2="212" y2="0" />
        <text x="217" y="3">Side bars (torsion)</text>
        <line className="l" x1="330" y1="0" x2="352" y2="0" />
        <text x="357" y="3">Links / Stirrups</text>
      </g>

      {/* Support Columns (variable widths read from plan or manual) */}
      {supports.map((sup, i) => {
        const colLeftMm = i === 0 ? 0 : xs[i - 1] + spans[i - 1].clearSpan;
        const cx = X(colLeftMm);
        const cw = Math.max(8, sup.colWidth * k);
        return (
          <g key={`col-${i}`}>
            <rect className="o-col" x={cx} y={y0 - 30} width={cw} height={hh + 60} />
            <text x={cx + cw / 2} y={yb + 38} textAnchor="middle" fontSize="8" fontWeight="600">
              {sup.gridLabel}
            </text>
            <text x={cx + cw / 2} y={yb + 47} textAnchor="middle" fontSize="6.5" fill="#475569">
              {sup.colSource === 'manual' ? `${sup.colWidth}` : `${sup.colWidth}*`}
            </text>
          </g>
        );
      })}

      {/* Spans: concrete outline, stirrups, section cuts, labels, side bars, bottom extras */}
      {spans.map((s, i) => {
        const a = X(xs[i]);
        const w = s.clearSpan * k;
        const b = a + w;
        const spanH = s.h * k;
        const spanY0 = y0;
        const spanYb = y0 + (maxDepth === s.h ? hh : Math.max(36, spanH));

        return (
          <g key={`span-${s.id}`}>
            {/* Concrete outline */}
            <line className="o" x1={a} y1={spanY0} x2={b} y2={spanY0} />
            <line className="o" x1={a} y1={spanYb} x2={b} y2={spanYb} />

            {/* Stirrup zone ticks & labels */}
            {[0, 1, 2].map((j) => {
              const zStart = a + [0, 0.25, 0.75][j] * w;
              const zWidth = [0.25, 0.5, 0.25][j] * w;
              const l = s.links[j];
              const step = Math.max(l.s * k, 4.5);
              const ticks: number[] = [];
              for (let tx = zStart + 2.5; tx < zStart + zWidth - 1; tx += step) ticks.push(tx);
              return (
                <g key={`lk-${i}-${j}`}>
                  {ticks.map((tx, ti) => (
                    <line key={ti} className="l" x1={tx} y1={spanY0 + 2} x2={tx} y2={spanYb - 2} />
                  ))}
                  <text x={zStart + zWidth / 2} y={spanYb + 11} textAnchor="middle" fontSize="6.8" fill="#15803d">
                    {l.legs}L φ{lk}@{l.s}
                  </text>
                </g>
              );
            })}

            {/* Section cut markers */}
            {(
              [
                ['I', 0.06],
                ['M', 0.5],
                ['J', 0.94],
              ] as const
            ).map(([zn, frac]) => (
              <g key={`cut-${i}-${zn}`}>
                <line className="o-cut" x1={a + frac * w} y1={spanY0 - 6} x2={a + frac * w} y2={spanYb + 14} />
                <text x={a + frac * w} y={spanYb + 22} textAnchor="middle" fontSize="6.8" fontWeight="600">
                  {zn}-{i + 1}
                </text>
              </g>
            ))}

            {/* Span label & section */}
            <text x={a + w / 2} y={spanYb + 35} textAnchor="middle" fontSize="8" fontWeight="600">
              {s.id}: {s.b}×{s.h}, Ln={s.clearSpan}
            </text>

            {/* Continuous bar summary callouts */}
            <text x={a + w / 2} y={spanY0 - 8} textAnchor="middle" fontSize="7.4" fill="#b91c1c" fontWeight="600">
              {s.nt}φ{pt} top through
            </text>
            <text x={a + w / 2} y={spanYb + 48} textAnchor="middle" fontSize="7.4" fill="#1d4ed8" fontWeight="600">
              {s.nb}φ{pb} bottom
            </text>

            {/* Bottom midspan extra bar */}
            {s.eb.n > 0 && (() => {
              const s1 = a + (i ? 0.1 : 0.08) * w;
              const s2 = b - (i < spans.length - 1 ? 0.1 : 0.08) * w;
              return (
                <g>
                  <path className="b" d={`M${s1} ${spanYb - 6}H${s2}`} />
                  <text x={a + w / 2} y={spanYb + 60} textAnchor="middle" fontSize="7" fill="#1d4ed8">
                    +{s.eb.n}φ{s.eb.p}, L={fmtM((s2 - s1) / k)} m
                  </text>
                </g>
              );
            })()}

            {/* Side bars (torsion longitudinal steel) */}
            {s.sidePerFace > 0 && (
              <g>
                <line className="s" x1={a + 2} y1={(spanY0 + spanYb) / 2} x2={b - 2} y2={(spanY0 + spanYb) / 2} />
                <text x={a + w / 2} y={spanYb + 71} textAnchor="middle" fontSize="7" fill="#b45309" fontWeight="600">
                  Side bars: {2 * s.sidePerFace}φ{s.sideDia} ({s.sidePerFace}/face)
                </text>
              </g>
            )}
          </g>
        );
      })}

      {/* Continuous main top & bottom bars with end leg bends */}
      <path
        className="t"
        d={`M${X(c)} ${yb - 4}V${y0 + 3}H${X(totalLength - c)}V${yb - 4}`}
      />
      <path
        className="b"
        d={`M${X(c)} ${y0 + 4}V${yb - 3}H${X(totalLength - c)}V${y0 + 4}`}
      />

      {/* Laps on continuous bars */}
      {run.topLaps.map((lp, i) => (
        <g key={`tlap-${i}`}>
          <line className="t-lap" x1={X(lp.x - lp.len / 2)} y1={y0 + 3} x2={X(lp.x + lp.len / 2)} y2={y0 + 3} />
          <text x={X(lp.x)} y={y0 - 20} textAnchor="middle" fontSize="7" fill="#b91c1c">
            Top lap {lp.len}
          </text>
        </g>
      ))}
      {run.botLaps.map((lp, i) => (
        <g key={`blap-${i}`}>
          <line className="b-lap" x1={X(lp.x - lp.len / 2)} y1={yb - 3} x2={X(lp.x + lp.len / 2)} y2={yb - 3} />
          <text x={X(lp.x)} y={yb + 84} textAnchor="middle" fontSize="7" fill="#1d4ed8">
            Bot lap {lp.len}
          </text>
        </g>
      ))}

      {/* Continuous bar length callouts */}
      {run.contBarLabels.map((lbl, i) => (
        <text
          key={`clbl-${i}`}
          x={(X(lbl.xStart) + X(lbl.xEnd)) / 2}
          y={lbl.category === 'top' ? y0 - 44 - lbl.row * 11 : yb + 96 + lbl.row * 11}
          textAnchor="middle"
          fontSize="6.8"
          fill={lbl.category === 'top' ? '#b91c1c' : '#1d4ed8'}
        >
          {lbl.label}
        </text>
      ))}

      {/* Top extra bars over supports */}
      {supports.map((sup, i) => {
        if (!sup.n) return null;
        const isStart = i === 0;
        const isEnd = i === supports.length - 1;
        const faceL = i ? xs[i - 1] + spans[i - 1].clearSpan : sup.colWidth;
        const faceR = i < spans.length ? xs[i] : totalLength - sup.colWidth;
        const refSpan = spans[i] || spans[i - 1];
        const bend = isStart || isEnd ? run.endLeg(sup.p, true, refSpan.h, sup.colWidth) : 0;
        const barLen = isStart || isEnd ? (sup.lenLeft || sup.lenRight) + sup.colWidth - c + bend : sup.lenLeft + sup.colWidth + sup.lenRight;
        const x1 = isStart ? X(c) + 4 : X(faceL - sup.lenLeft);
        const x2 = isEnd ? X(totalLength - c) - 4 : X(faceR + sup.lenRight);
        return (
          <g key={`supbar-${i}`}>
            <path
              className="t"
              d={`M${x1} ${isStart ? yb - 5 : y0 + 6}${isStart ? `V${y0 + 6}` : ''}H${x2}${isEnd ? `V${yb - 5}` : ''}`}
            />
            <text x={(x1 + x2) / 2} y={y0 - 32} textAnchor="middle" fontSize="6.8" fill="#b91c1c" fontWeight="600">
              +{sup.n}φ{sup.p}, L={fmtM(barLen)}m{bend ? ` (bend ${bend})` : ''}
            </text>
            {sup.lenLeft > 0 && <DimLine x1={X(faceL - sup.lenLeft)} x2={X(faceL)} y={y0 - 66} label={sup.lenLeft} />}
            {sup.lenRight > 0 && <DimLine x1={X(faceR)} x2={X(faceR + sup.lenRight)} y={y0 - 66} label={sup.lenRight} />}
          </g>
        );
      })}

      {/* Bottom Dimension Chains */}
      {spans.map((s, i) => {
        const a = xs[i];
        return (
          <g key={`dims-${i}`}>
            <DimLine x1={X(a)} x2={X(a + 0.25 * s.clearSpan)} y={yb + 122} label={Math.round(0.25 * s.clearSpan)} />
            <DimLine
              x1={X(a + 0.25 * s.clearSpan)}
              x2={X(a + 0.75 * s.clearSpan)}
              y={yb + 122}
              label={Math.round(0.5 * s.clearSpan)}
            />
            <DimLine x1={X(a + 0.75 * s.clearSpan)} x2={X(a + s.clearSpan)} y={yb + 122} label={Math.round(0.25 * s.clearSpan)} />
            <DimLine x1={X(a)} x2={X(a + s.clearSpan)} y={yb + 138} label={s.clearSpan} />
            <DimLine
              x1={X(a - supports[i].colWidth / 2)}
              x2={X(a + s.clearSpan + supports[i + 1].colWidth / 2)}
              y={yb + 154}
              label={Math.round(s.clearSpan + supports[i].colWidth / 2 + supports[i + 1].colWidth / 2)}
            />
          </g>
        );
      })}

      {/* Column width dims */}
      {supports.map((sup, i) => {
        const colLeftMm = i === 0 ? 0 : xs[i - 1] + spans[i - 1].clearSpan;
        return <DimLine key={`cdim-${i}`} x1={X(colLeftMm)} x2={X(colLeftMm + sup.colWidth)} y={yb + 138} label={sup.colWidth} />;
      })}

      {/* Overall length */}
      <DimLine x1={X(0)} x2={X(totalLength)} y={yb + 170} label={`Overall ${Math.round(totalLength)}`} />
    </svg>
  );
};

export const SectionSvg: React.FC<{
  run: DetailedRun;
  span: DetailedSpan;
  spanIndex: number;
  zoneIndex: 0 | 1 | 2;
}> = ({ run, span, spanIndex, zoneIndex }) => {
  const { paramsSnapshot: p, pt, pb, supports } = run;
  const c = p.cover;
  const lk = p.linkDia;
  const ag = p.aggregate;
  const sc = 96 / 25.4 / 25; // Exact 1:25 scale on screen/print
  const w = span.b * sc;
  const h = span.h * sc;
  const padX = 20;
  const padTop = 18;
  const m = (c + lk) * sc;

  const sup = zoneIndex === 1 ? null : supports[spanIndex + (zoneIndex === 2 ? 1 : 0)];
  const tn = sup ? sup.n : 0;
  const tp = sup ? sup.p : pt;
  const bn = zoneIndex === 1 ? span.eb.n : 0;
  const bp = span.eb.p;
  const l = span.links[zoneIndex];

  const renderLayer = (n0: number, p0: number, n1: number, p1: number, isTop: boolean) => {
    const all = [...Array(n0).fill(p0), ...Array(n1).fill(p1)];
    const pMax = Math.max(p0, n1 > 0 ? p1 : p0);
    const minClear = Math.max(pMax, ag + 5, 20);
    const maxPerRow = Math.max(1, Math.floor((span.b - 2 * c - 2 * lk + minClear) / (pMax + minClear)));
    const rows: number[][] = [];
    for (let i = 0; i < all.length; i += maxPerRow) rows.push(all.slice(i, i + maxPerRow));
    let rowOffset = 0;
    return rows.map((row, q) => {
      const rowMaxDia = Math.max(...row);
      const yOff = m + (rowOffset + rowMaxDia / 2) * sc;
      rowOffset += rowMaxDia + minClear;
      return row.map((dia, t) => {
        const r0 = Math.max((dia * sc) / 2, 1.8);
        const cx =
          padX +
          m +
          r0 +
          (row.length > 1 ? (t * (w - 2 * m - 2 * r0)) / (row.length - 1) : (w - 2 * m) / 2 - r0);
        const cy = isTop ? padTop + yOff : padTop + h - yOff;
        return <circle key={`${isTop ? 't' : 'b'}-${q}-${t}`} cx={cx} cy={cy} r={r0} className={isTop ? 'bar-t' : 'bar-b'} />;
      });
    });
  };

  const innerWpx = l.innerW ? l.innerW * sc : 0;
  const innerX = padX + w / 2 - innerWpx / 2;

  const lc = zoneIndex === 1 ? span.botLayerCheck : sup?.topLayerCheck || span.topContLayerCheck;
  const upsizeNote =
    lc && lc.upsizedFromDia && lc.upsizedToDia ? ` φ${lc.upsizedFromDia}→${lc.upsizedToDia}` : '';
  const layerBadge =
    lc && (lc.layers > 1 || upsizeNote)
      ? `${lc.layers}L d=${lc.dActual}${upsizeNote}${lc.addedBars > 0 ? ` (+${lc.addedBars}φ${zoneIndex === 1 ? bp : tp})` : ''}`
      : '';

  return (
    <svg className="ec2-svg" width={Math.max(w + 54, 152)} height={h + (layerBadge ? 95 : 84)}>
      {/* Dimensions */}
      <text x={padX + w / 2} y={11} textAnchor="middle" fontSize="8.5">
        {span.b}
      </text>
      <text x={padX + w + 5} y={padTop + h * 0.45} textAnchor="start" fontSize="8.5">
        {span.h}
      </text>

      {/* Concrete rectangle */}
      <rect className="o" x={padX} y={padTop} width={w} height={h} />

      {/* Outer stirrup link */}
      <rect className="l" x={padX + c * sc} y={padTop + c * sc} width={w - 2 * c * sc} height={h - 2 * c * sc} rx="3" />

      {/* Inner link if 4-leg */}
      {l.legs === 4 && innerWpx > 0 && (
        <rect
          className="l"
          x={innerX}
          y={padTop + c * sc}
          width={innerWpx}
          height={h - 2 * c * sc}
          rx="2.5"
        />
      )}

      {/* Hook ticks */}
      <path
        className="l"
        d={`M${padX + c * sc + 3} ${padTop + c * sc}l6 6M${padX + c * sc} ${padTop + c * sc + 3}l6 6`}
      />

      {/* Side bars (torsion longitudinal steel along both vertical faces) */}
      {span.sidePerFace > 0 &&
        Array.from({ length: span.sidePerFace }, (_, q) => {
          const cy = padTop + (h * (q + 1)) / (span.sidePerFace + 1);
          const rSide = Math.max((span.sideDia * sc) / 2, 1.7);
          return (
            <g key={`side-${q}`}>
              <circle cx={padX + m + rSide} cy={cy} r={rSide} className="bar-s" />
              <circle cx={padX + w - m - rSide} cy={cy} r={rSide} className="bar-s" />
            </g>
          );
        })}

      {span.sidePerFace > 0 && (
        <text x={padX + w / 2} y={padTop + h / 2 + 3} textAnchor="middle" fontSize="7.5" fill="#b45309" fontWeight="600">
          {2 * span.sidePerFace}φ{span.sideDia}
        </text>
      )}

      {/* Top & bottom reinforcement circles */}
      {renderLayer(span.nt, pt, tn, tp, true)}
      {renderLayer(span.nb, pb, bn, bp, false)}

      {/* Text callouts */}
      <text x={padX} y={padTop + h + 16} fontSize="9" fontWeight="600">
        {span.id} {['I', 'Middle', 'J'][zoneIndex]}
      </text>
      <text x={padX} y={padTop + h + 28} fontSize="8" fill="#b91c1c">
        T: {span.nt}φ{pt}
        {tn ? ` + ${tn}φ${tp}` : ''}
      </text>
      <text x={padX} y={padTop + h + 39} fontSize="8" fill="#1d4ed8">
        B: {span.nb}φ{pb}
        {bn ? ` + ${bn}φ${bp}` : ''}
      </text>
      <text x={padX} y={padTop + h + 50} fontSize="8" fill={span.sidePerFace > 0 ? '#b45309' : '#64748b'}>
        Side: {span.sidePerFace > 0 ? `${2 * span.sidePerFace}φ${span.sideDia}` : 'None'}
      </text>
      <text x={padX} y={padTop + h + 61} fontSize="8" fill="#15803d">
        {l.legs}L φ{lk}@{l.s}
      </text>
      {layerBadge && (
        <text x={padX} y={padTop + h + 72} fontSize="7.4" fill={lc.addedBars > 0 || !lc.fit ? '#b45309' : '#0f766e'} fontWeight="600">
          {layerBadge}
        </text>
      )}
    </svg>
  );
};

export const LinkDetailSvg: React.FC<{ link: LinkZoneResult; dia: number }> = ({ link, dia }) => {
  const sc = 96 / 25.4 / 25;
  const w = link.outerW * sc;
  const h = link.outerH * sc;
  const padX = 24;
  const padTop = 16;

  return (
    <svg className="ec2-svg" width={Math.max(w + 76, 152)} height={h + 62}>
      <rect className="l" x={padX} y={padTop} width={w} height={h} rx="4" />
      <path className="l" d={`M${padX + 6} ${padTop}l10 10M${padX} ${padTop + 6}l10 10`} />
      <text x={padX + w / 2} y={11} textAnchor="middle" fontSize="8">
        {link.outerW}
      </text>
      <text x={padX + w + 5} y={padTop + h / 2 + 3} fontSize="8">
        {link.outerH}
      </text>
      <text x={padX - 6} y={padTop + h + 16} fontSize="7.8" fill="#15803d">
        φ{dia}@{link.s}, hooks 2×{link.hookLen}
      </text>
      <text x={padX - 6} y={padTop + h + 28} fontSize="7.8">
        Cut L = {link.cutLen} mm
      </text>
      {link.innerW > 0 && (
        <text x={padX - 6} y={padTop + h + 40} fontSize="7.8" fill="#15803d">
          + inner {link.innerW}×{link.outerH}, L={link.innerCutLen}
        </text>
      )}
    </svg>
  );
};

export const BarShapeSvg: React.FC<{ row: BarScheduleRow }> = ({ row }) => {
  const isTop = row.category === 'top';
  const y = isTop ? 12 : 34;
  const y2 = isTop ? 34 : 12;
  const x0 = 42;
  const x3 = 228;
  const cls = row.category === 'top' ? 't' : row.category === 'side' ? 's' : 'b';
  const straight = Math.max(0, Math.round(row.L - row.a - row.b));

  return (
    <svg className="ec2-svg" width="272" height="46">
      <path className={cls} d={`M${x0} ${row.a ? y2 : y}V${y}H${x3}V${row.b ? y2 : y}`} />
      <text x={(x0 + x3) / 2} y={isTop ? y - 3 : y + 10} textAnchor="middle" fontSize="8.5">
        {straight}
      </text>
      {row.a > 0 && (
        <text x={x0 - 4} y={26} textAnchor="end" fontSize="8">
          {row.a}
        </text>
      )}
      {row.b > 0 && (
        <text x={x3 + 4} y={26} textAnchor="start" fontSize="8">
          {row.b}
        </text>
      )}
    </svg>
  );
};
