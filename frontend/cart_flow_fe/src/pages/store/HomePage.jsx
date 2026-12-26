import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ShoppingBag,
  Eye,
  Award,
  Feather,
  Scissors,
  Check,
  Mail,
  Layers,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import {
  listStorefrontCatalogsApi,
  listStorefrontProductsApi,
  mapStorefrontProduct,
} from '../../services/catalogApi';
import { useCart } from '../../context/CartContext';
import { Button, Badge, ProductCard, Input, WaveLoader, stripHtmlTags } from '../../components/ui';
import EmptyState from '../../components/common/EmptyState';
import './StorePages.css';

const HERO_SLIDES = [
  {
    id: 1,
    kicker: 'SUMMER CAPSULE 2026',
    title: 'THE OLD MONEY EDIT',
    subtitle: 'Signature Gurkha trousers, textured Cuban knit polos, and bespoke Italian blazers.',
    primaryBtn: { text: 'Shop Collection', link: '/shop' },
    secondaryBtn: { text: 'Explore Drops', link: '/shop?cat=Old Money' },
    image: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=2000&q=85',
  },
  {
    id: 2,
    kicker: '100% FRENCH FLAX',
    title: 'ARCHITECTURAL LINEN',
    subtitle: 'Stone-washed Normandy linen overshirts engineered for effortless coastal drape.',
    primaryBtn: { text: 'Shop Linen', link: '/shop?cat=Linen & Resort' },
    secondaryBtn: { text: 'View Resort Edits', link: '/shop?cat=Linen & Resort' },
    image: 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=2000&q=85',
  },
  {
    id: 3,
    kicker: 'ITALIAN ATELIER',
    title: 'QUIET LUXURY FOOTWEAR',
    subtitle: 'Hand-burnished calf suede tassel loafers built on Goodyear-welted soles.',
    primaryBtn: { text: 'Shop Footwear', link: '/shop?cat=Footwear' },
    secondaryBtn: { text: 'All Collections', link: '/shop' },
    image: 'https://images.unsplash.com/photo-1533867617858-e7b97e060509?auto=format&fit=crop&w=2000&q=85',
  },
];

const FALLBACK_CATALOG_IMAGE = '/placeholder-catalog.svg';

export default function HomePage() {
  const { addToCart } = useCart();
  const [activeSlide, setActiveSlide] = useState(0);
  const [addedItemNotice, setAddedItemNotice] = useState(null);
  const [vipEmail, setVipEmail] = useState('');
  const [vipSubscribed, setVipSubscribed] = useState(false);
  const [catalogItems, setCatalogItems] = useState([]);
  const [storeProducts, setStoreProducts] = useState([]);
  const [totalProductsCount, setTotalProductsCount] = useState(0);
  const [loadingStore, setLoadingStore] = useState(true);
  const [storeError, setStoreError] = useState('');

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6000);
    return () => clearInterval(timer);
  }, []);

  const loadStorefront = () => {
    setLoadingStore(true);
    setStoreError('');
    Promise.all([
      listStorefrontCatalogsApi({ page_size: 10 }),
      listStorefrontProductsApi({ page_size: 8 }),
    ])
      .then(([catRes, prodRes]) => {
        const catRows = Array.isArray(catRes?.data) ? catRes.data : [];
        const prodRows = Array.isArray(prodRes?.data) ? prodRes.data : [];
        setCatalogItems(
          catRows.map((c) => ({
            id: c.id,
            name: c.name || '',
            category: c.name || '',
            itemCount: `${c.product_count ?? 0} Pieces`,
            image: c.banner_image || FALLBACK_CATALOG_IMAGE,
            fallback: FALLBACK_CATALOG_IMAGE,
          }))
        );
        setStoreProducts(prodRows.map(mapStorefrontProduct).filter(Boolean));
        setTotalProductsCount(prodRes?.meta?.count ?? prodRows.length);
      })
      .catch((err) => {
        setStoreError(err?.message || 'Could not load storefront data. Please try again.');
      })
      .finally(() => {
        setLoadingStore(false);
      });
  };

  useEffect(() => {
    loadStorefront();
  }, []);

  const handleQuickAdd = (product) => {
    addToCart(product, 1);
    setAddedItemNotice(product.id);
    setTimeout(() => {
      setAddedItemNotice(null);
    }, 1800);
  };

  const handleVipSubmit = (e) => {
    e.preventDefault();
    if (vipEmail.trim()) {
      setVipSubscribed(true);
      setTimeout(() => setVipSubscribed(false), 5000);
      setVipEmail('');
    }
  };

  const spotlightProduct = storeProducts[0] || null;

  return (
    <div className="cf-store-page">
      {/* 1. Snitch / Shopify Minimal Luxury Hero Section */}
      <section className="cf-snitch-hero">
        <div className="cf-snitch-hero-media">
          {HERO_SLIDES.map((slide, idx) => (
            <img
              key={slide.id}
              src={slide.image}
              alt={slide.title}
              className={`cf-snitch-hero-img ${idx === activeSlide ? 'is-active' : ''}`}
            />
          ))}
          <div className="cf-snitch-hero-overlay" />
        </div>

        <div className="cf-store-container cf-snitch-hero-content">
          <div className="cf-snitch-hero-card">
            <span className="cf-snitch-kicker">{HERO_SLIDES[activeSlide].kicker}</span>
            <h1 className="cf-snitch-title">{HERO_SLIDES[activeSlide].title}</h1>
            <p className="cf-snitch-subtitle">{HERO_SLIDES[activeSlide].subtitle}</p>

            <div className="cf-snitch-btn-row">
              <Link to={HERO_SLIDES[activeSlide].primaryBtn.link}>
                <Button variant="primary" size="lg" iconRight={ArrowRight}>
                  {HERO_SLIDES[activeSlide].primaryBtn.text}
                </Button>
              </Link>
              <Link to={HERO_SLIDES[activeSlide].secondaryBtn.link}>
                <Button variant="secondary" size="lg">
                  {HERO_SLIDES[activeSlide].secondaryBtn.text}
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Minimalist Slide Indicators */}
        <div className="cf-snitch-indicators">
          {HERO_SLIDES.map((_, idx) => (
            <button
              key={idx}
              type="button"
              className={`cf-snitch-dot ${idx === activeSlide ? 'is-active' : ''}`}
              onClick={() => setActiveSlide(idx)}
              aria-label={`Slide ${idx + 1}`}
            />
          ))}
        </div>
      </section>

      {/* 2. Snitch-Inspired Ticker Strip */}
      <div className="cf-snitch-ticker">
        <div className="cf-ticker-track">
          <span>OLD MONEY CLASSICS • BESPOKE ITALIAN CUT • 100% FRENCH LINEN • COMPLIMENTARY EXPRESS SHIPPING • LIMITED BATCH DROPS • PREMIUM HANDCRAFTED APPAREL • OLD MONEY CLASSICS • BESPOKE ITALIAN CUT •</span>
        </div>
      </div>

      {/* 3. Clean Studio Apparel Catalog Showcase (5 Items in 1 Row) */}
      <section className="cf-store-section cf-store-container">
        <div className="cf-section-title-row">
          <div>
            <span className="cf-section-pretitle">The Wardrobe Edit</span>
            <h2 className="cf-section-headline">Shop by Catalog</h2>
          </div>

          <Link to="/catalog" className="cf-section-view-all">
            Browse All Catalogs <ArrowRight size={14} />
          </Link>
        </div>

        {loadingStore ? (
          <div style={{ padding: '3rem 1rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem', color: 'var(--cf-text-muted)' }}>
            <WaveLoader size="md" variant="primary" />
            <span style={{ fontSize: '0.85rem', fontWeight: 500 }}>Loading catalogs...</span>
          </div>
        ) : storeError ? (
          <EmptyState
            icon={AlertCircle}
            title="Could Not Load Catalogs"
            description={storeError}
            actionLabel="Retry"
            onAction={loadStorefront}
          />
        ) : catalogItems.length === 0 ? (
          <EmptyState
            icon={Layers}
            title="No Catalogs Available"
            description="New curated collections will appear here once published."
          />
        ) : (
          <div className="cf-catalog-showcase-grid">
            {catalogItems.map((item) => (
              <Link
                key={item.id}
                to={`/shop?cat=${encodeURIComponent(item.category)}`}
                className="cf-catalog-card"
              >
                <div className="cf-catalog-img-wrap">
                  <img
                    src={item.image}
                    alt={item.name}
                    loading="lazy"
                    onError={(e) => {
                      if (item.fallback) e.currentTarget.src = item.fallback;
                    }}
                  />
                </div>
                <div className="cf-catalog-meta">
                  <h3 className="cf-catalog-name">{item.name}</h3>
                  <span className="cf-catalog-count">
                    {item.itemCount} <ArrowRight size={11} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* 4. Trending Drops: 4-Column Sleek Compact Grid */}
      <section className="cf-store-section cf-store-container">
        <div className="cf-section-title-row">
          <div>
            <span className="cf-section-pretitle">The New Arrival Drop</span>
            <h2 className="cf-section-headline">Trending Essentials</h2>
          </div>
          <Link to="/shop" className="cf-section-view-all">
            View All ({totalProductsCount}) <ArrowRight size={14} />
          </Link>
        </div>

        {/* 4 Cards in 1 Row (Compact & Modern) */}
        {loadingStore ? (
          <div style={{ padding: '3rem 1rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem', color: 'var(--cf-text-muted)' }}>
            <WaveLoader size="md" variant="primary" />
            <span style={{ fontSize: '0.85rem', fontWeight: 500 }}>Loading trending drops...</span>
          </div>
        ) : storeError ? (
          <EmptyState
            icon={AlertCircle}
            title="Could Not Load Products"
            description={storeError}
            actionLabel="Retry"
            onAction={loadStorefront}
          />
        ) : storeProducts.length === 0 ? (
          <EmptyState
            icon={ShoppingBag}
            title="No Products Available"
            description="Active storefront pieces will appear here as soon as they are listed."
          />
        ) : (
          <div className="cf-products-compact-grid">
            {storeProducts.slice(0, 8).map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onQuickAdd={handleQuickAdd}
                isAdded={addedItemNotice === product.id}
              />
            ))}
          </div>
        )}
      </section>

      {/* 5. NEW: Architectural Spotlight Capsule Feature */}
      {spotlightProduct && (
        <section className="cf-store-container cf-spotlight-section">
        <div className="cf-spotlight-card">
          <div className="cf-spotlight-media">
            <img
              src={spotlightProduct.imageUrl}
              alt={spotlightProduct.title}
              className="cf-spotlight-img"
            />
            <div className="cf-spotlight-badge-float">
              <Badge variant="primary">CAPSULE HIGHLIGHT</Badge>
            </div>
          </div>

          <div className="cf-spotlight-content">
            {spotlightProduct.tags?.[0] && (
              <span className="cf-spotlight-tag">
                {spotlightProduct.tags[0].toUpperCase()}
              </span>
            )}
            <h3 className="cf-spotlight-title">{spotlightProduct.title}</h3>
            {(spotlightProduct.shortDescription || stripHtmlTags(spotlightProduct.description)) && (
              <p className="cf-spotlight-desc">
                {spotlightProduct.shortDescription || stripHtmlTags(spotlightProduct.description)}
              </p>
            )}

            <div className="cf-spotlight-specs">
              <div className="cf-spec-item">
                <span className="cf-spec-label">Catalog</span>
                <span className="cf-spec-value">{spotlightProduct.category || '—'}</span>
              </div>
              <div className="cf-spec-item">
                <span className="cf-spec-label">Sizes</span>
                <span className="cf-spec-value">{spotlightProduct.sizes?.join(', ') || '—'}</span>
              </div>
              <div className="cf-spec-item">
                <span className="cf-spec-label">Colors</span>
                <span className="cf-spec-value">
                  {spotlightProduct.colors?.length > 0
                    ? `${spotlightProduct.colors.length} shade(s)`
                    : 'Standard'}
                </span>
              </div>
              <div className="cf-spec-item">
                <span className="cf-spec-label">Availability</span>
                <span className="cf-spec-value">
                  {spotlightProduct.inStock ? 'In Stock' : 'Out of Stock'}
                </span>
              </div>
            </div>

            <div className="cf-spotlight-pricing-row">
              <div>
                <span className="cf-spotlight-price">₹{spotlightProduct.price.toLocaleString('en-IN')}</span>
                {spotlightProduct.originalPrice && (
                  <span className="cf-spotlight-orig">₹{spotlightProduct.originalPrice.toLocaleString('en-IN')}</span>
                )}
              </div>

              <div className="cf-spotlight-actions">
                <Button
                  variant="primary"
                  size="md"
                  icon={addedItemNotice === spotlightProduct.id ? Check : ShoppingBag}
                  onClick={() => handleQuickAdd(spotlightProduct)}
                >
                  {addedItemNotice === spotlightProduct.id ? 'Added to Bag' : 'Quick Add'}
                </Button>
                <Link to={`/product/${spotlightProduct.id}`}>
                  <Button variant="outline" size="md" iconRight={Eye}>
                    Details
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* 6. NEW: Shop by Fabric / Textile Architecture */}
      <section className="cf-store-section cf-store-container">
        <div className="cf-section-title-row">
          <div>
            <span className="cf-section-pretitle">Tactile Materials</span>
            <h2 className="cf-section-headline">Shop by Premium Textile</h2>
          </div>
          <Link to="/shop" className="cf-section-view-all">
            Textile Guide <ArrowRight size={14} />
          </Link>
        </div>

        <div className="cf-fabrics-grid">
          <Link to="/shop?cat=Linen & Resort" className="cf-fabric-card">
            <div className="cf-fabric-icon-box">
              <Feather size={22} />
            </div>
            <span className="cf-fabric-origin">NORMANDY, FRANCE</span>
            <h4 className="cf-fabric-name">100% French Linen</h4>
            <p className="cf-fabric-desc">
              Stone-washed flax linen offering unmatched airy breathability and relaxed fluid draping.
            </p>
            <span className="cf-fabric-link-cta">
              Explore Linen Drops <ArrowRight size={13} />
            </span>
          </Link>

          <Link to="/shop?cat=Formal & Suiting" className="cf-fabric-card">
            <div className="cf-fabric-icon-box">
              <Scissors size={22} />
            </div>
            <span className="cf-fabric-origin">NAPLES, ITALY</span>
            <h4 className="cf-fabric-name">High-Twist Tropical Wool</h4>
            <p className="cf-fabric-desc">
              Wrinkle-resistant fine fibers engineered for sharp suiting that maintains structure all day.
            </p>
            <span className="cf-fabric-link-cta">
              Explore Suiting <ArrowRight size={13} />
            </span>
          </Link>

          <Link to="/shop?cat=Old Money" className="cf-fabric-card">
            <div className="cf-fabric-icon-box">
              <Award size={22} />
            </div>
            <span className="cf-fabric-origin">NILE DELTA, EGYPT</span>
            <h4 className="cf-fabric-name">Combed Egyptian Cotton</h4>
            <p className="cf-fabric-desc">
              Extra-long staple yarn offering silky handfeel, rich luster, and remarkable tactile durability.
            </p>
            <span className="cf-fabric-link-cta">
              Explore Knit Polos <ArrowRight size={13} />
            </span>
          </Link>

          <Link to="/shop?cat=Co-Ords" className="cf-fabric-card">
            <div className="cf-fabric-icon-box">
              <Layers size={22} />
            </div>
            <span className="cf-fabric-origin">LYON, FRANCE</span>
            <h4 className="cf-fabric-name">450 GSM French Terry</h4>
            <p className="cf-fabric-desc">
              Heavyweight looped-back cotton for dense oversized hoodies and slouchy structural co-ords.
            </p>
            <span className="cf-fabric-link-cta">
              Explore Heavy Terry <ArrowRight size={13} />
            </span>
          </Link>
        </div>
      </section>

      {/* 7. Snitch-Inspired Promo Promo Banner */}
      <section className="cf-store-container cf-promo-callout-wrap">
        <div className="cf-promo-callout-box">
          <div className="cf-promo-callout-content">
            <span className="cf-promo-pill">LIMITED TIME OFFER</span>
            <h3>CLAIM 15% OFF YOUR FIRST CAPSULE</h3>
            <p>Use code <strong>ROYAL15</strong> at checkout. Valid on all Old Money & Tailored Drops.</p>
          </div>
          <Link to="/shop">
            <Button variant="primary" size="lg" iconRight={ArrowRight}>
              Claim Promo & Shop
            </Button>
          </Link>
        </div>
      </section>

      {/* 8. VIP Drop Radar / Newsletter Box */}
      <section className="cf-store-container">
        <div className="cf-drop-radar-box">
          <Badge variant="primary">EXCLUSIVE ACCESS</Badge>
          <h3>Join The CartFlow Drop Radar</h3>
          <p>
            Gain 1-hour early access to limited weekly Friday drops, secret capsule releases, and invitations to private VIP events.
          </p>

          {vipSubscribed ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                color: 'var(--cf-accent-success)',
                fontWeight: 700,
                fontSize: '0.95rem',
              }}
            >
              <CheckCircle2 size={18} />
              <span>You're on the VIP Radar. Check your inbox for your 15% welcome code!</span>
            </div>
          ) : (
            <form onSubmit={handleVipSubmit} className="cf-drop-radar-form">
              <Input
                type="email"
                required
                placeholder="Enter your VIP email address..."
                icon={Mail}
                value={vipEmail}
                onChange={(e) => setVipEmail(e.target.value)}
              />
              <Button type="submit" variant="primary" size="md" iconRight={ArrowRight}>
                Join Radar
              </Button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
}
