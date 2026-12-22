import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Save } from 'lucide-react';
import { BikeWheelSpinner } from '@/components/common/BikeLoader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';
import { adminService } from '@/services/adminService';

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters')
      .regex(/[A-Z]/, 'Include an uppercase letter')
      .regex(/[a-z]/, 'Include a lowercase letter')
      .regex(/[0-9]/, 'Include a number'),
    confirmPassword: z.string().min(1, 'Confirm your new password'),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

type PasswordForm = z.infer<typeof passwordSchema>;

export function AdminProfilePage() {
  const { user, logout } = useAdminAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const profileForm = useForm({
    defaultValues: {
      name: user?.name || '',
      phone: user?.phone || '',
    },
  });

  const passwordForm = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
  });

  const profileMut = useMutation({
    mutationFn: (vals: { name: string; phone: string }) => adminService.updateProfile(vals),
    onSuccess: () => showToast('Profile updated', 'success'),
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  const pwdMut = useMutation({
    mutationFn: (vals: PasswordForm) =>
      adminService.changePassword({
        currentPassword: vals.currentPassword,
        newPassword: vals.newPassword,
      }),
    onSuccess: async () => {
      showToast('Password changed. Please sign in again.', 'success');
      await logout();
      navigate('/admin/login');
    },
    onError: (err: Error) => showToast(err.message, 'error'),
  });

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold uppercase text-ink">My Profile</h1>
        <p className="text-sm text-muted">
          Manage your account details and password. Role: <strong>{user?.role}</strong>
        </p>
      </div>

      <Card className="p-6">
        <h2 className="font-display text-xl font-bold uppercase text-ink">Account Details</h2>
        <form
          onSubmit={profileForm.handleSubmit((vals) => profileMut.mutate(vals))}
          className="mt-4 space-y-4"
        >
          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Email</label>
            <Input value={user?.email || ''} disabled />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Full Name</label>
            <Input {...profileForm.register('name', { required: true })} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Mobile Number</label>
            <Input {...profileForm.register('phone')} placeholder="+918000877000" />
          </div>
          <Button type="submit" disabled={profileMut.isPending} variant="dark">
            {profileMut.isPending ? (
              <BikeWheelSpinner size="sm" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Update Profile
          </Button>
        </form>
      </Card>

      <Card id="password" className="p-6">
        <h2 className="font-display text-xl font-bold uppercase text-ink">Change Password</h2>
        <form
          onSubmit={passwordForm.handleSubmit((vals) => pwdMut.mutate(vals))}
          className="mt-4 space-y-4"
        >
          <div>
            <label className="mb-1 block text-sm font-medium text-ink">Current Password</label>
            <Input type="password" {...passwordForm.register('currentPassword')} />
            {passwordForm.formState.errors.currentPassword && (
              <p className="mt-1 text-xs text-accent">
                {passwordForm.formState.errors.currentPassword.message}
              </p>
            )}
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-ink">New Password</label>
            <Input type="password" {...passwordForm.register('newPassword')} />
            {passwordForm.formState.errors.newPassword && (
              <p className="mt-1 text-xs text-accent">
                {passwordForm.formState.errors.newPassword.message}
              </p>
            )}
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-ink">
              Confirm New Password
            </label>
            <Input type="password" {...passwordForm.register('confirmPassword')} />
            {passwordForm.formState.errors.confirmPassword && (
              <p className="mt-1 text-xs text-accent">
                {passwordForm.formState.errors.confirmPassword.message}
              </p>
            )}
          </div>
          <Button type="submit" disabled={pwdMut.isPending}>
            {pwdMut.isPending && <BikeWheelSpinner size="sm" />}
            Change Password
          </Button>
        </form>
      </Card>
    </div>
  );
}
