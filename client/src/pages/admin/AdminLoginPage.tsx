import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Eye, EyeOff, Shield } from 'lucide-react';
import { BikeWheelSpinner } from '@/components/common/BikeLoader';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useAdminAuth } from '@/features/admin/AdminAuthContext';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginValues = z.infer<typeof loginSchema>;

export function AdminLoginPage() {
  const { user, isLoading, login } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const rawFrom = (location.state as { from?: string } | null)?.from;
  const redirectTarget =
    rawFrom && rawFrom.startsWith('/admin/') && !rawFrom.startsWith('/admin/login')
      ? rawFrom
      : '/admin/dashboard';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  if (!isLoading && user) {
    return <Navigate to={redirectTarget} replace />;
  }

  const onSubmit = async (values: LoginValues) => {
    setServerError(null);
    try {
      await login(values.email, values.password);
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Login failed.');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-charcoal px-4 py-12 text-white">
      <div className="w-full max-w-md rounded-card border border-white/10 bg-ink p-6 shadow-card-hover sm:p-8">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-btn bg-accent text-white">
            <Shield className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mt-4 font-display text-xs font-semibold uppercase tracking-[0.18em] text-accent">
            Shree Shayona Auto Point
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold uppercase tracking-tight text-white">
            Dealership Admin Portal
          </h1>
          <p className="mt-1.5 text-xs text-white/70">
            Authorized staff and administrator sign-in only.
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-7 space-y-4" noValidate>
          <div>
            <label htmlFor="admin-email" className="mb-1.5 block text-sm font-medium text-white/90">
              Email Address
            </label>
            <Input
              id="admin-email"
              type="email"
              autoComplete="email"
              placeholder="name@shreeshayonaauto.in"
              className="border-white/15 bg-charcoal text-white placeholder:text-white/40"
              {...register('email')}
            />
            {errors.email && (
              <p className="mt-1 text-xs text-accent">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="mb-1.5 block text-sm font-medium text-white/90"
            >
              Password
            </label>
            <div className="relative">
              <Input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="border-white/15 bg-charcoal pr-11 text-white"
                {...register('password')}
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded text-white/60 hover:text-white"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="mt-1 text-xs text-accent">{errors.password.message}</p>
            )}
          </div>

          {serverError && (
            <div
              role="alert"
              className="rounded-btn border border-accent/40 bg-accent/15 px-3 py-2.5 text-xs text-white"
            >
              {serverError}
            </div>
          )}

          <Button type="submit" disabled={isSubmitting} className="w-full" size="lg">
            {isSubmitting && <BikeWheelSpinner size="sm" />}
            Sign In to Dashboard
          </Button>
        </form>
      </div>
    </div>
  );
}
