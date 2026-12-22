import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Check,
  Eye,
  Monitor,
  Save,
  Smartphone,
} from 'lucide-react';
import { BikeLoader, BikeWheelSpinner } from '@/components/common/BikeLoader';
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
import { VehicleCard } from '@/components/common/VehicleCard';
import { useToast } from '@/components/ui/Toast';
import { ImageGalleryManager } from '@/features/admin/ImageGalleryManager';
import { adminService } from '@/services/adminService';
import type { Vehicle, VehicleImage } from '@/types';

interface VehicleFormValues {
  title: string;
  brand: string;
  category: string;
  model: string;
  variant: string;
  manufactureYear: number;
  registrationYear: number;
  location: string;
  registrationNumberFull: string;
  description: string;
  purchasePrice: string;
  price: number;
  isNegotiable: boolean;
  discountNote: string;
  engineCC: number;
  engineType: string;
  fuelType: 'Petrol' | 'Electric' | 'CNG' | 'Hybrid';
  transmission: 'Manual' | 'Automatic' | 'Semi-Automatic';
  kmDriven: number;
  ownership: '1' | '2' | '3' | '4' | '5+';
  colour: string;
  mileage: string;
  highlightsText: string;
  overallCondition: 'Excellent' | 'Good' | 'Fair';
  mechanicalCondition: 'Excellent' | 'Good' | 'Fair';
  exteriorCondition: 'Excellent' | 'Good' | 'Fair';
  engineCondition: 'Excellent' | 'Good' | 'Fair';
  tyresCondition: 'Excellent' | 'Good' | 'Fair';
  batteryCondition: 'Excellent' | 'Good' | 'Fair';
  serviceHistoryAvailable: boolean;
  conditionDescription: string;
  inspectionNotes: string;
  insuranceStatus: 'Valid' | 'Expired' | 'Not Available';
  insuranceValidUntil: string;
  pucStatus: 'Valid' | 'Expired' | 'Not Available';
  pucValidUntil: string;
  documentsVerified: boolean;
  status: 'available' | 'reserved' | 'sold';
  isPublished: boolean;
  isFeatured: boolean;
  slug: string;
  seoTitle: string;
  seoDescription: string;
}

export function AdminVehicleFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const [images, setImages] = useState<VehicleImage[]>([]);
  const [slugStatus, setSlugStatus] = useState<{ checked: string; available: boolean } | null>(
    null
  );
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');

  const { data: brandsData } = useQuery({
    queryKey: ['admin', 'brands', 'form'],
    queryFn: () => adminService.listCatalog('brands', { limit: 100 }),
  });

  const { data: catsData } = useQuery({
    queryKey: ['admin', 'categories', 'form'],
    queryFn: () => adminService.listCatalog('categories', { limit: 100 }),
  });

  const { data: existingVehicle, isLoading: loadingExisting } = useQuery({
    queryKey: ['admin', 'vehicle', id],
    queryFn: () => adminService.getVehicle(id!),
    enabled: isEdit,
  });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isDirty },
  } = useForm<VehicleFormValues>({
    defaultValues: {
      title: '',
      brand: '',
      category: '',
      model: '',
      variant: '',
      manufactureYear: new Date().getFullYear(),
      registrationYear: new Date().getFullYear(),
      location: 'Katargam, Surat',
      registrationNumberFull: '',
      description: '',
      purchasePrice: '',
      price: 55000,
      isNegotiable: true,
      discountNote: '',
      engineCC: 110,
      engineType: '',
      fuelType: 'Petrol',
      transmission: 'Manual',
      kmDriven: 15000,
      ownership: '1',
      colour: '',
      mileage: '',
      highlightsText: '',
      overallCondition: 'Good',
      mechanicalCondition: 'Good',
      exteriorCondition: 'Good',
      engineCondition: 'Good',
      tyresCondition: 'Good',
      batteryCondition: 'Good',
      serviceHistoryAvailable: false,
      conditionDescription: '',
      inspectionNotes: '',
      insuranceStatus: 'Valid',
      insuranceValidUntil: '',
      pucStatus: 'Valid',
      pucValidUntil: '',
      documentsVerified: false,
      status: 'available',
      isPublished: false,
      isFeatured: false,
      slug: '',
      seoTitle: '',
      seoDescription: '',
    },
  });

  useEffect(() => {
    if (existingVehicle) {
      setImages(existingVehicle.images || []);
      reset({
        title: existingVehicle.title || '',
        brand: existingVehicle.brand?._id || '',
        category: existingVehicle.category?._id || '',
        model: existingVehicle.model || '',
        variant: existingVehicle.variant || '',
        manufactureYear: existingVehicle.manufactureYear,
        registrationYear: existingVehicle.registrationYear,
        location: existingVehicle.location || 'Katargam, Surat',
        registrationNumberFull: existingVehicle.registrationNumberFull || '',
        description: existingVehicle.description || '',
        purchasePrice:
          existingVehicle.purchasePrice !== null && existingVehicle.purchasePrice !== undefined
            ? String(existingVehicle.purchasePrice)
            : '',
        price: existingVehicle.price,
        isNegotiable: existingVehicle.isNegotiable,
        discountNote: existingVehicle.discountNote || '',
        engineCC: existingVehicle.engineCC,
        engineType: existingVehicle.engineType || '',
        fuelType: existingVehicle.fuelType,
        transmission: existingVehicle.transmission,
        kmDriven: existingVehicle.kmDriven,
        ownership: existingVehicle.ownership,
        colour: existingVehicle.colour,
        mileage:
          existingVehicle.mileage !== null && existingVehicle.mileage !== undefined
            ? String(existingVehicle.mileage)
            : '',
        highlightsText: (existingVehicle.highlights || []).join(', '),
        overallCondition: existingVehicle.condition?.overall || 'Good',
        mechanicalCondition: existingVehicle.condition?.mechanical || 'Good',
        exteriorCondition: existingVehicle.condition?.exterior || 'Good',
        engineCondition: existingVehicle.condition?.engine || 'Good',
        tyresCondition: existingVehicle.condition?.tyres || 'Good',
        batteryCondition: existingVehicle.condition?.battery || 'Good',
        serviceHistoryAvailable: Boolean(existingVehicle.condition?.serviceHistoryAvailable),
        conditionDescription: existingVehicle.condition?.conditionDescription || '',
        inspectionNotes: existingVehicle.condition?.inspectionNotes || '',
        insuranceStatus: existingVehicle.documents?.insuranceStatus || 'Valid',
        insuranceValidUntil: existingVehicle.documents?.insuranceValidUntil
          ? existingVehicle.documents.insuranceValidUntil.slice(0, 10)
          : '',
        pucStatus: existingVehicle.documents?.pucStatus || 'Valid',
        pucValidUntil: existingVehicle.documents?.pucValidUntil
          ? existingVehicle.documents.pucValidUntil.slice(0, 10)
          : '',
        documentsVerified: Boolean(existingVehicle.documents?.documentsVerified),
        status: existingVehicle.status,
        isPublished: existingVehicle.isPublished,
        isFeatured: existingVehicle.isFeatured,
        slug: existingVehicle.slug || '',
        seoTitle: existingVehicle.seoTitle || '',
        seoDescription: existingVehicle.seoDescription || '',
      });
    }
  }, [existingVehicle, reset]);

  // Warn before browser refresh/close if unsaved changes exist
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  const saveMut = useMutation({
    mutationFn: async ({
      values,
      publishOverride,
    }: {
      values: VehicleFormValues;
      publishOverride?: boolean;
    }) => {
      const purchaseNum = values.purchasePrice ? Number(values.purchasePrice) : null;
      if (purchaseNum !== null && Number(values.price) < purchaseNum) {
        throw new Error('Selling price must be greater than or equal to purchase price.');
      }

      const payload: Record<string, unknown> = {
        title: values.title,
        brand: values.brand,
        category: values.category,
        model: values.model,
        variant: values.variant,
        manufactureYear: Number(values.manufactureYear),
        registrationYear: Number(values.registrationYear),
        location: values.location,
        registrationNumberFull: values.registrationNumberFull,
        description: values.description,
        purchasePrice: purchaseNum,
        price: Number(values.price),
        isNegotiable: values.isNegotiable,
        discountNote: values.discountNote,
        engineCC: Number(values.engineCC),
        engineType: values.engineType,
        fuelType: values.fuelType,
        transmission: values.transmission,
        kmDriven: Number(values.kmDriven),
        ownership: values.ownership,
        colour: values.colour,
        mileage: values.mileage ? Number(values.mileage) : null,
        highlights: values.highlightsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        condition: {
          overall: values.overallCondition,
          mechanical: values.mechanicalCondition,
          exterior: values.exteriorCondition,
          engine: values.engineCondition,
          tyres: values.tyresCondition,
          battery: values.batteryCondition,
          serviceHistoryAvailable: values.serviceHistoryAvailable,
          conditionDescription: values.conditionDescription,
          inspectionNotes: values.inspectionNotes,
        },
        documents: {
          insuranceStatus: values.insuranceStatus,
          insuranceValidUntil: values.insuranceValidUntil || null,
          pucStatus: values.pucStatus,
          pucValidUntil: values.pucValidUntil || null,
          documentsVerified: values.documentsVerified,
        },
        images,
        status: values.status,
        isPublished: publishOverride !== undefined ? publishOverride : values.isPublished,
        isFeatured: values.isFeatured,
        ...(values.slug ? { slug: values.slug } : {}),
        seoTitle: values.seoTitle,
        seoDescription: values.seoDescription,
      };

      return isEdit
        ? adminService.updateVehicle(id!, payload)
        : adminService.createVehicle(payload);
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'vehicles'] });
      queryClient.invalidateQueries({ queryKey: ['public', 'vehicles'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      showToast(
        saved.isPublished ? 'Vehicle saved and published!' : 'Vehicle draft saved!',
        'success'
      );
      navigate('/admin/vehicles');
    },
    onError: (err: Error) => {
      showToast(err.message, 'error');
    },
  });

  const handleCheckSlug = async () => {
    const rawSlug =
      watch('slug') ||
      `${
        (brandsData?.data || []).find((b) => b._id === watch('brand'))?.name || ''
      }-${watch('model')}-${watch('manufactureYear')}`;
    if (!rawSlug.trim()) return;
    try {
      const res = await adminService.checkSlug(rawSlug, id);
      setValue('slug', res.slug, { shouldDirty: true });
      setSlugStatus({ checked: res.slug, available: res.available });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Slug check failed', 'error');
    }
  };

  if (isEdit && loadingExisting) {
    return (
      <BikeLoader
        variant="section"
        label="Loading vehicle details..."
        sublabel="Fetching gallery, pricing & specifications"
      />
    );
  }

  const watchedValues = watch();
  const selectedBrand = (brandsData?.data || []).find((b) => b._id === watchedValues.brand);
  const selectedCat = (catsData?.data || []).find((c) => c._id === watchedValues.category);

  const previewVehicle: Vehicle = {
    _id: id || 'preview-id',
    brand: selectedBrand || {
      _id: 'b',
      name: 'Brand',
      slug: 'brand',
      isPopular: false,
      isFeatured: false,
      order: 0,
    },
    category: selectedCat || {
      _id: 'c',
      name: 'Two-Wheeler',
      slug: 'two-wheeler',
      isPopular: false,
      isFeatured: false,
      order: 0,
    },
    model: watchedValues.model || 'Model Name',
    variant: watchedValues.variant || '',
    slug: watchedValues.slug || 'preview-slug',
    manufactureYear: Number(watchedValues.manufactureYear) || new Date().getFullYear(),
    registrationYear: Number(watchedValues.registrationYear) || new Date().getFullYear(),
    price: Number(watchedValues.price) || 0,
    isNegotiable: watchedValues.isNegotiable,
    engineCC: Number(watchedValues.engineCC) || 0,
    kmDriven: Number(watchedValues.kmDriven) || 0,
    fuelType: watchedValues.fuelType,
    transmission: watchedValues.transmission,
    colour: watchedValues.colour || 'Black',
    ownership: watchedValues.ownership,
    mileage: watchedValues.mileage ? Number(watchedValues.mileage) : null,
    condition: {
      overall: watchedValues.overallCondition,
      engine: watchedValues.engineCondition,
      tyres: watchedValues.tyresCondition,
      battery: watchedValues.batteryCondition,
    },
    description: watchedValues.description,
    highlights: [],
    documents: {
      registrationState: 'GJ',
      rtoCode: 'GJ05',
      registrationNumberMasked: 'GJ05 ••••',
      documentsVerified: watchedValues.documentsVerified,
    },
    images,
    location: watchedValues.location || 'Katargam, Surat',
    status: watchedValues.status,
    isFeatured: watchedValues.isFeatured,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return (
    <div className="pb-24">
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <Link
            to="/admin/vehicles"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Inventory
          </Link>
          <h1 className="mt-1 font-display text-3xl font-bold uppercase text-ink">
            {isEdit ? 'Edit Two-Wheeler' : 'Add New Two-Wheeler'}
          </h1>
        </div>
      </div>

      <form
        onSubmit={handleSubmit((vals) => saveMut.mutate({ values: vals }))}
        className="space-y-6"
      >
        {/* Section 1: Basic Information */}
        <Card className="space-y-4 p-6">
          <h2 className="font-display text-xl font-bold uppercase text-ink">
            1. Basic Information
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Brand <span className="text-accent">*</span>
              </label>
              <select
                {...register('brand', { required: 'Brand is required' })}
                className="min-h-[44px] w-full rounded-btn border border-border bg-surface px-3 text-sm"
              >
                <option value="">Select Brand</option>
                {(brandsData?.data || []).map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
              {errors.brand && <p className="mt-1 text-xs text-accent">{errors.brand.message}</p>}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Category <span className="text-accent">*</span>
              </label>
              <select
                {...register('category', { required: 'Category is required' })}
                className="min-h-[44px] w-full rounded-btn border border-border bg-surface px-3 text-sm"
              >
                <option value="">Select Category</option>
                {(catsData?.data || []).map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {errors.category && (
                <p className="mt-1 text-xs text-accent">{errors.category.message}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Model <span className="text-accent">*</span>
              </label>
              <Input {...register('model', { required: 'Model is required' })} placeholder="e.g. Shine" />
              {errors.model && <p className="mt-1 text-xs text-accent">{errors.model.message}</p>}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Variant</label>
              <Input {...register('variant')} placeholder="e.g. SP 125 Disc BS6" />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Custom Display Title (Optional)
              </label>
              <Input {...register('title')} placeholder="Auto-generated if left blank" />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Manufacturing Year <span className="text-accent">*</span>
              </label>
              <Input type="number" {...register('manufactureYear', { required: true })} />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Registration Year <span className="text-accent">*</span>
              </label>
              <Input type="number" {...register('registrationYear', { required: true })} />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Showroom Location
              </label>
              <Input {...register('location')} />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Full Registration No. (Private Admin Only)
              </label>
              <Input
                {...register('registrationNumberFull')}
                placeholder="e.g. GJ05AB1234 (never shown publicly)"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label className="mb-1 block text-xs font-semibold text-ink">Description</label>
              <Textarea {...register('description')} placeholder="Detailed condition & highlights..." />
            </div>
          </div>
        </Card>

        {/* Section 2: Pricing */}
        <Card className="space-y-4 p-6">
          <h2 className="font-display text-xl font-bold uppercase text-ink">2. Pricing</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Purchase Price ₹ (Private)
              </label>
              <Input
                type="number"
                {...register('purchasePrice')}
                placeholder="Admin-only cost"
                className="tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Selling Price ₹ <span className="text-accent">*</span>
              </label>
              <Input
                type="number"
                {...register('price', { required: 'Selling price is required', min: 1000 })}
                className="tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Discount / Offer Note (Optional)
              </label>
              <Input {...register('discountNote')} placeholder="Optional showroom note" />
            </div>
            <label className="flex cursor-pointer items-center gap-2 pt-6 text-sm text-ink">
              <input
                type="checkbox"
                {...register('isNegotiable')}
                className="h-4 w-4 accent-[#2563EB]"
              />
              <span>Price Negotiable</span>
            </label>
          </div>
        </Card>

        {/* Section 3: Specifications */}
        <Card className="space-y-4 p-6">
          <h2 className="font-display text-xl font-bold uppercase text-ink">3. Specifications</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Engine CC</label>
              <Input type="number" {...register('engineCC', { required: true })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Engine Type</label>
              <Input {...register('engineType')} placeholder="e.g. 4-Stroke Single Cylinder" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Fuel Type</label>
              <select
                {...register('fuelType')}
                className="min-h-[44px] w-full rounded-btn border border-border bg-surface px-3 text-sm"
              >
                <option value="Petrol">Petrol</option>
                <option value="Electric">Electric</option>
                <option value="CNG">CNG</option>
                <option value="Hybrid">Hybrid</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Transmission</label>
              <select
                {...register('transmission')}
                className="min-h-[44px] w-full rounded-btn border border-border bg-surface px-3 text-sm"
              >
                <option value="Manual">Manual</option>
                <option value="Automatic">Automatic</option>
                <option value="Semi-Automatic">Semi-Automatic</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Kilometres Driven</label>
              <Input type="number" {...register('kmDriven', { required: true })} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Ownership</label>
              <select
                {...register('ownership')}
                className="min-h-[44px] w-full rounded-btn border border-border bg-surface px-3 text-sm"
              >
                <option value="1">1st Owner</option>
                <option value="2">2nd Owner</option>
                <option value="3">3rd Owner</option>
                <option value="4">4th Owner</option>
                <option value="5+">5+ Owners</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Colour <span className="text-accent">*</span>
              </label>
              <Input {...register('colour', { required: 'Colour is required' })} placeholder="e.g. Pearl White" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Mileage (kmpl)</label>
              <Input type="number" {...register('mileage')} placeholder="Optional" />
            </div>
            <div className="sm:col-span-2 lg:col-span-4">
              <label className="mb-1 block text-xs font-semibold text-ink">
                Highlights (comma-separated)
              </label>
              <Input
                {...register('highlightsText')}
                placeholder="Single Owner, LED Headlamp, New Battery, Fresh Service"
              />
            </div>
          </div>
        </Card>

        {/* Section 4: Condition */}
        <Card className="space-y-4 p-6">
          <h2 className="font-display text-xl font-bold uppercase text-ink">4. Condition</h2>
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {(
              [
                ['overallCondition', 'Overall'],
                ['mechanicalCondition', 'Mechanical'],
                ['exteriorCondition', 'Exterior'],
                ['engineCondition', 'Engine'],
                ['tyresCondition', 'Tyres'],
                ['batteryCondition', 'Battery'],
              ] as const
            ).map(([field, label]) => (
              <div key={field}>
                <label className="mb-1 block text-xs font-semibold text-ink">{label}</label>
                <select
                  {...register(field)}
                  className="min-h-[40px] w-full rounded-btn border border-border bg-surface px-2.5 text-sm"
                >
                  <option value="Excellent">Excellent</option>
                  <option value="Good">Good</option>
                  <option value="Fair">Fair</option>
                </select>
              </div>
            ))}
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              {...register('serviceHistoryAvailable')}
              className="h-4 w-4 accent-[#2563EB]"
            />
            <span>Service History Available</span>
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Public Condition Notes
              </label>
              <Textarea {...register('conditionDescription')} className="min-h-[80px]" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Internal Inspection Notes (Private Admin Only)
              </label>
              <Textarea {...register('inspectionNotes')} className="min-h-[80px]" />
            </div>
          </div>
        </Card>

        {/* Section 5: Documents */}
        <Card className="space-y-4 p-6">
          <h2 className="font-display text-xl font-bold uppercase text-ink">5. Documents</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">Insurance Status</label>
              <select
                {...register('insuranceStatus')}
                className="min-h-[44px] w-full rounded-btn border border-border bg-surface px-3 text-sm"
              >
                <option value="Valid">Valid</option>
                <option value="Expired">Expired</option>
                <option value="Not Available">Not Available</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Insurance Valid Until
              </label>
              <Input type="date" {...register('insuranceValidUntil')} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">PUC Status</label>
              <select
                {...register('pucStatus')}
                className="min-h-[44px] w-full rounded-btn border border-border bg-surface px-3 text-sm"
              >
                <option value="Valid">Valid</option>
                <option value="Expired">Expired</option>
                <option value="Not Available">Not Available</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">PUC Valid Until</label>
              <Input type="date" {...register('pucValidUntil')} />
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink">
            <input
              type="checkbox"
              {...register('documentsVerified')}
              className="h-4 w-4 accent-[#2563EB]"
            />
            <span>RC & Ownership Documents Verified at Showroom</span>
          </label>
        </Card>

        {/* Section 6: Images */}
        <Card className="space-y-4 p-6">
          <h2 className="font-display text-xl font-bold uppercase text-ink">
            6. Photos (ImageKit)
          </h2>
          <ImageGalleryManager images={images} onChange={setImages} />
        </Card>

        {/* Section 7: Inventory, Listing & SEO */}
        <Card className="space-y-4 p-6">
          <h2 className="font-display text-xl font-bold uppercase text-ink">
            7. Inventory, Publishing & SEO
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                Availability Status
              </label>
              <select
                {...register('status')}
                className="min-h-[44px] w-full rounded-btn border border-border bg-surface px-3 text-sm"
              >
                <option value="available">Available</option>
                <option value="reserved">Reserved</option>
                <option value="sold">Sold</option>
              </select>
            </div>
            <label className="flex cursor-pointer items-center gap-2 pt-6 text-sm text-ink">
              <input
                type="checkbox"
                {...register('isPublished')}
                className="h-4 w-4 accent-[#2563EB]"
              />
              <span>Published on Public Website</span>
            </label>
            <label className="flex cursor-pointer items-center gap-2 pt-6 text-sm text-ink">
              <input
                type="checkbox"
                {...register('isFeatured')}
                className="h-4 w-4 accent-[#2563EB]"
              />
              <span>Featured Vehicle</span>
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">
                URL Slug (auto-generated if blank)
              </label>
              <div className="flex gap-2">
                <Input {...register('slug')} placeholder="e.g. honda-shine-2022" />
                <Button type="button" variant="outline" size="sm" onClick={handleCheckSlug}>
                  Check
                </Button>
              </div>
              {slugStatus && (
                <p
                  className={`mt-1 text-xs ${
                    slugStatus.available ? 'text-status-available' : 'text-accent'
                  }`}
                >
                  {slugStatus.available
                    ? `"${slugStatus.checked}" is available`
                    : `"${slugStatus.checked}" is already taken`}
                </p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-ink">SEO Title</label>
              <Input {...register('seoTitle')} placeholder="Optional custom page title" />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-ink">
                SEO Meta Description
              </label>
              <Input {...register('seoDescription')} placeholder="Optional custom meta description" />
            </div>
          </div>
        </Card>

        {/* Sticky Save Bar */}
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 px-4 py-3 shadow-card-hover backdrop-blur-sm lg:left-64">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-muted">
              {isDirty && <Badge variant="warning">Unsaved changes</Badge>}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (
                    isDirty &&
                    !window.confirm('You have unsaved changes. Discard and return to inventory?')
                  ) {
                    return;
                  }
                  navigate('/admin/vehicles');
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPreviewOpen(true)}
              >
                <Eye className="h-4 w-4" />
                Preview
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={saveMut.isPending}
                onClick={handleSubmit((vals) =>
                  saveMut.mutate({ values: vals, publishOverride: false })
                )}
              >
                Save Draft
              </Button>
              <Button type="submit" variant="dark" size="sm" disabled={saveMut.isPending}>
                {saveMut.isPending ? (
                  <BikeWheelSpinner size="sm" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save Changes
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={saveMut.isPending}
                onClick={handleSubmit((vals) =>
                  saveMut.mutate({ values: vals, publishOverride: true })
                )}
              >
                <Check className="h-4 w-4" />
                Publish
              </Button>
            </div>
          </div>
        </div>
      </form>

      {/* Live Preview Modal reusing public VehicleCard */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <DialogTitle>Live Public Card Preview</DialogTitle>
              <div className="flex gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant={previewDevice === 'desktop' ? 'dark' : 'outline'}
                  onClick={() => setPreviewDevice('desktop')}
                >
                  <Monitor className="h-4 w-4" />
                  Desktop
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={previewDevice === 'mobile' ? 'dark' : 'outline'}
                  onClick={() => setPreviewDevice('mobile')}
                >
                  <Smartphone className="h-4 w-4" />
                  Mobile
                </Button>
              </div>
            </div>
            <Badge variant="warning">
              {watchedValues.isPublished
                ? 'Live Preview (Unsaved Edits)'
                : 'Preview (Unpublished Draft)'}
            </Badge>
          </DialogHeader>

          <div
            className={`mx-auto mt-2 ${
              previewDevice === 'mobile' ? 'max-w-[340px]' : 'max-w-md'
            }`}
          >
            <VehicleCard vehicle={previewVehicle} />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
