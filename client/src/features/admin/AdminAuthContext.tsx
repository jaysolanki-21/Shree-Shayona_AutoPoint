import * as React from 'react';
import { io, type Socket } from 'socket.io-client';
import { useQueryClient } from '@tanstack/react-query';
import { adminService, type AdminUser } from '@/services/adminService';
import { getAccessToken } from '@/services/adminClient';
import { SOCKET_URL } from '@/config/env';
import { useToast } from '@/components/ui/Toast';

type SocketStatus = 'connected' | 'reconnecting' | 'disconnected';

interface AdminAuthContextValue {
  user: AdminUser | null;
  isLoading: boolean;
  socketStatus: SocketStatus;
  soundEnabled: boolean;
  toggleSound: () => Promise<void>;
  login: (email: string, password: string) => Promise<AdminUser>;
  logout: () => Promise<void>;
  hasPermission: (perm: string | string[]) => boolean;
}

const AdminAuthContext = React.createContext<AdminAuthContextValue | null>(null);

const SOUND_STORAGE_KEY = 'ssap_notif_sound_enabled';

const playSubtleBellChime = () => {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.11);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  } catch {
    // Browser autoplay policy blocked audio before user gesture
  }
};

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<AdminUser | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [socketStatus, setSocketStatus] = React.useState<SocketStatus>('disconnected');
  const [soundEnabled, setSoundEnabled] = React.useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(SOUND_STORAGE_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });

  const soundRef = React.useRef(soundEnabled);
  soundRef.current = soundEnabled;

  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const socketRef = React.useRef<Socket | null>(null);

  React.useEffect(() => {
    let active = true;
    adminService
      .refresh()
      .then((restoredUser) => {
        if (active) {
          setUser(restoredUser);
          if (typeof restoredUser?.notificationPreferences?.soundEnabled === 'boolean') {
            setSoundEnabled(restoredUser.notificationPreferences.soundEnabled);
          }
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Connect authenticated Socket.IO client for real-time CRM, Sales, and Notifications
  React.useEffect(() => {
    const token = getAccessToken();
    if (!user || !token) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      setSocketStatus('disconnected');
      return undefined;
    }

    const socket = io(SOCKET_URL, {
      auth: { token },
      withCredentials: true,
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 2000,
    });

    socket.on('connect', () => setSocketStatus('connected'));
    socket.io.on('reconnect_attempt', () => setSocketStatus('reconnecting'));
    socket.on('disconnect', () => setSocketStatus('disconnected'));
    socket.on('connect_error', () => setSocketStatus('disconnected'));

    socket.on(
      'enquiry:new',
      (payload: { enquiryId?: string; isWhatsAppClick?: boolean; customerName?: string }) => {
        queryClient.invalidateQueries({ queryKey: ['admin', 'enquiries'] });
        queryClient.invalidateQueries({ queryKey: ['admin', 'notifications'] });
        queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
        if (!payload?.isWhatsAppClick) {
          if (soundRef.current) playSubtleBellChime();
          showToast(
            `New enquiry ${payload?.enquiryId || ''} from ${payload?.customerName || 'customer'}`,
            'info'
          );
        }
      }
    );

    socket.on('enquiry:assigned', (payload: { enquiryId?: string; customerName?: string }) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'enquiries'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'enquiry'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'notifications'] });
      if (soundRef.current) playSubtleBellChime();
      showToast(
        `Enquiry ${payload?.enquiryId || ''} (${payload?.customerName || 'Lead'}) assigned`,
        'info'
      );
    });

    socket.on('enquiry:updated', () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'enquiries'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'enquiry'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
    });

    socket.on('followup:due', (payload: { enquiryId?: string; customerName?: string; isOverdue?: boolean }) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'notifications'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      if (soundRef.current) playSubtleBellChime();
      showToast(
        `${payload?.isOverdue ? 'Overdue' : 'Due'} follow-up: ${payload?.enquiryId || ''} (${
          payload?.customerName || 'Customer'
        })`,
        payload?.isOverdue ? 'error' : 'info'
      );
    });

    socket.on('vehicle:sold', (payload: { saleId?: string; vehicleTitle?: string }) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'sales'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'vehicles'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'notifications'] });
      showToast(`Sale recorded: ${payload?.vehicleTitle || payload?.saleId || ''}`, 'success');
    });

    socket.on('notification:new', () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'notifications'] });
    });

    socket.on('notification:read', () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'notifications'] });
    });

    socket.on('notification:read-all', () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'notifications'] });
    });

    socketRef.current = socket;

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [user, queryClient, showToast]);

  // Graceful polling fallback when WebSocket is disconnected
  React.useEffect(() => {
    if (!user || socketStatus === 'connected') return undefined;
    const timer = window.setInterval(() => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'notifications'] });
    }, 30000);
    return () => window.clearInterval(timer);
  }, [user, socketStatus, queryClient]);

  const toggleSound = React.useCallback(async () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    try {
      localStorage.setItem(SOUND_STORAGE_KEY, String(next));
      if (user) {
        await adminService.updateNotificationPreferences(next);
      }
      if (next) playSubtleBellChime();
    } catch {
      // Preference still saved locally
    }
  }, [soundEnabled, user]);

  const login = React.useCallback(async (email: string, password: string) => {
    const loggedIn = await adminService.login(email, password);
    setUser(loggedIn);
    if (typeof loggedIn.notificationPreferences?.soundEnabled === 'boolean') {
      setSoundEnabled(loggedIn.notificationPreferences.soundEnabled);
    }
    return loggedIn;
  }, []);

  const logout = React.useCallback(async () => {
    await adminService.logout();
    setUser(null);
    queryClient.removeQueries({ queryKey: ['admin'] });
  }, [queryClient]);

  const hasPermission = React.useCallback(
    (perm: string | string[]) => {
      if (!user) return false;
      if (user.permissions.includes('*')) return true;
      if (Array.isArray(perm)) {
        return perm.some((p) => user.permissions.includes(p));
      }
      return user.permissions.includes(perm);
    },
    [user]
  );

  return (
    <AdminAuthContext.Provider
      value={{
        user,
        isLoading,
        socketStatus,
        soundEnabled,
        toggleSound,
        login,
        logout,
        hasPermission,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const ctx = React.useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used within AdminAuthProvider');
  }
  return ctx;
}
