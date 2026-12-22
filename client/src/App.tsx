import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { store } from '@/store';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { BikeLoader } from '@/components/common/BikeLoader';
import { PageTransitionBar } from '@/components/common/PageTransition';
import { ToastProvider } from '@/components/ui/Toast';
import { AdminAuthProvider } from '@/features/admin/AdminAuthContext';
import { PermissionGuard } from '@/features/admin/PermissionGuard';
import { PublicLayout } from '@/layouts/PublicLayout';
import { initScrollReveal } from '@/utils/scrollReveal';

const HomePage = lazy(() =>
  import('@/pages/HomePage').then((m) => ({ default: m.HomePage }))
);
const AboutPage = lazy(() =>
  import('@/pages/AboutPage').then((m) => ({ default: m.AboutPage }))
);
const ContactPage = lazy(() =>
  import('@/pages/ContactPage').then((m) => ({ default: m.ContactPage }))
);
const InventoryPage = lazy(() =>
  import('@/pages/InventoryPage').then((m) => ({ default: m.InventoryPage }))
);
const VehicleDetailPage = lazy(() =>
  import('@/pages/VehicleDetailPage').then((m) => ({ default: m.VehicleDetailPage }))
);
const ComparePage = lazy(() =>
  import('@/pages/ComparePage').then((m) => ({ default: m.ComparePage }))
);
const NotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }))
);

const AdminLayout = lazy(() =>
  import('@/layouts/AdminLayout').then((m) => ({ default: m.AdminLayout }))
);
const AdminLoginPage = lazy(() =>
  import('@/pages/admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const AdminDashboardPage = lazy(() =>
  import('@/pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminVehiclesPage = lazy(() =>
  import('@/pages/admin/AdminVehiclesPage').then((m) => ({ default: m.AdminVehiclesPage }))
);
const AdminVehicleFormPage = lazy(() =>
  import('@/pages/admin/AdminVehicleFormPage').then((m) => ({ default: m.AdminVehicleFormPage }))
);
const AdminCatalogPage = lazy(() =>
  import('@/pages/admin/AdminCatalogPage').then((m) => ({ default: m.AdminCatalogPage }))
);
const AdminContentPage = lazy(() =>
  import('@/pages/admin/AdminContentPage').then((m) => ({ default: m.AdminContentPage }))
);
const AdminUsersPage = lazy(() =>
  import('@/pages/admin/AdminUsersPage').then((m) => ({ default: m.AdminUsersPage }))
);
const AdminAuditLogsPage = lazy(() =>
  import('@/pages/admin/AdminAuditLogsPage').then((m) => ({ default: m.AdminAuditLogsPage }))
);
const AdminProfilePage = lazy(() =>
  import('@/pages/admin/AdminProfilePage').then((m) => ({ default: m.AdminProfilePage }))
);
const AdminEnquiriesPage = lazy(() =>
  import('@/pages/admin/AdminEnquiriesPage').then((m) => ({ default: m.AdminEnquiriesPage }))
);
const AdminEnquiryDetailPage = lazy(() =>
  import('@/pages/admin/AdminEnquiryDetailPage').then((m) => ({
    default: m.AdminEnquiryDetailPage,
  }))
);
const AdminSalesPage = lazy(() =>
  import('@/pages/admin/AdminSalesPage').then((m) => ({ default: m.AdminSalesPage }))
);
const AdminReportsPage = lazy(() =>
  import('@/pages/admin/AdminReportsPage').then((m) => ({ default: m.AdminReportsPage }))
);
const AdminSettingsPage = lazy(() =>
  import('@/pages/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage }))
);
const AdminRolesPage = lazy(() =>
  import('@/pages/admin/AdminRolesPage').then((m) => ({ default: m.AdminRolesPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function RouteLoader() {
  return <BikeLoader variant="fullscreen" label="Shifting gears..." />;
}

export default function App() {
  useEffect(() => {
    const cleanup = initScrollReveal();
    return cleanup;
  }, []);

  return (
    <ErrorBoundary>
      <Provider store={store}>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <AdminAuthProvider>
              <BrowserRouter>
                <PageTransitionBar />
                <Suspense fallback={<RouteLoader />}>
                  <Routes>
                    {/* Public Showroom */}
                    <Route element={<PublicLayout />}>
                      <Route path="/" element={<HomePage />} />
                      <Route path="/vehicles" element={<InventoryPage />} />
                      <Route path="/inventory" element={<InventoryPage />} />
                      <Route path="/vehicles/:slug" element={<VehicleDetailPage />} />
                      <Route path="/compare" element={<ComparePage />} />
                      <Route path="/about" element={<AboutPage />} />
                      <Route path="/contact" element={<ContactPage />} />
                      <Route path="*" element={<NotFoundPage />} />
                    </Route>

                    {/* Admin Auth & Protected Portal */}
                    <Route path="/admin/login" element={<AdminLoginPage />} />
                    <Route path="/admin" element={<AdminLayout />}>
                      <Route index element={<Navigate to="/admin/dashboard" replace />} />
                      <Route
                        path="dashboard"
                        element={
                          <PermissionGuard permission="dashboard:read">
                            <AdminDashboardPage />
                          </PermissionGuard>
                        }
                      />
                      <Route
                        path="vehicles"
                        element={
                          <PermissionGuard permission="vehicle:read">
                            <AdminVehiclesPage />
                          </PermissionGuard>
                        }
                      />
                      <Route
                        path="vehicles/new"
                        element={
                          <PermissionGuard permission="vehicle:write">
                            <AdminVehicleFormPage />
                          </PermissionGuard>
                        }
                      />
                      <Route
                        path="vehicles/:id/edit"
                        element={
                          <PermissionGuard permission="vehicle:write">
                            <AdminVehicleFormPage />
                          </PermissionGuard>
                        }
                      />
                      <Route
                        path="enquiries"
                        element={
                          <PermissionGuard permission={['enquiry:read', 'enquiry:read:assigned']}>
                            <AdminEnquiriesPage />
                          </PermissionGuard>
                        }
                      />
                      <Route
                        path="enquiries/:id"
                        element={
                          <PermissionGuard permission={['enquiry:read', 'enquiry:read:assigned']}>
                            <AdminEnquiryDetailPage />
                          </PermissionGuard>
                        }
                      />
                      <Route
                        path="brands"
                        element={
                          <PermissionGuard permission="catalog:read">
                            <AdminCatalogPage type="brands" />
                          </PermissionGuard>
                        }
                      />
                      <Route
                        path="categories"
                        element={
                          <PermissionGuard permission="catalog:read">
                            <AdminCatalogPage type="categories" />
                          </PermissionGuard>
                        }
                      />
                      <Route
                        path="content"
                        element={
                          <PermissionGuard
                            permission={[
                              'content:manage',
                              'content.view',
                              'content.update',
                              'content.manage_visibility',
                              'appearance.manage',
                            ]}
                          >
                            <AdminContentPage />
                          </PermissionGuard>
                        }
                      />
                      <Route
                        path="sales"
                        element={
                          <PermissionGuard permission="sale:read">
                            <AdminSalesPage />
                          </PermissionGuard>
                        }
                      />
                      <Route
                        path="reports"
                        element={
                          <PermissionGuard permission="report:read">
                            <AdminReportsPage />
                          </PermissionGuard>
                        }
                      />
                      <Route
                        path="settings"
                        element={
                          <PermissionGuard
                            permission={[
                              'settings:read',
                              'maintenance.view',
                              'maintenance.enable',
                              'maintenance.disable',
                              'maintenance.edit_message',
                            ]}
                          >
                            <AdminSettingsPage />
                          </PermissionGuard>
                        }
                      />
                      <Route
                        path="settings/roles"
                        element={
                          <PermissionGuard permission={['roles.manage', 'permissions.manage']}>
                            <AdminRolesPage />
                          </PermissionGuard>
                        }
                      />
                      <Route
                        path="users"
                        element={
                          <PermissionGuard permission="user:read">
                            <AdminUsersPage />
                          </PermissionGuard>
                        }
                      />
                      <Route
                        path="audit-logs"
                        element={
                          <PermissionGuard permission="audit:read">
                            <AdminAuditLogsPage />
                          </PermissionGuard>
                        }
                      />
                      <Route path="profile" element={<AdminProfilePage />} />
                    </Route>
                  </Routes>
                </Suspense>
              </BrowserRouter>
            </AdminAuthProvider>
          </ToastProvider>
        </QueryClientProvider>
      </Provider>
    </ErrorBoundary>
  );
}
