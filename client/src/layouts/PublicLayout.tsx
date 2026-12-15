import { Outlet, useMatch } from 'react-router-dom';
import { Header } from './Header';
import { Footer } from './Footer';
import { WhatsAppFloat } from '@/components/common/WhatsAppFloat';
import { CallbackModal } from '@/features/contact/CallbackModal';
import { usePublicSettings } from '@/hooks/usePublicData';

export function PublicLayout() {
  const { data: settings } = usePublicSettings();
  const isVehicleDetail = Boolean(useMatch('/vehicles/:slug'));

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <Header settings={settings} />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer settings={settings} />
      {!isVehicleDetail && <WhatsAppFloat settings={settings} />}
      <CallbackModal />
    </div>
  );
}
