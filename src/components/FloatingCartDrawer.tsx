import React, { useState, useEffect } from 'react';
import { X, Trash2, ShoppingBag, ArrowRight, ShieldCheck, Tag, Check, ArrowRightLeft, Server, Globe, Lock, User, Sparkles, AlertCircle, Copy } from 'lucide-react';
import { CartItem, Currency, Coupon } from '../types';
import {
  formatPrice,
  calculateTaxBreakdown,
  getCartItemLineGhs,
  getAuthoritativeTldDetail,
  CURRENCY_RATES,
} from '../utils/domainSearchEngine';
import { systemDatabase, SystemUser } from '../services/systemDatabase';
import {
  checkHostingCartItemReadiness,
  normalizeHostingDomainInput,
  resolveSystemNameservers,
  validateHostingDomain,
} from '../utils/hostingDomainValidation';

interface FloatingCartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  onRemoveItem: (id: string) => void;
  onUpdateYears: (id: string, years: number) => void;
  onUpdateCartItem?: (id: string, patch: Partial<CartItem>) => void;
  userDomains?: string[];
  onStartWizard: () => void;
  currency: Currency;
  currentUser?: SystemUser | null;
  onOpenAuthModal?: () => void;
}

export const FloatingCartDrawer: React.FC<FloatingCartDrawerProps> = ({
  isOpen,
  onClose,
  cartItems,
  onRemoveItem,
  onUpdateYears,
  onUpdateCartItem,
  userDomains = [],
  onStartWizard,
  currency,
  currentUser,
  onOpenAuthModal,
}) => {
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponError, setCouponError] = useState('');
  const [systemNs, setSystemNs] = useState<string[]>(['ns1.azevoro.com', 'ns2.azevoro.com']);
  const [inlineDomainDrafts, setInlineDomainDrafts] = useState<Record<string, string>>({});
  const [inlineErrors, setInlineErrors] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    resolveSystemNameservers().then((res) => {
      if (res.nameservers.length > 0) setSystemNs(res.nameservers);
    });
  }, [isOpen]);

  if (!isOpen) return null;

  const hostingIssues = cartItems
    .filter((i) => i.itemType === 'hosting')
    .map((item) => ({
      item,
      status: checkHostingCartItemReadiness(item, cartItems, userDomains),
    }));
  const unreadyHosting = hostingIssues.filter((h) => !h.status.ready);
  const canProceedCheckout = unreadyHosting.length === 0;

  const handleApplyCoupon = (e?: React.FormEvent, directCode?: string) => {
    if (e) e.preventDefault();
    const target = (directCode ?? couponCode).trim().toUpperCase();
    const res = systemDatabase.validatePromoCodeForCart(target, cartItems);
    if (res.valid && res.coupon) {
      setAppliedCoupon(res.coupon);
      setCouponCode(res.coupon.code);
      setCouponError('');
    } else {
      setAppliedCoupon(null);
      setCouponError(res.message || 'Invalid promo code.');
    }
  };

  const subtotal = cartItems.reduce((acc, item) => {
    const rawPrice = typeof item.registrationPrice === 'number' && !isNaN(item.registrationPrice)
      ? item.registrationPrice
      : (typeof (item as any).price === 'number' && !isNaN((item as any).price) ? (item as any).price : 0);
    if (item.itemType === 'hosting') {
      return acc + rawPrice;
    }
    const years = typeof item.years === 'number' && !isNaN(item.years) ? item.years : 1;
    return acc + (rawPrice * years);
  }, 0);

  const totalIcann = cartItems.reduce((acc, item) => {
    if (item.itemType === 'hosting') return acc;
    const icann = typeof item.icannFee === 'number' && !isNaN(item.icannFee) ? item.icannFee : 0;
    const years = typeof item.years === 'number' && !isNaN(item.years) ? item.years : 1;
    return acc + (icann * years);
  }, 0);

  const ghsRate = CURRENCY_RATES.GHS?.rate || 15.5;
  const subtotalGhs = cartItems.reduce((acc, item) => acc + getCartItemLineGhs(item), 0);
  const totalIcannGhs = cartItems.reduce((acc, item) => {
    if (item.itemType === 'hosting') return acc;
    const years = typeof item.years === 'number' && !isNaN(item.years) ? item.years : 1;
    const tldDetail = getAuthoritativeTldDetail(item.domain || item.tld || '');
    const icannUnitGhs = tldDetail?.icannFeeGhs ?? (Number(item.icannFee || 0) * ghsRate);
    return acc + icannUnitGhs * years;
  }, 0);

  const livePromoEval = appliedCoupon ? systemDatabase.validatePromoCodeForCart(appliedCoupon.code, cartItems) : null;
  const discountAmount = livePromoEval?.valid
    ? livePromoEval.discountUsd
    : (appliedCoupon ? Number(((subtotal * appliedCoupon.discountPercent) / 100).toFixed(2)) : 0);
  const discountAmountGhs = livePromoEval?.valid
    ? livePromoEval.discountGhs
    : (appliedCoupon ? Number(((subtotalGhs * appliedCoupon.discountPercent) / 100).toFixed(2)) : 0);
  const sysTaxRate = systemDatabase.getSettings()?.billing?.defaultTaxRate ?? 15;
  const taxBreakdown = calculateTaxBreakdown({
    subtotalUsd: subtotal,
    currency,
    taxRatePercent: sysTaxRate,
    discountUsd: discountAmount,
    icannFeeUsd: totalIcann,
    authoritativeSubtotalGhs: subtotalGhs,
    authoritativeDiscountGhs: discountAmountGhs,
    authoritativeIcannGhs: totalIcannGhs,
  });

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
      <div className="absolute inset-0" onClick={onClose} />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
          
          {/* Header */}
          <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/40">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h2 className="font-extrabold text-base text-slate-900 dark:text-white">Your Shopping Cart</h2>
              {currentUser ? (
                <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-xs font-bold">
                  {cartItems.length}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 text-[10px] font-bold flex items-center gap-1">
                  <Lock className="w-2.5 h-2.5" />
                  Sign In Required
                </span>
              )}
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Cart Content: Only visible after login */}
          {!currentUser ? (
            <div className="flex-1 p-6 flex flex-col justify-between overflow-y-auto">
              <div className="space-y-6 my-auto text-center">
                <div className="relative mx-auto w-16 h-16 rounded-3xl bg-gradient-to-tr from-blue-600/20 via-indigo-600/20 to-cyan-500/20 border border-blue-500/30 flex items-center justify-center text-blue-600 dark:text-cyan-400 shadow-xl">
                  <Lock className="w-8 h-8" />
                  <span className="absolute -top-1 -right-1 p-1 rounded-full bg-blue-600 text-white">
                    <ShieldCheck className="w-3.5 h-3.5" />
                  </span>
                </div>

                <div className="space-y-2">
                  <h3 className="text-lg font-black text-slate-900 dark:text-white">
                    Sign In to View Cart Items
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 max-w-xs mx-auto leading-relaxed">
                    For privacy and session security, shopping cart items and active hosting reservations are bound to your verified client account.
                  </p>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-700/80 text-left space-y-2.5">
                  <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">
                    Protected Cart Features
                  </div>
                  <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300 font-medium">
                    <div className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span><strong>Scoped Persistence:</strong> Retain your domain reservations and cart across all sessions.</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span><strong>Automated DNS & cPanel:</strong> Instant setup tied directly to your profile.</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span><strong>Direct Invoicing:</strong> Fast Paystack and Mobile Money fulfillment.</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 space-y-2">
                  <button
                    onClick={() => {
                      if (onOpenAuthModal) onOpenAuthModal();
                      onClose();
                    }}
                    className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2 transition-all hover:scale-[1.01] active:scale-[0.99]"
                  >
                    <User className="w-4 h-4" />
                    <span>Sign In to Access Cart</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  
                  <p className="text-[11px] text-slate-400">
                    Signing in takes less than a minute with Google or Email.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Cart Content Items */}
              <div className="flex-1 p-5 overflow-y-auto space-y-4">
                {cartItems.length === 0 ? (
                  <div className="py-16 text-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto text-slate-400">
                      <ShoppingBag className="w-6 h-6" />
                    </div>
                    <h3 className="font-bold text-slate-800 dark:text-slate-200">Your Cart is Empty</h3>
                    <p className="text-xs text-slate-500 max-w-xs mx-auto">
                      Search for domain names or browse hosting packages to add items to your cart.
                    </p>
                  </div>
                ) : (
                  cartItems.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          {item.itemType === 'hosting' ? (() => {
                            const readiness = checkHostingCartItemReadiness(item, cartItems, userDomains);
                            const domValid = validateHostingDomain(item.domain || '');
                            const effectiveNs = item.requiredNameservers && item.requiredNameservers.length >= 2
                              ? item.requiredNameservers
                              : systemNs;
                            return (
                              <div className="space-y-1.5">
                                <div className="flex flex-wrap items-center gap-1.5 mb-1">
                                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold uppercase">
                                    <Server className="w-3 h-3 text-indigo-500" />
                                    <span>Hosting Package</span>
                                  </div>
                                  {readiness.isPendingDomainLater ? (
                                    <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-black">
                                      Pending Domain (Connect Later)
                                    </span>
                                  ) : readiness.matchedInCartDomain ? (
                                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-black">
                                      {item.bundledFreeDomain ? 'Domain Bundle (Free 1st Yr)' : 'Bundled Domain'}
                                    </span>
                                  ) : readiness.ready && readiness.needsNameserverUpdate ? (
                                    <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-black">
                                      External NS Confirmed
                                    </span>
                                  ) : readiness.ready ? (
                                    <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-black">
                                      Owned Domain
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-600 dark:text-rose-300 text-[10px] font-black">
                                      Domain Action Needed
                                    </span>
                                  )}
                                </div>

                                <div className="font-extrabold text-sm text-slate-900 dark:text-white">
                                  {item.packageName || 'Web Hosting'}
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                                  {readiness.isPendingDomainLater ? (
                                    <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                      Connect a domain anytime from Dashboard
                                    </span>
                                  ) : (
                                    <>
                                      Bound to:{' '}
                                      <span className={`font-mono font-bold ${domValid.valid ? 'text-indigo-600 dark:text-indigo-400' : 'text-rose-500'}`}>
                                        {item.domain || 'None selected'}
                                      </span>
                                    </>
                                  )}
                                </div>

                                {!readiness.ready && onUpdateCartItem && (
                                  <div className="mt-2 p-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 space-y-2 text-[11px]">
                                    <div className="font-bold text-rose-700 dark:text-rose-300 flex items-start gap-1.5">
                                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                      <span>{readiness.issue}</span>
                                    </div>
                                    {!domValid.valid ? (
                                      <div className="flex gap-1.5">
                                        <input
                                          type="text"
                                          value={inlineDomainDrafts[item.id] ?? ''}
                                          onChange={(e) => {
                                            setInlineDomainDrafts((prev) => ({ ...prev, [item.id]: e.target.value }));
                                            setInlineErrors((prev) => ({ ...prev, [item.id]: '' }));
                                          }}
                                          placeholder="e.g. mybrand.com"
                                          className="flex-1 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-white"
                                        />
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const check = validateHostingDomain(inlineDomainDrafts[item.id] || '');
                                            if (!check.valid) {
                                              setInlineErrors((prev) => ({ ...prev, [item.id]: check.reason || 'Invalid domain' }));
                                              return;
                                            }
                                            const isExt = !userDomains.some((d) => normalizeHostingDomainInput(d) === check.normalized);
                                            onUpdateCartItem(item.id, {
                                              domain: check.normalized,
                                              tld: check.normalized.split('.').pop() || 'com',
                                              domainBindingMode: isExt ? 'existing_external' : 'existing_account',
                                              requiredNameservers: effectiveNs,
                                              nameserverConfirmed: !isExt,
                                            });
                                          }}
                                          className="px-2.5 py-1 rounded bg-blue-600 text-white font-bold text-[11px]"
                                        >
                                          Bind
                                        </button>
                                      </div>
                                    ) : (
                                      <div className="space-y-1.5">
                                        <div className="font-mono text-[10px] text-slate-700 dark:text-slate-200 flex items-center justify-between gap-2 bg-white/80 dark:bg-slate-900 px-2 py-1 rounded">
                                          <span>NS: {effectiveNs.slice(0, 2).join(', ')}</span>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              navigator.clipboard?.writeText(effectiveNs.slice(0, 2).join('\n'));
                                              setCopiedKey(item.id);
                                              setTimeout(() => setCopiedKey(null), 1500);
                                            }}
                                            className="text-blue-600 dark:text-cyan-400 font-bold flex items-center gap-1"
                                          >
                                            {copiedKey === item.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                            <span>{copiedKey === item.id ? 'Copied' : 'Copy'}</span>
                                          </button>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => onUpdateCartItem(item.id, { nameserverConfirmed: true, requiredNameservers: effectiveNs })}
                                          className="w-full py-1 px-2 rounded bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px]"
                                        >
                                          Confirm: I Will Update Nameservers
                                        </button>
                                      </div>
                                    )}
                                    {inlineErrors[item.id] && (
                                      <div className="text-[10px] font-bold text-rose-600">{inlineErrors[item.id]}</div>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })() : (
                            <div>
                              <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 text-[10px] font-bold uppercase mb-1">
                                <Globe className="w-3 h-3 text-blue-500" />
                                <span>Domain Registration</span>
                              </div>
                              <div className="font-extrabold text-sm text-slate-900 dark:text-white">{item.domain}</div>
                              <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1 mt-0.5">
                                <ShieldCheck className="w-3 h-3" /> Free Privacy Protection
                              </div>
                            </div>
                          )}
                        </div>

                        <button
                          onClick={() => onRemoveItem(item.id)}
                          className="text-slate-400 hover:text-red-500 p-1 transition-colors"
                          title="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-400">Term:</span>
                          {item.itemType === 'hosting' ? (
                            <span className="font-bold text-slate-800 dark:text-white uppercase bg-slate-200 dark:bg-slate-700 px-2 py-0.5 rounded text-[10px]">
                              {item.billingCycle || 'annually'}
                            </span>
                          ) : (
                            <select
                              value={item.years}
                              onChange={(e) => onUpdateYears(item.id, Number(e.target.value))}
                              className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-white"
                            >
                              {[1, 2, 3, 5, 10].map((yr) => (
                                <option key={yr} value={yr}>
                                  {yr} Year{yr > 1 ? 's' : ''}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>

                        <div className="text-right">
                          <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                            {formatPrice(
                              item.itemType === 'hosting' ? item.registrationPrice : item.registrationPrice * item.years,
                              currency,
                              item.itemType === 'hosting' ? (item.totalPriceGhs ?? item.priceGhs) : getCartItemLineGhs(item)
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Cart Footer Summary */}
              {cartItems.length > 0 && (
                <div className="p-5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 space-y-4">
                  
                  {/* Promo Coupon Input */}
                  <form onSubmit={handleApplyCoupon} className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value)}
                        placeholder="Coupon code (e.g. WELCOME20)..."
                        className="w-full pl-8 pr-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs uppercase font-bold"
                      />
                    </div>
                    <button
                      type="submit"
                      className="px-3 py-1.5 bg-slate-900 dark:bg-slate-700 text-white font-bold text-xs rounded-lg hover:bg-slate-800"
                    >
                      Apply
                    </button>
                  </form>

                  {appliedCoupon && (
                    <div className="p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center justify-between">
                      <span>Promo {appliedCoupon.code} applied!</span>
                      <div className="flex items-center gap-2">
                        <span>
                          {appliedCoupon.discountType === 'fixed'
                            ? `-$${Number(appliedCoupon.fixedDiscountAmount ?? 0).toFixed(2)}`
                            : `-${appliedCoupon.discountPercent}% Off`}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setAppliedCoupon(null);
                            setCouponCode('');
                          }}
                          className="text-rose-500 hover:underline font-bold"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  )}

                  {!appliedCoupon && (
                    <div className="flex flex-wrap gap-1.5">
                      {systemDatabase.getHostingPromotions(true).slice(0, 3).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handleApplyCoupon(undefined, p.code)}
                          className="px-2 py-0.5 rounded bg-blue-500/10 hover:bg-blue-500/20 text-blue-600 dark:text-cyan-400 text-[10px] font-black cursor-pointer"
                        >
                          {p.code} ({p.discountType === 'fixed' ? `$${p.fixedDiscountAmount ?? p.discountPercent} Off` : `${p.discountPercent}% Off`})
                        </button>
                      ))}
                    </div>
                  )}

                  {couponError && <div className="text-xs text-red-500 font-bold">{couponError}</div>}

                  {/* Price Breakdown */}
                  <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    <div className="flex justify-between">
                      <span>Subtotal:</span>
                      <span className="font-bold">{taxBreakdown.subtotalFormatted}</span>
                    </div>
                    {appliedCoupon && (
                      <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-bold">
                        <span>Discount ({appliedCoupon.discountPercent}%):</span>
                        <span>-{taxBreakdown.discountFormatted}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-slate-400">
                      <span>ICANN Registry Fees ($0.18 / yr):</span>
                      <span>{taxBreakdown.icannFeeFormatted}</span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>Estimated Taxes & Levies ({taxBreakdown.taxRatePercent}%):</span>
                      <span>{taxBreakdown.taxAmountFormatted}</span>
                    </div>
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between text-base font-black text-slate-900 dark:text-white">
                      <span>Total Due:</span>
                      <span className="text-blue-600 dark:text-blue-400">{taxBreakdown.grandTotalFormatted}</span>
                    </div>
                  </div>

                  {!canProceedCheckout && (
                    <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 text-[11px] font-bold text-rose-700 dark:text-rose-200 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>
                        Resolve the hosting domain binding above (bind a real domain or confirm nameserver update) before checking out.
                      </span>
                    </div>
                  )}

                  <button
                    onClick={() => {
                      if (!canProceedCheckout) return;
                      onClose();
                      onStartWizard();
                    }}
                    disabled={!canProceedCheckout}
                    className={`w-full py-3.5 rounded-xl text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-all ${
                      canProceedCheckout
                        ? 'bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-600/30 hover:scale-[1.01]'
                        : 'bg-slate-400 dark:bg-slate-700 cursor-not-allowed'
                    }`}
                  >
                    <span>{canProceedCheckout ? 'Proceed to Checkout Wizard' : 'Configure Hosting Domain Above'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                </div>
              )}
            </>
          )}

        </div>
      </div>
    </div>
  );
};
