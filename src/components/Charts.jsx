/**
 * Zero-dependency SVG charts (plain React/SVG — no external UI or charting platform).
 */

export function ElasticityChart({ elasticity }) {
  const hours = elasticity?.hours || [];
  if (!hours.length) return null;

  const maxY = Math.max(elasticity.fixedPeak, ...hours.map((h) => Math.max(h.needed, h.available))) + 1;
  const W = 900;
  const H = 270;
  const pad = { l: 44, r: 16, t: 22, b: 38 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;
  const step = plotW / hours.length;
  const barW = Math.max(4, (step - 6) / 2);
  const y = (v) => pad.t + plotH - (v / maxY) * plotH;
  const fixedY = y(elasticity.fixedPeak);

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Instances needed per hour versus elastic and fixed provisioning">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => {
          const val = Math.round(maxY * f);
          return (
            <g key={f}>
              <line x1={pad.l} x2={W - pad.r} y1={y(val)} y2={y(val)} stroke="#e3e8ee" strokeWidth="1" />
              <text x={pad.l - 8} y={y(val) + 4} textAnchor="end" fontSize="10" fill="#64748d">{val}</text>
            </g>
          );
        })}

        {/* Fixed provisioning for the peak */}
        <line x1={pad.l} x2={W - pad.r} y1={fixedY} y2={fixedY} stroke="#9b6829" strokeWidth="2" strokeDasharray="6 4" />
        <text x={W - pad.r - 4} y={fixedY - 5} textAnchor="end" fontSize="10" fontWeight="700" fill="#9b6829">
          Fixed peak = {elasticity.fixedPeak}
        </text>

        {hours.map((h, i) => {
          const x = pad.l + i * step + 2;
          const neededTop = y(h.needed);
          const availTop = y(h.available);
          return (
            <g key={h.hour}>
              <rect
                x={x} y={neededTop} width={barW} height={pad.t + plotH - neededTop}
                fill="#1c1e54" rx="2"
              >
                <title>{`Hour ${h.hour}: ${h.rps} req/s, needed ${h.needed} instances`}</title>
              </rect>
              <rect
                x={x + barW + 1} y={availTop} width={barW} height={pad.t + plotH - availTop}
                fill={h.breach ? '#ea2261' : '#533afd'} rx="2"
              >
                <title>{`Hour ${h.hour}: available ${h.available}, served ${h.servedCapacity} req/s${h.breach ? ' — SLA BREACH' : ''}`}</title>
              </rect>
              {h.breach && (
                <text x={x + barW + 1} y={availTop - 4} fontSize="10" fontWeight="700" fill="#ea2261">!</text>
              )}
              <text x={x + barW} y={H - 14} textAnchor="middle" fontSize="9" fill="#64748d">{h.hour}</text>
            </g>
          );
        })}
        <text x={pad.l + plotW / 2} y={H - 2} textAnchor="middle" fontSize="10" fill="#64748d">Hour of day (0–23)</text>
      </svg>
      <div className="legend">
        <span><i style={{ background: '#1c1e54' }} />Instances needed (ceil(rps ÷ 70% capacity))</span>
        <span><i style={{ background: '#533afd' }} />Elastic available (1-hour delay)</span>
        <span><i style={{ background: '#ea2261' }} />SLA breach hour</span>
        <span><i style={{ background: '#9b6829' }} />Fixed peak provisioning</span>
      </div>
    </div>
  );
}

export function BreakEvenChart({ breakEven }) {
  const points = breakEven?.points || [];
  if (!points.length) return null;
  const W = 900;
  const H = 220;
  const pad = { l: 76, r: 16, t: 18, b: 34 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;
  const maxY = Math.max(...points.flatMap((p) => [p.onPremise, p.cloud])) * 1.05;
  const x = (month) => pad.l + ((month - 1) / (points.length - 1)) * plotW;
  const y = (value) => pad.t + plotH - (value / maxY) * plotH;
  const path = (key) => points.map((p, i) => `${i ? 'L' : 'M'} ${x(p.month).toFixed(1)} ${y(p[key]).toFixed(1)}`).join(' ');

  return (
    <div className="chart-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Cumulative cost: on-premise versus cloud over 36 months">
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}>
            <line x1={pad.l} x2={W - pad.r} y1={y(maxY * f)} y2={y(maxY * f)} stroke="#e3e8ee" />
            <text x={pad.l - 8} y={y(maxY * f) + 4} textAnchor="end" fontSize="10" fill="#64748d">
              ₹{Math.round(maxY * f / 1000)}k
            </text>
          </g>
        ))}
        <path d={path('onPremise')} fill="none" stroke="#9b6829" strokeWidth="2.5" />
        <path d={path('cloud')} fill="none" stroke="#533afd" strokeWidth="2.5" />
        {breakEven.breakEvenMonth && (
          <g>
            <line
              x1={x(breakEven.breakEvenMonth)} x2={x(breakEven.breakEvenMonth)}
              y1={pad.t} y2={pad.t + plotH} stroke="#4434d4" strokeDasharray="5 4" strokeWidth="2"
            />
            <text x={x(breakEven.breakEvenMonth) + 6} y={pad.t + 12} fontSize="11" fontWeight="700" fill="#4434d4">
              Break-even: month {breakEven.breakEvenMonth}
            </text>
          </g>
        )}
        {[1, 6, 12, 18, 24, 30, 36].map((m) => (
          <text key={m} x={x(m)} y={H - 12} textAnchor="middle" fontSize="10" fill="#64748d">M{m}</text>
        ))}
      </svg>
      <div className="legend">
        <span><i style={{ background: '#9b6829' }} />On-premise cumulative (₹2,40,000 upfront + ₹3,000/mo + storage/transfer)</span>
        <span><i style={{ background: '#533afd' }} />Cheapest cloud cumulative ({breakEven.cloudMonthlyReference?.toLocaleString('en-IN')} ₹/mo)</span>
      </div>
    </div>
  );
}
