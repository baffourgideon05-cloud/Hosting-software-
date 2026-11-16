import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Plus, 
  Upload, 
  Sparkles, 
  Check, 
  Trash2, 
  ArrowUp, 
  ArrowDown, 
  Eye, 
  Sliders, 
  RefreshCw, 
  Layers, 
  CheckCircle2, 
  ArrowRight, 
  ExternalLink,
  Image as ImageIcon,
  Zap,
  Clock,
  Play,
  Pause,
  Shuffle,
  Lock,
  ShieldAlert
} from 'lucide-react';
import { 
  homepageMediaService, 
  HomepageSlide, 
  SliderSettings, 
  DEFAULT_HOMEPAGE_SLIDES,
  DEFAULT_SLIDER_SETTINGS 
} from '../services/homepageMediaService';
import { systemDatabase } from '../services/systemDatabase';

export interface AddSliderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

// Curated high-converting enterprise cloud hosting and datacenter images for 1-click selection
const PRESET_BANNER_GALLERY = [
  {
    name: 'Ghana Tier-4 Cloud & cPanel Cluster (Primary Asset)',
    url: '/src/assets/images/hosting_cloud_hero_1787558639300.jpg',
    category: 'Datacenter'
  },
  {
    name: 'Enterprise Ultra-Dense Server Racks & High IOPS',
    url: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1600&auto=format&fit=crop&q=80',
    category: 'Hardware'
  },
  {
    name: 'Subsea Fiber Optical High-Speed Global Network',
    url: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?w=1600&auto=format&fit=crop&q=80',
    category: 'Connectivity'
  },
  {
    name: 'Fintech & Instant MoMo Payment Processing',
    url: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?w=1600&auto=format&fit=crop&q=80',
    category: 'Payments'
  },
  {
    name: 'Zero-Trust Cybersecurity & Anycast DNS Matrix',
    url: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=1600&auto=format&fit=crop&q=80',
    category: 'Security'
  },
  {
    name: 'Global Satellite Mesh & Cloud Infrastructure',
    url: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1600&auto=format&fit=crop&q=80',
    category: 'Global'
  }
];

export const AddSliderModal: React.FC<AddSliderModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [activeTab, setActiveTab] = useState<'manage' | 'create' | 'settings'>('manage');
  const [slides, setSlides] = useState<HomepageSlide[]>(() => homepageMediaService.getSlides());
  const [settings, setSettings] = useState<SliderSettings>(() => homepageMediaService.getConfig().sliderSettings);
  
  // Edit mode tracking
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);

  // Form State for Adding / Editing Slide
  const [formTitle, setFormTitle] = useState('Supercharge Your Business with .com & NVMe Cloud');
  const [formHighlight, setFormHighlight] = useState('.com & NVMe Cloud');
  const [formSubtitle, setFormSubtitle] = useState('Instant automated domain activation, real WHM/cPanel automation, and Paystack Mobile Money integration.');
  const [formBadge, setFormBadge] = useState('🔥 NEW PROMOTION');
  const [formBadgeColor, setFormBadgeColor] = useState<'cyan' | 'blue' | 'emerald' | 'amber' | 'purple' | 'rose'>('cyan');
  const [formImageUrl, setFormImageUrl] = useState('/src/assets/images/hosting_cloud_hero_1787558639300.jpg');
  const [formOverlay, setFormOverlay] = useState(0.68);
  const [formTextAlign, setFormTextAlign] = useState<'left' | 'center' | 'right'>('center');

  // CTA form inputs
  const [formPrimaryCtaText, setFormPrimaryCtaText] = useState('Search Domains');
  const [formPrimaryCtaAction, setFormPrimaryCtaAction] = useState<'search' | 'hosting' | 'cart' | 'tld_filter' | 'custom_url' | 'custom_view'>('search');
  const [formPrimaryCtaPayload, setFormPrimaryCtaPayload] = useState('');

  const [formSecondaryCtaText, setFormSecondaryCtaText] = useState('Explore Hosting');
  const [formSecondaryCtaAction, setFormSecondaryCtaAction] = useState<'search' | 'hosting' | 'cart' | 'tld_filter' | 'custom_url' | 'custom_view'>('hosting');
  const [formSecondaryCtaPayload, setFormSecondaryCtaPayload] = useState('');

  // Upload state
  const [isUploading, setIsUploading] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmResetDefaults, setConfirmResetDefaults] = useState(false);

  // Reload data from service
  const refreshData = () => {
    setSlides(homepageMediaService.getSlides());
    setSettings(homepageMediaService.getConfig().sliderSettings);
  };

  useEffect(() => {
    if (isOpen) {
      refreshData();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleFileUpload = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorNotice('Please upload a valid image file (PNG, JPG, WebP, SVG).');
      setTimeout(() => setErrorNotice(null), 4000);
      return;
    }
    setIsUploading(true);
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result) {
        const dataUrl = reader.result as string;
        setFormImageUrl(dataUrl);
        setUploadedFileName(file.name);
        // Also save to uploaded images library
        homepageMediaService.addUploadedImage(file.name, dataUrl, 'slider');
      }
      setIsUploading(false);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSlide = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formImageUrl.trim()) {
      setErrorNotice('Please provide a slide title and background image.');
      setTimeout(() => setErrorNotice(null), 4000);
      return;
    }

    if (editingSlideId) {
      // Update existing slide
      const cleanPrimaryPayload = formPrimaryCtaAction === 'hosting'
        ? 'hosting_packages'
        : (formPrimaryCtaPayload.trim() || undefined);
      const cleanSecondaryPayload = formSecondaryCtaAction === 'hosting'
        ? 'hosting_packages'
        : (formSecondaryCtaPayload.trim() || undefined);

      homepageMediaService.updateSlide(editingSlideId, {
        title: formTitle.trim(),
        highlightText: formHighlight.trim() || undefined,
        subtitle: formSubtitle.trim(),
        badge: formBadge.trim() || undefined,
        badgeColor: formBadgeColor,
        imageUrl: formImageUrl.trim(),
        overlayOpacity: formOverlay,
        textAlign: formTextAlign,
        primaryCtaText: formPrimaryCtaText.trim() || undefined,
        primaryCtaAction: formPrimaryCtaAction,
        primaryCtaPayload: cleanPrimaryPayload,
        secondaryCtaText: formSecondaryCtaText.trim() || undefined,
        secondaryCtaAction: formSecondaryCtaAction,
        secondaryCtaPayload: cleanSecondaryPayload,
      });
      setSuccessNotice('Slide updated successfully!');
    } else {
      // Create new slide
      const cleanPrimaryPayload = formPrimaryCtaAction === 'hosting'
        ? 'hosting_packages'
        : (formPrimaryCtaPayload.trim() || undefined);
      const cleanSecondaryPayload = formSecondaryCtaAction === 'hosting'
        ? 'hosting_packages'
        : (formSecondaryCtaPayload.trim() || undefined);

      homepageMediaService.addSlide({
        title: formTitle.trim(),
        highlightText: formHighlight.trim() || undefined,
        subtitle: formSubtitle.trim(),
        badge: formBadge.trim() || undefined,
        badgeColor: formBadgeColor,
        imageUrl: formImageUrl.trim(),
        overlayOpacity: formOverlay,
        textAlign: formTextAlign,
        primaryCtaText: formPrimaryCtaText.trim() || undefined,
        primaryCtaAction: formPrimaryCtaAction,
        primaryCtaPayload: cleanPrimaryPayload,
        secondaryCtaText: formSecondaryCtaText.trim() || undefined,
        secondaryCtaAction: formSecondaryCtaAction,
        secondaryCtaPayload: cleanSecondaryPayload,
        isActive: true,
      });
      setSuccessNotice('New slide added to frontend slider!');
    }

    refreshData();
    setEditingSlideId(null);
    setActiveTab('manage');
    onSuccess?.();

    setTimeout(() => {
      setSuccessNotice(null);
    }, 3000);
  };

  const handleStartEdit = (slide: HomepageSlide) => {
    setEditingSlideId(slide.id);
    setFormTitle(slide.title);
    setFormHighlight(slide.highlightText || '');
    setFormSubtitle(slide.subtitle);
    setFormBadge(slide.badge || '');
    setFormBadgeColor(slide.badgeColor || 'blue');
    setFormImageUrl(slide.imageUrl);
    setFormOverlay(slide.overlayOpacity ?? 0.68);
    setFormTextAlign(slide.textAlign || 'center');
    setFormPrimaryCtaText(slide.primaryCtaText || '');
    setFormPrimaryCtaAction(slide.primaryCtaAction || 'search');
    setFormPrimaryCtaPayload(slide.primaryCtaPayload || '');
    setFormSecondaryCtaText(slide.secondaryCtaText || '');
    setFormSecondaryCtaAction(slide.secondaryCtaAction || 'hosting');
    setFormSecondaryCtaPayload(slide.secondaryCtaPayload || '');
    setActiveTab('create');
  };

  const handleDeleteSlide = (id: string) => {
    if (slides.length <= 1) {
      setErrorNotice('You must have at least one slide in the slider.');
      setTimeout(() => setErrorNotice(null), 4000);
      return;
    }
    if (confirmDeleteId !== id) {
      setConfirmDeleteId(id);
      setTimeout(() => setConfirmDeleteId((p) => (p === id ? null : p)), 4500);
      return;
    }
    setConfirmDeleteId(null);
    homepageMediaService.deleteSlide(id);
    refreshData();
    setSuccessNotice('Slide deleted.');
    setTimeout(() => setSuccessNotice(null), 2500);
  };

  const handleToggleActive = (id: string) => {
    homepageMediaService.toggleSlideActive(id);
    refreshData();
  };

  const handleMoveOrder = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= slides.length) return;

    const newSlides = [...slides];
    const temp = newSlides[index];
    newSlides[index] = newSlides[targetIndex];
    newSlides[targetIndex] = temp;

    homepageMediaService.reorderSlides(newSlides.map(s => s.id));
    refreshData();
  };

  const handleResetDefaults = () => {
    if (!confirmResetDefaults) {
      setConfirmResetDefaults(true);
      setTimeout(() => setConfirmResetDefaults(false), 4500);
      return;
    }
    setConfirmResetDefaults(false);
    homepageMediaService.resetSlidesToDefaults();
    refreshData();
    setSuccessNotice('Reset to default curated slides.');
    setTimeout(() => setSuccessNotice(null), 2500);
  };

  const handleSaveSettings = (newSettings: Partial<SliderSettings>) => {
    homepageMediaService.updateSliderSettings(newSettings);
    setSettings({ ...settings, ...newSettings });
    setSuccessNotice('Slider settings saved.');
    setTimeout(() => setSuccessNotice(null), 2000);
  };

  const currentUser = systemDatabase.getCurrentUser();
  const isAdminOrStaff = Boolean(
    currentUser && ['admin', 'super_admin', 'administrator', 'staff'].includes(currentUser.platformRole || currentUser.role)
  );

  if (!isAdminOrStaff) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in">
        <div className="bg-slate-900 border border-rose-500/40 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/10 text-rose-400 border border-rose-500/30 flex items-center justify-center mx-auto shadow-inner">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2.5 py-0.5 rounded-full">
              <Lock className="w-3 h-3" />
              RESTRICTED TO ADMIN & STAFF
            </span>
            <h3 className="text-xl font-black text-white">403 Access Forbidden</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Client accounts are strictly prohibited from accessing frontend slider controls and banner configuration systems. Please log in with Administrator credentials to manage promotional slides.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs transition-all shadow-md"
          >
            Dismiss & Return
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden">
        
        {/* MODAL HEADER */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/90 dark:bg-slate-800/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-slate-900 dark:text-white">
                  Frontend Image Slider Manager
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  {slides.filter(s => s.isActive).length} Active Slide{slides.filter(s => s.isActive).length === 1 ? '' : 's'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Add, customize, reorder, and design high-converting promotional banners on the homepage
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Close Manager"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* SUBTABS NAVIGATION */}
        <div className="px-6 py-2.5 bg-slate-100/70 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingSlideId(null);
                setActiveTab('manage');
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'manage'
                  ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm border border-slate-200 dark:border-slate-700'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Manage Slides ({slides.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingSlideId(null);
                setActiveTab('create');
              }}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'create'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{editingSlideId ? 'Edit Slide' : 'Add New Slide'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                activeTab === 'settings'
                  ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-sm border border-slate-200 dark:border-slate-700'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Slider Timing & Controls</span>
            </button>
          </div>

          {errorNotice && (
            <div className="text-xs font-black text-rose-600 dark:text-rose-400 flex items-center gap-1 animate-in fade-in">
              <ShieldAlert className="w-4 h-4" />
              <span>{errorNotice}</span>
            </div>
          )}

          {successNotice && (
            <div className="text-xs font-black text-emerald-600 dark:text-emerald-400 flex items-center gap-1 animate-in fade-in">
              <CheckCircle2 className="w-4 h-4" />
              <span>{successNotice}</span>
            </div>
          )}
        </div>

        {/* MODAL BODY */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">

          {/* ========================================================================= */}
          {/* TAB 1: MANAGE & REORDER EXISTING SLIDES */}
          {/* ========================================================================= */}
          {activeTab === 'manage' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Homepage Slider Queue
                  </h3>
                  <p className="text-xs text-slate-500">
                    Use the arrows to reorder, toggle switches to show/hide slides, or click edit to update copy.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSlideId(null);
                      setActiveTab('create');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs flex items-center gap-1.5 shadow-md shadow-blue-600/20"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add New Slide</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleResetDefaults}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all ${
                      confirmResetDefaults
                        ? 'bg-rose-600 text-white border-rose-500'
                        : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                    title="Reset to original curated slides"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{confirmResetDefaults ? 'Confirm Reset Defaults' : 'Reset Defaults'}</span>
                  </button>
                </div>
              </div>

              {/* SLIDES CARD LIST */}
              <div className="space-y-3">
                {slides.map((slide, index) => (
                  <div
                    key={slide.id}
                    className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      slide.isActive 
                        ? 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 shadow-sm' 
                        : 'bg-slate-100/50 dark:bg-slate-800/20 border-dashed border-slate-300 dark:border-slate-800 opacity-60'
                    }`}
                  >
                    {/* Thumbnail + Details */}
                    <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
                      <div className="w-24 h-16 rounded-xl overflow-hidden shrink-0 border border-slate-300 dark:border-slate-700 relative bg-slate-900">
                        <img
                          src={slide.imageUrl}
                          alt={slide.title}
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                        <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/70 text-[9px] font-mono text-white font-bold">
                          #{index + 1}
                        </span>
                      </div>

                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          {slide.badge && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                              {slide.badge}
                            </span>
                          )}
                          <span className={`text-[10px] font-bold ${slide.isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                            {slide.isActive ? '● Active on Frontend' : '○ Hidden / Inactive'}
                          </span>
                        </div>

                        <h4 className="font-extrabold text-sm text-slate-900 dark:text-white truncate">
                          {slide.title}
                        </h4>

                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                          {slide.subtitle}
                        </p>
                      </div>
                    </div>

                    {/* Actions & Reordering */}
                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      {/* Move Up / Down Buttons */}
                      <button
                        type="button"
                        onClick={() => handleMoveOrder(index, 'up')}
                        disabled={index === 0}
                        className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed"
                        title="Move Up in Order"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleMoveOrder(index, 'down')}
                        disabled={index === slides.length - 1}
                        className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30 disabled:cursor-not-allowed"
                        title="Move Down in Order"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>

                      {/* Toggle Active Button */}
                      <button
                        type="button"
                        onClick={() => handleToggleActive(slide.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                          slide.isActive
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-200'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-300'
                        }`}
                      >
                        {slide.isActive ? 'Active' : 'Disabled'}
                      </button>

                      {/* Edit Button */}
                      <button
                        type="button"
                        onClick={() => handleStartEdit(slide)}
                        className="px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 hover:bg-blue-100 font-bold text-xs"
                      >
                        Edit
                      </button>

                      {/* Delete Button */}
                      <button
                        type="button"
                        onClick={() => handleDeleteSlide(slide.id)}
                        className={`p-1.5 rounded-lg font-bold text-xs transition-all ${
                          confirmDeleteId === slide.id
                            ? 'bg-rose-600 text-white px-2.5'
                            : 'text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40'
                        }`}
                        title="Delete Slide"
                      >
                        {confirmDeleteId === slide.id ? 'Confirm?' : <Trash2 className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 2: CREATE / EDIT SLIDE FORM */}
          {/* ========================================================================= */}
          {activeTab === 'create' && (
            <form onSubmit={handleSaveSlide} className="space-y-6 animate-in fade-in">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black text-slate-900 dark:text-white">
                    {editingSlideId ? 'Edit Slide Details' : 'Configure New Promotional Slide'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Customize titles, imagery, colors, and target call-to-action buttons.
                  </p>
                </div>
                {editingSlideId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSlideId(null);
                      setActiveTab('manage');
                    }}
                    className="text-xs text-slate-500 hover:underline"
                  >
                    Cancel Editing
                  </button>
                )}
              </div>

              {/* 1. Slide Titles & Subtitle */}
              <div className="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                <span className="text-xs font-black uppercase text-slate-400">1. Slide Typography & Messaging</span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Badge / Tagline (Optional)
                    </label>
                    <input
                      type="text"
                      value={formBadge}
                      onChange={(e) => setFormBadge(e.target.value)}
                      placeholder="e.g. ⚡ SPECIAL PROMOTION or 🚀 50% OFF"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Badge Color Theme
                    </label>
                    <div className="flex gap-2 pt-1">
                      {(['cyan', 'blue', 'emerald', 'amber', 'purple', 'rose'] as const).map((col) => (
                        <button
                          key={col}
                          type="button"
                          onClick={() => setFormBadgeColor(col)}
                          className={`w-7 h-7 rounded-full border-2 transition-transform capitalize ${
                            formBadgeColor === col ? 'scale-110 border-slate-900 dark:border-white shadow-md' : 'border-transparent opacity-80'
                          } ${
                            col === 'cyan' ? 'bg-cyan-500' :
                            col === 'blue' ? 'bg-blue-500' :
                            col === 'emerald' ? 'bg-emerald-500' :
                            col === 'amber' ? 'bg-amber-500' :
                            col === 'purple' ? 'bg-purple-500' : 'bg-rose-500'
                          }`}
                          title={col}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Main Headline Title *
                  </label>
                  <input
                    type="text"
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="e.g. Register Your Brand with .COM & .ONLINE Domains"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-black text-slate-900 dark:text-white"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Highlight Words (Gets Gradient Glow)
                    </label>
                    <input
                      type="text"
                      value={formHighlight}
                      onChange={(e) => setFormHighlight(e.target.value)}
                      placeholder="e.g. .COM & .ONLINE Domains"
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-cyan-500"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Text Alignment
                    </label>
                    <select
                      value={formTextAlign}
                      onChange={(e) => setFormTextAlign(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                    >
                      <option value="center">Center Aligned</option>
                      <option value="left">Left Aligned</option>
                      <option value="right">Right Aligned</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Description Subtitle *
                  </label>
                  <textarea
                    value={formSubtitle}
                    onChange={(e) => setFormSubtitle(e.target.value)}
                    rows={2}
                    placeholder="Brief 1-2 sentence description explaining the offer or feature."
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
                    required
                  />
                </div>
              </div>

              {/* 2. Slide Background Image Selection */}
              <div className="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                <span className="text-xs font-black uppercase text-slate-400">2. Slide Background Image</span>

                {/* Upload or Direct URL */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Upload Custom Banner Image:
                    </label>
                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={(e) => e.target.files?.[0] && handleFileUpload(e.target.files[0])}
                      accept="image/*"
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploading}
                      className="w-full py-2 px-3 rounded-xl border border-dashed border-blue-500/60 bg-blue-50/50 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 text-xs font-bold flex items-center justify-center gap-2 hover:bg-blue-100/60 transition-colors"
                    >
                      <Upload className="w-4 h-4" />
                      <span>{uploadedFileName ? `Uploaded: ${uploadedFileName}` : 'Choose Local File (PNG / JPG / WebP)'}</span>
                    </button>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Or Image URL:
                    </label>
                    <input
                      type="url"
                      value={formImageUrl}
                      onChange={(e) => setFormImageUrl(e.target.value)}
                      placeholder="https://images.unsplash.com/..."
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                    />
                  </div>
                </div>

                {/* Curated Preset Banner Quick-Select */}
                <div>
                  <label className="text-[11px] font-bold text-slate-500 block mb-2">
                    Quick Pick from Curated Enterprise Hosting Banners:
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {PRESET_BANNER_GALLERY.map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setFormImageUrl(item.url)}
                        className={`p-2 rounded-xl border text-left flex items-center gap-2 transition-all ${
                          formImageUrl === item.url
                            ? 'border-blue-500 bg-blue-50/80 dark:bg-blue-950/40 ring-2 ring-blue-500'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-slate-300'
                        }`}
                      >
                        <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-slate-900">
                          <img src={item.url} alt={item.name} className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-[10px] font-bold text-slate-900 dark:text-white truncate block">
                            {item.name.split('(')[0]}
                          </span>
                          <span className="text-[9px] text-slate-400 block">{item.category}</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Overlay Darkness Control */}
                <div>
                  <div className="flex justify-between items-center text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    <span>Darkness Overlay Opacity:</span>
                    <span className="font-mono text-blue-600">{Math.round(formOverlay * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min="0.3"
                    max="0.95"
                    step="0.05"
                    value={formOverlay}
                    onChange={(e) => setFormOverlay(parseFloat(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                  <p className="text-[10px] text-slate-400">
                    A darkness overlay between 65% and 75% ensures white text and badges remain crisp and readable over photographic backgrounds.
                  </p>
                </div>
              </div>

              {/* 3. Call to Action (CTA) Buttons Configuration */}
              <div className="space-y-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                <span className="text-xs font-black uppercase text-slate-400">3. Call to Action (CTA) Buttons</span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Primary CTA */}
                  <div className="space-y-2 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <span className="text-xs font-black text-blue-600 dark:text-blue-400">Primary Button (Blue Gradient)</span>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">Button Label:</label>
                      <input
                        type="text"
                        value={formPrimaryCtaText}
                        onChange={(e) => setFormPrimaryCtaText(e.target.value)}
                        placeholder="e.g. Search Domains"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">Action Type:</label>
                      <select
                        value={formPrimaryCtaAction}
                        onChange={(e) => setFormPrimaryCtaAction(e.target.value as any)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold"
                      >
                        <option value="search">Trigger Domain Search</option>
                        <option value="hosting">View Client Hosting Plans (hosting_packages)</option>
                        <option value="tld_filter">Filter by TLD Extension (.com, .online)</option>
                        <option value="custom_view">Client Area Destination</option>
                        <option value="cart">Open Shopping Cart</option>
                        <option value="custom_url">External Link (New Tab)</option>
                      </select>
                    </div>

                    {formPrimaryCtaAction === 'custom_view' && (
                      <div className="pt-1">
                        <label className="text-[11px] font-bold text-slate-500 block mb-1">Select Client Page:</label>
                        <select
                          value={formPrimaryCtaPayload || 'hosting_packages'}
                          onChange={(e) => setFormPrimaryCtaPayload(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold"
                        >
                          <option value="hosting_packages">Web Hosting & Cloud VPS Storefront</option>
                          <option value="client_portal">Client Account Dashboard</option>
                          <option value="transfer">Domain Transfer Portal</option>
                          <option value="tlds">TLD Directory Catalog</option>
                          <option value="bulk">Bulk Domain Lookup</option>
                          <option value="blog">Blog & Technical Articles</option>
                          <option value="faq">Frequently Asked Questions</option>
                          <option value="academy">Registrar Academy</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Secondary CTA */}
                  <div className="space-y-2 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    <span className="text-xs font-black text-slate-700 dark:text-slate-300">Secondary Button (Ghost / Outline)</span>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">Button Label (Optional):</label>
                      <input
                        type="text"
                        value={formSecondaryCtaText}
                        onChange={(e) => setFormSecondaryCtaText(e.target.value)}
                        placeholder="e.g. View Hosting Plans"
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 block mb-1">Action Type:</label>
                      <select
                        value={formSecondaryCtaAction}
                        onChange={(e) => setFormSecondaryCtaAction(e.target.value as any)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold"
                      >
                        <option value="hosting">View Client Hosting Plans (hosting_packages)</option>
                        <option value="search">Trigger Domain Search</option>
                        <option value="tld_filter">Filter by TLD Extension</option>
                        <option value="custom_view">Client Area Destination</option>
                        <option value="cart">Open Shopping Cart</option>
                        <option value="custom_url">External Link (New Tab)</option>
                      </select>
                    </div>

                    {formSecondaryCtaAction === 'custom_view' && (
                      <div className="pt-1">
                        <label className="text-[11px] font-bold text-slate-500 block mb-1">Select Client Page:</label>
                        <select
                          value={formSecondaryCtaPayload || 'client_portal'}
                          onChange={(e) => setFormSecondaryCtaPayload(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold"
                        >
                          <option value="hosting_packages">Web Hosting & Cloud VPS Storefront</option>
                          <option value="client_portal">Client Account Dashboard</option>
                          <option value="transfer">Domain Transfer Portal</option>
                          <option value="tlds">TLD Directory Catalog</option>
                          <option value="bulk">Bulk Domain Lookup</option>
                          <option value="blog">Blog & Technical Articles</option>
                          <option value="faq">Frequently Asked Questions</option>
                          <option value="academy">Registrar Academy</option>
                        </select>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* LIVE SLIDE PREVIEW BOX */}
              <div className="space-y-2">
                <span className="text-xs font-black uppercase text-slate-400">Live Slide Preview:</span>
                <div className="relative rounded-2xl overflow-hidden min-h-[220px] p-6 text-white text-center flex flex-col items-center justify-center space-y-2 border border-slate-700 shadow-xl">
                  <img
                    src={formImageUrl}
                    alt="Preview"
                    className="absolute inset-0 w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <div
                    className="absolute inset-0 bg-slate-950"
                    style={{ opacity: formOverlay }}
                  />
                  <div className="relative z-10 space-y-2 max-w-lg">
                    {formBadge && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-cyan-500/20 text-cyan-300 border border-cyan-400/30">
                        {formBadge}
                      </span>
                    )}
                    <h4 className="text-lg font-black text-white leading-snug">
                      {formTitle}
                    </h4>
                    <p className="text-xs text-slate-200 line-clamp-2">
                      {formSubtitle}
                    </p>
                    <div className="flex items-center justify-center gap-2 pt-1">
                      {formPrimaryCtaText && (
                        <span className="px-3 py-1 rounded-lg bg-blue-600 text-white font-black text-xs">
                          {formPrimaryCtaText}
                        </span>
                      )}
                      {formSecondaryCtaText && (
                        <span className="px-3 py-1 rounded-lg bg-slate-900/80 border border-slate-700 text-slate-200 font-bold text-xs">
                          {formSecondaryCtaText}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* SAVE / SUBMIT BUTTON */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingSlideId(null);
                    setActiveTab('manage');
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black text-xs shadow-lg shadow-blue-600/30 flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>{editingSlideId ? 'Save Changes' : 'Publish Slide to Frontend'}</span>
                </button>
              </div>
            </form>
          )}

          {/* ========================================================================= */}
          {/* TAB 3: SLIDER TIMING & BEHAVIOR SETTINGS */}
          {/* ========================================================================= */}
          {activeTab === 'settings' && (
            <div className="space-y-6 max-w-xl mx-auto animate-in fade-in">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Frontend Slider Playback & Controls
                </h3>
                <p className="text-xs text-slate-500">
                  Configure rotation timing, touch gestures, and visual navigation indicators.
                </p>
              </div>

              <div className="space-y-4 p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-xs">
                {/* Auto Play Toggle */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
                  <div>
                    <span className="font-extrabold text-slate-900 dark:text-white block">Auto-play Slides</span>
                    <span className="text-slate-500">Automatically advance slides on a timer.</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.autoPlay}
                    onChange={(e) => handleSaveSettings({ autoPlay: e.target.checked })}
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                </div>

                {/* Interval Seconds */}
                <div className="space-y-1.5 pb-3 border-b border-slate-200 dark:border-slate-700">
                  <div className="flex justify-between font-extrabold text-slate-900 dark:text-white">
                    <span>Slide Interval Duration:</span>
                    <span className="text-blue-600 font-mono">{settings.intervalSeconds} seconds</span>
                  </div>
                  <input
                    type="range"
                    min="3"
                    max="15"
                    step="1"
                    value={settings.intervalSeconds}
                    onChange={(e) => handleSaveSettings({ intervalSeconds: parseInt(e.target.value, 10) })}
                    className="w-full accent-blue-600"
                  />
                </div>

                {/* Pause on Hover */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
                  <div>
                    <span className="font-extrabold text-slate-900 dark:text-white block">Pause on Mouse Hover</span>
                    <span className="text-slate-500">Stops rotation when a visitor places their cursor over the banner.</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.pauseOnHover}
                    onChange={(e) => handleSaveSettings({ pauseOnHover: e.target.checked })}
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                </div>

                {/* Show Navigation Arrows */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
                  <div>
                    <span className="font-extrabold text-slate-900 dark:text-white block">Display Arrow Controls</span>
                    <span className="text-slate-500">Left and right navigation chevrons.</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.showArrows}
                    onChange={(e) => handleSaveSettings({ showArrows: e.target.checked })}
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                </div>

                {/* Show Dots */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700">
                  <div>
                    <span className="font-extrabold text-slate-900 dark:text-white block">Display Dot / Pill Indicators</span>
                    <span className="text-slate-500">Pill buttons at the bottom for direct jump.</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.showDots}
                    onChange={(e) => handleSaveSettings({ showDots: e.target.checked })}
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                </div>

                {/* Show Progress Bar */}
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-extrabold text-slate-900 dark:text-white block">Top Timer Progress Line</span>
                    <span className="text-slate-500">Subtle animated bar indicating time remaining.</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.showProgressBar}
                    onChange={(e) => handleSaveSettings({ showProgressBar: e.target.checked })}
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                </div>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
};
