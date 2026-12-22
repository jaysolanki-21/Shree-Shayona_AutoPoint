import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit, Plus, Search, Tags, Trash2 } from 'lucide-react';
import { BikeLoader } from '@/components/common/BikeLoader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/Toast';
import { ConfirmDialog } from '@/features/admin/ConfirmDialog';
import { SingleImageUpload } from '@/features/admin/SingleImageUpload';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';
import { adminService, type AdminCatalogItem } from '@/services/adminService';
import type { ImageAsset } from '@/types';

interface AdminCatalogPageProps {
  type: 'brands' | 'categories';
}

export function AdminCatalogPage({ type }: AdminCatalogPageProps) {
  const isBrand = type === 'brands';
  const singular = isBrand ? 'Brand' : 'Category';

  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminCatalogItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminCatalogItem | null>(null);

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [order, setOrder] = useState('0');
  const [isPopular, setIsPopular] = useState(false);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [logo, setLogo] = useState<ImageAsset>({ url: '', fileId: '' });

  const { hasPermission } = useAdminAuth();
  const canWrite = hasPermission('catalog:write');
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['admin', type, { search, activeFilter }],
    queryFn: () =>
      adminService.listCatalog(type, {
        search: search || undefined,
        isActive: activeFilter || undefined,
        limit: 100,
      }),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', type] });
    queryClient.invalidateQueries({ queryKey: ['public', type] });
  };

  const openCreate = () => {
    setEditing(null);
    setName('');
    setSlug('');
    setDescription('');
    setOrder('0');
    setIsPopular(false);
    setIsFeatured(false);
    setIsActive(true);
    setLogo({ url: '', fileId: '' });
    setModalOpen(true);
  };

  const openEdit = (item: AdminCatalogItem) => {
    setEditing(item);
    setName(item.name);
    setSlug(item.slug);
    setDescription(item.description || '');
    setOrder(String(item.order ?? 0));
    setIsPopular(Boolean(item.isPopular));
    setIsFeatured(Boolean(item.isFeatured));
    setIsActive(item.isActive !== false);
    setLogo(item.logo || { url: '', fileId: '' });
    setModalOpen(true);
  };

  const saveMut = useMutation({
    mutationFn: () => {
      const payload = {
        name: name.trim(),
        ...(slug.trim() ? { slug: slug.trim() } : {}),
        description: description.trim(),
        order: Number(order) || 0,
        isPopular,
        isFeatured,
        isActive,
        logo,
      };
      return editing
        ? adminService.updateCatalogItem(type, editing._id, payload)
        : adminService.createCatalogItem(type, payload);
    },
    onSuccess: () => {
      showToast(`${singular} saved`, 'success');
      setModalOpen(false);
      invalidate();
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => adminService.deleteCatalogItem(type, id),
    onSuccess: () => {
      showToast(`${singular} deleted`, 'success');
      setDeleteTarget(null);
      invalidate();
    },
    onError: (err: Error) => {
      showToast(err.message, 'error');
      setDeleteTarget(null);
    },
  });

  const items = data?.data || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-3xl font-bold uppercase text-ink">
            {isBrand ? 'Vehicle Brands' : 'Vehicle Categories'}
          </h1>
          <p className="text-sm text-muted">
            Manage {type} used across public filters and vehicle creation dropdowns.
          </p>
        </div>

        {canWrite && (
          <Button size="sm" variant="dark" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add {singular}
          </Button>
        )}
      </div>

      <Card className="flex flex-col gap-3 p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${type}...`}
            className="pl-9"
          />
        </div>
        <select
          aria-label="Filter active status"
          value={activeFilter}
          onChange={(e) => setActiveFilter(e.target.value)}
          className="min-h-[44px] rounded-btn border border-border bg-surface px-3 text-sm"
        >
          <option value="">All Statuses</option>
          <option value="true">Active Only</option>
          <option value="false">Inactive Only</option>
        </select>
      </Card>

      {isLoading ? (
        <BikeLoader variant="card" label={`Loading ${type}...`} className="py-12" />
      ) : items.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted">No {type} found.</Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <Card key={item._id} className="flex flex-col justify-between gap-4 p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-btn border border-border bg-canvas">
                  {item.logo?.url ? (
                    <img src={item.logo.url} alt="" className="h-full w-full object-contain p-1" />
                  ) : (
                    <Tags className="h-5 w-5 text-muted" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="font-display text-xl font-bold uppercase text-ink">
                      {item.name}
                    </h2>
                    <Badge variant={item.isActive ? 'available' : 'neutral'}>
                      {item.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted">
                    /{item.slug} • Order {item.order} • {item.vehicleCount || 0} vehicle(s)
                  </p>
                  {item.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-muted">{item.description}</p>
                  )}
                </div>
              </div>

              {canWrite && (
                <div className="flex items-center justify-between border-t border-border pt-3">
                  <div className="flex gap-1.5">
                    {item.isPopular && <Badge variant="neutral">Popular</Badge>}
                    {item.isFeatured && <Badge variant="accent">Featured</Badge>}
                  </div>
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => openEdit(item)}>
                      <Edit className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setDeleteTarget(item)}>
                      <Trash2 className="h-3.5 w-3.5 text-accent" />
                    </Button>
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Create / Edit Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? `Edit ${singular}` : `Add ${singular}`}</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMut.mutate();
            }}
            className="space-y-4"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Name *</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">
                  Slug (optional)
                </label>
                <Input value={slug} onChange={(e) => setSlug(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink">Display Order</label>
                <Input type="number" value={order} onChange={(e) => setOrder(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Description</label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="min-h-[72px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                {isBrand ? 'Brand Logo' : 'Category Image'}
              </label>
              <SingleImageUpload
                value={logo}
                onChange={setLogo}
                folder={`/shree-shayona-auto-point/${type}`}
              />
            </div>
            <div className="flex flex-wrap gap-4 pt-1 text-sm">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={isPopular}
                  onChange={(e) => setIsPopular(e.target.checked)}
                  className="h-4 w-4 accent-[#2563EB]"
                />
                <span>Popular</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                  className="h-4 w-4 accent-[#2563EB]"
                />
                <span>Featured</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 accent-[#2563EB]"
                />
                <span>Active</span>
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saveMut.isPending}>
                {saveMut.isPending ? 'Saving...' : `Save ${singular}`}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title={`Delete ${singular}`}
        description={
          deleteTarget
            ? `Delete "${deleteTarget.name}"? ${
                deleteTarget.vehicleCount
                  ? `Warning: ${deleteTarget.vehicleCount} vehicle(s) currently reference this ${singular.toLowerCase()}, so deletion will be blocked unless reassigned.`
                  : 'This soft-deletes the item.'
              }`
            : ''
        }
        confirmLabel="Delete"
        isLoading={deleteMut.isPending}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget._id)}
      />
    </div>
  );
}
