/**
 * Native JavaScript Intersection Observer Scroll Reveal Controller
 * Handles fade-in, slide-up, and staggered card reveals with prefers-reduced-motion support.
 */
export function initScrollReveal() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  const revealImmediately = (el) => {
    if (!el || el.classList.contains('is-visible')) return;
    el.classList.add('is-visible');
  };

  const applyStaggerDelays = (container) => {
    const children = container.querySelectorAll('[data-reveal]');
    children.forEach((child, idx) => {
      if (!child.style.transitionDelay) {
        const delayMs = Math.min(idx * 65, 390);
        child.style.transitionDelay = `${delayMs}ms`;
      }
    });
  };

  let observer = null;

  const observeElement = (el) => {
    if (!(el instanceof HTMLElement)) return;
    if (el.hasAttribute('data-reveal-stagger')) {
      applyStaggerDelays(el);
    }

    if (reducedMotionQuery.matches || !('IntersectionObserver' in window)) {
      revealImmediately(el);
      return;
    }

    if (el.classList.contains('is-visible') || el.dataset.revealBound === '1') {
      return;
    }
    el.dataset.revealBound = '1';
    observer.observe(el);
  };

  const scanDocument = () => {
    document.querySelectorAll('[data-reveal-stagger]').forEach((container) => {
      applyStaggerDelays(container);
    });
    document.querySelectorAll('[data-reveal]').forEach((el) => {
      observeElement(el);
    });
  };

  if (!reducedMotionQuery.matches && 'IntersectionObserver' in window) {
    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            revealImmediately(entry.target);
            observer.unobserve(entry.target);
          }
        });
      },
      {
        rootMargin: '0px 0px -40px 0px',
        threshold: 0.08,
      }
    );
  }

  scanDocument();

  const mutationObserver = new MutationObserver(() => {
    scanDocument();
  });

  mutationObserver.observe(document.body, {
    childList: true,
    subtree: true,
  });

  return () => {
    mutationObserver.disconnect();
    if (observer) observer.disconnect();
  };
}
