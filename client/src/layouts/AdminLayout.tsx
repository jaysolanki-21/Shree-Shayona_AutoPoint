import { useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Bell,
  Bike,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  History,
  Inbox,
  IndianRupee,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  Tags,
  User as UserIcon,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BikeLoader } from '@/components/common/BikeLoader';
import { BrandLogo } from '@/components/common/BrandLogo';
import { RouteStage } from '@/components/common/PageTransition';
import { SeoHead } from '@/components/common/SeoHead';
import { Input } from '@/components/ui/Input';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';
import { adminService } from '@/services/adminService';
import { formatDateTimeIST, formatINR } from '@/utils/formatters';
import { cn } from '@/utils/cn';

const SIDEBAR_COLLAPSE_KEY = 'ssap_admin_sidebar_collapsed';

export function AdminLayout() {
  const {
    user,
    isLoading,
    socketStatus,
    soundEnabled,
    toggleSound,
    logout,
    hasPermission,
  } = useAdminAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedQuery(globalQuery.trim()), 300);
    return () => window.clearTimeout(t);
  }, [globalQuery]);

  const { data: notifications = [] } = useQuery({
    queryKey: ['admin', 'notifications'],
    queryFn: () => adminService.listNotifications(),
    enabled: Boolean(user),
    staleTime: 30 * 1000,
  });

  const { data: searchResults } = useQuery({
    queryKey: ['admin', 'global-search', debouncedQuery],
    queryFn: () => adminService.globalSearch(debouncedQuery),
    enabled: Boolean(user) && debouncedQuery.length >= 2,
  });

  if (isLoading) {
    return (
      <BikeLoader
        variant="fullscreen"
        label="Verifying showroom session..."
        sublabel="Checking credentials & permissions"
      />
    );
  }

  if (!user) {
    const returnTo = `${location.pathname}${location.search}`;
    return <Navigate to="/admin/login" replace state={{ from: returnTo }} />;
  }

  const toggleCollapse = () => {
    const next = !collapsed;
    setCollapsed(next);
    try {
      localStorage.setItem(SIDEBAR_COLLAPSE_KEY, String(next));
    } catch {
      // Ignore
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkReadAndOpen = async (id: string, link: string) => {
    try {
      await adminService.markNotificationRead(id);
      queryClient.invalidateQueries({ queryKey: ['admin', 'notifications'] });
    } catch {
      // Ignore
    }
    setNotifOpen(false);
    if (link) navigate(link);
  };

  const handleMarkAllRead = async () => {
    try {
      await adminService.markAllNotificationsRead();
      queryClient.invalidateQueries({ queryKey: ['admin', 'notifications'] });
    } catch {
      // Ignore
    }
  };

  const navItems = [
    {
      to: '/admin/dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      show: hasPermission('dashboard:read'),
    },
    {
      to: '/admin/vehicles',
      label: 'Vehicles',
      icon: Bike,
      show: hasPermission('vehicle:read'),
    },
    {
      to: '/admin/enquiries',
      label: 'Enquiries',
      icon: Inbox,
      show: hasPermission(['enquiry:read', 'enquiry:read:assigned']),
    },
    {
      to: '/admin/sales',
      label: 'Sales',
      icon: IndianRupee,
      show: hasPermission('sale:read'),
    },
    {
      to: '/admin/brands',
      label: 'Brands',
      icon: Tags,
      show: hasPermission('catalog:read'),
    },
    {
      to: '/admin/categories',
      label: 'Categories',
      icon: Tags,
      show: hasPermission('catalog:read'),
    },
    {
      to: '/admin/content',
      label: 'Content',
      icon: FileText,
      show: hasPermission([
        'content:manage',
        'content.view',
        'content.update',
        'content.manage_visibility',
        'appearance.manage',
      ]),
    },
    {
      to: '/admin/reports',
      label: 'Reports',
      icon: BarChart3,
      show: hasPermission('report:read'),
    },
    {
      to: '/admin/users',
      label: 'Users',
      icon: Users,
      show: hasPermission('user:read'),
    },
    {
      to: '/admin/settings',
      label: 'Settings',
      icon: Settings,
      show: hasPermission([
        'settings:read',
        'maintenance.view',
        'maintenance.enable',
        'maintenance.disable',
        'maintenance.edit_message',
      ]),
    },
    {
      to: '/admin/settings/roles',
      label: 'Roles & Permissions',
      icon: ShieldCheck,
      show: hasPermission(['roles.manage', 'permissions.manage']),
    },
    {
      to: '/admin/audit-logs',
      label: 'Audit Logs',
      icon: History,
      show: hasPermission('audit:read'),
    },
  ].filter((item) => item.show);

  const normalizedPathname = location.pathname.replace(/\/+$/, '') || '/';
  const activeNavTo =
    navItems
      .filter(
        (item) =>
          normalizedPathname === item.to || normalizedPathname.startsWith(`${item.to}/`)
      )
      .sort((a, b) => b.to.length - a.to.length)[0]?.to ?? null;

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      <SeoHead
        title="Admin Portal | Shree Shayona Auto Point"
        description="Internal dealership management console."
        robots="noindex, nofollow"
      />
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-charcoal/60 lg:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex flex-col border-r border-white/10 bg-charcoal text-white transition-all duration-200 lg:static lg:translate-x-0',
          collapsed ? 'lg:w-20' : 'lg:w-64',
          mobileOpen ? 'w-64 translate-x-0' : 'w-64 -translate-x-full'
        )}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
          {!collapsed ? (
            <BrandLogo variant="light" />
          ) : (
            <Link
              to="/admin/dashboard"
              title="Shree Shayona Auto Point"
              className="mx-auto flex h-10 w-10 items-center justify-center rounded-btn bg-accent font-display text-lg font-bold text-white"
            >
              SS
            </Link>
          )}
          <button
            type="button"
            aria-label="Close sidebar"
            onClick={() => setMobileOpen(false)}
            className="rounded p-1.5 text-white/70 hover:bg-white/10 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Admin navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isItemActive = item.to === activeNavTo;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/admin/settings' || item.to === '/admin/settings/roles' || !isItemActive}
                title={collapsed ? item.label : undefined}
                onClick={() => setMobileOpen(false)}
                className={() =>
                  cn(
                    'flex min-h-[42px] items-center gap-3 rounded-btn px-3 text-sm font-medium transition-colors',
                    collapsed && 'lg:justify-center lg:px-2',
                    isItemActive
                      ? 'bg-[#2563EB] text-white'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className={cn(collapsed && 'lg:hidden')}>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-white/10 p-3">
          <Link
            to="/"
            title={collapsed ? 'View Public Showroom' : undefined}
            className={cn(
              'flex min-h-[40px] items-center gap-2 rounded-btn px-3 text-xs font-medium text-white/75 hover:bg-white/10 hover:text-white',
              collapsed && 'lg:justify-center lg:px-2'
            )}
          >
            <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className={cn(collapsed && 'lg:hidden')}>Public Showroom</span>
          </Link>

          <button
            type="button"
            onClick={toggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'hidden min-h-[40px] w-full items-center gap-2 rounded-btn border border-white/10 px-3 text-xs font-medium text-white/75 hover:bg-white/10 hover:text-white lg:flex',
              collapsed && 'justify-center px-2'
            )}
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <>
                <ChevronLeft className="h-4 w-4" />
                <span>Collapse Sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3 sm:px-6">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation drawer"
              onClick={() => setMobileOpen(true)}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-btn border border-border text-ink lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Global Search */}
            <div className="relative w-full max-w-md">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                value={globalQuery}
                onChange={(e) => setGlobalQuery(e.target.value)}
                placeholder="Search vehicles, reg no., or enquiries..."
                aria-label="Global admin search"
                className="min-h-[40px] pl-9 pr-8 text-sm"
              />
              {globalQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setGlobalQuery('');
                    setDebouncedQuery('');
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              )}

              {debouncedQuery.length >= 2 && searchResults && (
                <div className="absolute left-0 right-0 top-full z-40 mt-1.5 max-h-80 overflow-y-auto rounded-card border border-border bg-surface p-2 shadow-card-hover">
                  {searchResults.vehicles.length === 0 &&
                  searchResults.enquiries.length === 0 ? (
                    <p className="p-3 text-center text-xs text-muted">
                      No matching vehicles or enquiries
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {searchResults.vehicles.length > 0 && (
                        <div>
                          <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted">
                            Vehicles
                          </p>
                          {searchResults.vehicles.map((v) => (
                            <button
                              key={v._id}
                              type="button"
                              onClick={() => {
                                setGlobalQuery('');
                                navigate(`/admin/vehicles/${v._id}/edit`);
                              }}
                              className="flex w-full items-center justify-between rounded-btn px-2.5 py-2 text-left text-xs hover:bg-canvas"
                            >
                              <span className="font-semibold text-ink">
                                {v.brand?.name} {v.model} ({v.manufactureYear})
                              </span>
                              <span className="tabular-nums text-muted">
                                {formatINR(v.price)}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.enquiries.length > 0 && (
                        <div>
                          <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-muted">
                            Enquiries
                          </p>
                          {searchResults.enquiries.map((e) => (
                            <button
                              key={e._id}
                              type="button"
                              onClick={() => {
                                setGlobalQuery('');
                                navigate(`/admin/enquiries/${e._id}`);
                              }}
                              className="flex w-full items-center justify-between rounded-btn px-2.5 py-2 text-left text-xs hover:bg-canvas"
                            >
                              <span className="font-semibold text-ink">
                                {e.enquiryId} — {e.customerName || e.mobile}
                              </span>
                              <span className="text-muted">{e.status}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                aria-label={`Notifications (${unreadCount} unread)`}
                onClick={() => {
                  setProfileOpen(false);
                  setNotifOpen((prev) => !prev);
                }}
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-btn border border-border bg-canvas text-ink hover:bg-border/40"
              >
                <Bell className="h-4 w-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span className="tabular-nums absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-card border border-border bg-surface p-3 shadow-card-hover">
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-ink">
                        Notifications
                      </span>
                      <span
                        title={`Live stream: ${socketStatus}`}
                        className={cn(
                          'inline-block h-2 w-2 rounded-full',
                          socketStatus === 'connected'
                            ? 'bg-status-available'
                            : socketStatus === 'reconnecting'
                            ? 'bg-status-warning'
                            : 'bg-muted'
                        )}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={toggleSound}
                        title={soundEnabled ? 'Mute alert sound' : 'Enable alert sound'}
                        className="rounded p-1 text-muted hover:bg-canvas hover:text-ink"
                      >
                        {soundEnabled ? (
                          <Volume2 className="h-3.5 w-3.5" />
                        ) : (
                          <VolumeX className="h-3.5 w-3.5" />
                        )}
                      </button>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="text-[11px] font-semibold text-[#2563EB] hover:underline"
                        >
                          Mark all read
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="text-xs text-muted hover:text-ink"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                  <div className="mt-2 max-h-80 space-y-2 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="py-4 text-center text-xs text-muted">No notifications yet</p>
                    ) : (
                      notifications.slice(0, 12).map((n) => (
                        <button
                          key={n._id}
                          type="button"
                          onClick={() => handleMarkReadAndOpen(n._id, n.link)}
                          className={cn(
                            'w-full rounded-btn border p-2.5 text-left text-xs transition-colors',
                            n.isRead
                              ? 'border-border bg-surface text-muted'
                              : 'border-[#2563EB]/30 bg-[#2563EB]/5 text-ink'
                          )}
                        >
                          <p className="font-semibold">{n.title}</p>
                          <p className="mt-0.5 line-clamp-2">{n.body}</p>
                          <p className="mt-1 text-[10px] text-muted">
                            {formatDateTimeIST(n.createdAt)}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Menu */}
            <div className="relative">
              <button
                type="button"
                aria-label="User profile menu"
                onClick={() => {
                  setNotifOpen(false);
                  setProfileOpen((prev) => !prev);
                }}
                className="inline-flex h-10 items-center gap-2 rounded-btn border border-border bg-canvas px-3 text-xs font-semibold text-ink hover:bg-border/40"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-charcoal text-[11px] font-bold text-white">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden sm:inline">{user.name}</span>
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-card border border-border bg-surface p-2 shadow-card-hover">
                  <div className="border-b border-border px-2.5 py-2 text-xs">
                    <p className="font-semibold text-ink">{user.name}</p>
                    <p className="text-muted">{user.email}</p>
                    <p className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                      {user.role.replace('_', ' ')}
                    </p>
                  </div>
                  <div className="mt-1 space-y-0.5">
                    <Link
                      to="/admin/profile"
                      onClick={() => setProfileOpen(false)}
                      className="flex min-h-[38px] items-center gap-2 rounded-btn px-2.5 text-xs font-medium text-ink hover:bg-canvas"
                    >
                      <UserIcon className="h-3.5 w-3.5 text-muted" />
                      My Profile
                    </Link>
                    <Link
                      to="/admin/profile#password"
                      onClick={() => setProfileOpen(false)}
                      className="flex min-h-[38px] items-center gap-2 rounded-btn px-2.5 text-xs font-medium text-ink hover:bg-canvas"
                    >
                      <KeyRound className="h-3.5 w-3.5 text-muted" />
                      Change Password
                    </Link>
                    <button
                      type="button"
                      onClick={async () => {
                        setProfileOpen(false);
                        await logout();
                        navigate('/admin/login');
                      }}
                      className="flex min-h-[38px] w-full items-center gap-2 rounded-btn px-2.5 text-left text-xs font-medium text-accent hover:bg-accent/10"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6">
          <RouteStage>
            <Outlet />
          </RouteStage>
        </main>
      </div>
    </div>
  );
}
