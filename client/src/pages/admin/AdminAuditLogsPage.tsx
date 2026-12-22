import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { BikeLoader } from '@/components/common/BikeLoader';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { adminService } from '@/services/adminService';
import { formatDateTimeIST } from '@/utils/formatters';

export function AdminAuditLogsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [entity, setEntity] = useState('');
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'audit-logs', { page, search, entity, action, from, to }],
    queryFn: () =>
      adminService.listAuditLogs({
        page,
        limit: 25,
        search: search.trim() || undefined,
        entity: entity || undefined,
        action: action || undefined,
        from: from || undefined,
        to: to || undefined,
      }),
  });

  const logs = data?.data || [];
  const totalPages = data?.meta && 'totalPages' in data.meta ? data.meta.totalPages : 1;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold uppercase text-ink">Audit Logs</h1>
        <p className="text-sm text-muted">
          Immutable trail of security, vehicle, sale, CRM, CMS, settings, and user administration events.
        </p>
      </div>

      <Card className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search action, entity, or resource ID..."
            className="pl-9"
          />
        </div>
        <select
          aria-label="Filter by entity"
          value={entity}
          onChange={(e) => {
            setEntity(e.target.value);
            setPage(1);
          }}
          className="min-h-[44px] rounded-btn border border-border bg-surface px-3 text-sm"
        >
          <option value="">All Resources</option>
          <option value="Vehicle">Vehicle</option>
          <option value="Sale">Sale</option>
          <option value="Enquiry">Enquiry</option>
          <option value="User">User</option>
          <option value="Brand">Brand</option>
          <option value="Category">Category</option>
          <option value="WebsiteSettings">WebsiteSettings</option>
          <option value="Upload">Upload</option>
        </select>
        <select
          aria-label="Filter by action"
          value={action}
          onChange={(e) => {
            setAction(e.target.value);
            setPage(1);
          }}
          className="min-h-[44px] rounded-btn border border-border bg-surface px-3 text-sm"
        >
          <option value="">All Actions</option>
          <option value="SALE_RECORDED">Sale Recorded</option>
          <option value="SALE_REVERSED">Sale Reversed</option>
          <option value="STATUS_CHANGE">Status Change</option>
          <option value="ASSIGNED">Assigned</option>
          <option value="CREATE">Created</option>
          <option value="UPDATE">Updated</option>
          <option value="DELETE">Deleted</option>
        </select>
        <Input
          type="date"
          aria-label="From date"
          value={from}
          onChange={(e) => {
            setFrom(e.target.value);
            setPage(1);
          }}
        />
        <Input
          type="date"
          aria-label="To date"
          value={to}
          onChange={(e) => {
            setTo(e.target.value);
            setPage(1);
          }}
        />
      </Card>

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[780px] border-collapse text-left text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-border bg-canvas text-xs font-semibold uppercase tracking-wider text-muted">
              <th className="p-3.5">Timestamp (IST)</th>
              <th className="p-3.5">Actor</th>
              <th className="p-3.5">Action</th>
              <th className="p-3.5">Resource</th>
              <th className="p-3.5">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <tr>
                <td colSpan={5} className="p-8 text-center">
                  <BikeLoader variant="inline" label="Loading audit logs..." className="justify-center" />
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-muted">
                  No audit log entries match the selected filters.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log._id}>
                  <td className="tabular-nums p-3.5 text-xs text-muted">
                    {formatDateTimeIST(log.userAt || log.createdAt)}
                  </td>
                  <td className="p-3.5">
                    {log.actor ? (
                      <div>
                        <p className="font-semibold text-ink">{log.actor.name}</p>
                        <p className="text-xs text-muted">{log.actor.role}</p>
                      </div>
                    ) : (
                      <span className="text-muted">Public / System</span>
                    )}
                  </td>
                  <td className="p-3.5">
                    <Badge variant="neutral">{log.action}</Badge>
                  </td>
                  <td className="p-3.5 text-ink">
                    {log.entity}
                    {log.entityId ? ` (${log.entityId.slice(-6)})` : ''}
                  </td>
                  <td className="max-w-xs truncate p-3.5 font-mono text-xs text-muted">
                    {log.afterSummary ? JSON.stringify(log.afterSummary) : '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>

      {totalPages > 1 && (
        <div className="flex justify-end gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
