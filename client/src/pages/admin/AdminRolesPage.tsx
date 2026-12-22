import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Square,
  Trash2,
  UserCog,
  Users,
} from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { Skeleton } from '@/components/ui/Skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { ConfirmDialog } from '@/features/admin/ConfirmDialog';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';
import { useToast } from '@/components/ui/Toast';
import { adminService, type AdminUser } from '@/services/adminService';
import type { PermissionCatalogGroup, RoleDefinition } from '@/types';
import { cn } from '@/utils/cn';

const SENSITIVE_PERMS = new Set([
  'roles.manage',
  'permissions.manage',
  'staff.manage',
  'user:write',
  'maintenance.enable',
  'maintenance.disable',
  'audit:read',
  'audit_logs.view',
]);

export function AdminRolesPage() {
  const { user: currentUser, hasPermission } = useAdminAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const canManageRoles = hasPermission('roles.manage');
  const canManagePerms = hasPermission('permissions.manage');

  const initialTab = searchParams.get('tab') === 'users' ? 'users' : 'roles';
  const [modeTab, setModeTab] = useState<'roles' | 'users'>(initialTab);

  // Role matrix state
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [draftDisplayName, setDraftDisplayName] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftPerms, setDraftPerms] = useState<string[]>([]);
  const [dirty, setDirty] = useState(false);
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDisplayName, setNewDisplayName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<RoleDefinition | null>(null);
  const [confirmSensitiveOpen, setConfirmSensitiveOpen] = useState(false);

  // Individual User Permission state
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [userSearch, setUserSearch] = useState<string>('');
  const [selectedUserId, setSelectedUserId] = useState<string>(searchParams.get('userId') || '');
  const [userDraftPerms, setUserDraftPerms] = useState<string[]>([]);
  const [userDirty, setUserDirty] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'roles'],
    queryFn: adminService.listRoles,
  });

  const { data: usersList = [], isLoading: usersLoading } = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: adminService.listUsers,
    enabled: canManagePerms,
  });

  const roles = useMemo(() => data?.roles || [], [data?.roles]);
  const catalog: PermissionCatalogGroup[] = useMemo(() => data?.catalog || [], [data?.catalog]);
  const allCatalogKeys = useMemo(
    () => catalog.flatMap((g) => g.permissions.map((p) => p.key)),
    [catalog]
  );

  const roleMap = useMemo(() => {
    const map = new Map<string, RoleDefinition>();
    roles.forEach((r) => map.set(r.name, r));
    return map;
  }, [roles]);

  const activeRole = useMemo(() => {
    if (!roles.length) return null;
    return roles.find((r) => r._id === selectedRoleId) || roles[0];
  }, [roles, selectedRoleId]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return usersList.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
      );
    });
  }, [usersList, roleFilter, userSearch]);

  const selectedUser: AdminUser | null = useMemo(() => {
    if (!filteredUsers.length) return null;
    return filteredUsers.find((u) => u.id === selectedUserId) || filteredUsers[0];
  }, [filteredUsers, selectedUserId]);

  const selectedUserRoleDefaults = useMemo(() => {
    if (!selectedUser) return [];
    const roleObj = roleMap.get(selectedUser.role);
    return roleObj?.permissions || [];
  }, [selectedUser, roleMap]);

  const selectRole = (role: RoleDefinition) => {
    setSelectedRoleId(role._id);
    setDraftDisplayName(role.displayName);
    setDraftDescription(role.description || '');
    setDraftPerms(role.permissions || []);
    setDirty(false);
  };

  useEffect(() => {
    if (activeRole && !selectedRoleId && roles.length > 0) {
      selectRole(activeRole);
    }
  }, [activeRole, selectedRoleId, roles.length]);

  useEffect(() => {
    if (selectedUser) {
      setSelectedUserId(selectedUser.id);
      setUserDraftPerms(selectedUser.permissions || []);
      setUserDirty(false);
    }
  }, [selectedUser?.id]);

  const switchMode = (nextMode: 'roles' | 'users') => {
    setModeTab(nextMode);
    const next = new URLSearchParams(searchParams);
    if (nextMode === 'users') next.set('tab', 'users');
    else {
      next.delete('tab');
      next.delete('userId');
    }
    setSearchParams(next, { replace: true });
  };

  const handleSelectUser = (u: AdminUser) => {
    setSelectedUserId(u.id);
    setUserDraftPerms(u.permissions || []);
    setUserDirty(false);
  };

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'roles'] });
    queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
  };

  const updateMut = useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: { displayName?: string; description?: string; permissions?: string[] };
    }) => adminService.updateRole(id, payload),
    onSuccess: (updated) => {
      showToast(`Permissions updated for "${updated.displayName}"`, 'success');
      setDirty(false);
      setConfirmSensitiveOpen(false);
      invalidateAll();
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const createMut = useMutation({
    mutationFn: adminService.createRole,
    onSuccess: (created) => {
      showToast(`Role "${created.displayName}" created`, 'success');
      setCreateOpen(false);
      setNewName('');
      setNewDisplayName('');
      setNewDescription('');
      selectRole(created);
      invalidateAll();
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const restoreMut = useMutation({
    mutationFn: adminService.restoreDefaultRole,
    onSuccess: (restored) => {
      showToast(`Default permissions restored for "${restored.displayName}"`, 'success');
      selectRole(restored);
      invalidateAll();
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const deleteMut = useMutation({
    mutationFn: adminService.deleteRole,
    onSuccess: () => {
      showToast('Custom role deleted', 'success');
      setDeleteTarget(null);
      setSelectedRoleId('');
      invalidateAll();
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const updateUserPermMut = useMutation({
    mutationFn: ({ id, permissions }: { id: string; permissions: string[] }) =>
      adminService.updateUserPermissions(id, permissions),
    onSuccess: (updated) => {
      showToast(`Individual permissions saved for ${updated.name}`, 'success');
      setUserDraftPerms(updated.permissions || []);
      setUserDirty(false);
      invalidateAll();
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const resetUserPermMut = useMutation({
    mutationFn: (id: string) => adminService.resetUserPermissions(id),
    onSuccess: (updated) => {
      showToast(`${updated.name} reset to "${updated.role}" role defaults`, 'success');
      setUserDraftPerms(updated.permissions || []);
      setUserDirty(false);
      invalidateAll();
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const togglePermission = (permKey: string) => {
    if (!canManagePerms || activeRole?.isDefaultLocked) return;
    setDirty(true);
    setDraftPerms((prev) =>
      prev.includes(permKey) ? prev.filter((p) => p !== permKey) : [...prev, permKey]
    );
  };

  const toggleModuleAll = (group: PermissionCatalogGroup, selectAll: boolean) => {
    if (!canManagePerms || activeRole?.isDefaultLocked) return;
    const keys = group.permissions.map((p) => p.key);
    setDirty(true);
    setDraftPerms((prev) => {
      if (selectAll) {
        return Array.from(new Set([...prev, ...keys]));
      }
      return prev.filter((p) => !keys.includes(p));
    });
  };

  const isSelectedUserLocked =
    !selectedUser ||
    selectedUser.role === 'super_admin' ||
    selectedUser.id === currentUser?.id ||
    !canManagePerms;

  const toggleUserPermission = (permKey: string) => {
    if (isSelectedUserLocked) return;
    setUserDirty(true);
    setUserDraftPerms((prev) =>
      prev.includes(permKey) ? prev.filter((p) => p !== permKey) : [...prev, permKey]
    );
  };

  const toggleUserModuleAll = (group: PermissionCatalogGroup, selectAll: boolean) => {
    if (isSelectedUserLocked) return;
    const keys = group.permissions.map((p) => p.key);
    setUserDirty(true);
    setUserDraftPerms((prev) => {
      if (selectAll) {
        return Array.from(new Set([...prev, ...keys]));
      }
      return prev.filter((p) => !keys.includes(p));
    });
  };

  const handleSaveRole = () => {
    if (!activeRole) return;
    const original = new Set(activeRole.permissions || []);
    const nextSet = new Set(draftPerms);
    const removedSensitive = Array.from(original).some(
      (p) => !nextSet.has(p) && SENSITIVE_PERMS.has(p)
    );
    if (removedSensitive && !confirmSensitiveOpen) {
      setConfirmSensitiveOpen(true);
      return;
    }

    updateMut.mutate({
      id: activeRole._id,
      payload: {
        ...(canManageRoles
          ? { displayName: draftDisplayName.trim(), description: draftDescription.trim() }
          : {}),
        ...(canManagePerms ? { permissions: draftPerms } : {}),
      },
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-96 w-full rounded-card" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-3xl font-bold uppercase text-ink">
            Roles &amp; Permissions Matrix
          </h1>
          <p className="text-sm text-muted">
            Manage default role templates and customize permissions for individual team accounts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-btn border border-border bg-surface p-1">
            <button
              type="button"
              onClick={() => switchMode('roles')}
              className={cn(
                'inline-flex min-h-[38px] items-center gap-1.5 rounded px-3 text-xs font-semibold transition-colors',
                modeTab === 'roles'
                  ? 'bg-charcoal text-white'
                  : 'text-muted hover:text-ink'
              )}
            >
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Role Permissions
            </button>
            {canManagePerms && (
              <button
                type="button"
                onClick={() => switchMode('users')}
                className={cn(
                  'inline-flex min-h-[38px] items-center gap-1.5 rounded px-3 text-xs font-semibold transition-colors',
                  modeTab === 'users'
                    ? 'bg-charcoal text-white'
                    : 'text-muted hover:text-ink'
                )}
              >
                <UserCog className="h-4 w-4" aria-hidden="true" />
                Individual User Permissions
              </button>
            )}
          </div>

          {modeTab === 'roles' && canManageRoles && (
            <Button type="button" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create Custom Role
            </Button>
          )}
        </div>
      </div>

      {modeTab === 'roles' ? (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Role Selector Column */}
          <Card className="h-fit space-y-2 p-4 lg:col-span-4">
            <p className="px-1 text-xs font-bold uppercase tracking-wider text-muted">
              Showroom Roles ({roles.length})
            </p>
            <div className="space-y-2">
              {roles.map((role) => {
                const isSelected = activeRole?._id === role._id;
                return (
                  <button
                    key={role._id}
                    type="button"
                    onClick={() => selectRole(role)}
                    className={cn(
                      'flex w-full items-start justify-between gap-2 rounded-btn border p-3 text-left transition-colors',
                      isSelected
                        ? 'border-charcoal bg-charcoal text-white'
                        : 'border-border bg-surface text-ink hover:bg-canvas'
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate font-semibold">{role.displayName}</span>
                        {role.isDefaultLocked && (
                          <Lock
                            className={cn(
                              'h-3.5 w-3.5 shrink-0',
                              isSelected ? 'text-amber-300' : 'text-muted'
                            )}
                            aria-hidden="true"
                          />
                        )}
                      </div>
                      <p
                        className={cn(
                          'mt-0.5 text-[11px]',
                          isSelected ? 'text-white/75' : 'text-muted'
                        )}
                      >
                        slug: {role.name} • {role.isSystem ? 'System Role' : 'Custom Role'}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                        isSelected ? 'bg-white/15 text-white' : 'bg-canvas text-ink'
                      )}
                    >
                      <Users className="h-3 w-3" aria-hidden="true" />
                      {role.assignedUsersCount ?? 0}
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Right Role Permission Matrix Column */}
          {activeRole && (
            <Card className="space-y-5 p-6 lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <ShieldCheck className="h-5 w-5 text-accent" aria-hidden="true" />
                    <h2 className="font-display text-2xl font-bold uppercase text-ink">
                      {activeRole.displayName}
                    </h2>
                    <Badge variant={activeRole.isDefaultLocked ? 'reserved' : 'neutral'}>
                      {activeRole.isDefaultLocked
                        ? 'Full Access (Locked)'
                        : `${draftPerms.length} Permissions Selected`}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted">
                    {activeRole.description || 'No description provided.'}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {activeRole.isSystem && !activeRole.isDefaultLocked && canManagePerms && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={restoreMut.isPending}
                      onClick={() => restoreMut.mutate(activeRole._id)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Restore Defaults
                    </Button>
                  )}
                  {!activeRole.isSystem && canManageRoles && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="border-accent text-accent hover:bg-accent/10"
                      disabled={(activeRole.assignedUsersCount ?? 0) > 0}
                      title={
                        (activeRole.assignedUsersCount ?? 0) > 0
                          ? 'Reassign users before deleting this custom role'
                          : 'Delete custom role'
                      }
                      onClick={() => setDeleteTarget(activeRole)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete Role
                    </Button>
                  )}
                  {!activeRole.isDefaultLocked && (canManagePerms || canManageRoles) && (
                    <Button
                      type="button"
                      size="sm"
                      disabled={!dirty || updateMut.isPending}
                      onClick={handleSaveRole}
                    >
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                      {updateMut.isPending ? 'Saving...' : 'Save Permissions'}
                    </Button>
                  )}
                </div>
              </div>

              {activeRole.isDefaultLocked ? (
                <div className="rounded-btn border border-border bg-canvas p-4 text-sm text-ink">
                  <p className="font-semibold">Super Admin Protection Enabled</p>
                  <p className="mt-1 text-xs text-muted">
                    Super Admin holds unrestricted platform wildcard access (`*`) and cannot be restricted, downgraded, or deleted.
                  </p>
                </div>
              ) : (
                <>
                  {canManageRoles && (
                    <div className="grid gap-3 rounded-btn border border-border bg-canvas/50 p-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-ink">
                          Display Name
                        </label>
                        <Input
                          value={draftDisplayName}
                          onChange={(e) => {
                            setDraftDisplayName(e.target.value);
                            setDirty(true);
                          }}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold text-ink">
                          Description
                        </label>
                        <Input
                          value={draftDescription}
                          onChange={(e) => {
                            setDraftDescription(e.target.value);
                            setDirty(true);
                          }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-3">
                    {catalog.map((group) => {
                      const isOpen = expandedModules[group.module] ?? true;
                      const groupKeys = group.permissions.map((p) => p.key);
                      const selectedInGroup = groupKeys.filter((k) => draftPerms.includes(k)).length;
                      const allSelected = selectedInGroup === groupKeys.length;

                      return (
                        <div
                          key={group.module}
                          className="overflow-hidden rounded-btn border border-border"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 bg-canvas px-4 py-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedModules((prev) => ({
                                  ...prev,
                                  [group.module]: !isOpen,
                                }))
                              }
                              className="inline-flex items-center gap-2 text-left text-sm font-bold text-ink"
                            >
                              {isOpen ? (
                                <ChevronDown className="h-4 w-4 text-muted" aria-hidden="true" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-muted" aria-hidden="true" />
                              )}
                              <span>{group.module}</span>
                              <span className="tabular-nums rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">
                                {selectedInGroup}/{groupKeys.length}
                              </span>
                            </button>

                            {canManagePerms && (
                              <button
                                type="button"
                                onClick={() => toggleModuleAll(group, !allSelected)}
                                className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold text-ink hover:bg-surface"
                              >
                                {allSelected ? (
                                  <>
                                    <Square className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                                    Deselect All
                                  </>
                                ) : (
                                  <>
                                    <CheckSquare
                                      className="h-3.5 w-3.5 text-accent"
                                      aria-hidden="true"
                                    />
                                    Select All
                                  </>
                                )}
                              </button>
                            )}
                          </div>

                          {isOpen && (
                            <div className="grid gap-2.5 p-4 sm:grid-cols-2">
                              {group.permissions.map((perm) => {
                                const checked = draftPerms.includes(perm.key);
                                return (
                                  <label
                                    key={perm.key}
                                    className={cn(
                                      'flex cursor-pointer items-start gap-3 rounded-btn border p-3 transition-colors',
                                      checked
                                        ? 'border-charcoal/40 bg-canvas/60'
                                        : 'border-border bg-surface hover:bg-canvas/40',
                                      !canManagePerms && 'cursor-not-allowed opacity-70'
                                    )}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      disabled={!canManagePerms}
                                      onChange={() => togglePermission(perm.key)}
                                      className="mt-0.5 h-4 w-4 accent-[#E5391F]"
                                    />
                                    <div className="min-w-0">
                                      <p className="text-xs font-semibold text-ink">{perm.label}</p>
                                      <p className="mt-0.5 text-[11px] leading-snug text-muted">
                                        {perm.description}
                                      </p>
                                      <p className="mt-1 font-mono text-[10px] text-muted/80">
                                        {perm.dotKey}
                                      </p>
                                    </div>
                                  </label>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </Card>
          )}
        </div>
      ) : (
        /* Individual User Permission Assignment View */
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Step 1 & Step 2: Filter by Role & Select User */}
          <Card className="h-fit space-y-4 p-4 lg:col-span-4">
            <div className="space-y-3">
              <div>
                <label
                  htmlFor="user-perm-role-filter"
                  className="mb-1 block text-xs font-bold uppercase tracking-wider text-muted"
                >
                  1. Select Role
                </label>
                <select
                  id="user-perm-role-filter"
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                  className="min-h-[40px] w-full rounded-btn border border-border bg-surface px-3 text-sm text-ink"
                >
                  <option value="all">All Roles ({usersList.length})</option>
                  {roles.map((r) => (
                    <option key={r.name} value={r.name}>
                      {r.displayName} ({usersList.filter((u) => u.role === r.name).length})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="user-perm-search"
                  className="mb-1 block text-xs font-bold uppercase tracking-wider text-muted"
                >
                  2. Select User
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                    aria-hidden="true"
                  />
                  <Input
                    id="user-perm-search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Filter by name or email..."
                    className="pl-9"
                  />
                </div>
              </div>
            </div>

            {usersLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-14 w-full" />
                <Skeleton className="h-14 w-full" />
              </div>
            ) : filteredUsers.length === 0 ? (
              <p className="rounded-btn border border-border bg-canvas p-4 text-center text-xs text-muted">
                No matching user accounts found.
              </p>
            ) : (
              <div className="max-h-[480px] space-y-2 overflow-y-auto pr-1">
                {filteredUsers.map((u) => {
                  const isSelected = selectedUser?.id === u.id;
                  const roleDisplay = roleMap.get(u.role)?.displayName || u.role;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => handleSelectUser(u)}
                      className={cn(
                        'flex w-full items-start justify-between gap-2 rounded-btn border p-3 text-left transition-colors',
                        isSelected
                          ? 'border-charcoal bg-charcoal text-white'
                          : 'border-border bg-surface text-ink hover:bg-canvas'
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate font-semibold">{u.name}</span>
                          {u.role === 'super_admin' && (
                            <Lock
                              className={cn(
                                'h-3.5 w-3.5 shrink-0',
                                isSelected ? 'text-amber-300' : 'text-muted'
                              )}
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <p
                          className={cn(
                            'mt-0.5 truncate text-[11px]',
                            isSelected ? 'text-white/75' : 'text-muted'
                          )}
                        >
                          {u.email}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          <span
                            className={cn(
                              'rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase',
                              isSelected ? 'bg-white/15 text-white' : 'bg-canvas text-ink'
                            )}
                          >
                            {roleDisplay}
                          </span>
                          {u.hasCustomPermissions && (
                            <span
                              className={cn(
                                'rounded px-1.5 py-0.5 text-[10px] font-semibold',
                                isSelected
                                  ? 'bg-accent text-white'
                                  : 'bg-accent/10 text-accent'
                              )}
                            >
                              Custom
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Step 3, 4 & 5: User Permission Editor */}
          <Card className="space-y-5 p-6 lg:col-span-8">
            {!selectedUser ? (
              <p className="py-12 text-center text-sm text-muted">
                Select a team member from the left to inspect or customize their individual permissions.
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <UserCog className="h-5 w-5 text-accent" aria-hidden="true" />
                      <h2 className="font-display text-2xl font-bold uppercase text-ink">
                        {selectedUser.name}
                      </h2>
                      <Badge variant="neutral">
                        Role: {roleMap.get(selectedUser.role)?.displayName || selectedUser.role}
                      </Badge>
                      <Badge variant={selectedUser.hasCustomPermissions ? 'warning' : 'available'}>
                        {selectedUser.hasCustomPermissions
                          ? 'Custom Override Active'
                          : 'Using Role Defaults'}
                      </Badge>
                    </div>
                    <p className="text-xs text-muted">
                      {selectedUser.email} •{' '}
                      {selectedUser.role === 'super_admin'
                        ? 'Full Unrestricted Platform Access'
                        : `${userDraftPerms.length} individual permission(s) enabled`}
                    </p>
                  </div>

                  {selectedUser.role !== 'super_admin' && selectedUser.id !== currentUser?.id && (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isSelectedUserLocked}
                        onClick={() => {
                          setUserDraftPerms(allCatalogKeys);
                          setUserDirty(true);
                        }}
                      >
                        Select All
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isSelectedUserLocked}
                        onClick={() => {
                          setUserDraftPerms([]);
                          setUserDirty(true);
                        }}
                      >
                        Deselect All
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={
                          isSelectedUserLocked ||
                          (!selectedUser.hasCustomPermissions && !userDirty) ||
                          resetUserPermMut.isPending
                        }
                        onClick={() => resetUserPermMut.mutate(selectedUser.id)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Reset to Role Defaults
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={isSelectedUserLocked || !userDirty || updateUserPermMut.isPending}
                        onClick={() =>
                          updateUserPermMut.mutate({
                            id: selectedUser.id,
                            permissions: userDraftPerms,
                          })
                        }
                      >
                        <Save className="h-3.5 w-3.5" aria-hidden="true" />
                        {updateUserPermMut.isPending ? 'Saving...' : 'Save Changes'}
                      </Button>
                    </div>
                  )}
                </div>

                {selectedUser.role === 'super_admin' ? (
                  <div className="rounded-btn border border-border bg-canvas p-4 text-sm text-ink">
                    <p className="font-semibold">Super Admin Protection Enabled</p>
                    <p className="mt-1 text-xs text-muted">
                      Super Admin accounts always retain full unrestricted access (`*`) and cannot be limited by individual permission overrides.
                    </p>
                  </div>
                ) : selectedUser.id === currentUser?.id ? (
                  <div className="rounded-btn border border-status-warning/40 bg-status-warning/10 p-4 text-sm text-ink">
                    <p className="font-semibold">Self-Modification Protected</p>
                    <p className="mt-1 text-xs text-muted">
                      For security, you cannot modify your own permissions. Select another Admin, Manager, or Staff account to customize its access.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {catalog.map((group) => {
                      const isOpen = expandedModules[group.module] ?? true;
                      const groupKeys = group.permissions.map((p) => p.key);
                      const selectedInGroup = groupKeys.filter((k) =>
                        userDraftPerms.includes(k)
                      ).length;
                      const allSelected = selectedInGroup === groupKeys.length;

                      return (
                        <div
                          key={group.module}
                          className="overflow-hidden rounded-btn border border-border"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 bg-canvas px-4 py-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedModules((prev) => ({
                                  ...prev,
                                  [group.module]: !isOpen,
                                }))
                              }
                              className="inline-flex items-center gap-2 text-left text-sm font-bold text-ink"
                            >
                              {isOpen ? (
                                <ChevronDown className="h-4 w-4 text-muted" aria-hidden="true" />
                              ) : (
                                <ChevronRight className="h-4 w-4 text-muted" aria-hidden="true" />
                              )}
                              <span>{group.module}</span>
                              <span className="tabular-nums rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-muted">
                                {selectedInGroup}/{groupKeys.length}
                              </span>
                            </button>

                            <button
                              type="button"
                              disabled={isSelectedUserLocked}
                              onClick={() => toggleUserModuleAll(group, !allSelected)}
                              className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-semibold text-ink hover:bg-surface"
                            >
                              {allSelected ? (
                                <>
                                  <Square className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
                                  Deselect All
                                </>
                              ) : (
                                <>
                                  <CheckSquare
                                    className="h-3.5 w-3.5 text-accent"
                                    aria-hidden="true"
                                  />
                                  Select All
                                </>
                              )}
                            </button>
                          </div>

                          {isOpen && (
                            <div className="grid gap-2.5 p-4 sm:grid-cols-2">
                              {group.permissions.map((perm) => {
                                const checked = userDraftPerms.includes(perm.key);
                                const roleHasDefault = selectedUserRoleDefaults.includes(perm.key);
                                const differsFromRole = checked !== roleHasDefault;

                                return (
                                  <label
                                    key={perm.key}
                                    className={cn(
                                      'flex cursor-pointer items-start gap-3 rounded-btn border p-3 transition-colors',
                                      differsFromRole
                                        ? 'border-accent/50 bg-accent/5'
                                        : checked
                                        ? 'border-charcoal/40 bg-canvas/60'
                                        : 'border-border bg-surface hover:bg-canvas/40'
                                    )}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      disabled={isSelectedUserLocked}
                                      onChange={() => toggleUserPermission(perm.key)}
                                      className="mt-0.5 h-4 w-4 accent-[#E5391F]"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <div className="flex flex-wrap items-center justify-between gap-1">
                                        <p className="text-xs font-semibold text-ink">
                                          {perm.label}
                                        </p>
                                        {differsFromRole && (
                                          <span className="rounded bg-accent/15 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
                                            Override
                                          </span>
                                        )}
                                      </div>
                                      <p className="mt-0.5 text-[11px] leading-snug text-muted">
                                        {perm.description}
                                      </p>
                                      <p className="mt-1 font-mono text-[10px] text-muted/80">
                                        {perm.dotKey}
                                      </p>
                                    </div>
                                  </label>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </Card>
        </div>
      )}

      {/* Create Custom Role Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Custom Showroom Role</DialogTitle>
            <DialogDescription>
              Custom roles can be assigned granular permissions and linked to team accounts in Users.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMut.mutate({
                name: newName.trim() || undefined,
                displayName: newDisplayName.trim(),
                description: newDescription.trim(),
                permissions: ['dashboard:read'],
              });
            }}
            className="space-y-4 pt-2"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Role Display Name *
              </label>
              <Input
                required
                value={newDisplayName}
                onChange={(e) => setNewDisplayName(e.target.value)}
                placeholder="e.g. Sales Executive"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Role Slug (optional)
              </label>
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="sales_executive (auto-generated if blank)"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Description</label>
              <Textarea
                rows={2}
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Describe what staff with this role handle..."
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={!newDisplayName.trim() || createMut.isPending}>
                {createMut.isPending ? 'Creating...' : 'Create Role'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Sensitive Permission Removal Confirmation */}
      <Dialog open={confirmSensitiveOpen} onOpenChange={setConfirmSensitiveOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-status-warning" aria-hidden="true" />
              Confirm Sensitive Permission Removal
            </DialogTitle>
            <DialogDescription>
              You are removing administrative or security permissions from &ldquo;
              {activeRole?.displayName}&rdquo;. Assigned users will immediately lose access to those
              features.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setConfirmSensitiveOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() =>
                activeRole &&
                updateMut.mutate({
                  id: activeRole._id,
                  payload: {
                    ...(canManageRoles
                      ? {
                          displayName: draftDisplayName.trim(),
                          description: draftDescription.trim(),
                        }
                      : {}),
                    ...(canManagePerms ? { permissions: draftPerms } : {}),
                  },
                })
              }
            >
              Confirm &amp; Save
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Custom Role Confirmation */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Delete Custom Role"
        description={
          deleteTarget
            ? `Delete custom role "${deleteTarget.displayName}"? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete Role"
        isLoading={deleteMut.isPending}
        onConfirm={() => deleteTarget && deleteMut.mutate(deleteTarget._id)}
      />
    </div>
  );
}
