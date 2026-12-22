import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useIsFetching } from '@tanstack/react-query';
import { MotorcycleIllustration } from './BikeLoader';

/**
 * Global non-blocking motorcycle page-transition indicator & active fetch highway bar.
 * Renders a sleek riding motorcycle sweep when users navigate between routes
 * without introducing artificial blocking delays.
 */
export function PageTransitionBar() {
  const location = useLocation();
  const isFetching = useIsFetching();
  const isFirstMount = useRef(true);
  const [transitionKey, setTransitionKey] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);

  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }

    setTransitionKey((prev) => prev + 1);
    setIsTransitioning(true);

    const timer = window.setTimeout(() => {
      setIsTransitioning(false);
    }, 420);

    return () => window.clearTimeout(timer);
  }, [location.pathname]);

  const showBar = isTransitioning || isFetching > 0;

  if (!showBar) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[70] overflow-visible"
    >
      {/* Top asphalt & accent speed line */}
      <div className="relative h-1 w-full overflow-hidden bg-charcoal/20">
        <div
          className={
            isTransitioning
              ? 'h-full w-full origin-left bg-gradient-to-r from-accent via-[#FF6B4A] to-accent transition-transform duration-300'
              : 'h-full w-1/2 animate-pulse bg-gradient-to-r from-transparent via-accent to-transparent'
          }
        />
      </div>

      {/* Riding motorcycle sweeping across on route navigation */}
      {isTransitioning && (
        <div key={transitionKey} className="ssap-route-rider relative -mt-1.5 inline-block">
          <div className="rounded-full bg-charcoal/90 px-2.5 py-1 shadow-lg ring-1 ring-white/15 backdrop-blur-sm">
            <MotorcycleIllustration tone="dark" compact className="h-7 w-16" />
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Wraps route outlets so every route change plays a smooth lightweight entrance animation.
 */
export function RouteStage({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { pathname } = useLocation();
  return (
    <div key={pathname} className={className ? `ssap-page-enter ${className}` : 'ssap-page-enter'}>
      {children}
    </div>
  );
}
