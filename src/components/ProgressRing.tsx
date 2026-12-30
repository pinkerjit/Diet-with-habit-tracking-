import { useId, type ReactNode } from 'react';

interface ProgressRingProps {
  value: number; // 0..100
  size?: number;
  strokeWidth?: number;
  label: string;
  gradient?: [string, string];
  colorClass?: string;
  trackClass?: string;
  children?: ReactNode;
}

export function ProgressRing({
  value,
  size = 64,
  strokeWidth = 6,
  label,
  gradient,
  colorClass = 'stroke-[#6F9E3C] dark:stroke-[#82B84A]',
  trackClass = 'stroke-[#ECEFE7] dark:stroke-[#2B3227]',
  children,
}: ProgressRingProps) {
  const gradId = useId().replace(/:/g, '');
  const clamped = Math.max(0, Math.min(100, value));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        {gradient && (
          <defs>
            <linearGradient id={`ring-grad-${gradId}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={gradient[0]} />
              <stop offset="100%" stopColor={gradient[1]} />
            </linearGradient>
          </defs>
        )}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className={trackClass}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          stroke={gradient ? `url(#ring-grad-${gradId})` : undefined}
          className={`${gradient ? '' : colorClass} transition-all duration-500 ease-out`}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        {children ?? (
          <span className="text-xs font-semibold tabular-nums text-[#181A17] dark:text-[#F3F6EE]">
            {Math.round(clamped)}%
          </span>
        )}
      </div>
    </div>
  );
}

interface SemiArcGaugeProps {
  value: number; // 0..100
  size?: number;
  strokeWidth?: number;
  gradient?: [string, string];
  label: string;
  children?: ReactNode;
}

export function SemiArcGauge({
  value,
  size = 196,
  strokeWidth = 16,
  gradient = ['#6F9E3C', '#93C552'],
  label,
  children,
}: SemiArcGaugeProps) {
  const gradId = useId().replace(/:/g, '');
  const clamped = Math.max(0, Math.min(100, value));
  const r = (size - strokeWidth) / 2;
  const cx = size / 2;
  const cy = size / 2 + 4;
  const height = size / 2 + strokeWidth / 2 + 12;
  const pathD = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
  const halfCirc = Math.PI * r;
  const dashOffset = halfCirc * (1 - clamped / 100);

  return (
    <div
      className="relative inline-flex flex-col items-center justify-end shrink-0"
      style={{ width: size, height }}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <svg width={size} height={height} className="overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={`arc-grad-${gradId}`} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={gradient[0]} />
            <stop offset="100%" stopColor={gradient[1]} />
          </linearGradient>
        </defs>
        <path
          d={pathD}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          className="stroke-[#ECEFE7] dark:stroke-[#2B3227]"
        />
        <path
          d={pathD}
          fill="none"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={halfCirc}
          strokeDashoffset={dashOffset}
          stroke={`url(#arc-grad-${gradId})`}
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-x-0 bottom-1 flex flex-col items-center justify-end text-center">
        {children}
      </div>
    </div>
  );
}
