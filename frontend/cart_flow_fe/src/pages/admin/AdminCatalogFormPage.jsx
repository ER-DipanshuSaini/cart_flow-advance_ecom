import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ChevronLeft,
  Save,
  Plus,
  X,
  Upload,
  ExternalLink,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import {
  Badge,
  Button,
  Card,
  Modal,
  Select,
  Table,
  Textarea,
  ToastContainer,
  WaveLoader,
} from '../../components/ui';
import { useToasts } from '../../hooks/useToasts';
import {
  STOREFRONT_IMAGE_ACCEPT,
  getProductStatusMeta,
  getStockStatus,
  getTotalVariantStock,
  validateStorefrontImageFiles,
} from '../../data/inventoryProducts';
import {
  createAdminCatalogApi,
  getAdminCatalogApi,
  listAdminCatalogsApi,
  updateAdminCatalogApi,
  updateAdminProductApi,
} from '../../services/catalogApi';
import './AdminConsole.css';

const MAX_CATALOG_NAME_CHARS = 60;
const MAX_CATALOG_DESC_CHARS = 240;
const MAX_MEDIA_FILE_MB = 5;

const FALLBACK_CATALOG_IMG = '/placeholder-catalog.svg';

const CATALOG_VISIBILITY_OPTIONS = [
  {
    value: 'Active',
    label: 'Active',
    variant: 'completed',
    description: 'Visible on storefront',
  },
  {
    value: 'Archived',
    label: 'Archived',
    variant: 'neutral',
    description: 'Hidden & archived from storefront',
  },
];

const CATALOG_STATUSES = [
  ...CATALOG_VISIBILITY_OPTIONS,
  {
    value: 'Draft',
    label: 'Draft',
    variant: 'warning',
    description: 'Saved as draft (not live)',
  },
];

function buildInitialCatalogForm(existingCatalog) {
  if (existingCatalog) {
    return {
      name: existingCatalog.name || '',
      description: existingCatalog.description || '',
      image: existingCatalog.image || '',
      status: ['Active', 'Draft', 'Archived'].includes(existingCatalog.status)
        ? existingCatalog.status
        : 'Active',
    };
  }
  return {
    name: '',
    description: '',
    image: '',
    status: 'Active',
  };
}

export default function AdminCatalogFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toasts, addToast, removeToast } = useToasts(3200);

  const [catalogs, setCatalogs] = useState([]);
  const [existingCatalog, setExistingCatalog] = useState(null);
  const [allProducts, setAllProducts] = useState([]);
  const [totalProductsInCatalog, setTotalProductsInCatalog] = useState(0);
  const isEditMode = Boolean(id);
  const [loadingCatalog, setLoadingCatalog] = useState(isEditMode);
  const [saving, setSaving] = useState(false);
  const [coverFile, setCoverFile] = useState(null);
  const [removeCover, setRemoveCover] = useState(false);

  const [form, setForm] = useState(() => buildInitialCatalogForm(null));
  const [errors, setErrors] = useState({});
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Hide-catalog guard modal (when catalog has mapped products)
  const [hideModalOpen, setHideModalOpen] = useState(false);
  const [shiftTargetCatalog, setShiftTargetCatalog] = useState('');

  useEffect(() => {
    if (!isEditMode) {
      setExistingCatalog(null);
      setAllProducts([]);
      setTotalProductsInCatalog(0);
      setLoadingCatalog(false);
      return;
    }

    let cancelled = false;
    setLoadingCatalog(true);
    getAdminCatalogApi(id)
      .then((detailRes) => {
        if (cancelled) return;
        const c = detailRes?.data;
        if (c) {
          setExistingCatalog({
            id: c.id,
            name: c.name || '',
            description: c.description || '',
            image: c.banner_image || '',
            status: c.status || 'Active',
          });
          const prodRows = Array.isArray(c.products) ? c.products : [];
          setAllProducts(
            prodRows.map((p) => ({
              id: p.id,
              sku: `SKU-${p.id}`,
              title: p.title || '',
              category: p.catalog_name || c.name || '',
              catalogId: p.catalog,
              supplier: p.supplier_name || '',
              price: Number(p.selling_price || 0),
              stockCount: p.total_stock ?? 0,
              status: p.status || 'Active',
              imageUrl: p.primary_image || FALLBACK_CATALOG_IMG,
            }))
          );
          setTotalProductsInCatalog(prodRows.length);
        } else {
          setExistingCatalog(null);
          setAllProducts([]);
          setTotalProductsInCatalog(0);
        }
      })
      .catch(() => {
        if (!cancelled) setExistingCatalog(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingCatalog(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, isEditMode]);

  useEffect(() => {
    setForm(buildInitialCatalogForm(existingCatalog));
    setCoverFile(null);
    setRemoveCover(false);
    setErrors({});
    setCurrentPage(1);
    setHideModalOpen(false);
    setShiftTargetCatalog('');
  }, [id, existingCatalog]);

  const productsInCatalog = allProducts;
  const paginatedProducts = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return productsInCatalog.slice(start, start + pageSize);
  }, [productsInCatalog, currentPage, pageSize]);

  const otherActiveCatalogs = useMemo(
    () =>
      catalogs.filter(
        (c) =>
          (!existingCatalog || String(c.id) !== String(existingCatalog.id)) &&
          c.status === 'Active'
      ),
    [catalogs, existingCatalog]
  );

  const isDraftLocked = isEditMode && existingCatalog?.status !== 'Draft';

  if (isEditMode && loadingCatalog) {
    return (
      <div className="cf-admin-content-inner">
        <Card>
          <Card.Body
            style={{
              padding: '3rem 1.5rem',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.85rem',
              color: 'var(--cf-text-muted)',
            }}
          >
            <WaveLoader size="md" variant="primary" />
            <span style={{ fontSize: '0.86rem', fontWeight: 500 }}>
              Loading catalog details...
            </span>
          </Card.Body>
        </Card>
      </div>
    );
  }

  if (isEditMode && !existingCatalog) {
    return (
      <div className="cf-admin-content-inner">
        <Card>
          <Card.Header title="Catalog Not Found" subtitle={`No catalog matches ID "${id}".`} />
          <Card.Body>
            <Button variant="primary" onClick={() => navigate('/admin/catalog')}>
              Back to Catalogs
            </Button>
          </Card.Body>
        </Card>
      </div>
    );
  }

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  const handleCoverUpload = async (e) => {
    const input = e.target;
    const rawFiles = Array.from(input.files || []);
    input.value = '';
    if (rawFiles.length === 0) return;

    const { validUrls, invalidTypeCount, oversizedCount, invalidRatioCount } =
      await validateStorefrontImageFiles(rawFiles.slice(0, 1), {
        maxFileMb: MAX_MEDIA_FILE_MB,
      });

    if (invalidTypeCount > 0) {
      addToast('warning', 'Unsupported Format', 'Only JPG, JPEG, PNG, and WEBP images are supported.');
      return;
    }
    if (oversizedCount > 0) {
      addToast('warning', 'File Too Large', `Cover image must be ${MAX_MEDIA_FILE_MB}MB or smaller.`);
      return;
    }
    if (invalidRatioCount > 0) {
      addToast(
        'warning',
        'Invalid Aspect Ratio',
        'Storefront catalog cards require a 5:6 ratio image (e.g. 1000×1200 px).'
      );
      return;
    }

    if (validUrls[0]) {
      setCoverFile(rawFiles[0]);
      setRemoveCover(false);
      updateField('image', validUrls[0]);
    }
  };

  const handleVisibilityChange = async (nextStatus) => {
    if (nextStatus === form.status) return;
    if (isDraftLocked && nextStatus === 'Draft') return;
    if (nextStatus === 'Archived') {
      if (isEditMode && productsInCatalog.length > 0) {
        if (catalogs.length === 0) {
          try {
            const catRes = await listAdminCatalogsApi({ page_size: 100 });
            const catRows = Array.isArray(catRes?.data) ? catRes.data : [];
            const mapped = catRows.map((cat) => ({
              id: cat.id,
              name: cat.name || '',
              status: cat.status || 'Active',
            }));
            setCatalogs(mapped);
            const firstActive = mapped.find(
              (c) => String(c.id) !== String(existingCatalog?.id) && c.status === 'Active'
            );
            setShiftTargetCatalog(firstActive?.name || '');
          } catch {
            setShiftTargetCatalog('');
          }
        } else {
          setShiftTargetCatalog(otherActiveCatalogs[0]?.name || '');
        }
        setHideModalOpen(true);
        return;
      }
      updateField('status', 'Archived');
      return;
    }

    updateField('status', nextStatus);
  };

  const handleShiftAndHide = async () => {
    if (!shiftTargetCatalog || !existingCatalog) return;
    const targetCatalog = catalogs.find((c) => c.name === shiftTargetCatalog);
    if (!targetCatalog) return;
    try {
      await Promise.all([
        ...productsInCatalog.map((p) => updateAdminProductApi(p.id, { catalog: targetCatalog.id })),
        updateAdminCatalogApi(existingCatalog.id, { status: 'Archived' }),
      ]);
      setAllProducts((prev) =>
        prev.map((p) =>
          p.catalogId === existingCatalog.id
            ? { ...p, catalogId: targetCatalog.id, category: targetCatalog.name }
            : p
        )
      );
      setCatalogs((prev) =>
        prev.map((c) => (c.id === existingCatalog.id ? { ...c, status: 'Archived' } : c))
      );
      setExistingCatalog((prev) => (prev ? { ...prev, status: 'Archived' } : prev));
      updateField('status', 'Archived');
      setHideModalOpen(false);
      addToast(
        'success',
        'Products Shifted & Catalog Archived',
        `Moved ${productsInCatalog.length} product(s) to ${shiftTargetCatalog} and archived ${existingCatalog.name}.`
      );
    } catch (err) {
      addToast('error', 'Action Failed', err.message || 'Could not shift products.');
    }
  };

  const handleHideCatalogAndProducts = async () => {
    if (!existingCatalog) return;
    try {
      const activeInCat = productsInCatalog.filter((p) => p.status === 'Active');
      await Promise.all([
        ...activeInCat.map((p) => updateAdminProductApi(p.id, { status: 'Private' })),
        updateAdminCatalogApi(existingCatalog.id, { status: 'Archived' }),
      ]);
      setAllProducts((prev) =>
        prev.map((p) =>
          p.catalogId === existingCatalog.id && p.status === 'Active'
            ? { ...p, status: 'Private' }
            : p
        )
      );
      setCatalogs((prev) =>
        prev.map((c) => (c.id === existingCatalog.id ? { ...c, status: 'Archived' } : c))
      );
      setExistingCatalog((prev) => (prev ? { ...prev, status: 'Archived' } : prev));
      updateField('status', 'Archived');
      setHideModalOpen(false);
      addToast(
        'warning',
        'Catalog & Products Archived',
        `${existingCatalog.name} is archived and its active products are now private.`
      );
    } catch (err) {
      addToast('error', 'Action Failed', err.message || 'Could not archive catalog.');
    }
  };

  const handleSubmit = async (e, statusOverride = null) => {
    if (e && e.preventDefault) e.preventDefault();

    const cleanName = form.name.trim();
    const nextErrors = {};

    if (!cleanName) {
      nextErrors.name = 'Catalog name is required.';
    } else {
      const duplicate = catalogs.some(
        (c) =>
          (!isEditMode || String(c.id) !== String(existingCatalog.id)) &&
          c.name.toLowerCase() === cleanName.toLowerCase()
      );
      if (duplicate) {
        nextErrors.name = 'A catalog with this name already exists.';
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      addToast('error', 'Required Fields Missing', 'Please complete the highlighted catalog fields.');
      return;
    }

    const finalStatus = statusOverride || form.status || 'Draft';
    if (isDraftLocked && finalStatus === 'Draft') {
      addToast('warning', 'Draft Locked', 'Published or archived catalogs cannot be reverted to Draft.');
      return;
    }

    let payload;
    if (coverFile) {
      payload = new FormData();
      payload.append('name', cleanName);
      payload.append('description', form.description.trim());
      payload.append('status', finalStatus);
      payload.append('banner_image', coverFile);
    } else {
      payload = {
        name: cleanName,
        description: form.description.trim(),
        status: finalStatus,
        ...(removeCover ? { banner_image: null } : {}),
      };
    }

    setSaving(true);
    try {
      if (isEditMode) {
        const res = await updateAdminCatalogApi(existingCatalog.id, payload);
        const saved = res?.data;
        if (saved) {
          setCatalogs((prev) =>
            prev.map((c) =>
              c.id === existingCatalog.id
                ? { ...c, name: saved.name, image: saved.banner_image || '', status: saved.status }
                : c
            )
          );
        }
        navigate('/admin/catalog', {
          state: {
            toast: {
              type: 'success',
              title: 'Catalog Updated',
              message: `${cleanName} updated cleanly.`,
            },
          },
        });
      } else {
        await createAdminCatalogApi(payload);
        navigate('/admin/catalog', {
          state: {
            toast: {
              type: 'success',
              title: finalStatus === 'Draft' ? 'Saved as Draft' : 'Catalog Created',
              message: `${cleanName} added to your store catalogs.`,
            },
          },
        });
      }
    } catch (err) {
      addToast('error', 'Save Failed', err.message || 'Could not save catalog.');
    } finally {
      setSaving(false);
    }
  };

  const activeStatusMeta =
    CATALOG_STATUSES.find((s) => s.value === form.status) || CATALOG_STATUSES[0];

  return (
    <div className="cf-admin-content-inner">
      <ToastContainer toasts={toasts} onClose={removeToast} />

      {/* Topbar */}
      <div className="cf-shopify-topbar">
        <div className="cf-shopify-topbar-left">
          <button
            type="button"
            className="cf-admin-back-chevron-btn"
            onClick={() => navigate('/admin/catalog')}
            title="Back to Catalogs"
            aria-label="Back to Catalogs"
          >
            <ChevronLeft size={18} />
          </button>
          <div className="cf-shopify-title-block">
            <div className="cf-shopify-title-row">
              <h1 className="cf-shopify-page-title">
                {isEditMode ? existingCatalog.name : 'Add New Catalog'}
              </h1>
              <Badge dot variant={activeStatusMeta.variant}>
                {activeStatusMeta.label}
              </Badge>
            </div>
            <p className="cf-bo-page-subtitle">
              {isEditMode
                ? `${productsInCatalog.length} product(s) mapped to this catalog`
                : 'Upload a 5:6 cover photo, enter name, description, and visibility'}
            </p>
          </div>
        </div>

        <div className="cf-shopify-topbar-actions">
          {isEditMode && form.status === 'Active' && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              icon={ExternalLink}
              onClick={() => window.open('/catalog', '_blank')}
            >
              View on Store
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => navigate('/admin/catalog')}
          >
            Cancel
          </Button>
          {(!isEditMode || existingCatalog?.status === 'Draft') ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                icon={Save}
                loading={saving}
                onClick={(e) => handleSubmit(e, 'Draft')}
              >
                Save Draft
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                icon={Save}
                loading={saving}
                onClick={(e) => handleSubmit(e, form.status === 'Archived' ? 'Archived' : 'Active')}
              >
                {isEditMode ? 'Publish Catalog' : 'Create Catalog'}
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant="primary"
              size="sm"
              icon={Save}
              loading={saving}
              onClick={(e) => handleSubmit(e)}
            >
              Save Changes
            </Button>
          )}
        </div>
      </div>

      {/* Single Clean Catalog Editor Card: Left = Cover Photo, Right = Name + Desc + Visibility */}
      <form onSubmit={handleSubmit} className="cf-admin-form-stack">
        <Card>
          <Card.Header
            title="Catalog Details"
            subtitle={`Cover photo requires 5:6 ratio • JPG, PNG, or WEBP up to ${MAX_MEDIA_FILE_MB}MB`}
          />
          <Card.Body>
            <div className="cf-catalog-editor-grid">
              {/* Left: Photo Upload / Replace only */}
              <div className="cf-catalog-photo-col">
                <div className="cf-shopify-media-primary">
                  {form.image ? (
                    <>
                      <img
                        src={form.image}
                        alt={form.name || 'Catalog cover'}
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_CATALOG_IMG;
                        }}
                      />
                      <span className="cf-shopify-cover-badge">Cover</span>
                      <button
                        type="button"
                        className="cf-shopify-media-del"
                        onClick={() => {
                          setCoverFile(null);
                          setRemoveCover(true);
                          updateField('image', '');
                        }}
                        title="Remove cover image"
                      >
                        <X size={13} />
                      </button>
                    </>
                  ) : (
                    <label className="cf-shopify-upload-dropzone is-primary cf-catalog-dropzone">
                      <Upload size={22} />
                      <span>Upload 5:6 Cover</span>
                      <small>JPG, PNG, WEBP • Max {MAX_MEDIA_FILE_MB}MB</small>
                      <input
                        type="file"
                        accept={STOREFRONT_IMAGE_ACCEPT}
                        className="cf-admin-hidden-file-input"
                        onChange={handleCoverUpload}
                      />
                    </label>
                  )}
                </div>

                {form.image && (
                  <label className="cf-admin-upload-label cf-catalog-replace-btn">
                    <RefreshCw size={13} />
                    <span>Replace Photo</span>
                    <input
                      type="file"
                      accept={STOREFRONT_IMAGE_ACCEPT}
                      className="cf-admin-hidden-file-input"
                      onChange={handleCoverUpload}
                    />
                  </label>
                )}
              </div>

              {/* Right: Name + Description + Visibility */}
              <div className="cf-admin-form-stack">
                <div className="cf-ui-form-group">
                  <div className="cf-shopify-tag-header-row">
                    <label className="cf-ui-label">
                      Catalog Name <span style={{ color: 'var(--cf-accent-danger)' }}>*</span>
                    </label>
                    <span
                      className={`cf-shopify-tag-counter ${
                        form.name.length >= MAX_CATALOG_NAME_CHARS ? 'is-limit' : ''
                      }`}
                    >
                      {form.name.length} / {MAX_CATALOG_NAME_CHARS} chars
                    </span>
                  </div>
                  <input
                    type="text"
                    required
                    maxLength={MAX_CATALOG_NAME_CHARS}
                    placeholder="e.g., Winter Tailoring, Resort Linen"
                    value={form.name}
                    onChange={(e) => updateField('name', e.target.value)}
                    className={`cf-ui-input ${errors.name ? 'is-error' : ''}`}
                  />
                  {errors.name && <span className="cf-ui-input-error">{errors.name}</span>}
                </div>

                <div className="cf-ui-form-group">
                  <div className="cf-shopify-tag-header-row">
                    <label className="cf-ui-label">
                      Description <span style={{ color: 'var(--cf-accent-danger)' }}>*</span>
                    </label>
                    <span
                      className={`cf-shopify-tag-counter ${
                        form.description.length >= MAX_CATALOG_DESC_CHARS ? 'is-limit' : ''
                      }`}
                    >
                      {form.description.length} / {MAX_CATALOG_DESC_CHARS} chars
                    </span>
                  </div>
                  <Textarea
                    rows={3}
                    maxLength={MAX_CATALOG_DESC_CHARS}
                    placeholder="Short editorial description shown to storefront visitors..."
                    value={form.description}
                    onChange={(e) => updateField('description', e.target.value)}
                    error={errors.description}
                  />
                </div>

                <div className="cf-ui-form-group">
                  <label className="cf-ui-label">Visibility</label>
                  <div
                    className="cf-catalog-visibility-row"
                    role="radiogroup"
                    aria-label="Catalog visibility"
                  >
                    {CATALOG_VISIBILITY_OPTIONS.map((s) => {
                      const isSelected = form.status === s.value;
                      return (
                        <button
                          key={s.value}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          className={`cf-shopify-status-row cf-catalog-vis-option ${
                            isSelected ? 'is-selected' : ''
                          }`}
                          onClick={() => handleVisibilityChange(s.value)}
                        >
                          <span className="cf-shopify-status-radio" aria-hidden="true" />
                          <div className="cf-shopify-status-copy">
                            <div className="cf-shopify-status-title-row">
                              <span className="cf-shopify-status-name">{s.label}</span>
                              <span className={`cf-shopify-status-dot is-${s.variant}`} />
                            </div>
                            <span className="cf-shopify-status-desc">{s.description}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div
                    className={`cf-catalog-vis-note ${
                      form.status === 'Archived' ? 'is-warning' : ''
                    }`}
                  >
                    <AlertTriangle size={14} />
                    <span>
                      {form.status === 'Archived'
                        ? 'Archived catalogs are hidden from the storefront, and all products inside them will also stay hidden. Shift products to another catalog first if you want them visible.'
                        : form.status === 'Draft'
                          ? 'Draft catalogs are saved privately in admin and not yet published to the storefront.'
                          : 'Note: Archiving a catalog will also hide its assigned products from the storefront unless you shift them to another catalog first.'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </Card.Body>
        </Card>

        {/* Bottom Paginated Catalog Products Table (Edit mode only) */}
        {isEditMode && (
          <Card>
            <Card.Header
              title={`Catalog Products (${totalProductsInCatalog})`}
              subtitle="Click any product row to open its edit page"
              action={
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  icon={Plus}
                  onClick={() => navigate('/admin/inventory/new')}
                >
                  Add Product
                </Button>
              }
            />
            <Card.Body style={{ padding: 0 }}>
              <Table
                className="is-embedded"
                keyField="id"
                data={paginatedProducts}
                onRowClick={(row) => navigate(`/admin/inventory/${row.id}/edit`)}
                emptyMessage="No products are assigned to this catalog yet."
                pagination={{
                  currentPage,
                  pageSize,
                  totalItems: totalProductsInCatalog,
                  onPageChange: setCurrentPage,
                  onPageSizeChange: (nextSize) => {
                    setPageSize(nextSize);
                    setCurrentPage(1);
                  },
                  pageSizeOptions: [10, 20, 50, 100],
                }}
                columns={[
                  {
                    key: 'srNo',
                    label: 'Sr. No.',
                    width: '74px',
                    render: (_, __, rowIndex) => (
                      <span className="cf-admin-inv-sub" style={{ fontWeight: 600 }}>
                        {(currentPage - 1) * pageSize + rowIndex + 1}
                      </span>
                    ),
                  },
                  {
                    key: 'sku',
                    label: 'SKU',
                    render: (val) => <Badge variant="mono">{val}</Badge>,
                  },
                  {
                    key: 'title',
                    label: 'Product',
                    render: (val, row) => (
                      <div className="cf-admin-inv-prod-cell">
                        <img src={row.imageUrl} alt={val} className="cf-admin-inv-thumb" />
                        <div style={{ minWidth: 0 }}>
                          <div className="cf-admin-inv-title">{val}</div>
                          <div className="cf-admin-inv-sub">{row.supplier || 'CartFlow Atelier'}</div>
                        </div>
                      </div>
                    ),
                  },
                  {
                    key: 'price',
                    label: 'Price',
                    render: (val) => <strong>₹{Number(val).toLocaleString('en-IN')}</strong>,
                  },
                  {
                    key: 'stockCount',
                    label: 'Stock',
                    render: (_, row) => {
                      const totalStock = getTotalVariantStock(row);
                      const st = getStockStatus(row);
                      return (
                        <div className="cf-admin-inv-variant-top">
                          <strong>{totalStock} units</strong>
                          <Badge dot size="sm" variant={st.variant}>
                            {st.label}
                          </Badge>
                        </div>
                      );
                    },
                  },
                  {
                    key: 'status',
                    label: 'Status',
                    render: (val) => {
                      const meta = getProductStatusMeta(val || 'Active');
                      return (
                        <Badge dot size="sm" variant={meta.variant}>
                          {meta.label}
                        </Badge>
                      );
                    },
                  },
                ]}
              />
            </Card.Body>
          </Card>
        )}
      </form>

      {/* Hide Catalog Guard Modal (shift products first or hide all) */}
      <Modal
        isOpen={hideModalOpen}
        onClose={() => setHideModalOpen(false)}
        icon={AlertTriangle}
        title={`Hide "${existingCatalog?.name}" Catalog?`}
        subtitle={`${productsInCatalog.length} product(s) are currently assigned to this catalog`}
        maxWidth="510px"
      >
        <div className="cf-admin-form-stack">
          <div className="cf-shopify-status-warn-box is-warning">
            <p className="cf-shopify-status-warn-main">
              Hiding this catalog will also hide all {productsInCatalog.length} product(s) inside it
              from the storefront.
            </p>
            <p className="cf-shopify-status-warn-tip">
              Recommended: Shift these products to another active catalog before hiding, or confirm
              below if you want to hide all of them too.
            </p>
          </div>

          {otherActiveCatalogs.length > 0 && (
            <Select
              label="Shift all products to another catalog"
              value={shiftTargetCatalog}
              onChange={(e) => setShiftTargetCatalog(e.target.value)}
              options={otherActiveCatalogs.map((c) => ({ value: c.name, label: c.name }))}
            />
          )}

          <div className="cf-shopify-status-modal-actions">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setHideModalOpen(false)}
            >
              Cancel
            </Button>
            <div className="cf-shopify-status-modal-right">
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={handleHideCatalogAndProducts}
              >
                Hide Catalog & Products
              </Button>
              {otherActiveCatalogs.length > 0 && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={handleShiftAndHide}
                >
                  Shift & Hide Catalog
                </Button>
              )}
            </div>
          </div>
        </div>
      </Modal>
    </div>
  );
}
