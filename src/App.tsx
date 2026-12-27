import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  ArrowRight,
  Check,
  ClipboardList,
  LayoutGrid,
  Lock,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react';
import {
  AGE_CHIPS,
  BRAND_EMBLEM_URL,
  DEITY_CHIPS,
  GENDER_TABS,
  HERO_IMAGE_URL,
  PANTHEON_DEITIES,
  PRODUCTS,
  SACRED_MOTIFS,
  YANTRA_DUO_PACK,
} from './data/catalog';
import type {
  AgeTier,
  BagItem,
  DeityGroup,
  GenderFilter,
  MotifId,
  OrderRecord,
  Product,
  ShippingDetails,
} from './types';
import {
  HeroGeometryIcon,
  ImageWithFallback,
  PantheonConcentricIcon,
  SacredMotifIcon,
} from './components/SacredMotifSvg';
import { ProductDetailModal } from './components/ProductDetailModal';
import { BagDrawer } from './components/BagDrawer';
import { AdminOrdersModal } from './components/AdminOrdersModal';
import { auth, googleProvider } from './firebase';
import {
  checkIsAdmin,
  createOrderInFirestore,
  subscribeCustomerOrders,
} from './services/orderService';

const BAG_STORAGE_KEY = 'sanatan_sutra_bag_v1';

function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [genderFilter, setGenderFilter] = useState<GenderFilter>('all');
  const [ageFilter, setAgeFilter] = useState<AgeTier>('all');
  const [deityFilter, setDeityFilter] = useState<DeityGroup>('all');
  const [motifFilter, setMotifFilter] = useState<MotifId | 'all'>('all');

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [isBagOpen, setIsBagOpen] = useState<boolean>(false);
  const [isAdminOpen, setIsAdminOpen] = useState<boolean>(false);
  const [bagItems, setBagItems] = useState<BagItem[]>(() => readStoredJson<BagItem[]>(BAG_STORAGE_KEY, []));
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string>('');
  const [emblemFailed, setEmblemFailed] = useState<boolean>(false);
  const [bagPromptEmpty, setBagPromptEmpty] = useState<boolean>(false);

  const toastTimerRef = useRef<number | null>(null);
  const emptyPromptTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(bagItems));
    } catch {
      // Ignore storage quota errors
    }
  }, [bagItems]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        void checkIsAdmin(currentUser).then(setIsAdmin);
      } else {
        setIsAdmin(false);
        setOrders([]);
      }
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user) return;
    const unsub = subscribeCustomerOrders(
      user.uid,
      (loaded) => setOrders(loaded),
      (err) => showToast(err.message.includes('permission') ? 'Please sign in again to sync orders' : 'Could not load orders'),
    );
    return unsub;
  }, [authReady, user?.uid]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (emptyPromptTimerRef.current) window.clearTimeout(emptyPromptTimerRef.current);
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage('');
    }, 2200);
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const filteredProducts = useMemo(() => {
    return PRODUCTS.filter((product) => {
      const matchGender = genderFilter === 'all' || product.gender === genderFilter;
      const matchAge = ageFilter === 'all' || product.ageTiers.includes(ageFilter);
      const matchDeity = deityFilter === 'all' || product.deityGroup === deityFilter;
      const matchMotif = motifFilter === 'all' || product.motif === motifFilter;
      return matchGender && matchAge && matchDeity && matchMotif;
    });
  }, [genderFilter, ageFilter, deityFilter, motifFilter]);

  const hasActiveFilters =
    genderFilter !== 'all' || ageFilter !== 'all' || deityFilter !== 'all' || motifFilter !== 'all';

  const resetFilters = () => {
    setGenderFilter('all');
    setAgeFilter('all');
    setDeityFilter('all');
    setMotifFilter('all');
  };

  const addToBag = (product: Product, size?: string, quantity = 1) => {
    const chosenSize = size ?? (product.sizes.includes('M') ? 'M' : product.sizes[0] ?? 'M');
    const key = `${product.id}__${chosenSize}`;

    setBagItems((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        return prev.map((item) =>
          item.key === key ? { ...item, quantity: Math.min(10, item.quantity + quantity) } : item,
        );
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          name: product.name,
          price: product.price,
          mrp: product.mrp,
          size: chosenSize,
          quantity,
          imageUrl: product.imageUrl,
          deityLabel: product.deityLabel,
          isBundle: product.isBundle,
        },
      ];
    });

    setBagPromptEmpty(false);
    showToast(`Added ${product.name} (${chosenSize})`);
  };

  const updateBagQty = (key: string, delta: number) => {
    setBagItems((prev) =>
      prev
        .map((item) => (item.key === key ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0),
    );
  };

  const removeBagItem = (key: string) => {
    setBagItems((prev) => prev.filter((item) => item.key !== key));
  };

  const handleSignIn = async () => {
    await signInWithPopup(auth, googleProvider);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    showToast('Signed out');
  };

  const placeOrder = async (shipping: ShippingDetails): Promise<OrderRecord> => {
    if (!user) {
      throw new Error('Please sign in with Google to place your order.');
    }
    const created = await createOrderInFirestore(user, bagItems, shipping);
    setBagItems([]);
    showToast(`Order #${created.orderNumber} sent to store`);
    return created;
  };

  const handleCheckoutButton = () => {
    if (bagItems.length === 0 && orders.length === 0) {
      setBagPromptEmpty(true);
      if (emptyPromptTimerRef.current) window.clearTimeout(emptyPromptTimerRef.current);
      emptyPromptTimerRef.current = window.setTimeout(() => {
        setBagPromptEmpty(false);
      }, 1800);
      scrollToSection('collection-section');
      return;
    }
    setIsBagOpen(true);
  };

  const handleMotifCardClick = (motifId: MotifId) => {
    setMotifFilter((prev) => (prev === motifId ? 'all' : motifId));
    setDeityFilter('all');
    scrollToSection('collection-section');
  };

  const handleDeitySelectFromPantheon = (group: Exclude<DeityGroup, 'all'>) => {
    setDeityFilter(group);
    setMotifFilter('all');
    setGenderFilter('all');
    setAgeFilter('all');
    scrollToSection('collection-section');
  };

  const bagCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);
  const bagSubtotal = bagItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  return (
    <div className="min-h-screen bg-dark-surface text-dark-on-surface flex flex-col pb-24">
      {/* Minimalist Brand Header */}
      <header className="sticky top-0 z-30 bg-dark-surface-container-low border-b border-dark-outline-variant">
        <div className="max-w-6xl mx-auto px-4 md:px-8 py-3 flex items-center justify-between gap-4">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 shrink-0 whitespace-nowrap"
          >
            {emblemFailed ? (
              <div className="w-9 h-9 rounded-full bg-dark-surface-container border border-dark-outline-variant flex items-center justify-center">
                <SacredMotifIcon motif="bindu-grid" className="w-5 h-5 text-dark-primary" />
              </div>
            ) : (
              <img
                src={BRAND_EMBLEM_URL}
                alt="Sanatan Sutra emblem"
                referrerPolicy="no-referrer"
                onError={() => setEmblemFailed(true)}
                className="w-9 h-9 rounded-full object-cover border border-dark-outline-variant bg-dark-surface-container-lowest"
              />
            )}
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-dark-on-surface leading-none tracking-tight">
                SANATAN SUTRA
              </span>
              <span className="font-label text-[10px] md:text-label-sm text-dark-primary leading-tight pt-0.5">
                SACRED GEOMETRY
              </span>
            </div>
          </a>

          <nav aria-label="Primary sections" className="hidden md:flex items-center gap-7">
            <button
              type="button"
              onClick={() => scrollToSection('geometry-section')}
              className="font-body text-body-md text-dark-on-surface-variant hover:text-dark-primary transition-colors whitespace-nowrap"
            >
              Yantras
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('collection-section')}
              className="font-body text-body-md text-dark-on-surface-variant hover:text-dark-primary transition-colors whitespace-nowrap"
            >
              Lines
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('bundles-section')}
              className="font-body text-body-md text-dark-on-surface-variant hover:text-dark-primary transition-colors whitespace-nowrap"
            >
              Bundles
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('pantheon-section')}
              className="font-body text-body-md text-dark-on-surface-variant hover:text-dark-primary transition-colors whitespace-nowrap"
            >
              Pantheon
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                aria-label="Open Admin Orders Panel"
                onClick={() => setIsAdminOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 h-10 px-3 rounded-full bg-dark-surface-container-high text-dark-primary border border-dark-primary/50 font-label text-label-sm transition-colors duration-state-change hover:bg-dark-surface-container-highest whitespace-nowrap"
              >
                <ClipboardList className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Admin Orders</span>
              </button>
            )}

            <button
              type="button"
              aria-label="Browse deities"
              onClick={() => scrollToSection('pantheon-section')}
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant transition-colors duration-state-change hover:bg-dark-surface-container-highest hover:border-dark-primary"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              aria-label="Open shopping bag"
              onClick={() => setIsBagOpen(true)}
              className="relative inline-flex items-center justify-center w-10 h-10 rounded-full bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant transition-colors duration-state-change hover:bg-dark-surface-container-highest hover:border-dark-primary"
            >
              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
              {bagCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-dark-primary text-dark-on-primary font-label text-label-sm flex items-center justify-center tabular-nums">
                  {bagCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Pan-India Pricing & Security Trust Strip */}
      <div className="bg-dark-surface-container border-b border-dark-outline-variant">
        <div className="max-w-6xl mx-auto px-4 md:px-8 py-1.5 flex items-center justify-between gap-3">
          <span className="font-label text-[11px] sm:text-label-sm text-dark-primary inline-flex items-center gap-1.5 whitespace-nowrap">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>SSL SECURED · INCL. GST</span>
          </span>
          <span className="font-label text-[11px] sm:text-label-sm text-dark-on-surface-variant whitespace-nowrap tabular-nums">
            FROM ₹499 · COD READY
          </span>
        </div>
      </div>

      <main id="top" className="max-w-6xl w-full mx-auto flex flex-col gap-8 md:gap-12">
        {/* Architectural Minimalist Hero with Sacred Geometry Frame */}
        <section className="px-4 md:px-8 pt-4 md:pt-8">
          <div className="rounded-md overflow-hidden border border-dark-outline-variant bg-dark-surface-container-low grid grid-cols-1 md:grid-cols-12 items-stretch">
            {/* Hero Image Side */}
            <div className="relative md:col-span-6 lg:col-span-7 flex flex-col bg-dark-surface-container-lowest">
              <ImageWithFallback
                src={HERO_IMAGE_URL}
                alt="Sanatan Sutra sacred geometry minimalist deity apparel"
                fallbackLabel="Sanatan Sutra"
                fallbackMotif="padma-line"
                className="w-full h-80 sm:h-96 md:h-full md:min-h-[420px] object-cover object-top bg-dark-surface-container-lowest"
              />
              <div className="bg-dark-surface-container-low border-t border-dark-outline-variant px-4 py-2 flex items-center justify-between gap-2 md:border-r">
                <span className="font-label text-label-sm text-dark-primary tabular-nums">
                  YANTRA EDIT · FROM ₹499
                </span>
                <span className="font-label text-label-sm text-dark-on-surface-variant">
                  MEN · WOMEN · KIDS
                </span>
              </div>
            </div>

            {/* Hero Copy Side */}
            <div className="md:col-span-6 lg:col-span-5 p-4 sm:p-6 md:p-8 flex flex-col justify-between gap-5 bg-dark-surface-container-low">
              <div className="flex items-start justify-between gap-4">
                <div className="flex flex-col gap-2.5">
                  <span className="hidden md:block font-label text-label-sm text-dark-primary">
                    20 DEITIES · 4 SACRED MOTIFS
                  </span>
                  <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-dark-on-surface text-balance leading-[1.08]">
                    DIVINE FORM. PURE LINE.
                  </h1>
                  <p className="font-body text-body-md md:text-body-lg text-dark-on-surface-variant text-pretty max-w-md">
                    Modern minimalism meets sacred yantras—high-definition Hindu deity artwork tailored for every gender and generation.
                  </p>
                </div>
                <HeroGeometryIcon className="w-12 h-12 md:w-14 md:h-14 shrink-0 text-dark-primary" />
              </div>

              <div className="hidden md:grid grid-cols-3 gap-3 py-4 border-y border-dark-outline-variant">
                <div className="flex flex-col gap-0.5">
                  <span className="font-headline text-title-lg text-dark-on-surface tabular-nums">10</span>
                  <span className="font-label text-label-sm text-dark-on-surface-variant">Signature Lines</span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-headline text-title-lg text-dark-on-surface tabular-nums">20</span>
                  <span className="font-label text-label-sm text-dark-on-surface-variant">Sacred Forms</span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-headline text-title-lg text-dark-primary tabular-nums">₹499</span>
                  <span className="font-label text-label-sm text-dark-on-surface-variant">Starting Price</span>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => scrollToSection('collection-section')}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-dark-primary text-dark-on-primary font-body text-label-lg transition-colors duration-state-change hover:bg-dark-primary-container hover:text-dark-on-primary-container whitespace-nowrap"
                >
                  <LayoutGrid className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Explore Lines</span>
                </button>

                <button
                  type="button"
                  onClick={() => scrollToSection('geometry-section')}
                  className="inline-flex items-center justify-center px-5 py-3 rounded-full bg-dark-surface-container-high text-dark-on-surface border border-dark-outline-variant font-body text-label-lg transition-colors duration-state-change hover:bg-dark-surface-container-highest hover:border-dark-primary whitespace-nowrap"
                >
                  <span>Yantras</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Sacred Geometry Architecture Strip */}
        <section id="geometry-section" className="px-4 md:px-8 flex flex-col gap-3 md:gap-4 scroll-mt-20">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-headline text-headline-md text-dark-on-surface">SACRED GEOMETRY</h2>
            <span className="font-label text-label-sm text-dark-primary tabular-nums">
              {motifFilter === 'all' ? '4 MOTIFS' : 'FILTER ACTIVE'}
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            {SACRED_MOTIFS.map((motif) => {
              const isSelected = motifFilter === motif.id;
              return (
                <button
                  key={motif.id}
                  type="button"
                  onClick={() => handleMotifCardClick(motif.id)}
                  aria-pressed={isSelected}
                  className={`text-left rounded-md p-3 md:p-4 border transition-colors duration-state-change flex items-center gap-3 ${
                    isSelected
                      ? 'bg-dark-surface-container-highest border-dark-primary'
                      : 'bg-dark-surface-container border-dark-outline-variant hover:border-dark-primary/70'
                  }`}
                >
                  <SacredMotifIcon motif={motif.id} className="w-8 h-8 md:w-9 md:h-9 shrink-0 text-dark-primary" />
                  <div className="flex flex-col min-w-0">
                    <span className="font-headline text-title-md text-dark-on-surface leading-snug truncate">
                      {motif.name}
                    </span>
                    <span className="font-label text-label-sm text-dark-on-surface-variant truncate">
                      {motif.deities}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Gender & Generational Architecture Filter + Product Grid */}
        <section id="collection-section" className="flex flex-col gap-3 md:gap-4 scroll-mt-20">
          <div className="px-4 md:px-8 flex items-baseline justify-between gap-3">
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-dark-on-surface">
              MINIMALIST LINES
            </h2>
            <div className="flex items-center gap-3 shrink-0">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="font-label text-label-sm text-dark-on-surface-variant hover:text-dark-primary underline underline-offset-4 whitespace-nowrap"
                >
                  Reset
                </button>
              )}
              <span className="font-label text-label-sm text-dark-primary tabular-nums whitespace-nowrap">
                {filteredProducts.length} {filteredProducts.length === 1 ? 'PIECE' : 'PIECES'}
              </span>
            </div>
          </div>

          {/* Primary Gender Tabs */}
          <div className="px-4 md:px-8">
            <div
              role="tablist"
              aria-label="Gender filter"
              className="grid grid-cols-4 md:inline-grid md:min-w-[360px] p-1 rounded-full bg-dark-surface-container-high border border-dark-outline-variant"
            >
              {GENDER_TABS.map((tab) => {
                const active = genderFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setGenderFilter(tab.id)}
                    className={`py-2 px-3 rounded-full font-label text-label-sm transition-colors duration-state-change whitespace-nowrap ${
                      active
                        ? 'bg-dark-primary text-dark-on-primary'
                        : 'text-dark-on-surface-variant hover:text-dark-on-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Age & Generation Filter Chips */}
          <div className="px-4 md:px-8 flex items-center gap-2 overflow-x-auto md:flex-wrap no-scrollbar pb-1">
            {AGE_CHIPS.map((chip) => {
              const active = ageFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setAgeFilter(chip.id)}
                  className={`shrink-0 px-3 py-1.5 rounded-full border font-label text-label-sm transition-colors duration-state-change whitespace-nowrap ${
                    active
                      ? 'bg-dark-surface-container-highest border-dark-primary text-dark-primary'
                      : 'bg-dark-surface-container border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {/* Deity Collection Filter Chips */}
          <div className="px-4 md:px-8 flex items-center gap-2 overflow-x-auto md:flex-wrap no-scrollbar pb-1">
            {DEITY_CHIPS.map((chip) => {
              const active = deityFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setDeityFilter(chip.id);
                    if (chip.id !== 'all') setMotifFilter('all');
                  }}
                  className={`shrink-0 px-3 py-1.5 rounded-full font-label text-label-sm transition-colors duration-state-change whitespace-nowrap ${
                    active
                      ? 'bg-dark-primary text-dark-on-primary border border-dark-primary'
                      : 'bg-dark-surface-container border border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {/* Minimalist High-Definition Deity Apparel Grid */}
          {filteredProducts.length === 0 ? (
            <div className="mx-4 md:mx-8 rounded-md bg-dark-surface-container border border-dark-outline-variant p-8 flex flex-col items-center text-center gap-3">
              <SacredMotifIcon motif="bindu-grid" className="w-10 h-10 text-dark-primary opacity-80" />
              <h3 className="font-headline text-title-lg text-dark-on-surface">
                No pieces match this combination
              </h3>
              <p className="font-body text-body-md text-dark-on-surface-variant max-w-sm">
                Try clearing a filter to browse all 10 sacred minimalist garments across Men, Women, and Kids.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-1 px-5 py-2.5 rounded-full bg-dark-primary text-dark-on-primary font-body text-label-lg hover:bg-dark-primary-container hover:text-dark-on-primary-container transition-colors whitespace-nowrap"
              >
                Show All 10 Pieces
              </button>
            </div>
          ) : (
            <div className="px-4 md:px-8 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 md:gap-4">
              {filteredProducts.map((product) => (
                <article
                  key={product.id}
                  className="group rounded-md bg-dark-surface-container border border-dark-outline-variant overflow-hidden flex flex-col transition-transform duration-150 hover:-translate-y-0.5 hover:border-dark-primary/60"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(product)}
                    className="w-full text-left overflow-hidden bg-dark-surface-container-lowest focus-visible:outline-offset-[-2px]"
                    aria-label={`View details for ${product.name}`}
                  >
                    <ImageWithFallback
                      src={product.imageUrl}
                      alt={product.imageAlt}
                      fallbackLabel={product.name}
                      fallbackMotif={product.motif}
                      className="w-full h-48 sm:h-56 md:h-60 object-cover object-top bg-dark-surface-container-lowest transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </button>

                  <div className="p-3 md:p-4 flex flex-col gap-1 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="font-label text-[11px] sm:text-label-sm text-dark-primary truncate">
                        {product.deityLabel}
                      </span>
                      <span className="font-label text-[11px] sm:text-label-sm text-dark-on-surface-variant shrink-0">
                        {product.gender.toUpperCase()}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedProduct(product)}
                      className="text-left"
                    >
                      <h3 className="font-headline text-title-md text-dark-on-surface text-balance leading-snug group-hover:text-dark-primary transition-colors">
                        {product.name}
                      </h3>
                    </button>

                    <p className="font-label text-[11px] sm:text-label-sm text-dark-on-surface-variant">
                      {product.metaNote}
                    </p>

                    <div className="mt-auto pt-2.5 flex items-center justify-between gap-2">
                      <div className="flex items-baseline gap-1.5 tabular-nums min-w-0">
                        <span className="font-headline text-title-md text-dark-primary">
                          ₹{product.price.toLocaleString('en-IN')}
                        </span>
                        <span className="font-label text-[11px] sm:text-label-sm text-dark-on-surface-variant line-through">
                          ₹{product.mrp.toLocaleString('en-IN')}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => addToBag(product)}
                        className="shrink-0 whitespace-nowrap px-2.5 py-1.5 rounded-full bg-dark-primary text-dark-on-primary font-label text-label-sm hover:bg-dark-primary-container hover:text-dark-on-primary-container transition-colors duration-state-change"
                      >
                        + Add
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Value Bundles Strip */}
          <div id="bundles-section" className="px-4 md:px-8 pt-3 md:pt-5 flex flex-col gap-2.5 scroll-mt-20">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-headline text-title-lg md:text-headline-md text-dark-on-surface">
                VALUE BUNDLES
              </h3>
              <span className="font-label text-label-sm text-dark-primary">SAVE UP TO 30%</span>
            </div>

            <div className="rounded-md bg-dark-surface-container border border-dark-outline-variant p-4 md:p-5 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setSelectedProduct(YANTRA_DUO_PACK)}
                className="flex flex-col gap-1 text-left min-w-0"
              >
                <span className="font-label text-label-sm text-dark-secondary">
                  2 SACRED TEES · SAVE ₹299
                </span>
                <span className="font-headline text-title-md md:text-title-lg text-dark-on-surface">
                  Yantra Duo Pack
                </span>
                <span className="font-label text-label-sm text-dark-on-surface-variant tabular-nums">
                  ₹899 <span className="line-through">₹1,198</span> · Incl. GST
                </span>
              </button>

              <button
                type="button"
                onClick={() => addToBag(YANTRA_DUO_PACK)}
                className="shrink-0 px-4 py-2.5 rounded-full bg-dark-primary text-dark-on-primary font-label text-label-sm hover:bg-dark-primary-container hover:text-dark-on-primary-container transition-colors whitespace-nowrap"
              >
                + Add Pack
              </button>
            </div>
          </div>

          {/* Security Badges & Trust Signals */}
          <div className="px-4 md:px-8 pt-1">
            <div className="rounded-md bg-dark-surface-container-low border border-dark-outline-variant p-4 grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="flex items-center gap-2.5">
                <Lock className="w-5 h-5 text-dark-primary shrink-0" aria-hidden="true" />
                <div className="flex flex-col min-w-0">
                  <span className="font-label text-label-sm text-dark-on-surface">256-Bit SSL</span>
                  <span className="font-label text-label-sm text-dark-on-surface-variant">Secure Checkout</span>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-5 h-5 text-dark-primary shrink-0" aria-hidden="true" />
                <div className="flex flex-col min-w-0">
                  <span className="font-label text-label-sm text-dark-on-surface">UPI &amp; RuPay</span>
                  <span className="font-label text-label-sm text-dark-on-surface-variant">Razorpay Verified</span>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <Truck className="w-5 h-5 text-dark-primary shrink-0" aria-hidden="true" />
                <div className="flex flex-col min-w-0">
                  <span className="font-label text-label-sm text-dark-on-surface">Free COD ₹999+</span>
                  <span className="font-label text-label-sm text-dark-on-surface-variant">Pan-India Delivery</span>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <RotateCcw className="w-5 h-5 text-dark-primary shrink-0" aria-hidden="true" />
                <div className="flex flex-col min-w-0">
                  <span className="font-label text-label-sm text-dark-on-surface">7-Day Exchange</span>
                  <span className="font-label text-label-sm text-dark-on-surface-variant">Easy Returns</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Complete 20-Deity Sacred Pantheon Index */}
        <section id="pantheon-section" className="px-4 md:px-8 scroll-mt-20">
          <div className="rounded-md bg-dark-surface-container-low border border-dark-outline-variant p-4 sm:p-6 md:p-8 flex flex-col gap-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex flex-col gap-1">
                <span className="font-label text-label-sm text-dark-primary">COMPLETE LINEAGE</span>
                <h2 className="font-headline text-headline-md md:text-headline-lg-mobile text-dark-on-surface">
                  20 SACRED FORMS
                </h2>
              </div>
              <PantheonConcentricIcon className="w-9 h-9 md:w-11 md:h-11 shrink-0 text-dark-primary" />
            </div>

            <p className="font-body text-body-md text-dark-on-surface-variant text-pretty max-w-3xl">
              Shiva, Mahadeva, Vishnu, Devi Shakti, Durga, Parvati, Maa Kali, Ganesha, Surya, Brahma, Lakshmi, Saraswati, Rama, Krishna, Hanuman, Kartikeya (Murugan), Radha, Indra, Agni, and Vayu—rendered in minimal fine-line geometry across everyday, workwear, ethnic, and festive silhouettes.
            </p>

            {/* Interactive Pantheon Deity Selector */}
            <div className="flex flex-wrap gap-2">
              {PANTHEON_DEITIES.map((entry) => {
                const isActive = deityFilter === entry.group;
                return (
                  <button
                    key={entry.name}
                    type="button"
                    onClick={() => handleDeitySelectFromPantheon(entry.group)}
                    className={`px-3 py-1.5 rounded-full border font-label text-label-sm transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-dark-primary text-dark-on-primary border-dark-primary'
                        : 'bg-dark-surface-container border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface hover:border-dark-primary'
                    }`}
                  >
                    {entry.name}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-3 gap-3 pt-4 border-t border-dark-outline-variant">
              <button
                type="button"
                onClick={() => {
                  setGenderFilter('men');
                  scrollToSection('collection-section');
                }}
                className="flex flex-col text-left group"
              >
                <span className="font-headline text-title-md text-dark-on-surface group-hover:text-dark-primary transition-colors">
                  Men
                </span>
                <span className="font-label text-label-sm text-dark-on-surface-variant">7 Age Tiers</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setGenderFilter('women');
                  scrollToSection('collection-section');
                }}
                className="flex flex-col text-left group"
              >
                <span className="font-headline text-title-md text-dark-on-surface group-hover:text-dark-primary transition-colors">
                  Women
                </span>
                <span className="font-label text-label-sm text-dark-on-surface-variant">7 Age Tiers</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setGenderFilter('kids');
                  scrollToSection('collection-section');
                }}
                className="flex flex-col text-left group"
              >
                <span className="font-headline text-title-md text-dark-on-surface group-hover:text-dark-primary transition-colors">
                  Kids
                </span>
                <span className="font-label text-label-sm text-dark-on-surface-variant">Infant–Teens</span>
              </button>
            </div>
          </div>
        </section>

        {/* Quiet Store Owner Portal Footer Row */}
        <div className="px-4 md:px-8 pb-4 flex flex-wrap items-center justify-between gap-3 border-t border-dark-outline-variant/60 pt-5">
          <span className="font-label text-label-sm text-dark-on-surface-variant">
            SANATAN SUTRA · SACRED GEOMETRY APPAREL
          </span>
          <button
            type="button"
            onClick={() => setIsAdminOpen(true)}
            className="inline-flex items-center gap-1.5 font-label text-label-sm text-dark-on-surface-variant hover:text-dark-primary underline underline-offset-4 transition-colors whitespace-nowrap"
          >
            <ClipboardList className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isAdmin ? 'Admin Orders Panel' : 'Owner Orders Portal'}</span>
          </button>
        </div>
      </main>

      {/* Lightweight Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-dark-surface-container-highest border border-dark-primary text-dark-on-surface font-label text-label-sm inline-flex items-center gap-2 whitespace-nowrap shadow-lg"
        >
          <Check className="w-3.5 h-3.5 text-dark-primary shrink-0" aria-hidden="true" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Sticky Bottom Bag Bar */}
      <footer
        id="bag-footer"
        className="fixed bottom-0 left-0 right-0 z-30 bg-dark-surface-container-high border-t border-dark-outline-variant"
      >
        <div className="max-w-6xl mx-auto px-4 md:px-8 py-3 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setIsBagOpen(true)}
            className="flex flex-col text-left min-w-0"
          >
            <span className="font-label text-label-sm text-dark-on-surface-variant leading-none">
              YOUR BAG
            </span>
            <span className="font-headline text-title-md text-dark-on-surface tabular-nums pt-1 truncate">
              {bagPromptEmpty
                ? 'Select a piece to begin'
                : `${bagCount} ${bagCount === 1 ? 'item' : 'items'} · ₹${bagSubtotal.toLocaleString('en-IN')}`}
            </span>
          </button>

          <button
            type="button"
            onClick={handleCheckoutButton}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-dark-primary text-dark-on-primary font-body text-label-lg transition-colors duration-state-change hover:bg-dark-primary-container hover:text-dark-on-primary-container whitespace-nowrap shrink-0"
          >
            <span>{bagCount === 0 && orders.length > 0 ? 'Orders' : 'Checkout'}</span>
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </div>
      </footer>

      {/* Interactive Product Detail Modal */}
      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToBag={addToBag}
      />

      {/* Interactive Shopping Bag & Checkout Drawer */}
      <BagDrawer
        open={isBagOpen}
        onClose={() => setIsBagOpen(false)}
        items={bagItems}
        orders={orders}
        user={user}
        onSignIn={handleSignIn}
        onUpdateQty={updateBagQty}
        onRemoveItem={removeBagItem}
        onPlaceOrder={placeOrder}
      />

      {/* Private Admin Orders Panel */}
      <AdminOrdersModal
        open={isAdminOpen}
        onClose={() => setIsAdminOpen(false)}
        user={user}
        authReady={authReady}
        isAdmin={isAdmin}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />
    </div>
  );
}
