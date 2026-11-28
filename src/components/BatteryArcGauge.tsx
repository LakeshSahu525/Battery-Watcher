import {
  type BatteryChargingStatus,
  type BatterySettings,
  type ChargeSource,
} from '../logic/batteryCareEngine';

interface BatteryArcGaugeProps {
  percentage: number;
  status: BatteryChargingStatus;
  chargeSource: ChargeSource;
  settings: BatterySettings;
  tone: 'optimal' | 'charge_soon' | 'critical' | 'unplug' | 'thermal';
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return ['M', start.x, start.y, 'A', r, r, 0, largeArcFlag, 0, end.x, end.y].join(' ');
}

export function BatteryArcGauge({
  percentage,
  status,
  chargeSource,
  settings,
  tone,
}: BatteryArcGaugeProps) {
  const startAngle = -135;
  const sweepAngle = 270;
  const cx = 130;
  const cy = 130;
  const r = 98;

  const pctToAngle = (pct: number) =>
    startAngle + (Math.max(0, Math.min(100, pct)) / 100) * sweepAngle;

  const activeEndAngle = pctToAngle(percentage);
  const trackPath = describeArc(cx, cy, r, startAngle, startAngle + sweepAngle);
  const activePath =
    percentage > 0 ? describeArc(cx, cy, r, startAngle, activeEndAngle) : '';

  const strokeColor =
    tone === 'unplug'
      ? '#10B981'
      : tone === 'thermal' || tone === 'charge_soon'
        ? '#F59E0B'
        : tone === 'critical'
          ? '#F43F5E'
          : '#06B6D4';

  const markers = [
    ...(settings.criticalEnabled
      ? [{ label: `${settings.criticalThreshold}%`, pct: settings.criticalThreshold, color: '#F43F5E' }]
      : []),
    { label: `${settings.reminderThreshold}%`, pct: settings.reminderThreshold, color: '#F59E0B' },
    { label: `${settings.targetThreshold}%`, pct: settings.targetThreshold, color: '#10B981' },
  ];

  return (
    <div className="flex flex-col items-center justify-center py-1">
      <div className="relative h-[215px] w-[225px] sm:h-[250px] sm:w-[260px]">
        <svg
          viewBox="0 0 260 250"
          className="h-full w-full"
          role="img"
          aria-label={`Battery level ${percentage} percent, status ${status}`}
        >
          {/* Background track */}
          <path
            d={trackPath}
            fill="none"
            stroke="#1B2232"
            strokeWidth="14"
            strokeLinecap="round"
          />

          {/* Active fill */}
          {percentage > 0 ? (
            <path
              d={activePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth="14"
              strokeLinecap="round"
              className="transition-all duration-300"
            />
          ) : null}

          {/* Threshold ticks */}
          {markers.map((marker) => {
            const angle = pctToAngle(marker.pct);
            const inner = polarToCartesian(cx, cy, r - 12, angle);
            const outer = polarToCartesian(cx, cy, r + 12, angle);
            const labelPos = polarToCartesian(cx, cy, r + 24, angle);
            return (
              <g key={marker.label + marker.color}>
                <line
                  x1={inner.x}
                  y1={inner.y}
                  x2={outer.x}
                  y2={outer.y}
                  stroke={marker.color}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <text
                  x={labelPos.x}
                  y={labelPos.y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#94A3B8"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {marker.label}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Center numeric readout */}
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pt-3">
          <span className="text-xs font-medium tracking-wider text-slate-400">
            Charge level
          </span>
          <div className="mt-1 flex items-baseline">
            <span className="font-mono-tabular text-5xl font-bold tracking-tight text-slate-100">
              {percentage}
            </span>
            <span className="ml-1 font-mono-tabular text-lg font-medium text-slate-400">
              %
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2 text-xs text-slate-300">
            <span className="font-medium">{status}</span>
            <span aria-hidden="true" className="text-slate-600">
              ·
            </span>
            <span className="font-mono-tabular text-slate-400">{chargeSource}</span>
          </div>
        </div>
      </div>

      {/* Unboxed threshold legend */}
      <div className="mt-1 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-400">
        {settings.criticalEnabled ? (
          <span>
            Critical <strong className="font-mono-tabular text-rose-400">{settings.criticalThreshold}%</strong>
          </span>
        ) : null}
        <span>
          Remind <strong className="font-mono-tabular text-amber-400">{settings.reminderThreshold}%</strong>
        </span>
        <span>
          Target <strong className="font-mono-tabular text-emerald-400">{settings.targetThreshold}%</strong>
        </span>
      </div>
    </div>
  );
}
