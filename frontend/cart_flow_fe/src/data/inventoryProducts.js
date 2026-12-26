export const MAX_PRODUCT_TAGS_CHARS = 200;

const CATALOG_TAG_SUGGESTIONS = {
  'old money': ['Old Money', 'Quiet Luxury', 'Heritage', 'Polo', 'Combed Cotton', 'Pique', 'Classic', 'Resort', 'Menswear', 'Tailored'],
  'knitwear & sweaters': ['Knitwear', 'Cable Knit', 'Mock Neck', 'Crew Neck', 'Winter Edit', 'Peruvian Cotton', 'Ribbed', 'Layering', 'Warm', 'Menswear'],
  'formal & suiting': ['Formal Wear', 'Suiting', 'Blazers', 'Shirts', 'Italian Cotton', 'Micro Check', 'Double Breasted', 'Tailored', 'Evening', 'Office Wear'],
  'linen & resort': ['Linen', 'Resort', 'Summer', 'Breathable', 'Flax Linen', 'Overshirt', 'Cuban Collar', 'Vacation', 'Relaxed Fit', 'Lightweight'],
  trousers: ['Trousers', 'Gurkha', 'Pleated', 'Straight Cut', 'High Rise', 'Tailored', 'Chinos', 'Bottomwear', 'Formal', 'Smart Casual'],
  'co-ords': ['Co-Ords', 'Fleece', 'Shacket', 'Loungewear', 'Streetwear', 'Twill', 'Minimal', 'Matched Set', 'Oversized', 'Urban'],
  footwear: ['Footwear', 'Suede', 'Loafers', 'Tassel Loafers', 'Handcrafted', 'Leather Sole', 'Goodyear Welt', 'Italian Suede', 'Luxury', 'Formal Shoes'],
};

export const PRODUCT_STATUSES = [
  { value: 'Active', label: 'Active', description: 'Live and visible on storefront', variant: 'completed' },
  { value: 'Draft', label: 'Draft', description: 'Work in progress, not published to storefront', variant: 'neutral' },
  { value: 'Private', label: 'Private', description: 'Hidden from public storefront listings', variant: 'warning' },
  { value: 'Closed', label: 'Closed', description: 'Archived / discontinued, not for sale', variant: 'failed' },
];

export const PRESET_SIZES = [
  'S', 'M', 'L', 'XL', 'XXL',
  '38R', '40R', '42R', '44R',
  '30', '32', '34', '36',
  '40', '41', '42', '43', '44',
];

export const PRESET_COLORS = [
  { name: 'Royal Navy', hex: '#003f7f' },
  { name: 'Obsidian', hex: '#0f172a' },
  { name: 'Slate', hex: '#334155' },
  { name: 'Charcoal', hex: '#1c1917' },
  { name: 'Sandstone', hex: '#d6d3d1' },
  { name: 'Silver Mist', hex: '#e2e8f0' },
  { name: 'Ecru Cream', hex: '#e2ded5' },
  { name: 'Pure White', hex: '#ffffff' },
  { name: 'Ice Blue', hex: '#bfdbfe' },
  { name: 'Sky Blue', hex: '#93c5fd' },
  { name: 'Sage', hex: '#dcfce7' },
  { name: 'Forest Olive', hex: '#14532d' },
  { name: 'Espresso', hex: '#443831' },
];

export const NO_COLOR_VALUE = 'no-color';

const HEX_NAME_MAP = new Map(
  PRESET_COLORS.map((c) => [c.hex.toLowerCase(), c.name])
);

export function normalizeColorHex(color) {
  if (!color) return '#0f172a';
  if (typeof color === 'object') return String(color.hex || '#0f172a').toLowerCase();
  const str = String(color).toLowerCase();
  return str === NO_COLOR_VALUE ? NO_COLOR_VALUE : str;
}

export function getColorLabel(hex) {
  const normalized = normalizeColorHex(hex);
  if (normalized === NO_COLOR_VALUE) return 'No Color';
  return HEX_NAME_MAP.get(normalized) || normalized.toUpperCase();
}

export function getTotalVariantStock(product) {
  if (Array.isArray(product?.variants) && product.variants.length > 0) {
    return product.variants.reduce((sum, v) => sum + Math.max(0, Number(v.qty) || 0), 0);
  }
  return Math.max(0, Number(product?.stockCount) || 0);
}

export function deriveSizesAndColors(variants = [], fallbackSizes = ['M'], fallbackColors = ['#0f172a']) {
  if (!Array.isArray(variants) || variants.length === 0) {
    return {
      sizes: fallbackSizes,
      colors: fallbackColors.map(normalizeColorHex),
    };
  }
  const sizeSet = new Set();
  const colorSet = new Set();
  variants.forEach((v) => {
    if (v.size) sizeSet.add(v.size);
    if (v.color) colorSet.add(normalizeColorHex(v.color));
  });
  return {
    sizes: sizeSet.size > 0 ? Array.from(sizeSet) : fallbackSizes,
    colors: colorSet.size > 0 ? Array.from(colorSet) : fallbackColors.map(normalizeColorHex),
  };
}

export const DEFAULT_CARE_POINTS = [
  {
    title: 'Washing',
    description: 'Machine wash cold on delicate cycle or dry clean for best longevity.',
  },
  {
    title: 'Drying',
    description: 'Lay flat to dry in shade. Avoid tumble dry to preserve natural fibers.',
  },
  {
    title: 'Ironing',
    description: 'Warm steam iron inside-out while garment is slightly damp.',
  },
  {
    title: 'Storage',
    description: 'Hang on wide-shouldered wooden hangers to maintain collar and shoulder line.',
  },
];

export function normalizeCarePoints(careList, legacyCareObj) {
  if (Array.isArray(careList)) {
    return careList.map((item) => ({
      title: String(item?.title || '').trim(),
      description: String(item?.description || '').trim(),
    }));
  }
  if (legacyCareObj && typeof legacyCareObj === 'object') {
    const mapped = [
      { title: 'Washing', description: legacyCareObj.washing },
      { title: 'Drying', description: legacyCareObj.drying },
      { title: 'Ironing', description: legacyCareObj.ironing },
      { title: 'Storage', description: legacyCareObj.storage },
    ].filter((pt) => pt.description);
    if (mapped.length > 0) return mapped;
  }
  return DEFAULT_CARE_POINTS.map((pt) => ({ ...pt }));
}

export const DEFAULT_PRODUCT_FAQS = [
  {
    q: 'How does the sizing run for this piece?',
    a: 'It is tailored for a clean, true-to-size silhouette. Choose your regular size, or refer to the Size Chart for exact measurements.',
  },
  {
    q: 'What is the fabric care and washing procedure?',
    a: 'Machine wash cold on a delicate cycle with mild detergent or dry clean. Lay flat in shade to dry and steam lightly inside-out.',
  },
  {
    q: 'How can I exchange or return if the fit is not right?',
    a: 'We offer a 7-day complimentary doorstep exchange and return pickup across 19,000+ pincodes.',
  },
];

export function getProductOrdersSample(product) {
  if (!product) return [];
  const customers = [
    'Aarav Singhania',
    'Vikramaditya Roy',
    'Kabir Malhotra',
    'Rohan Khanna',
    'Diya Sharma',
    'Meera Nair',
  ];
  const statuses = ['Delivered', 'Shipped', 'Delivered', 'Processing', 'Delivered', 'Shipped'];
  const sizes = product.sizes?.length ? product.sizes : ['M'];
  const colors = product.colors?.length ? product.colors : ['#0f172a'];
  const totalOrders = Math.min(8, Math.max(2, Math.min(Number(product.orderCount || 3), 8)));

  return Array.from({ length: totalOrders }, (_, idx) => {
    const qty = idx % 3 === 0 ? 2 : 1;
    const size = sizes[idx % sizes.length];
    const color = colors[idx % colors.length];
    const day = Math.max(10, 26 - idx * 2);
    return {
      id: `CF-${99450 - (product.id * 11 + idx)}`,
      customer: customers[(product.id + idx) % customers.length],
      variant: `${size} • ${getColorLabel(color)}`,
      qty,
      total: (Number(product.price) || 0) * qty,
      status: statuses[idx % statuses.length],
      date: `${day} Nov 2026`,
    };
  });
}

export function getProductStatusMeta(status) {
  return (
    PRODUCT_STATUSES.find((s) => s.value === status) ||
    PRODUCT_STATUSES[0]
  );
}

export function getStockStatus(product) {
  const count = getTotalVariantStock(product);
  const reorder = Number(product.reorderLevel ?? 10);
  if (count <= 0) {
    return { key: 'out', label: 'Out of Stock', variant: 'failed' };
  }
  if (count <= reorder) {
    return { key: 'low', label: 'Low Stock', variant: 'warning' };
  }
  return { key: 'healthy', label: 'In Stock', variant: 'completed' };
}

export function getCatalogTagSuggestions(catalogName, productsList = []) {
  const suggested =
    CATALOG_TAG_SUGGESTIONS[String(catalogName || '').toLowerCase()] || [];

  const seen = new Set();
  const result = [];

  const pushTag = (raw) => {
    const clean = String(raw || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(clean);
  };

  suggested.forEach(pushTag);
  (Array.isArray(productsList) ? productsList : []).forEach((p) => {
    if (String(p.category || '').toLowerCase() === String(catalogName || '').toLowerCase()) {
      (p.tags || []).forEach(pushTag);
    }
  });

  return result.slice(0, 10);
}

export const STOREFRONT_IMAGE_ACCEPT = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';
const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_IMAGE_EXT_RE = /\.(jpe?g|png|webp)$/i;

function getImageDimensions(src) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function readFilesAsDataUrls(fileList) {
  const files = Array.from(fileList || []);
  return Promise.all(
    files.map(
      (file) =>
        new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => resolve('');
          reader.readAsDataURL(file);
        })
    )
  ).then((urls) => urls.filter(Boolean));
}

export async function validateStorefrontImageFiles(
  fileList,
  { maxFileMb = 5, targetRatio = 5 / 6, ratioTolerance = 0.02 } = {}
) {
  const rawFiles = Array.from(fileList || []);
  const maxBytes = maxFileMb * 1024 * 1024;
  const validFiles = [];
  let invalidTypeCount = 0;
  let oversizedCount = 0;

  rawFiles.forEach((file) => {
    const mimeOk = ALLOWED_IMAGE_MIME_TYPES.has((file.type || '').toLowerCase());
    const extOk = ALLOWED_IMAGE_EXT_RE.test(file.name || '');
    if (!mimeOk && !extOk) {
      invalidTypeCount += 1;
      return;
    }
    if (file.size > maxBytes) {
      oversizedCount += 1;
      return;
    }
    validFiles.push(file);
  });

  if (validFiles.length === 0) {
    return { validUrls: [], invalidTypeCount, oversizedCount, invalidRatioCount: 0 };
  }

  const urls = await readFilesAsDataUrls(validFiles);
  if (!targetRatio) {
    return { validUrls: urls, invalidTypeCount, oversizedCount, invalidRatioCount: 0 };
  }

  const checks = await Promise.all(
    urls.map(async (url) => {
      const dims = await getImageDimensions(url);
      if (!dims || !dims.width || !dims.height) return { url, valid: false };
      const ratio = dims.width / dims.height;
      return { url, valid: Math.abs(ratio - targetRatio) <= ratioTolerance };
    })
  );

  const validUrls = checks.filter((c) => c.valid).map((c) => c.url);
  const invalidRatioCount = checks.length - validUrls.length;

  return { validUrls, invalidTypeCount, oversizedCount, invalidRatioCount };
}

