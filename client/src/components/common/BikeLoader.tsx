import { cn } from '@/utils/cn';

interface BikeIllustrationProps {
  className?: string;
  tone?: 'dark' | 'light';
  compact?: boolean;
}

/**
 * Animated vector sports motorcycle with rotating spoked wheels,
 * suspension motion, exhaust/wind streaks, and moving asphalt road dashes.
 */
export function MotorcycleIllustration({
  className,
  tone = 'light',
  compact = false,
}: BikeIllustrationProps) {
  const frameStroke = tone === 'dark' ? '#F5F5F4' : '#111214';
  const subStroke = tone === 'dark' ? '#9CA3AF' : '#6B6F76';
  const roadColor = tone === 'dark' ? 'rgba(255,255,255,0.2)' : 'rgba(17,18,20,0.16)';

  return (
    <div className={cn('relative select-none', className)} aria-hidden="true">
      <svg
        viewBox="0 0 180 86"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="h-full w-full overflow-visible"
      >
        {!compact && (
          <g>
            {/* Speed wind streaks */}
            <line
              x1="14"
              y1="26"
              x2="34"
              y2="26"
              stroke="#E5391F"
              strokeWidth="2"
              strokeLinecap="round"
              className="ssap-wind-1"
            />
            <line
              x1="6"
              y1="38"
              x2="28"
              y2="38"
              stroke={subStroke}
              strokeWidth="1.75"
              strokeLinecap="round"
              className="ssap-wind-2"
            />
            <line
              x1="18"
              y1="49"
              x2="36"
              y2="49"
              stroke="#E5391F"
              strokeWidth="1.5"
              strokeLinecap="round"
              className="ssap-wind-3"
            />
          </g>
        )}

        {/* Chassis + rider group with gentle suspension bob */}
        <g className="ssap-bike-chassis">
          {/* Headlight glow */}
          <path
            d="M142 29 L174 22 L174 41 Z"
            fill="url(#ssapHeadlight)"
            opacity={tone === 'dark' ? 0.55 : 0.35}
          />

          {/* Exhaust pipe */}
          <path
            d="M44 55 L78 55 L92 49"
            stroke={subStroke}
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Rear swingarm + suspension */}
          <path
            d="M52 57 L84 53 L74 37"
            stroke={frameStroke}
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Engine block */}
          <rect
            x="77"
            y="40"
            width="23"
            height="16"
            rx="4"
            fill={tone === 'dark' ? '#1B1D21' : '#E4E4E1'}
            stroke={frameStroke}
            strokeWidth="2.2"
          />

          {/* Tail & seat */}
          <path
            d="M40 31 L68 35 L84 34"
            stroke={frameStroke}
            strokeWidth="4.2"
            strokeLinecap="round"
          />

          {/* Fuel tank & fairing (accent red-orange) */}
          <path
            d="M78 34 C86 24, 108 22, 121 31 L113 42 L84 42 Z"
            fill="#E5391F"
          />
          <path
            d="M116 27 L137 28 L131 39 L115 39 Z"
            fill={frameStroke}
          />

          {/* Windshield & handlebars */}
          <path
            d="M124 23 L133 17 M117 24 L126 24"
            stroke={frameStroke}
            strokeWidth="2.6"
            strokeLinecap="round"
          />

          {/* Front fork */}
          <path
            d="M120 26 L136 57"
            stroke={frameStroke}
            strokeWidth="3.4"
            strokeLinecap="round"
          />

          {/* Front mudguard */}
          <path
            d="M123 45 C132 40, 145 42, 149 49"
            stroke="#E5391F"
            strokeWidth="2.8"
            strokeLinecap="round"
          />

          {/* Headlight lamp */}
          <circle cx="139" cy="31" r="3.2" fill="#FDE047" />
        </g>

        {/* Rear spoked wheel */}
        <g transform="translate(51 57)">
          <g className="ssap-wheel-spin">
            <circle cx="0" cy="0" r="15" stroke={frameStroke} strokeWidth="3.8" />
            <circle cx="0" cy="0" r="10.5" stroke={subStroke} strokeWidth="1" opacity="0.6" />
            <line x1="-11" y1="0" x2="11" y2="0" stroke={subStroke} strokeWidth="1.4" />
            <line x1="0" y1="-11" x2="0" y2="11" stroke={subStroke} strokeWidth="1.4" />
            <line x1="-8" y1="-8" x2="8" y2="8" stroke={subStroke} strokeWidth="1.2" />
            <line x1="-8" y1="8" x2="8" y2="-8" stroke={subStroke} strokeWidth="1.2" />
            <circle cx="0" cy="0" r="3" fill="#E5391F" />
          </g>
        </g>

        {/* Front spoked wheel */}
        <g transform="translate(136 57)">
          <g className="ssap-wheel-spin">
            <circle cx="0" cy="0" r="15" stroke={frameStroke} strokeWidth="3.8" />
            <circle cx="0" cy="0" r="10.5" stroke={subStroke} strokeWidth="1" opacity="0.6" />
            <line x1="-11" y1="0" x2="11" y2="0" stroke={subStroke} strokeWidth="1.4" />
            <line x1="0" y1="-11" x2="0" y2="11" stroke={subStroke} strokeWidth="1.4" />
            <line x1="-8" y1="-8" x2="8" y2="8" stroke={subStroke} strokeWidth="1.2" />
            <line x1="-8" y1="8" x2="8" y2="-8" stroke={subStroke} strokeWidth="1.2" />
            <circle cx="0" cy="0" r="3" fill="#E5391F" />
          </g>
        </g>

        {/* Moving road track */}
        <defs>
          <linearGradient id="ssapHeadlight" x1="142" y1="31" x2="174" y2="31" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDE047" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#FDE047" stopOpacity="0" />
          </linearGradient>
          <clipPath id="ssapRoadClip">
            <rect x="8" y="72" width="164" height="10" />
          </clipPath>
        </defs>

        <line x1="12" y1="74" x2="168" y2="74" stroke={roadColor} strokeWidth="1.5" strokeLinecap="round" />
        <g clipPath="url(#ssapRoadClip)">
          <g className="ssap-road-dashes">
            <line x1="0" y1="79" x2="22" y2="79" stroke="#E5391F" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="48" y1="79" x2="70" y2="79" stroke={subStroke} strokeWidth="2" strokeLinecap="round" />
            <line x1="96" y1="79" x2="118" y2="79" stroke="#E5391F" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="144" y1="79" x2="166" y2="79" stroke={subStroke} strokeWidth="2" strokeLinecap="round" />
            <line x1="192" y1="79" x2="214" y2="79" stroke="#E5391F" strokeWidth="2.2" strokeLinecap="round" />
          </g>
        </g>
      </svg>
    </div>
  );
}

/**
 * Compact rotating motorcycle wheel spinner for inline buttons and status rows.
 */
export function BikeWheelSpinner({
  className,
  size = 'sm',
}: {
  className?: string;
  size?: 'xs' | 'sm' | 'md';
}) {
  const dims = size === 'xs' ? 'h-3.5 w-3.5' : size === 'md' ? 'h-5 w-5' : 'h-4 w-4';
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={cn(dims, 'ssap-wheel-spin shrink-0', className)}
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.4" />
      <circle cx="12" cy="12" r="2.2" fill="currentColor" />
      <line x1="12" y1="3.5" x2="12" y2="20.5" stroke="currentColor" strokeWidth="1.4" opacity="0.8" />
      <line x1="3.5" y1="12" x2="20.5" y2="12" stroke="currentColor" strokeWidth="1.4" opacity="0.8" />
      <line x1="6" y1="6" x2="18" y2="18" stroke="currentColor" strokeWidth="1.2" opacity="0.65" />
      <line x1="6" y1="18" x2="18" y2="6" stroke="currentColor" strokeWidth="1.2" opacity="0.65" />
    </svg>
  );
}

export interface BikeLoaderProps {
  variant?: 'fullscreen' | 'section' | 'card' | 'inline';
  label?: string;
  sublabel?: string;
  tone?: 'dark' | 'light';
  className?: string;
}

/**
 * Reusable SHREE SHAYONA AUTO POINT bike-themed loader.
 */
export function BikeLoader({
  variant = 'section',
  label,
  sublabel,
  tone,
  className,
}: BikeLoaderProps) {
  if (variant === 'inline') {
    return (
      <span
        role="status"
        aria-live="polite"
        className={cn('inline-flex items-center gap-2 text-sm text-muted', className)}
      >
        <BikeWheelSpinner size="sm" className="text-accent" />
        {label ? <span>{label}</span> : <span className="sr-only">Loading</span>}
      </span>
    );
  }

  if (variant === 'fullscreen') {
    const resolvedTone = tone ?? 'dark';
    const isDark = resolvedTone === 'dark';

    return (
      <div
        role="status"
        aria-live="polite"
        className={cn(
          'flex min-h-screen flex-col items-center justify-center px-6 py-10',
          isDark ? 'bg-charcoal text-white' : 'bg-canvas text-ink',
          className
        )}
      >
        <div className="flex flex-col items-center text-center">
          <div className="flex items-center gap-3">
            <img
              src="/assets/logo.png"
              alt="Shree Shayona Auto Point"
              className="h-11 w-11 rounded-btn object-contain"
            />
            <div className="text-left">
              <p className="font-display text-lg font-bold uppercase tracking-wider">
                Shree Shayona Auto Point
              </p>
              <p className={cn('text-[11px] uppercase tracking-[0.16em]', isDark ? 'text-white/55' : 'text-muted')}>
                Katargam · Surat
              </p>
            </div>
          </div>

          <MotorcycleIllustration tone={resolvedTone} className="mt-6 h-24 w-48 sm:h-28 sm:w-56" />

          {label && (
            <p className={cn('mt-3 font-display text-sm font-semibold uppercase tracking-[0.14em]', isDark ? 'text-white/90' : 'text-ink')}>
              {label}
            </p>
          )}
          {sublabel && (
            <p className={cn('mt-1 text-xs', isDark ? 'text-white/60' : 'text-muted')}>{sublabel}</p>
          )}
          {!label && <span className="sr-only">Loading Shree Shayona Auto Point</span>}
        </div>
      </div>
    );
  }

  if (variant === 'card') {
    const resolvedTone = tone ?? 'light';
    return (
      <div
        role="status"
        aria-live="polite"
        className={cn(
          'flex flex-col items-center justify-center rounded-card border border-border bg-surface px-6 py-10 text-center shadow-card',
          className
        )}
      >
        <MotorcycleIllustration tone={resolvedTone} className="h-16 w-36" />
        {label && <p className="mt-2 text-sm font-medium text-ink">{label}</p>}
        {sublabel && <p className="mt-0.5 text-xs text-muted">{sublabel}</p>}
        {!label && <span className="sr-only">Loading content</span>}
      </div>
    );
  }

  // Default: 'section'
  const resolvedTone = tone ?? 'light';
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex min-h-[42vh] flex-col items-center justify-center px-4 py-12 text-center',
        className
      )}
    >
      <MotorcycleIllustration tone={resolvedTone} className="h-20 w-44 sm:h-24 sm:w-52" />
      {label && (
        <p className="mt-3 font-display text-base font-semibold uppercase tracking-[0.1em] text-ink">
          {label}
        </p>
      )}
      {sublabel && <p className="mt-1 text-xs text-muted">{sublabel}</p>}
      {!label && <span className="sr-only">Loading section</span>}
    </div>
  );
}
