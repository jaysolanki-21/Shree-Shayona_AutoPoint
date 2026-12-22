import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Clock, GitCompare, MapPin, Menu, Phone, PhoneCall, X } from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { Button } from '@/components/ui/Button';
import { resolveBusinessContact } from '@/constants/businessInfo';
import { useAppDispatch, useAppSelector } from '@/store';
import { setCallbackDialogOpen } from '@/store/uiSlice';
import { formatDisplayIndianPhone, formatTelHref } from '@/utils/formatters';
import { cn } from '@/utils/cn';
import type { WebsiteSettings } from '@/types';

interface HeaderProps {
  settings?: WebsiteSettings;
}

export function Header({ settings }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const dispatch = useAppDispatch();
  const compareCount = useAppSelector((state) => state.compare.ids.length);

  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/vehicles', label: 'Explore Bikes' },
    { to: '/compare', label: 'Compare', badge: compareCount },
    { to: '/about', label: 'About Us' },
    { to: '/contact', label: 'Contact' },
  ];

  const contact = resolveBusinessContact(settings);

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-charcoal text-white">
      <div className="border-b border-white/10 bg-ink/80">
        <div className="mx-auto flex max-w-container flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-1.5 text-xs text-white/85 sm:px-6">
          <a
            href={contact.mapLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-w-0 items-center gap-1.5 transition-colors hover:text-white"
            title={contact.address}
          >
            <MapPin className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
            <span className="truncate">{contact.address}</span>
          </a>

          <div className="flex shrink-0 items-center gap-4">
            <span className="hidden items-center gap-1.5 text-white/75 md:inline-flex">
              <Clock className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Open Daily: 10:00 AM – 8:00 PM</span>
            </span>
            <a
              href={formatTelHref(contact.phone)}
              className="inline-flex items-center gap-1.5 font-semibold text-white transition-colors hover:text-accent"
            >
              <Phone className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span className="tabular-nums">{formatDisplayIndianPhone(contact.phone)}</span>
            </a>
          </div>
        </div>
      </div>

      <div className="mx-auto flex max-w-container items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <BrandLogo
          variant="light"
          logoUrl={settings?.logo?.url}
          shopName={contact.shopName}
          mode={settings?.logoDisplayMode || 'both'}
          showLogo={settings?.sectionVisibility?.headerLogo ?? true}
          showWordmark={settings?.sectionVisibility?.headerWordmark ?? true}
        />

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === '/'}
              className={({ isActive }) =>
                cn(
                  'inline-flex min-h-[44px] items-center gap-1.5 rounded-btn px-3.5 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-white/10 text-white'
                    : 'text-white/80 hover:bg-white/5 hover:text-white'
                )
              }
            >
              <span>{link.label}</span>
              {typeof link.badge === 'number' && link.badge > 0 && (
                <span className="tabular-nums inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-bold text-white">
                  {link.badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          {contact.callbackEnabled && (
            <Button
              type="button"
              variant="outlineDark"
              size="sm"
              onClick={() => dispatch(setCallbackDialogOpen(true))}
            >
              <PhoneCall className="h-4 w-4 text-accent" aria-hidden="true" />
              Request a Callback
            </Button>
          )}
          <Button asChild size="sm">
            <Link to="/vehicles">Browse Inventory</Link>
          </Button>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <Link
            to="/compare"
            aria-label={`Compare vehicles (${compareCount})`}
            className="relative inline-flex h-11 w-11 items-center justify-center rounded-btn border border-white/15 text-white hover:bg-white/10"
          >
            <GitCompare className="h-5 w-5" aria-hidden="true" />
            {compareCount > 0 && (
              <span className="tabular-nums absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-white">
                {compareCount}
              </span>
            )}
          </Link>
          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-btn border border-white/15 text-white hover:bg-white/10"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-white/10 bg-ink px-4 pb-5 pt-3 lg:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex min-h-[44px] items-center justify-between rounded-btn px-3 text-sm font-medium',
                    isActive ? 'bg-white/10 text-white' : 'text-white/80 hover:bg-white/5'
                  )
                }
              >
                <span>{link.label}</span>
                {typeof link.badge === 'number' && link.badge > 0 && (
                  <span className="tabular-nums rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-white">
                    {link.badge}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-4">
            {contact.callbackEnabled && (
              <Button
                type="button"
                variant="outlineDark"
                onClick={() => {
                  setMobileOpen(false);
                  dispatch(setCallbackDialogOpen(true));
                }}
              >
                Request a Callback
              </Button>
            )}
            <Button asChild className={cn(!contact.callbackEnabled && 'col-span-2')}>
              <a href={formatTelHref(contact.phone)}>Call Showroom</a>
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}
