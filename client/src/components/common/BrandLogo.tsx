import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/utils/cn';

interface BrandLogoProps {
  variant?: 'light' | 'dark';
  logoUrl?: string;
  shopName?: string;
  className?: string;
}

export function BrandLogo({
  variant = 'light',
  logoUrl,
  shopName = 'SHREE SHAYONA AUTO POINT',
  className,
}: BrandLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const isLightText = variant === 'light';

  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl]);

  if (logoUrl && !imgFailed) {
    return (
      <Link
        to="/"
        aria-label={`${shopName} Home`}
        className={cn(
          'inline-flex min-h-[44px] items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:rounded-btn',
          className
        )}
      >
        <img
          src={logoUrl}
          alt={shopName}
          onError={() => setImgFailed(true)}
          className="h-10 w-auto max-w-[180px] object-contain sm:h-11"
        />
      </Link>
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
      <span
        aria-hidden="true"
        className="h-8 w-1 shrink-0 rounded-full bg-accent transition-transform duration-150 group-hover:scale-y-110"
      />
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
    </Link>
  );
}
