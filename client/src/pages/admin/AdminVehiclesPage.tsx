import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Camera,
  Edit,
  Eye,
  Plus,
  RotateCcw,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Skeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/Toast';
import { ConfirmDialog } from '@/features/admin/ConfirmDialog';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';
import { SaleFormDialog } from '@/features/admin/components/SaleFormDialog';
import { adminService, type AdminVehicle } from '@/services/adminService';
import { formatDateTimeIST, formatINR, formatKm } from '@/utils/formatters';
import { getOptimizedImageUrl } from '@/utils/imagekit';

type BulkActionType =
  | 'publish'
  | 'unpublish'
  | 'mark_available'
  | 'mark_reserved'
  | 'feature'
  | 'unfeature';

export function AdminVehiclesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<AdminVehicle | null>(null);
  const [soldTarget, setSoldTarget] = useState<AdminVehicle | null>(null);
  const [bulkConfirm, setBulkConfirm] = useState<BulkActionType | null>(null);

  const { hasPermission } = useAdminAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const page = Number(searchParams.get('page')) || 1;
  const search = searchParams.get('search') || '';
  const status = searchParams.get('status') || '';
  const brand = searchParams.get('brand') || '';
  const category = searchParams.get('category') || '';
  const isPublished = searchParams.get('isPublished') || '';
  const isFeatured = searchParams.get('isFeatured') || '';
  const sort = searchParams.get('sort') || 'recent_added';
  const includeDeleted = searchParams.get('includeDeleted') || 'false';

  const canWrite = hasPermission('vehicle:write');
  const canPublish = hasPermission('vehicle:publish');
  const canDelete = hasPermission('vehicle:delete');
  const canRestore = hasPermission('vehicle:restore');

  const updateParam = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(patch)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    if (!('page' in patch)) next.delete('page');
    setSearchParams(next);
  };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: [
      'admin',
      'vehicles',
      { page, search, status, brand, category, isPublished, isFeatured, sort, includeDeleted },
    ],
    queryFn: () =>
      adminService.listVehicles({
        page,
        limit: 15,
        search: search || undefined,
        status: status || undefined,
        brand: brand || undefined,
        category: category || undefined,
        isPublished: isPublished || undefined,
        isFeatured: isFeatured || undefined,
        sort,
        includeDeleted,
      }),
  });

  const { data: brandsData } = useQuery({
    queryKey: ['admin', 'brands', 'dropdown'],
    queryFn: () => adminService.listCatalog('brands', { limit: 100 }),
  });

  const { data: catsData } = useQuery({
    queryKey: ['admin', 'categories', 'dropdown'],
    queryFn: () => adminService.listCatalog('categories', { limit: 100 }),
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'vehicles'] });
    queryClient.invalidateQueries({ queryKey: ['public', 'vehicles'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
  };

  const statusMut = useMutation({
    mutationFn: ({ id, nextStatus }: { id: string; nextStatus: 'available' | 'reserved' }) =>
      adminService.updateVehicleStatus(id, nextStatus),
    onSuccess: () => {
      showToast('Vehicle availability updated', 'success');
      invalidateAll();
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const pubMut = useMutation({
    mutationFn: ({ id, nextPub }: { id: string; nextPub: boolean }) =>
      adminService.updateVehiclePublication(id, nextPub),
    onSuccess: (v) => {
      showToast(v.isPublished ? 'Vehicle published' : 'Vehicle unpublished', 'success');
      invalidateAll();
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminService.deleteVehicle(id),
    onSuccess: () => {
      showToast('Vehicle soft-deleted and hidden from public stock', 'success');
      setDeleteTarget(null);
      invalidateAll();
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const restoreMut = useMutation({
    mutationFn: (id: string) => adminService.restoreVehicle(id),
    onSuccess: () => {
      showToast('Vehicle restored', 'success');
      invalidateAll();
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const bulkMut = useMutation({
    mutationFn: ({ ids, action }: { ids: string[]; action: BulkActionType }) =>
      adminService.bulkUpdateVehicles(ids, action),
    onSuccess: (res) => {
      const failures = res.results.filter((r) => !r.success);
      if (failures.length > 0) {
        showToast(
          `Updated ${res.updatedCount} item(s). ${failures.length} failed: ${failures[0].message}`,
          'warning'
        );
      } else {
        showToast(`Bulk updated ${res.updatedCount} vehicle(s)`, 'success');
      }
      setSelectedIds([]);
      setBulkConfirm(null);
      invalidateAll();
    },
    onError: (err: Error) => {
      showToast(err.message, 'error');
      setBulkConfirm(null);
    },
  });

  const vehicles = data?.data || [];
  const total = data?.meta && 'total' in data.meta ? data.meta.total : 0;
  const totalPages = data?.meta && 'totalPages' in data.meta ? data.meta.totalPages : 1;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleAllVisible = () => {
    if (selectedIds.length === vehicles.length && vehicles.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(vehicles.map((v) => v._id));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-3xl font-bold uppercase text-ink">
            Vehicle Inventory
          </h1>
          <p className="tabular-nums text-sm text-muted">
            {total} vehicle(s) in current view. Availability and publication stay independent.
          </p>
        </div>

        {canWrite && (
          <Button asChild size="sm" variant="dark">
            <Link to="/admin/vehicles/new">
              <Plus className="h-4 w-4" />
              Add Vehicle
            </Link>
          </Button>
        )}
      </div>

      {/* Filters & Search */}
      <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input
            value={search}
            onChange={(e) => updateParam({ search: e.target.value || undefined })}
            placeholder="Search brand, model, variant, or reg no..."
            className="pl-9"
          />
        </div>

        <select
          aria-label="Filter by brand"
          value={brand}
          onChange={(e) => updateParam({ brand: e.target.value || undefined })}
          className="min-h-[44px] rounded-btn border border-border bg-surface px-3 text-sm"
        >
          <option value="">All Brands</option>
          {(brandsData?.data || []).map((b) => (
            <option key={b._id} value={b._id}>
              {b.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by category"
          value={category}
          onChange={(e) => updateParam({ category: e.target.value || undefined })}
          className="min-h-[44px] rounded-btn border border-border bg-surface px-3 text-sm"
        >
          <option value="">All Categories</option>
          {(catsData?.data || []).map((c) => (
            <option key={c._id} value={c._id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by availability status"
          value={status}
          onChange={(e) => updateParam({ status: e.target.value || undefined })}
          className="min-h-[44px] rounded-btn border border-border bg-surface px-3 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="available">Available</option>
          <option value="reserved">Reserved</option>
          <option value="sold">Sold</option>
        </select>

        <select
          aria-label="Filter by publication"
          value={isPublished}
          onChange={(e) => updateParam({ isPublished: e.target.value || undefined })}
          className="min-h-[44px] rounded-btn border border-border bg-surface px-3 text-sm"
        >
          <option value="">All Visibility</option>
          <option value="true">Published</option>
          <option value="false">Unpublished</option>
        </select>

        <select
          aria-label="Sort inventory"
          value={sort}
          onChange={(e) => updateParam({ sort: e.target.value })}
          className="min-h-[44px] rounded-btn border border-border bg-surface px-3 text-sm"
        >
          <option value="recent_added">Recently Added</option>
          <option value="recent_updated">Recently Updated</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="year_desc">Year: Newest First</option>
          <option value="km_asc">KM: Lowest First</option>
        </select>

        <select
          aria-label="Filter featured"
          value={isFeatured}
          onChange={(e) => updateParam({ isFeatured: e.target.value || undefined })}
          className="min-h-[44px] rounded-btn border border-border bg-surface px-3 text-sm"
        >
          <option value="">All Featured</option>
          <option value="true">Featured Only</option>
          <option value="false">Non-Featured</option>
        </select>

        <select
          aria-label="Deleted filter"
          value={includeDeleted}
          onChange={(e) => updateParam({ includeDeleted: e.target.value })}
          className="min-h-[44px] rounded-btn border border-border bg-surface px-3 text-sm"
        >
          <option value="false">Active Stock</option>
          <option value="only">Soft-Deleted Only</option>
        </select>
      </Card>

      {/* Bulk Action Bar */}
      {canWrite && selectedIds.length > 0 && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-[#2563EB]/40 bg-[#2563EB]/5 p-3">
          <span className="tabular-nums text-sm font-semibold text-ink">
            {selectedIds.length} vehicle(s) selected
          </span>
          <div className="flex flex-wrap gap-2">
            {canPublish && (
              <>
                <Button size="sm" variant="dark" onClick={() => setBulkConfirm('publish')}>
                  Publish
                </Button>
                <Button size="sm" variant="outline" onClick={() => setBulkConfirm('unpublish')}>
                  Unpublish
                </Button>
              </>
            )}
            <Button size="sm" variant="outline" onClick={() => setBulkConfirm('mark_available')}>
              Mark Available
            </Button>
            <Button size="sm" variant="outline" onClick={() => setBulkConfirm('mark_reserved')}>
              Mark Reserved
            </Button>
            <Button size="sm" variant="outline" onClick={() => setBulkConfirm('feature')}>
              Feature
            </Button>
            <Button size="sm" variant="outline" onClick={() => setSelectedIds([])}>
              Clear
            </Button>
          </div>
        </Card>
      )}

      {/* Results */}
      {isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : isError ? (
        <Card className="p-8 text-center">
          <p className="text-sm text-muted">Failed to load vehicle inventory.</p>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>
            Retry
          </Button>
        </Card>
      ) : vehicles.length === 0 ? (
        <Card className="p-10 text-center">
          <p className="font-display text-2xl font-bold uppercase text-ink">No Vehicles Found</p>
          <p className="mt-1 text-sm text-muted">
            Adjust filters or add a new two-wheeler to start managing inventory.
          </p>
        </Card>
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border bg-canvas text-xs font-semibold uppercase tracking-wider text-muted">
                  {canWrite && (
                    <th className="w-10 p-3">
                      <input
                        type="checkbox"
                        aria-label="Select all visible vehicles"
                        checked={selectedIds.length === vehicles.length && vehicles.length > 0}
                        onChange={toggleAllVisible}
                        className="h-4 w-4 accent-[#2563EB]"
                      />
                    </th>
                  )}
                  <th className="p-3">Vehicle</th>
                  <th className="p-3">Selling Price</th>
                  <th className="p-3">Kilometres</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Visibility</th>
                  <th className="p-3">Updated</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {vehicles.map((v) => {
                  const thumb = v.images?.find((i) => i.isMain)?.url || v.images?.[0]?.url;
                  const title = `${v.brand?.name || ''} ${v.model}${v.variant ? ` ${v.variant}` : ''}`;
                  return (
                    <tr key={v._id} className="hover:bg-canvas/50">
                      {canWrite && (
                        <td className="p-3">
                          <input
                            type="checkbox"
                            aria-label={`Select ${title}`}
                            checked={selectedIds.includes(v._id)}
                            onChange={() => toggleSelect(v._id)}
                            className="h-4 w-4 accent-[#2563EB]"
                          />
                        </td>
                      )}
                      <td className="p-3">
                        <div className="flex items-center gap-3">
                          <div className="h-12 w-16 shrink-0 overflow-hidden rounded border border-border bg-canvas">
                            {thumb ? (
                              <img
                                src={getOptimizedImageUrl(thumb, { width: 140, height: 90 })}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center text-muted">
                                <Camera className="h-4 w-4" />
                              </div>
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-ink">{title}</span>
                              {v.isFeatured && (
                                <Star className="h-3.5 w-3.5 fill-status-warning text-status-warning" />
                              )}
                            </div>
                            <p className="text-xs text-muted">
                              {v.manufactureYear} • {v.category?.name}
                              {v.registrationNumberFull ? ` • ${v.registrationNumberFull}` : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="tabular-nums p-3 font-semibold text-ink">
                        {formatINR(v.price)}
                      </td>
                      <td className="tabular-nums p-3 text-muted">{formatKm(v.kmDriven)}</td>
                      <td className="p-3">
                        <Badge
                          variant={
                            v.status === 'available'
                              ? 'available'
                              : v.status === 'reserved'
                              ? 'reserved'
                              : 'sold'
                          }
                        >
                          {v.status}
                        </Badge>
                      </td>
                      <td className="p-3">
                        <Badge variant={v.isPublished ? 'available' : 'neutral'}>
                          {v.isPublished ? 'Published' : 'Unpublished'}
                        </Badge>
                      </td>
                      <td className="tabular-nums p-3 text-xs text-muted">
                        {formatDateTimeIST(v.updatedAt)}
                      </td>
                      <td className="p-3">
                        <div className="flex justify-end gap-1.5">
                          {v.isDeleted ? (
                            canRestore && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => restoreMut.mutate(v._id)}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Restore
                              </Button>
                            )
                          ) : (
                            <>
                              {v.isPublished && v.status !== 'sold' && (
                                <Link
                                  to={`/vehicles/${v.slug}`}
                                  target="_blank"
                                  title="Preview public listing"
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-btn border border-border text-ink hover:bg-canvas"
                                >
                                  <Eye className="h-4 w-4" />
                                </Link>
                              )}
                              {canWrite && (
                                <Link
                                  to={`/admin/vehicles/${v._id}/edit`}
                                  title="Edit vehicle"
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-btn border border-border text-ink hover:bg-canvas"
                                >
                                  <Edit className="h-4 w-4" />
                                </Link>
                              )}
                              {canPublish && v.status !== 'sold' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    pubMut.mutate({ id: v._id, nextPub: !v.isPublished })
                                  }
                                  className="inline-flex h-9 items-center rounded-btn border border-border px-2.5 text-xs font-semibold text-ink hover:bg-canvas"
                                >
                                  {v.isPublished ? 'Unpublish' : 'Publish'}
                                </button>
                              )}
                              {canWrite && v.status !== 'sold' && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      statusMut.mutate({
                                        id: v._id,
                                        nextStatus: v.status === 'reserved' ? 'available' : 'reserved',
                                      })
                                    }
                                    className="inline-flex h-9 items-center rounded-btn border border-border px-2.5 text-xs font-semibold text-ink hover:bg-canvas"
                                  >
                                    {v.status === 'reserved' ? 'Set Available' : 'Reserve'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setSoldTarget(v)}
                                    className="inline-flex h-9 items-center rounded-btn border border-border px-2.5 text-xs font-semibold text-ink hover:bg-canvas"
                                  >
                                    Mark Sold
                                  </button>
                                </>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  title="Soft delete vehicle"
                                  onClick={() => setDeleteTarget(v)}
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-btn border border-border text-muted hover:text-accent"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          {/* Mobile Card View (<768px) */}
          <div className="space-y-3 md:hidden">
            {vehicles.map((v) => {
              const title = `${v.brand?.name || ''} ${v.model}`;
              return (
                <Card key={v._id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-ink">
                        {title} ({v.manufactureYear})
                      </p>
                      <p className="tabular-nums text-sm font-bold text-ink">
                        {formatINR(v.price)} • {formatKm(v.kmDriven)}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge
                        variant={
                          v.status === 'available'
                            ? 'available'
                            : v.status === 'reserved'
                            ? 'reserved'
                            : 'sold'
                        }
                      >
                        {v.status}
                      </Badge>
                      <Badge variant={v.isPublished ? 'available' : 'neutral'}>
                        {v.isPublished ? 'Published' : 'Draft'}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {canWrite && !v.isDeleted && (
                      <Button asChild size="sm" variant="outline">
                        <Link to={`/admin/vehicles/${v._id}/edit`}>Edit</Link>
                      </Button>
                    )}
                    {canPublish && !v.isDeleted && v.status !== 'sold' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => pubMut.mutate({ id: v._id, nextPub: !v.isPublished })}
                      >
                        {v.isPublished ? 'Unpublish' : 'Publish'}
                      </Button>
                    )}
                    {canDelete && !v.isDeleted && (
                      <Button size="sm" variant="outline" onClick={() => setDeleteTarget(v)}>
                        Delete
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-sm text-muted">
              <span className="tabular-nums">
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => updateParam({ page: String(page - 1) })}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages}
                  onClick={() => updateParam({ page: String(page + 1) })}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Soft Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Soft-Delete Vehicle"
        description={
          deleteTarget
            ? `Soft-delete ${deleteTarget.brand?.name || ''} ${deleteTarget.model} (${
                deleteTarget.manufactureYear
              })? It will be unpublished and removed from active inventory while preserving historical enquiry and sale records.`
            : ''
        }
        confirmLabel="Confirm Soft Delete"
        isLoading={deleteMut.isPending}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget._id)}
      />

      {/* Bulk Action Confirmation */}
      <ConfirmDialog
        open={Boolean(bulkConfirm)}
        onOpenChange={(o) => !o && setBulkConfirm(null)}
        title="Confirm Bulk Vehicle Update"
        description={`Apply "${bulkConfirm?.replace('_', ' ')}" to ${selectedIds.length} selected vehicle(s)?`}
        confirmLabel="Apply Bulk Action"
        variant="primary"
        isLoading={bulkMut.isPending}
        onConfirm={() =>
          bulkConfirm && bulkMut.mutate({ ids: selectedIds, action: bulkConfirm })
        }
      />

      {/* Mark Sold -> Live Sale Workflow Modal */}
      <SaleFormDialog
        open={Boolean(soldTarget)}
        onOpenChange={(o) => !o && setSoldTarget(null)}
        preselectedVehicle={soldTarget}
      />
    </div>
  );
}
