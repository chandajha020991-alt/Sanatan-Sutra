import { useEffect, useState } from 'react';
import { Check, Minus, Plus, ShieldCheck, Truck, X } from 'lucide-react';
import type { Product } from '../types';
import { ImageWithFallback, SacredMotifIcon } from './SacredMotifSvg';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToBag: (product: Product, size: string, quantity: number) => void;
}

export function ProductDetailModal({ product, onClose, onAddToBag }: ProductDetailModalProps) {
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [justAdded, setJustAdded] = useState<boolean>(false);

  useEffect(() => {
    if (product) {
      setSelectedSize(product.sizes.includes('M') ? 'M' : product.sizes[0] ?? 'M');
      setQuantity(1);
      setJustAdded(false);
    }
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [product, onClose]);

  if (!product) return null;

  const savings = product.mrp - product.price;
  const discountPct = Math.round((savings / product.mrp) * 100);

  const handleAdd = () => {
    onAddToBag(product, selectedSize, quantity);
    setJustAdded(true);
    setTimeout(() => {
      setJustAdded(false);
      onClose();
    }, 520);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/75 p-0 md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md md:max-w-3xl max-h-[92vh] overflow-y-auto rounded-t-lg md:rounded-md bg-dark-surface-container-low border border-dark-outline-variant text-dark-on-surface flex flex-col md:grid md:grid-cols-2"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Visual Gallery Column */}
        <div className="relative bg-dark-surface-container-lowest md:border-r md:border-dark-outline-variant flex flex-col">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="absolute top-3 right-3 z-10 inline-flex items-center justify-center w-10 h-10 rounded-full bg-dark-surface-container-high/95 text-dark-on-surface border border-dark-outline-variant hover:bg-dark-surface-container-highest transition-colors duration-state-change"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>

          <ImageWithFallback
            src={product.imageUrl}
            alt={product.imageAlt}
            fallbackLabel={product.name}
            fallbackMotif={product.motif}
            className="w-full h-72 sm:h-80 md:h-full md:min-h-[440px] object-cover object-top bg-dark-surface-container-lowest"
          />

          <div className="bg-dark-surface-container border-t border-dark-outline-variant px-4 py-2.5 flex items-center justify-between gap-2">
            <span className="font-label text-label-sm text-dark-primary inline-flex items-center gap-2">
              <SacredMotifIcon motif={product.motif} className="w-4 h-4 text-dark-primary" />
              <span>{product.motifLabel.toUpperCase()}</span>
            </span>
            <span className="font-label text-label-sm text-dark-on-surface-variant">
              {product.gender.toUpperCase()} · {discountPct}% OFF
            </span>
          </div>
        </div>

        {/* Purchase Module Column */}
        <div className="p-5 md:p-6 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-dark-primary">
              {product.deityLabel} · {product.gender.toUpperCase()}
            </span>
            <h2 id="pdp-title" className="font-headline text-headline-md text-dark-on-surface text-balance leading-tight">
              {product.name}
            </h2>
            <div className="flex items-baseline gap-2.5 pt-1">
              <span className="font-headline text-headline-md text-dark-primary tabular-nums">
                ₹{product.price.toLocaleString('en-IN')}
              </span>
              <span className="font-label text-label-md text-dark-on-surface-variant line-through tabular-nums">
                ₹{product.mrp.toLocaleString('en-IN')}
              </span>
              <span className="font-label text-label-sm text-dark-secondary tabular-nums">
                Save ₹{savings.toLocaleString('en-IN')}
              </span>
            </div>
            <p className="font-label text-label-sm text-dark-on-surface-variant">
              Inclusive of all taxes (GST) · Free COD on orders ₹999+
            </p>
          </div>

          <p className="font-body text-body-md text-dark-on-surface-variant text-pretty">
            {product.description}
          </p>

          {/* Size Selector */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-sm text-dark-on-surface">SELECT SIZE</span>
              <span className="font-label text-label-sm text-dark-on-surface-variant">{product.fit}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((size) => {
                const active = selectedSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`min-w-[48px] h-10 px-3 rounded-md font-label text-label-sm border transition-colors duration-state-change whitespace-nowrap ${
                      active
                        ? 'bg-dark-primary text-dark-on-primary border-dark-primary'
                        : 'bg-dark-surface-container text-dark-on-surface border-dark-outline-variant hover:border-dark-primary'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity & Primary CTA */}
          <div className="flex items-center gap-3 pt-1">
            <div className="inline-flex items-center rounded-full bg-dark-surface-container border border-dark-outline-variant h-11">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="w-10 h-11 inline-flex items-center justify-center text-dark-on-surface hover:text-dark-primary transition-colors"
              >
                <Minus className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="w-7 text-center font-label text-label-lg tabular-nums">{quantity}</span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((q) => Math.min(10, q + 1))}
                className="w-10 h-11 inline-flex items-center justify-center text-dark-on-surface hover:text-dark-primary transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAdd}
              className="flex-1 h-11 px-5 rounded-full bg-dark-primary text-dark-on-primary font-body text-label-lg hover:bg-dark-primary-container hover:text-dark-on-primary-container transition-colors duration-state-change inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {justAdded ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Added to Bag</span>
                </>
              ) : (
                <span className="tabular-nums">
                  Add · ₹{(product.price * quantity).toLocaleString('en-IN')}
                </span>
              )}
            </button>
          </div>

          {/* Garment Specs */}
          <div className="mt-auto pt-3 border-t border-dark-outline-variant flex flex-col gap-2 text-dark-on-surface-variant font-label text-label-sm">
            <div className="flex items-start justify-between gap-4">
              <span className="text-dark-on-surface shrink-0">Fabric</span>
              <span className="text-right">{product.fabric}</span>
            </div>
            <div className="flex items-start justify-between gap-4">
              <span className="text-dark-on-surface shrink-0">Care</span>
              <span className="text-right">{product.care}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-dark-outline-variant/60">
              <span className="inline-flex items-center gap-1.5 text-dark-on-surface-variant">
                <Truck className="w-3.5 h-3.5 text-dark-primary shrink-0" aria-hidden="true" />
                <span>Pan-India Delivery</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-dark-on-surface-variant">
                <ShieldCheck className="w-3.5 h-3.5 text-dark-primary shrink-0" aria-hidden="true" />
                <span>7-Day Exchange</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
