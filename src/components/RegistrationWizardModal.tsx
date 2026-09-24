import React, { useState, useMemo } from 'react';
import { 
  X, 
  Check, 
  ShieldCheck, 
  Globe, 
  Server, 
  CreditCard, 
  Sparkles, 
  ArrowRight, 
  ArrowLeft, 
  Mail, 
  Lock, 
  Building, 
  User, 
  CheckCircle2, 
  Tag, 
  Smartphone, 
  Landmark, 
  Copy, 
  AlertCircle, 
  FileText, 
  Printer, 
  Download, 
  Receipt, 
  ExternalLink,
  Zap,
  Wallet,
  ChevronDown,
  ChevronUp,
  Sliders,
  Clock,
  Shield,
  BadgeCheck,
  Percent,
  CheckCircle
} from 'lucide-react';
import { CartItem, Currency, Coupon, PaymentMethodSettings, PaymentSubmission, RegisteredDomain } from '../types';
import { formatPrice, calculateTaxBreakdown, CURRENCY_RATES } from '../utils/domainSearchEngine';
import { VALID_COUPONS } from '../data/coupons';
import { DEFAULT_PAYMENT_SETTINGS } from '../data/paymentSettings';
import { PaystackCheckoutModal } from './PaystackCheckoutModal';
import { systemDatabase } from '../services/systemDatabase';
import { commerceEngine } from '../services/commerceEngine';

export interface RegistrationWizardModalProps {
  cartItems: CartItem[];
  currency: Currency;
  paymentSettings?: PaymentMethodSettings;
  userDomains?: (RegisteredDomain | string)[];
  onClose: () => void;
  onClearCart: () => void;
  onOrderComplete: () => void;
  onAddSubmission?: (submission: PaymentSubmission) => void;
}

export const RegistrationWizardModal: React.FC<RegistrationWizardModalProps> = ({
  cartItems,
  currency,
  paymentSettings = DEFAULT_PAYMENT_SETTINGS,
  userDomains = [],
  onClose,
  onClearCart,
  onOrderComplete,
  onAddSubmission,
}) => {
  // Current logged in user info for autofill & wallet detection
  const currentUser = systemDatabase.getCurrentUser();
  const userNameParts = (currentUser?.fullName || '').trim().split(' ');
  const defaultFirstName = userNameParts[0] || 'Valued';
  const defaultLastName = userNameParts.slice(1).join(' ') || 'Customer';

  // Checkout Mode: Express (1-Page) vs Step-by-Step (3 Steps)
  const [checkoutMode, setCheckoutMode] = useState<'express' | 'guided'>('express');
  const [step, setStep] = useState<number>(1);
  const [isCompleted, setIsCompleted] = useState(false);

  // Cart Items State
  const [items, setItems] = useState<CartItem[]>(cartItems);
  const [couponCode, setCouponCode] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponError, setCouponError] = useState('');

  // Selected Payment Method
  // Available: 'paystack' (Cards & MoMo), 'wallet' (Prepaid Account Balance), 'custom_manual' (Direct MoMo/Bank)
  const [paymentMethod, setPaymentMethod] = useState<'paystack' | 'wallet' | 'custom_manual'>('paystack');

  // Custom Payment Form Inputs
  const [customProofRef, setCustomProofRef] = useState('');
  const [customMomoSender, setCustomMomoSender] = useState('');
  const [copiedItem, setCopiedItem] = useState<string | null>(null);

  // Advanced DNS Accordion (Collapsed by default in Express mode to eliminate clutter)
  const [showAdvancedDns, setShowAdvancedDns] = useState(false);

  // Editing contact details in Express mode
  const [isEditingContact, setIsEditingContact] = useState(false);

  // Wallet payment processing state
  const [isWalletPaying, setIsWalletPaying] = useState(false);
  const [walletError, setWalletError] = useState('');

  // Paystack Modal State
  const [isPaystackOpen, setIsPaystackOpen] = useState(false);
  const [paystackRef, setPaystackRef] = useState<string | null>(null);

  // Contact Info State (Autofilled from verified user session)
  const [contactInfo, setContactInfo] = useState({
    firstName: defaultFirstName,
    lastName: defaultLastName,
    organization: currentUser?.companyName || 'Apex Domain Enterprise',
    email: currentUser?.email || 'customer@celoxaghana.online',
    phone: currentUser?.phone || '+233 24 123 4567',
    address: '10 Independence Avenue',
    city: 'Accra',
    state: 'Greater Accra',
    postalCode: '00233',
    country: currentUser?.country || 'Ghana',
  });

  // Nameserver choice
  const [nameserverMode, setNameserverMode] = useState<'system_default' | 'custom'>('system_default');
  const [customNs1, setCustomNs1] = useState('ns1.celoxaghana.online');
  const [customNs2, setCustomNs2] = useState('ns2.celoxaghana.online');
  const [customNs3, setCustomNs3] = useState('');
  const [customNs4, setCustomNs4] = useState('');

  const [orderId] = useState(() => `APX-${Math.floor(100000 + Math.random() * 900000)}`);

  // Extract account domain list for binding
  const accountDomains: string[] = useMemo(() => {
    const raw = [
      ...userDomains.map((d) => (typeof d === 'string' ? d : d?.domain)).filter(Boolean),
      ...cartItems.filter((i) => i.itemType !== 'hosting' && i.domain).map((i) => i.domain).filter(Boolean),
      'celoxaghana.online',
      'apexdomain.com',
      'nexustech.io'
    ];
    return Array.from(new Set(raw));
  }, [userDomains, cartItems]);

  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedItem(id);
    setTimeout(() => setCopiedItem(null), 2000);
  };

  const updateItemYears = (id: string, years: number) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, years } : item))
    );
  };

  const updateItemDomain = (id: string, domain: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, domain } : item))
    );
  };

  const updateHostingBillingCycle = (
    id: string,
    cycle: 'monthly' | 'annually' | 'triennially'
  ) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const livePkgs = systemDatabase.getHostingPackages();
        const matchedPkg = livePkgs.find((p) => p.id === item.planId);
        const livePlan = item.planId ? systemDatabase.getHostingPlanById(item.planId) : undefined;
        let newPrice = item.registrationPrice;
        if (livePlan && livePlan.pricing) {
          if (cycle === 'monthly') newPrice = livePlan.pricing.monthly || (livePlan.pricing.annual ? Number((livePlan.pricing.annual / 12).toFixed(2)) : 7.99);
          else if (cycle === 'annually') newPrice = livePlan.pricing.annual || 79.90;
          else if (cycle === 'triennially') newPrice = livePlan.pricing.triennial || Number(((livePlan.pricing.annual || 79.90) * 2.5).toFixed(2));
        } else if (matchedPkg) {
          if (cycle === 'monthly') newPrice = matchedPkg.priceMonthly;
          else if (cycle === 'annually') newPrice = matchedPkg.priceAnnually;
          else if (cycle === 'triennially') newPrice = Number((matchedPkg.priceAnnually * 2.5).toFixed(2));
        } else {
          if (cycle === 'monthly') newPrice = 8.99;
          else if (cycle === 'annually') newPrice = 89.90;
          else if (cycle === 'triennially') newPrice = 220.00;
        }
        return {
          ...item,
          billingCycle: cycle,
          registrationPrice: newPrice,
        };
      })
    );
  };

  const handleApplyCoupon = (e?: React.FormEvent, directCode?: string) => {
    if (e) e.preventDefault();
    const targetCode = (directCode || couponCode).trim().toUpperCase();
    const found = VALID_COUPONS.find((c) => c.code.toUpperCase() === targetCode);
    if (found) {
      setAppliedCoupon(found);
      setCouponCode(found.code);
      setCouponError('');
    } else {
      setCouponError('Invalid promo code. Try WELCOME20 or DOMAINS50.');
    }
  };

  // Accurate Multi-Currency Calculation
  const subtotal = items.reduce((acc, item) => {
    const regPrice = typeof item.registrationPrice === 'number' && !isNaN(item.registrationPrice) ? item.registrationPrice : 0;
    const years = typeof item.years === 'number' && !isNaN(item.years) ? item.years : 1;
    if (item.itemType === 'hosting') {
      return acc + regPrice;
    }
    const regCost = regPrice * years;
    const hostingCost = item.hostingAddon ? 4.99 * 12 : 0;
    return acc + regCost + hostingCost;
  }, 0);

  const totalIcann = items.reduce((acc, item) => {
    if (item.itemType === 'hosting') return acc;
    const icann = typeof item.icannFee === 'number' && !isNaN(item.icannFee) ? item.icannFee : 0.18;
    const years = typeof item.years === 'number' && !isNaN(item.years) ? item.years : 1;
    return acc + (icann * years);
  }, 0);

  const discountAmount = appliedCoupon ? (subtotal * (Number(appliedCoupon.discountPercent) || 0)) / 100 : 0;
  const sysTaxRate = Number(systemDatabase.getSettings()?.billing?.defaultTaxRate) || 15;
  const safeSubtotal = subtotal > 0 ? subtotal : (items.length === 0 ? 18.50 : 0);
  const taxBreakdown = calculateTaxBreakdown({
    subtotalUsd: safeSubtotal,
    currency,
    taxRatePercent: sysTaxRate,
    discountUsd: discountAmount,
    icannFeeUsd: totalIcann,
  });
  const estimatedTax = taxBreakdown.taxAmountUsd;
  const grandTotal = taxBreakdown.grandTotalUsd > 0 ? taxBreakdown.grandTotalUsd : 18.50;

  // Currency conversion for Ghana Cedis (GHS)
  const ghsRate = CURRENCY_RATES.GHS?.rate || 15.50;
  const grandTotalGhs = Number((grandTotal * (currency === 'GHS' ? 1 : ghsRate)).toFixed(2));
  const userWalletGhs = currentUser?.walletBalanceGhs || 0;
  const hasEnoughWalletBalance = userWalletGhs >= grandTotalGhs;

  // Handle Wallet Payment (Instant 0-second Checkout!)
  const handlePayWithWallet = () => {
    if (!currentUser) {
      setWalletError('Please log in to pay using account wallet balance.');
      return;
    }

    if (!hasEnoughWalletBalance) {
      setWalletError(`Insufficient wallet balance. You have GH₵ ${userWalletGhs.toFixed(2)}, but order is GH₵ ${grandTotalGhs.toFixed(2)}.`);
      return;
    }

    setIsWalletPaying(true);
    setWalletError('');

    try {
      const deducted = systemDatabase.deductUserWallet(currentUser.id, grandTotalGhs, grandTotal);
      if (!deducted) {
        setWalletError('Wallet deduction failed. Please select Paystack or deposit funds.');
        setIsWalletPaying(false);
        return;
      }

      // Create and mark order paid immediately
      const order = commerceEngine.createOrderFromCart({
        items,
        currency,
        customerName: `${contactInfo.firstName} ${contactInfo.lastName}`,
        customerEmail: contactInfo.email,
        customerPhone: contactInfo.phone,
        paymentMethod: 'wallet',
        couponDiscount: discountAmount,
        icannFee: totalIcann,
        tax: estimatedTax,
      });

      const ref = `WAL-${order.id}-${Date.now().toString().slice(-6)}`;
      commerceEngine.markOrderPaidAndProvision(order.id, ref, 'wallet');

      const newSubmission: PaymentSubmission = {
        id: `sub-${Date.now()}`,
        orderId: order.id,
        domains: items.map((i) => i.domain),
        amount: grandTotal,
        currency,
        paymentMethod: 'wallet',
        paystackReference: ref,
        status: 'completed',
        createdAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
        customerName: `${contactInfo.firstName} ${contactInfo.lastName}`,
        customerEmail: contactInfo.email,
      };

      if (onAddSubmission) onAddSubmission(newSubmission);
      setIsWalletPaying(false);
      setIsCompleted(true);
      onClearCart();
      onOrderComplete();
    } catch (err: any) {
      setIsWalletPaying(false);
      setWalletError(err.message || 'Error processing wallet deduction.');
    }
  };

  // Main payment submission trigger
  const handleProceedToPayment = () => {
    if (paymentMethod === 'paystack') {
      setIsPaystackOpen(true);
    } else if (paymentMethod === 'wallet') {
      handlePayWithWallet();
    } else {
      // Custom Manual Payment
      const order = commerceEngine.createOrderFromCart({
        items,
        currency,
        customerName: `${contactInfo.firstName} ${contactInfo.lastName}`,
        customerEmail: contactInfo.email,
        customerPhone: contactInfo.phone,
        paymentMethod: 'custom_manual',
        couponDiscount: discountAmount,
        icannFee: totalIcann,
        tax: estimatedTax,
      });

      const newSubmission: PaymentSubmission = {
        id: `sub-${Date.now()}`,
        orderId: order.id,
        domains: items.map((i) => i.domain),
        amount: grandTotal,
        currency,
        paymentMethod: 'custom_manual',
        customProofText: customProofRef || `Order Ref: ${order.id} submitted for review`,
        momoNumberUsed: customMomoSender || contactInfo.phone,
        status: 'pending_approval',
        createdAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
        customerName: `${contactInfo.firstName} ${contactInfo.lastName}`,
        customerEmail: contactInfo.email,
      };

      if (onAddSubmission) onAddSubmission(newSubmission);
      setIsCompleted(true);
      onClearCart();
      onOrderComplete();
    }
  };

  const handlePaystackSuccess = (ref: string) => {
    setPaystackRef(ref);
    setIsPaystackOpen(false);

    const order = commerceEngine.createOrderFromCart({
      items,
      currency,
      customerName: `${contactInfo.firstName} ${contactInfo.lastName}`,
      customerEmail: contactInfo.email,
      customerPhone: contactInfo.phone,
      paymentMethod: 'paystack',
      couponDiscount: discountAmount,
      icannFee: totalIcann,
      tax: estimatedTax,
    });

    commerceEngine.markOrderPaidAndProvision(order.id, ref, 'paystack');

    const newSubmission: PaymentSubmission = {
      id: `sub-${Date.now()}`,
      orderId: order.id,
      domains: items.map((i) => i.domain),
      amount: grandTotal,
      currency,
      paymentMethod: 'paystack',
      paystackReference: ref,
      status: 'completed',
      createdAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
      customerName: `${contactInfo.firstName} ${contactInfo.lastName}`,
      customerEmail: contactInfo.email,
    };

    if (onAddSubmission) onAddSubmission(newSubmission);
    setIsCompleted(true);
    onClearCart();
    onOrderComplete();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden">
        
        {/* Top Header with Mode Selector */}
        <div className="px-5 sm:px-7 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/90 dark:bg-slate-800/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                  Fast Checkout & Payment
                </h2>
                <span className="px-2 py-0.5 text-[10px] font-black uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 rounded-full border border-emerald-300 dark:border-emerald-800">
                  Instant Auto-Activation
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Order #{orderId} • Free WHOIS privacy and cloud Anycast DNS included
              </p>
            </div>
          </div>

          {/* Checkout Experience Selector */}
          {!isCompleted && (
            <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl border border-slate-300/60 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setCheckoutMode('express')}
                className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 ${
                  checkoutMode === 'express'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Zap className="w-3.5 h-3.5 text-amber-300" />
                <span>Express 1-Page (Recommended)</span>
              </button>

              <button
                type="button"
                onClick={() => setCheckoutMode('guided')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                  checkoutMode === 'guided'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>3-Step Guided</span>
              </button>
            </div>
          )}

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Close checkout"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* GUIDED MODE PROGRESS BAR (If Guided selected) */}
        {checkoutMode === 'guided' && !isCompleted && (
          <div className="px-6 py-2.5 bg-slate-100/70 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 flex items-center justify-center gap-6 text-xs font-bold">
            <div className={`flex items-center gap-2 ${step >= 1 ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`}>
              <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] ${step >= 1 ? 'bg-blue-600 text-white' : 'bg-slate-300 dark:bg-slate-700'}`}>
                1
              </div>
              <span>Services & DNS</span>
            </div>
            <span className="w-8 h-[1px] bg-slate-300 dark:bg-slate-700" />
            <div className={`flex items-center gap-2 ${step >= 2 ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`}>
              <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] ${step >= 2 ? 'bg-blue-600 text-white' : 'bg-slate-300 dark:bg-slate-700'}`}>
                2
              </div>
              <span>Registrant Details</span>
            </div>
            <span className="w-8 h-[1px] bg-slate-300 dark:bg-slate-700" />
            <div className={`flex items-center gap-2 ${step >= 3 ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'}`}>
              <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] ${step >= 3 ? 'bg-blue-600 text-white' : 'bg-slate-300 dark:bg-slate-700'}`}>
                3
              </div>
              <span>Payment & Complete</span>
            </div>
          </div>
        )}

        {/* MAIN BODY AREA */}
        <div className="p-5 sm:p-7 overflow-y-auto flex-1 space-y-6">

          {/* ========================================================================= */}
          {/* 1. ORDER CONFIRMATION SCREEN (When Completed) */}
          {/* ========================================================================= */}
          {isCompleted ? (
            <div className="text-center py-6 sm:py-10 space-y-5 animate-in fade-in max-w-xl mx-auto">
              <div className="w-20 h-20 rounded-3xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto shadow-xl shadow-emerald-500/15 ring-8 ring-emerald-50 dark:ring-emerald-950/30">
                <CheckCircle2 className="w-10 h-10" />
              </div>

              <div>
                <span className="px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                  Payment Verified & Completed
                </span>
                <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-2">
                  {paymentMethod === 'custom_manual' ? 'Payment Proof Submitted!' : 'Registration Activated!'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  {paymentMethod === 'custom_manual'
                    ? 'Your transaction has been submitted for instant verification. Your domain has been reserved.'
                    : 'Congratulations! Your payment has been processed and your domains and cloud services are active.'}
                </p>
              </div>

              {/* Order Details Card */}
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs font-mono space-y-2 text-left">
                <div className="flex justify-between items-center pb-2 border-b border-slate-200 dark:border-slate-700 font-sans">
                  <span className="font-bold text-slate-700 dark:text-slate-300">Official Receipt / Tax Invoice</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-black">PAID IN FULL</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Order Reference:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">{orderId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Payment Gateway:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {paymentMethod === 'paystack' ? 'Paystack (MTN MoMo/Cards)' : paymentMethod === 'wallet' ? 'Prepaid Wallet Credit' : 'Direct Bank/MoMo'}
                  </span>
                </div>
                {paystackRef && (
                  <div className="flex justify-between">
                    <span className="text-slate-400">Transaction Ref:</span>
                    <span className="font-bold text-blue-600 dark:text-blue-400">{paystackRef}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-400">Total Charged:</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {currency === 'GHS' ? `GH₵ ${grandTotalGhs.toFixed(2)}` : `$${grandTotal.toFixed(2)} USD`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">WHOIS ID Shield:</span>
                  <span className="font-bold text-emerald-500">Active (Encrypted)</span>
                </div>
              </div>

              {/* Direct Links to Domain */}
              <div className="space-y-2 text-left">
                <div className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                  Registered Service Addresses:
                </div>
                {items.map((item) => (
                  <div key={item.id} className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex items-center justify-between gap-3 shadow-sm">
                    <div className="font-mono text-xs font-bold text-slate-900 dark:text-white truncate flex items-center gap-2">
                      <Globe className="w-4 h-4 text-blue-500 shrink-0" />
                      <span>https://{item.domain}</span>
                    </div>
                    <a
                      href={`https://${item.domain}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-lg flex items-center gap-1.5 transition-all shadow shrink-0"
                    >
                      <span>Visit Live URL</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                ))}
              </div>

              <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-50 flex items-center justify-center gap-2 transition-all shadow-sm"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print Receipt</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs shadow-lg shadow-blue-600/20 flex items-center justify-center gap-2 transition-all"
                >
                  <User className="w-4 h-4" />
                  <span>Go to Management Hub</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : checkoutMode === 'express' ? (
            /* ========================================================================= */
            /* 2. EXPRESS 1-PAGE CHECKOUT (RECOMMENDED STREAMLINED ARCHITECTURE) */
            /* ========================================================================= */
            <div className="space-y-6">
              
              {/* Celoxa Fast Checkout Assurance Banner */}
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-emerald-500/10 border border-blue-200 dark:border-blue-900/60 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    ⚡ Express 1-Click Checkout: No long forms or multi-step delays. Complete payment in under 30 seconds.
                  </span>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
                    <ShieldCheck className="w-3.5 h-3.5" /> Free Privacy Included
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1 text-blue-600 dark:text-blue-400 font-bold">
                    <Globe className="w-3.5 h-3.5" /> High-Speed Anycast DNS
                  </span>
                </div>
              </div>

              {/* 2-Column High-Efficiency Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

                {/* LEFT COLUMN: Items, Duration, Promo & Summary (7 cols) */}
                <div className="lg:col-span-7 space-y-4">
                  
                  {/* Selected Cart Services */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                      <span>Order Items ({items.length})</span>
                      <span>Duration & Rates</span>
                    </div>

                    <div className="space-y-3">
                      {items.map((item) => (
                        <div
                          key={item.id}
                          className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-700 transition-all space-y-3"
                        >
                          {item.itemType === 'hosting' ? (
                            <div className="space-y-3">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-3">
                                  <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 font-bold">
                                    <Server className="w-5 h-5" />
                                  </div>
                                  <div>
                                    <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[10px] font-extrabold uppercase">
                                      Cloud Hosting
                                    </div>
                                    <h4 className="font-extrabold text-slate-900 dark:text-white text-sm">
                                      {item.packageName || 'Web Hosting Plan'}
                                    </h4>
                                  </div>
                                </div>
                                <div className="text-right">
                                  <span className="text-xs font-black text-indigo-600 dark:text-indigo-400">
                                    {formatPrice(item.registrationPrice, currency)}
                                  </span>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                                <div>
                                  <label className="text-[11px] font-bold text-slate-500 block mb-1">Bind to Domain:</label>
                                  <select
                                    value={accountDomains.includes(item.domain) ? item.domain : 'custom'}
                                    onChange={(e) => {
                                      if (e.target.value !== 'custom') {
                                        updateItemDomain(item.id, e.target.value);
                                      }
                                    }}
                                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono font-bold"
                                  >
                                    {accountDomains.map((dom, idx) => (
                                      <option key={`dom-${dom}-${idx}`} value={dom}>{dom}</option>
                                    ))}
                                  </select>
                                </div>

                                <div>
                                  <label className="text-[11px] font-bold text-slate-500 block mb-1">Billing Term:</label>
                                  <select
                                    value={item.billingCycle || 'annually'}
                                    onChange={(e) => updateHostingBillingCycle(item.id, e.target.value as any)}
                                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                                  >
                                    <option value="monthly">Monthly Cycle</option>
                                    <option value="annually">1 Year (Annual)</option>
                                    <option value="triennially">3 Years (Max Discount)</option>
                                  </select>
                                </div>
                              </div>
                            </div>
                          ) : (
                            /* Domain Item */
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="space-y-1">
                                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-[10px] font-extrabold uppercase">
                                  <Globe className="w-3 h-3" />
                                  Domain Registration
                                </div>
                                <div className="font-extrabold text-slate-900 dark:text-white text-base">
                                  {item.domain}
                                </div>
                                <div className="flex items-center gap-2 text-[11px] text-emerald-600 dark:text-emerald-400 font-bold">
                                  <BadgeCheck className="w-3.5 h-3.5" />
                                  <span>Free Privacy & Auto-DNS Protection Included</span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 self-end sm:self-center">
                                <label className="text-xs font-bold text-slate-500">Term:</label>
                                <select
                                  value={item.years}
                                  onChange={(e) => updateItemYears(item.id, Number(e.target.value))}
                                  className="px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-white focus:ring-2 focus:ring-blue-500"
                                >
                                  {[1, 2, 3, 5, 10].map((yr) => (
                                    <option key={yr} value={yr}>
                                      {yr} Year{yr > 1 ? 's' : ''} ({formatPrice(item.registrationPrice * yr, currency)})
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Promo Code Input */}
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <Tag className="w-3.5 h-3.5 text-blue-500" /> Have a Promo Code?
                      </span>
                      {appliedCoupon && (
                        <span className="text-emerald-600 dark:text-emerald-400 font-black text-[11px]">
                          ✓ {appliedCoupon.code} ({appliedCoupon.discountPercent}% OFF)
                        </span>
                      )}
                    </div>

                    <form onSubmit={(e) => handleApplyCoupon(e)} className="flex gap-2">
                      <input
                        type="text"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value)}
                        placeholder="e.g. WELCOME20 or DOMAINS50"
                        className="flex-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs uppercase font-bold text-slate-900 dark:text-white"
                      />
                      <button
                        type="submit"
                        className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs rounded-xl transition-colors"
                      >
                        Apply
                      </button>
                    </form>

                    {couponError && (
                      <p className="text-[11px] text-red-500 font-semibold">{couponError}</p>
                    )}

                    {/* Quick 1-click recommendations */}
                    {!appliedCoupon && (
                      <div className="flex items-center gap-2 pt-1">
                        <span className="text-[10px] text-slate-400">Available:</span>
                        <button
                          type="button"
                          onClick={() => handleApplyCoupon(undefined, 'WELCOME20')}
                          className="px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 text-[10px] font-extrabold hover:underline"
                        >
                          WELCOME20 (20% OFF)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApplyCoupon(undefined, 'DOMAINS50')}
                          className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold hover:underline"
                        >
                          DOMAINS50 (50% OFF)
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Pricing Breakdown Card */}
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2 text-xs">
                    <div className="flex justify-between text-slate-500 dark:text-slate-400">
                      <span>Subtotal ({items.length} item{items.length > 1 ? 's' : ''}):</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">{taxBreakdown.subtotalFormatted}</span>
                    </div>

                    {appliedCoupon && (
                      <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-bold">
                        <span>Promo Code Discount ({appliedCoupon.discountPercent}%):</span>
                        <span>-{taxBreakdown.discountFormatted}</span>
                      </div>
                    )}

                    {totalIcann > 0 && (
                      <div className="flex justify-between text-slate-500 dark:text-slate-400">
                        <span>ICANN Mandatory Registry Fee:</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">{taxBreakdown.icannFeeFormatted}</span>
                      </div>
                    )}

                    <div className="flex justify-between text-slate-500 dark:text-slate-400">
                      <span>Taxes & Levies ({taxBreakdown.taxRatePercent}%):</span>
                      <span className="font-bold text-slate-800 dark:text-slate-200">{taxBreakdown.taxAmountFormatted}</span>
                    </div>

                    <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between items-baseline">
                      <div>
                        <span className="text-sm font-black text-slate-900 dark:text-white">Grand Total:</span>
                        <span className="text-[10px] text-slate-400 ml-2 font-mono">
                          (≈ GH₵ {grandTotalGhs.toLocaleString('en-US', { minimumFractionDigits: 2 })})
                        </span>
                      </div>
                      <span className="text-xl font-black text-blue-600 dark:text-blue-400">
                        {taxBreakdown.grandTotalFormatted}
                      </span>
                    </div>
                  </div>

                  {/* Expandable Advanced DNS (Optional for power users) */}
                  <div className="border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowAdvancedDns(!showAdvancedDns)}
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800/40 text-left text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <Globe className="w-3.5 h-3.5 text-blue-500" />
                        <span>Optional: Custom DNS & Nameservers (Cloudflare / Route53)</span>
                      </span>
                      {showAdvancedDns ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>

                    {showAdvancedDns && (
                      <div className="p-4 bg-white dark:bg-slate-900 space-y-3 text-xs animate-in fade-in">
                        <div className="flex gap-4">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="quickNsChoice"
                              checked={nameserverMode === 'system_default'}
                              onChange={() => setNameserverMode('system_default')}
                              className="text-blue-600"
                            />
                            <span className="font-bold text-slate-800 dark:text-slate-200">Anycast Default (ns1-ns4.celoxaghana.online)</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="quickNsChoice"
                              checked={nameserverMode === 'custom'}
                              onChange={() => setNameserverMode('custom')}
                              className="text-blue-600"
                            />
                            <span className="font-bold text-slate-800 dark:text-slate-200">Custom Nameservers</span>
                          </label>
                        </div>

                        {nameserverMode === 'custom' && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 font-mono">
                            <input
                              type="text"
                              value={customNs1}
                              onChange={(e) => setCustomNs1(e.target.value)}
                              placeholder="ns1.cloudflare.com"
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                            />
                            <input
                              type="text"
                              value={customNs2}
                              onChange={(e) => setCustomNs2(e.target.value)}
                              placeholder="ns2.cloudflare.com"
                              className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                </div>

                {/* RIGHT COLUMN: Contact Autofill & Payment Method (5 cols) */}
                <div className="lg:col-span-5 space-y-4">
                  
                  {/* 1. Contact Info Card (Autofilled with Edit toggle) */}
                  <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-blue-500" />
                        Registrant Profile
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsEditingContact(!isEditingContact)}
                        className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        {isEditingContact ? 'Save Details' : 'Edit Info'}
                      </button>
                    </div>

                    {isEditingContact ? (
                      <div className="space-y-2 text-xs pt-1">
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={contactInfo.firstName}
                            onChange={(e) => setContactInfo({ ...contactInfo, firstName: e.target.value })}
                            placeholder="First Name"
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                          />
                          <input
                            type="text"
                            value={contactInfo.lastName}
                            onChange={(e) => setContactInfo({ ...contactInfo, lastName: e.target.value })}
                            placeholder="Last Name"
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                          />
                        </div>
                        <input
                          type="email"
                          value={contactInfo.email}
                          onChange={(e) => setContactInfo({ ...contactInfo, email: e.target.value })}
                          placeholder="Email Address"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                        />
                        <input
                          type="text"
                          value={contactInfo.phone}
                          onChange={(e) => setContactInfo({ ...contactInfo, phone: e.target.value })}
                          placeholder="Mobile Money / Phone"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold"
                        />
                      </div>
                    ) : (
                      <div className="text-xs space-y-1 pt-1 text-slate-700 dark:text-slate-300">
                        <div className="flex items-center justify-between">
                          <span className="font-extrabold text-slate-900 dark:text-white">
                            {contactInfo.firstName} {contactInfo.lastName}
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                            Verified ICANN
                          </span>
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 font-mono text-[11px] truncate">
                          {contactInfo.email} • {contactInfo.phone}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* 2. Select Payment Channel */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      <span>Choose Payment Method</span>
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-extrabold lowercase">
                        zero extra fees
                      </span>
                    </div>

                    {/* OPTION 1: Paystack Gateway (MTN, Telecel, AT, Visa/Mastercard) */}
                    <label
                      onClick={() => setPaymentMethod('paystack')}
                      className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 block ${
                        paymentMethod === 'paystack'
                          ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30 ring-2 ring-emerald-500/80 shadow-md'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="payMethodRadio"
                        checked={paymentMethod === 'paystack'}
                        onChange={() => setPaymentMethod('paystack')}
                        className="mt-1 text-emerald-600 focus:ring-emerald-500"
                      />
                      <div className="flex-1 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <div className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                            <Smartphone className="w-4 h-4 text-emerald-600" />
                            <span>Paystack 1-Click Gateway</span>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200">
                            Fastest
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
                          MTN Mobile Money, Telecel Cash, AT Money, Visa, Mastercard & Apple Pay.
                        </p>
                        <div className="flex flex-wrap gap-1 text-[10px] pt-1">
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-bold">MTN MoMo</span>
                          <span className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300 font-bold">Telecel</span>
                          <span className="px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 font-bold">AT Money</span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold">Visa / MC</span>
                        </div>
                      </div>
                    </label>

                    {/* OPTION 2: ⚡ Instant Prepaid Wallet Balance */}
                    <label
                      onClick={() => setPaymentMethod('wallet')}
                      className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 block ${
                        paymentMethod === 'wallet'
                          ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/30 ring-2 ring-blue-500/80 shadow-md'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="payMethodRadio"
                        checked={paymentMethod === 'wallet'}
                        onChange={() => setPaymentMethod('wallet')}
                        className="mt-1 text-blue-600 focus:ring-blue-500"
                      />
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center justify-between">
                          <div className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                            <Wallet className="w-4 h-4 text-blue-600" />
                            <span>Prepaid Wallet Balance</span>
                          </div>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                            hasEnoughWalletBalance
                              ? 'bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200'
                              : 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                          }`}>
                            {hasEnoughWalletBalance ? '0-Sec Debit' : 'Top-Up Needed'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Your Available Balance: <strong className="text-slate-900 dark:text-white font-mono">GH₵ {userWalletGhs.toFixed(2)}</strong>
                        </p>
                        {!hasEnoughWalletBalance && (
                          <p className="text-[10px] text-amber-600 dark:text-amber-400 font-medium">
                            Short by GH₵ {(grandTotalGhs - userWalletGhs).toFixed(2)}. Select Paystack to pay or top up wallet.
                          </p>
                        )}
                      </div>
                    </label>

                    {/* OPTION 3: Direct Ghana USSD MoMo / Bank Transfer */}
                    <label
                      onClick={() => setPaymentMethod('custom_manual')}
                      className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 block ${
                        paymentMethod === 'custom_manual'
                          ? 'border-purple-500 bg-purple-50/60 dark:bg-purple-950/30 ring-2 ring-purple-500/80 shadow-md'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800 hover:border-slate-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="payMethodRadio"
                        checked={paymentMethod === 'custom_manual'}
                        onChange={() => setPaymentMethod('custom_manual')}
                        className="mt-1 text-purple-600 focus:ring-purple-500"
                      />
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center justify-between">
                          <div className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                            <Landmark className="w-4 h-4 text-purple-600" />
                            <span>Direct MoMo / Bank Transfer</span>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-200">
                            Ghana USSD
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Transfer directly using *170# (MTN) or *110# (Telecel/AT) with Order #{orderId}.
                        </p>
                      </div>
                    </label>
                  </div>

                  {/* Manual MoMo Details Container if Custom Selected */}
                  {paymentMethod === 'custom_manual' && (
                    <div className="p-3.5 rounded-2xl bg-purple-50/70 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-900 space-y-3 text-xs animate-in fade-in">
                      <div className="flex items-center justify-between font-bold text-purple-950 dark:text-purple-300">
                        <span>Merchant MoMo: {paymentSettings.customPayment.momoNumber}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyText(paymentSettings.customPayment.momoNumber, 'momo_num')}
                          className="px-2 py-0.5 rounded bg-purple-200 dark:bg-purple-900 text-purple-800 dark:text-purple-200 text-[10px] font-bold flex items-center gap-1"
                        >
                          {copiedItem === 'momo_num' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedItem === 'momo_num' ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>

                      <div className="text-[11px] text-slate-600 dark:text-slate-400">
                        Registered Name: <strong>{paymentSettings.customPayment.momoName}</strong>
                      </div>

                      <div>
                        <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block mb-1">
                          Sender MoMo No. / Trans ID (Optional for faster approval):
                        </label>
                        <input
                          type="text"
                          value={customProofRef}
                          onChange={(e) => setCustomProofRef(e.target.value)}
                          placeholder="e.g. 0244123456 / MoMo ID 1982341"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-purple-300 dark:border-purple-700 bg-white dark:bg-slate-800 text-xs font-mono"
                        />
                      </div>
                    </div>
                  )}

                  {walletError && (
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs font-semibold flex items-center gap-2 animate-in fade-in">
                      <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
                      <span>{walletError}</span>
                    </div>
                  )}

                  {/* 3. PRIMARY ONE-CLICK CHECKOUT ACTION BUTTON */}
                  <div className="pt-2 space-y-2">
                    <button
                      type="button"
                      onClick={handleProceedToPayment}
                      disabled={isWalletPaying || (paymentMethod === 'wallet' && !hasEnoughWalletBalance)}
                      className={`w-full py-4 px-6 rounded-2xl text-white font-black text-sm sm:text-base flex items-center justify-center gap-2.5 transition-all shadow-xl hover:scale-[1.01] active:scale-[0.99] ${
                        paymentMethod === 'paystack'
                          ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-emerald-600/25'
                          : paymentMethod === 'wallet'
                          ? hasEnoughWalletBalance
                            ? 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-blue-600/25'
                            : 'bg-slate-400 dark:bg-slate-700 cursor-not-allowed shadow-none'
                          : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 shadow-purple-600/25'
                      }`}
                    >
                      {isWalletPaying ? (
                        <span>Processing Instant Wallet Debit...</span>
                      ) : paymentMethod === 'paystack' ? (
                        <>
                          <Smartphone className="w-5 h-5" />
                          <span>Pay {currency === 'GHS' ? `GH₵ ${grandTotalGhs.toFixed(2)}` : `$${grandTotal.toFixed(2)} USD`} with Paystack</span>
                          <ArrowRight className="w-5 h-5 ml-1" />
                        </>
                      ) : paymentMethod === 'wallet' ? (
                        hasEnoughWalletBalance ? (
                          <>
                            <Zap className="w-5 h-5 text-amber-300" />
                            <span>⚡ Pay GH₵ {grandTotalGhs.toFixed(2)} from Wallet Balance</span>
                            <CheckCircle className="w-5 h-5 ml-1" />
                          </>
                        ) : (
                          <span>Insufficient Balance (Select Paystack Above)</span>
                        )
                      ) : (
                        <>
                          <Landmark className="w-5 h-5" />
                          <span>Submit Payment Proof ({currency === 'GHS' ? `GH₵ ${grandTotalGhs.toFixed(2)}` : `$${grandTotal.toFixed(2)} USD`})</span>
                          <ArrowRight className="w-5 h-5 ml-1" />
                        </>
                      )}
                    </button>

                    <p className="text-[11px] text-center text-slate-400 dark:text-slate-500 flex items-center justify-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-emerald-500" />
                      <span>256-bit SSL encrypted • Instant registrar automated provisioning</span>
                    </p>
                  </div>

                </div>

              </div>

            </div>
          ) : (
            /* ========================================================================= */
            /* 3. GUIDED 3-STEP MODE (CONDENSED & STREAMLINED) */
            /* ========================================================================= */
            <div className="space-y-6 max-w-2xl mx-auto">
              {/* STEP 1: SERVICES & DNS */}
              {step === 1 && (
                <div className="space-y-4 animate-in fade-in">
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Step 1: Services, Registration Term & DNS
                  </h3>

                  <div className="space-y-3">
                    {items.map((item) => (
                      <div key={item.id} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 flex items-center justify-between">
                        <div>
                          <div className="font-extrabold text-slate-900 dark:text-white">{item.domain}</div>
                          <div className="text-xs text-slate-400">Rate: {formatPrice(item.registrationPrice, currency)}/yr</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <label className="text-xs font-bold text-slate-500">Duration:</label>
                          <select
                            value={item.years}
                            onChange={(e) => updateItemYears(item.id, Number(e.target.value))}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold"
                          >
                            {[1, 2, 3, 5, 10].map((yr) => (
                              <option key={yr} value={yr}>{yr} Year{yr > 1 ? 's' : ''}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 text-xs space-y-1">
                    <span className="font-extrabold text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      Free WHOIS ID Shield & System Anycast DNS Active
                    </span>
                    <p className="text-emerald-800/80 dark:text-emerald-400">
                      Your identity is shielded from public registries and connected to ultra-fast DNS nameservers automatically.
                    </p>
                  </div>
                </div>
              )}

              {/* STEP 2: REGISTRANT INFO */}
              {step === 2 && (
                <div className="space-y-4 animate-in fade-in">
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Step 2: Registrant Legal Details
                  </h3>
                  <p className="text-xs text-slate-500">
                    Pre-filled with your verified profile information. You can edit any details below.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="font-bold text-slate-700 dark:text-slate-300">First Name</label>
                      <input
                        type="text"
                        value={contactInfo.firstName}
                        onChange={(e) => setContactInfo({ ...contactInfo, firstName: e.target.value })}
                        className="w-full px-3 py-2 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-medium"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 dark:text-slate-300">Last Name</label>
                      <input
                        type="text"
                        value={contactInfo.lastName}
                        onChange={(e) => setContactInfo({ ...contactInfo, lastName: e.target.value })}
                        className="w-full px-3 py-2 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-medium"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 dark:text-slate-300">Email Address</label>
                      <input
                        type="email"
                        value={contactInfo.email}
                        onChange={(e) => setContactInfo({ ...contactInfo, email: e.target.value })}
                        className="w-full px-3 py-2 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-medium"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-700 dark:text-slate-300">Phone / MoMo No.</label>
                      <input
                        type="text"
                        value={contactInfo.phone}
                        onChange={(e) => setContactInfo({ ...contactInfo, phone: e.target.value })}
                        className="w-full px-3 py-2 mt-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-medium"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: PAYMENT METHOD */}
              {step === 3 && (
                <div className="space-y-4 animate-in fade-in">
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Step 3: Select Payment System & Complete Order
                  </h3>

                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('paystack')}
                      className={`w-full p-4 rounded-2xl border text-left flex items-start gap-3 transition-all ${
                        paymentMethod === 'paystack'
                          ? 'border-emerald-500 bg-emerald-50/60 dark:bg-emerald-950/30 ring-2 ring-emerald-500'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800'
                      }`}
                    >
                      <Smartphone className="w-5 h-5 text-emerald-600 mt-0.5" />
                      <div>
                        <div className="font-bold text-sm text-slate-900 dark:text-white">Paystack 1-Click Gateway</div>
                        <p className="text-xs text-slate-500">MTN Mobile Money, Telecel Cash, AT Money & Bank Cards.</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('wallet')}
                      className={`w-full p-4 rounded-2xl border text-left flex items-start gap-3 transition-all ${
                        paymentMethod === 'wallet'
                          ? 'border-blue-500 bg-blue-50/60 dark:bg-blue-950/30 ring-2 ring-blue-500'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800'
                      }`}
                    >
                      <Wallet className="w-5 h-5 text-blue-600 mt-0.5" />
                      <div>
                        <div className="font-bold text-sm text-slate-900 dark:text-white">Prepaid Wallet Credit (GH₵ {userWalletGhs.toFixed(2)})</div>
                        <p className="text-xs text-slate-500">0-second immediate debit & instant activation.</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('custom_manual')}
                      className={`w-full p-4 rounded-2xl border text-left flex items-start gap-3 transition-all ${
                        paymentMethod === 'custom_manual'
                          ? 'border-purple-500 bg-purple-50/60 dark:bg-purple-950/30 ring-2 ring-purple-500'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800'
                      }`}
                    >
                      <Landmark className="w-5 h-5 text-purple-600 mt-0.5" />
                      <div>
                        <div className="font-bold text-sm text-slate-900 dark:text-white">Direct Ghana MoMo / USSD</div>
                        <p className="text-xs text-slate-500">Transfer via *170# or *110# using Order #{orderId}.</p>
                      </div>
                    </button>
                  </div>
                </div>
              )}

              {/* Guided Navigation Footer */}
              <div className="flex items-center justify-between pt-4 border-t border-slate-200 dark:border-slate-800">
                {step > 1 ? (
                  <button
                    type="button"
                    onClick={() => setStep(step - 1)}
                    className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
                  >
                    <ArrowLeft className="w-4 h-4" /> Back
                  </button>
                ) : <div />}

                {step < 3 ? (
                  <button
                    type="button"
                    onClick={() => setStep(step + 1)}
                    className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs shadow-md flex items-center gap-1.5"
                  >
                    Next Step <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleProceedToPayment}
                    className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-md flex items-center gap-1.5"
                  >
                    <span>Complete Payment ({formatPrice(grandTotal, currency)})</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}

        </div>

      </div>

      {/* Paystack Modal trigger */}
      {isPaystackOpen && (
        <PaystackCheckoutModal
          amountInUsd={grandTotal}
          currency={currency}
          customerEmail={contactInfo.email}
          customerName={`${contactInfo.firstName} ${contactInfo.lastName}`}
          paystackConfig={paymentSettings.paystack}
          orderId={orderId}
          onSuccess={handlePaystackSuccess}
          onClose={() => setIsPaystackOpen(false)}
        />
      )}

    </div>
  );
};
