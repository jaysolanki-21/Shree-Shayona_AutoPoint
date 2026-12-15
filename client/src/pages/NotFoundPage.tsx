import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { SeoHead } from '@/components/common/SeoHead';

export function NotFoundPage() {
  return (
    <div className="mx-auto flex max-w-container flex-col items-center justify-center px-4 py-24 text-center sm:px-6">
      <SeoHead
        title="Page Not Found (404) | Shree Shayona Auto Point"
        description="The requested page could not be found. Explore two-wheelers at Shree Shayona Auto Point."
        robots="noindex, nofollow"
      />
      <p className="section-label">404</p>
      <h1 className="mt-2 font-display text-4xl font-bold uppercase text-ink sm:text-5xl">
        Page Not Found
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted">
        The page you requested does not exist or may have been moved.
      </p>
      <div className="mt-6 flex gap-3">
        <Button asChild>
          <Link to="/">Back to Home</Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/vehicles">Browse Inventory</Link>
        </Button>
      </div>
    </div>
  );
}
