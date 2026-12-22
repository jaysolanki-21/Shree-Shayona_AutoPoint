import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Plus, Shield, ShieldCheck, UserCheck, UserX } from 'lucide-react';
import { BikeLoader } from '@/components/common/BikeLoader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { useToast } from '@/components/ui/Toast';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';
import { adminService, type AdminUser } from '@/services/adminService';
import { formatDateTimeIST } from '@/utils/formatters';

export function AdminUsersPage() {
  const { user: currentUser, hasPermission } = useAdminAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminUser | null>(null);
  const [resetTarget, setResetTarget] = useState<AdminUser | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<string>('staff');
  const [newPassword, setNewPassword] = useState('');

  const { data: users = [], isLoading } = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: adminService.listUsers,
  });

  const canListRoles = hasPermission(['roles.manage', 'permissions.manage']);
  const { data: rolesData } = useQuery({
    queryKey: ['admin', 'roles'],
    queryFn: adminService.listRoles,
    enabled: canListRoles,
  });

  const roleOptions =
    rolesData?.roles && rolesData.roles.length > 0
      ? rolesData.roles.map((r) => ({ value: r.name, label: r.displayName }))
      : [
          { value: 'staff', label: 'Staff' },
          { value: 'viewer', label: 'Viewer' },
          { value: 'manager', label: 'Manager' },
          { value: 'admin', label: 'Admin' },
          { value: 'super_admin', label: 'Super Admin' },
        ];

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });

  const createMut = useMutation({
    mutationFn: () =>
      adminService.createUser({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        role,
        isActive: true,
      }),
    onSuccess: () => {
      showToast('User account created', 'success');
      setCreateOpen(false);
      setName('');
      setEmail('');
      setPhone('');
      setPassword('');
      invalidate();
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const updateMut = useMutation({
    mutationFn: () =>
      adminService.updateUser(editTarget!.id, {
        name: name.trim(),
        phone: phone.trim(),
        role,
      }),
    onSuccess: () => {
      showToast('User updated', 'success');
      setEditTarget(null);
      invalidate();
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const statusMut = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      adminService.updateUserStatus(id, isActive),
    onSuccess: (updated) => {
      showToast(updated.isActive ? 'User activated' : 'User deactivated & sessions revoked', 'success');
      invalidate();
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const resetMut = useMutation({
    mutationFn: () => adminService.resetUserPassword(resetTarget!.id, newPassword),
    onSuccess: () => {
      showToast('Password reset and user sessions revoked', 'success');
      setResetTarget(null);
      setNewPassword('');
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const openEdit = (u: AdminUser) => {
    setEditTarget(u);
    setName(u.name);
    setPhone(u.phone || '');
    setRole(u.role);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-3xl font-bold uppercase text-ink">
            Staff & User Management
          </h1>
          <p className="text-sm text-muted">
            Super Admin control over staff, admin roles, and account security.
          </p>
        </div>

        <Button
          size="sm"
          variant="dark"
          onClick={() => {
            setName('');
            setEmail('');
            setPhone('');
            setPassword('');
            setRole('staff');
            setCreateOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Create User
        </Button>
      </div>

      {isLoading ? (
        <BikeLoader variant="card" label="Loading staff & admin accounts..." className="py-12" />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-canvas text-xs font-semibold uppercase tracking-wider text-muted">
                <th className="p-3.5">User</th>
                <th className="p-3.5">Role</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Last Login</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-3.5">
                    <p className="font-semibold text-ink">{u.name}</p>
                    <p className="text-xs text-muted">
                      {u.email}
                      {u.phone ? ` • ${u.phone}` : ''}
                    </p>
                  </td>
                  <td className="p-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={u.role === 'super_admin' ? 'accent' : 'neutral'}>
                        <Shield className="h-3 w-3" />
                        {u.role}
                      </Badge>
                      {u.hasCustomPermissions && (
                        <Badge variant="warning">Custom Permissions</Badge>
                      )}
                    </div>
                  </td>
                  <td className="p-3.5">
                    <Badge variant={u.isActive ? 'available' : 'sold'}>
                      {u.isActive ? 'Active' : 'Deactivated'}
                    </Badge>
                  </td>
                  <td className="tabular-nums p-3.5 text-xs text-muted">
                    {formatDateTimeIST(u.lastLoginAt)}
                  </td>
                  <td className="p-3.5">
                    <div className="flex justify-end gap-2">
                      {hasPermission('permissions.manage') &&
                        u.role !== 'super_admin' &&
                        u.id !== currentUser?.id && (
                          <Button asChild size="sm" variant="outline">
                            <Link to={`/admin/settings/roles?tab=users&userId=${u.id}`}>
                              <ShieldCheck className="h-3.5 w-3.5 text-accent" />
                              Permissions
                            </Link>
                          </Button>
                        )}
                      <Button size="sm" variant="outline" onClick={() => openEdit(u)}>
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setResetTarget(u);
                          setNewPassword('');
                        }}
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        Reset PW
                      </Button>
                      {u.id !== currentUser?.id && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            statusMut.mutate({ id: u.id, isActive: !u.isActive })
                          }
                        >
                          {u.isActive ? (
                            <>
                              <UserX className="h-3.5 w-3.5 text-accent" />
                              Deactivate
                            </>
                          ) : (
                            <>
                              <UserCheck className="h-3.5 w-3.5 text-status-available" />
                              Activate
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* Create User Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Staff / Admin Account</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMut.mutate();
            }}
            className="space-y-4"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Full Name *</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Email *</label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Phone (Optional)</label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+918000877000" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="min-h-[44px] w-full rounded-btn border border-border bg-surface px-3 text-sm"
              >
                {roleOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Initial Password * (Min 8 chars, upper, lower, number)
              </label>
              <Input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createMut.isPending}>
                Create Account
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit User Modal */}
      <Dialog open={Boolean(editTarget)} onOpenChange={(o) => !o && setEditTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit User: {editTarget?.email}</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateMut.mutate();
            }}
            className="space-y-4"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Full Name</label>
              <Input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Phone</label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="min-h-[44px] w-full rounded-btn border border-border bg-surface px-3 text-sm"
              >
                {roleOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={updateMut.isPending}>
                Save Changes
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reset Password Modal */}
      <Dialog open={Boolean(resetTarget)} onOpenChange={(o) => !o && setResetTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reset Password for {resetTarget?.name}</DialogTitle>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              resetMut.mutate();
            }}
            className="space-y-4"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                New Password (min 8 chars, upper, lower, number)
              </label>
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setResetTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={resetMut.isPending}>
                Reset Password
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
