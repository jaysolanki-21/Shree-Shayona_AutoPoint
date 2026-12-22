import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/utils/cn';
import type { LogoDisplayMode } from '@/types';

interface BrandLogoProps {
  variant?: 'light' | 'dark';
  logoUrl?: string;
  shopName?: string;
  mode?: LogoDisplayMode;
  showLogo?: boolean;
  showWordmark?: boolean;
  disableLink?: boolean;
  className?: string;
}

export function BrandLogo({
  variant = 'light',
  logoUrl,
  shopName = 'SHREE SHAYONA AUTO POINT',
  mode = 'both',
  showLogo = true,
  showWordmark = true,
  disableLink = false,
  className,
}: BrandLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const isLightText = variant === 'light';
  const effectiveLogoSrc = logoUrl?.trim() || '/assets/logo.png';

  useEffect(() => {
    setImgFailed(false);
  }, [effectiveLogoSrc]);

  const shouldRenderLogo = showLogo && mode !== 'wordmark_only' && !imgFailed;
  const shouldRenderWordmark =
    (showWordmark && mode !== 'logo_only') || (imgFailed && mode === 'logo_only');

  if (!shouldRenderLogo && !shouldRenderWordmark) {
    return null;
  }

  const content = (
    <>
      {shouldRenderLogo && (
        <img
          src={effectiveLogoSrc}
          alt={shopName}
          onError={() => setImgFailed(true)}
          className="h-10 w-auto max-w-[160px] shrink-0 object-contain sm:h-11"
        />
      )}
      {shouldRenderWordmark && (
        <>
          {!shouldRenderLogo && (
            <span
              aria-hidden="true"
              className="h-8 w-1 shrink-0 rounded-full bg-accent transition-transform duration-150 group-hover:scale-y-110"
            />
          )}
          <span className="flex flex-col leading-none">
            <span
              className={cn(
                'font-display text-xl font-bold uppercase tracking-wider sm:text-[22px]',
                isLightText ? 'text-white' : 'text-ink'
              )}
            >
              SHREE SHAYONA
            </span>
            <span
              className={cn(
                'mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em]',
                isLightText ? 'text-white/75' : 'text-muted'
              )}
            >
              AUTO POINT · SURAT
            </span>
          </span>
        </>
      )}
    </>
  );

  if (disableLink) {
    return (
      <div className={cn('group inline-flex min-h-[44px] items-center gap-2.5', className)}>
        {content}
      </div>
    );
  }

  return (
    <Link
      to="/"
      aria-label={`${shopName} Home`}
      className={cn(
        'group inline-flex min-h-[44px] items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:rounded-btn',
        className
      )}
    >
      {content}
    </Link>
  );
}
