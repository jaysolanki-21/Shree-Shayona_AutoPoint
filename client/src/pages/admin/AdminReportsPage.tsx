import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileSpreadsheet, FileText, Printer, Search } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { BikeLoader } from '@/components/common/BikeLoader';
import { useToast } from '@/components/ui/Toast';
import { adminService } from '@/services/adminService';
import { formatDateTimeIST, formatINR } from '@/utils/formatters';
import { cn } from '@/utils/cn';

const REPORT_CATALOG = [
  { key: 'inventory', label: '1. Complete Inventory', supportsSearch: true },
  { key: 'available-vehicles', label: '2. Available Vehicles', supportsSearch: true },
  { key: 'sold-vehicles', label: '3. Sold Vehicles', supportsSearch: true },
  { key: 'reserved-vehicles', label: '4. Reserved Vehicles', supportsSearch: true },
  { key: 'enquiries', label: '5. Enquiry Report', supportsSearch: true },
  { key: 'lead-conversion', label: '6. Lead Conversion', supportsSearch: false },
  { key: 'monthly-sales', label: '7. Monthly Sales', supportsSearch: false },
  { key: 'vehicle-categories', label: '8. Category Breakdown', supportsSearch: false },
  { key: 'brand-inventory', label: '9. Brand-wise Inventory', supportsSearch: false },
  { key: 'pending-followups', label: '10. Pending Follow-ups', supportsSearch: false },
];

export function AdminReportsPage() {
  const [selectedReport, setSelectedReport] = useState('inventory');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [search, setSearch] = useState('');
  const [downloading, setDownloading] = useState<'csv' | 'xlsx' | 'pdf' | null>(null);

  const { showToast } = useToast();
  const activeConfig = REPORT_CATALOG.find((r) => r.key === selectedReport) || REPORT_CATALOG[0];

  const filterParams = {
    from: from || undefined,
    to: to || undefined,
    search: activeConfig.supportsSearch && search.trim() ? search.trim() : undefined,
  };

  const { data: report, isLoading, isError, refetch } = useQuery({
    queryKey: ['admin', 'reports', selectedReport, filterParams],
    queryFn: () => adminService.getReport(selectedReport, filterParams),
  });

  const handleDownload = async (format: 'csv' | 'xlsx' | 'pdf') => {
    try {
      setDownloading(format);
      await adminService.downloadReportExport(selectedReport, filterParams, format);
      showToast(`${activeConfig.label} exported as ${format.toUpperCase()}`, 'success');
    } catch {
      showToast(`Failed to generate ${format.toUpperCase()} report`, 'error');
    } finally {
      setDownloading(null);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center print:hidden">
        <div>
          <h1 className="font-display text-3xl font-bold uppercase text-ink">
            Reports & Analytics
          </h1>
          <p className="text-sm text-muted">
            Live database reports with Indian formatting (₹ / DD/MM/YYYY), Excel, CSV, PDF & Print support.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={downloading === 'csv'}
            onClick={() => handleDownload('csv')}
          >
            <Download className="h-3.5 w-3.5" />
            {downloading === 'csv' ? 'Exporting...' : 'CSV'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={downloading === 'xlsx'}
            onClick={() => handleDownload('xlsx')}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            {downloading === 'xlsx' ? 'Exporting...' : 'Excel'}
          </Button>
          <Button
            size="sm"
            variant="dark"
            disabled={downloading === 'pdf'}
            onClick={() => handleDownload('pdf')}
          >
            <FileText className="h-3.5 w-3.5" />
            {downloading === 'pdf' ? 'Generating PDF...' : 'Download PDF'}
          </Button>
          <Button size="sm" variant="outline" onClick={handlePrint}>
            <Printer className="h-3.5 w-3.5" />
            Print
          </Button>
        </div>
      </div>

      {/* Report Selector Grid */}
      <div className="flex flex-wrap gap-2 print:hidden">
        {REPORT_CATALOG.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setSelectedReport(item.key)}
            className={cn(
              'min-h-[38px] rounded-btn border px-3 py-1.5 text-xs font-semibold transition-colors',
              selectedReport === item.key
                ? 'border-charcoal bg-charcoal text-white'
                : 'border-border bg-surface text-muted hover:text-ink'
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <Card className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-4 print:hidden">
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase text-muted">
            From Date
          </label>
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase text-muted">
            To Date
          </label>
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        {activeConfig.supportsSearch && (
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[11px] font-semibold uppercase text-muted">
              Search Filter
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter report rows..."
                className="pl-9"
              />
            </div>
          </div>
        )}
      </Card>

      {isLoading ? (
        <BikeLoader
          variant="card"
          label="Compiling dealership report..."
          sublabel="Aggregating inventory & CRM records"
          className="py-12"
        />
      ) : isError || !report ? (
        <Card className="p-8 text-center">
          <p className="text-sm text-muted">Could not generate the selected report.</p>
          <Button size="sm" variant="outline" className="mt-3" onClick={() => refetch()}>
            Retry
          </Button>
        </Card>
      ) : (
        <div className="space-y-5">
          {/* Print Header */}
          <div className="border-b border-border pb-3">
            <p className="text-xs font-bold uppercase tracking-wider text-accent">
              SHREE SHAYONA AUTO POINT
            </p>
            <h2 className="font-display text-2xl font-bold uppercase text-ink">{report.title}</h2>
            <p className="text-xs text-muted">
              {report.subtitle} • Generated {formatDateTimeIST(report.generatedAt)} •{' '}
              {report.filterSummary}
            </p>
          </div>

          {/* KPI Summary Row */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {report.kpis.map((kpi) => (
              <Card key={kpi.label} className="p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  {kpi.label}
                </p>
                <p className="tabular-nums mt-1 font-display text-2xl font-bold text-ink">
                  {kpi.displayValue || kpi.value}
                </p>
              </Card>
            ))}
          </div>

          {/* Report Data Table */}
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-border bg-canvas text-xs font-semibold uppercase tracking-wider text-muted">
                  {report.columns.map((col) => (
                    <th
                      key={col.key}
                      className={cn('p-3', col.align === 'right' && 'text-right')}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {report.rows.length === 0 ? (
                  <tr>
                    <td colSpan={report.columns.length} className="p-8 text-center text-muted">
                      No matching records found for this report and filter selection.
                    </td>
                  </tr>
                ) : (
                  report.rows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-canvas/50">
                      {report.columns.map((col) => {
                        const val = row[col.key];
                        let rendered = '—';
                        if (col.type === 'currency' && typeof val === 'number') {
                          rendered = formatINR(val);
                        } else if (col.type === 'number' && typeof val === 'number') {
                          rendered = val.toLocaleString('en-IN');
                        } else if (val !== null && val !== undefined && val !== '') {
                          rendered = String(val);
                        }
                        return (
                          <td
                            key={col.key}
                            className={cn(
                              'p-3 text-ink',
                              (col.type === 'currency' || col.type === 'number') && 'tabular-nums',
                              col.align === 'right' && 'text-right font-medium'
                            )}
                          >
                            {rendered}
                          </td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </Card>
        </div>
      )}
    </div>
  );
}
