import React, { useState, useEffect, useRef } from 'react';
import { 
  Upload, 
  Image as ImageIcon, 
  Sparkles, 
  Check, 
  Trash2, 
  Eye, 
  Sliders, 
  RefreshCw, 
  Layers, 
  Plus, 
  CheckCircle2, 
  ArrowRight,
  ExternalLink,
  Server,
  Monitor
} from 'lucide-react';
import { homepageMediaService, HomepageVisualConfig, HomepageSlide } from '../services/homepageMediaService';
import { AddSliderModal } from './AddSliderModal';

interface AdminHomepageMediaManagerProps {
  onNavigateToView?: (view: string) => void;
}

export const AdminHomepageMediaManager: React.FC<AdminHomepageMediaManagerProps> = ({
  onNavigateToView
}) => {
  const [config, setConfig] = useState<HomepageVisualConfig>(() => homepageMediaService.getConfig());
  const [activeSubTab, setActiveSubTab] = useState<'sliders' | 'gallery' | 'upload' | 'settings'>('sliders');
  const [isSliderModalOpen, setIsSliderModalOpen] = useState(false);
  const [uploadName, setUploadName] = useState('');
  const [uploadCategory, setUploadCategory] = useState<'hero' | 'feature' | 'datacenter' | 'custom'>('hero');
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [pendingConfirmAction, setPendingConfirmAction] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsub = homepageMediaService.subscribe((newCfg) => {
      setConfig(newCfg);
    });
    return unsub;
  }, []);

  const handleFileSelect = (file: File) => {
    if (!file.type.startsWith('image/')) {
      showNotification('Please upload an image file (PNG, JPEG, WebP, SVG).');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result) {
        const dataUrl = reader.result as string;
        setPreviewImage(dataUrl);
        if (!uploadName) {
          setUploadName(file.name.replace(/\.[^/.]+$/, ''));
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleSaveUploadedImage = () => {
    const imgSource = previewImage || customUrlInput.trim();
    if (!imgSource) {
      showNotification('Please select a file or enter an image URL.');
      return;
    }

    const name = uploadName.trim() || 'Custom Homepage Visual';
    const added = homepageMediaService.addUploadedImage(name, imgSource, uploadCategory);

    // If category is hero, automatically apply as hero
    if (uploadCategory === 'hero') {
      homepageMediaService.updateHeroBanner(added.url);
    } else if (uploadCategory === 'datacenter') {
      homepageMediaService.updateDatacenterGraphic(added.url);
    } else if (uploadCategory === 'feature') {
      homepageMediaService.updateFeatureGraphic(added.url);
    }

    setPreviewImage(null);
    setCustomUrlInput('');
    setUploadName('');
    setActiveSubTab('gallery');
    showNotification('Image uploaded & applied to homepage visuals!');
  };

  const handleSetAsHero = (url: string) => {
    homepageMediaService.updateHeroBanner(url);
    showNotification('Hero banner updated successfully!');
  };

  const handleSetAsDatacenter = (url: string) => {
    homepageMediaService.updateDatacenterGraphic(url);
    showNotification('Datacenter section graphic updated!');
  };

  const handleSetAsFeature = (url: string) => {
    homepageMediaService.updateFeatureGraphic(url);
    showNotification('Feature section image updated!');
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const key = `del:${id}`;
    if (pendingConfirmAction !== key) {
      setPendingConfirmAction(key);
      showNotification('Click Delete again to confirm removing this image.');
      setTimeout(() => setPendingConfirmAction((p) => (p === key ? null : p)), 4000);
      return;
    }
    setPendingConfirmAction(null);
    homepageMediaService.deleteUploadedImage(id);
    showNotification('Image deleted from library.');
  };

  const showNotification = (msg: string) => {
    setSaveSuccessMsg(msg);
    setTimeout(() => {
      setSaveSuccessMsg(null);
    }, 3000);
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 space-y-6 animate-in fade-in duration-200">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-black text-white flex items-center gap-2">
              <ImageIcon className="w-5 h-5 text-emerald-400" />
              <span>Homepage Media, Hero Banners & Visual Branding</span>
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              Admin Exclusive
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Upload custom high-resolution graphics, configure active hero banners, and tune overlay brightness for the public homepage.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {onNavigateToView && (
            <button
              onClick={() => onNavigateToView('home')}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 flex items-center gap-2 transition-colors"
            >
              <Monitor className="w-3.5 h-3.5 text-blue-400" />
              <span>Preview Live Homepage</span>
            </button>
          )}
        </div>
      </div>

      {/* Notification Toast */}
      {saveSuccessMsg && (
        <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}

      {/* Sub Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2 flex-wrap">
        <button
          onClick={() => setActiveSubTab('sliders')}
          className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all ${
            activeSubTab === 'sliders'
              ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg shadow-blue-600/30'
              : 'bg-slate-950 text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Layers className="w-3.5 h-3.5 text-cyan-300" />
          <span>Image Sliders ({(config.slides || []).length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('gallery')}
          className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all ${
            activeSubTab === 'gallery'
              ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30'
              : 'bg-slate-950 text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>Media Library ({config.customUploadedImages.length})</span>
        </button>

        <button
          onClick={() => setActiveSubTab('upload')}
          className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all ${
            activeSubTab === 'upload'
              ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
              : 'bg-slate-950 text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Upload New Image</span>
        </button>

        <button
          onClick={() => setActiveSubTab('settings')}
          className={`px-4 py-2 rounded-xl text-xs font-black flex items-center gap-2 transition-all ${
            activeSubTab === 'settings'
              ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30'
              : 'bg-slate-950 text-slate-400 hover:text-white hover:bg-slate-800'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Banner Styles & Overlay</span>
        </button>
      </div>

      {/* TAB 0: FRONTEND IMAGE SLIDERS MANAGER */}
      {activeSubTab === 'sliders' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-slate-950 border border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse" />
                <h3 className="text-sm font-black text-white">
                  Frontend Hero Carousel & Promotional Image Sliders
                </h3>
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Configure multiple rotating banners on the homepage with custom titles, glowing keywords, badges, and action buttons.
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  homepageMediaService.setSliderEnabled(!config.sliderEnabled);
                  showNotification(`Slider ${!config.sliderEnabled ? 'Enabled' : 'Disabled'}`);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
                  config.sliderEnabled !== false
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {config.sliderEnabled !== false ? '● Slider Active' : '○ Static Banner Fallback'}
              </button>

              <button
                type="button"
                onClick={() => setIsSliderModalOpen(true)}
                className="px-4 py-2 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white text-xs font-black rounded-xl shadow-lg shadow-blue-500/30 flex items-center gap-2 transition-all hover:scale-105"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add / Manage Slides</span>
              </button>
            </div>
          </div>

          {/* Slides Grid Showcase */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(config.slides || []).map((slide, idx) => (
              <div
                key={slide.id}
                className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3 relative overflow-hidden group hover:border-slate-700 transition-all"
              >
                <div className="h-40 rounded-xl overflow-hidden relative bg-slate-900 border border-slate-800">
                  <img
                    src={slide.imageUrl}
                    alt={slide.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    referrerPolicy="no-referrer"
                  />
                  <div
                    className="absolute inset-0 bg-slate-950"
                    style={{ opacity: slide.overlayOpacity ?? 0.65 }}
                  />
                  <div className="absolute inset-0 p-4 flex flex-col justify-between text-white">
                    <div className="flex items-center justify-between">
                      {slide.badge && (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-blue-500/20 text-blue-300 border border-blue-400/30 backdrop-blur-sm">
                          {slide.badge}
                        </span>
                      )}
                      <span className="px-2 py-0.5 rounded bg-black/60 font-mono text-[10px] text-slate-300">
                        Slide #{idx + 1}
                      </span>
                    </div>
                    <div>
                      <h4 className="font-black text-sm text-white line-clamp-1">
                        {slide.title}
                      </h4>
                      <p className="text-[11px] text-slate-300 line-clamp-1 mt-0.5">
                        {slide.subtitle}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs pt-1">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${slide.isActive ? 'bg-emerald-400' : 'bg-slate-600'}`} />
                    <span className="text-[11px] text-slate-400">
                      {slide.isActive ? 'Active on Frontend' : 'Hidden'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        homepageMediaService.toggleSlideActive(slide.id);
                        showNotification('Slide visibility toggled.');
                      }}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800 hover:bg-slate-700 text-slate-300"
                    >
                      {slide.isActive ? 'Hide' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsSliderModalOpen(true)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-blue-600 hover:bg-blue-500 text-white"
                    >
                      Edit
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="p-4 rounded-2xl bg-blue-950/30 border border-blue-500/30 flex items-center justify-between">
            <div className="space-y-0.5">
              <span className="text-xs font-black text-blue-400">Need to reorder slides or change rotation interval?</span>
              <p className="text-[11px] text-slate-400">Open the full slider manager to configure interval durations, touch gestures, and CTA actions.</p>
            </div>
            <button
              type="button"
              onClick={() => setIsSliderModalOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-black shadow-md shrink-0"
            >
              Open Full Manager
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: MEDIA GALLERY */}
      {activeSubTab === 'gallery' && (
        <div className="space-y-6">
          
          {/* Active Live Visuals Showcase */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-3 relative overflow-hidden">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  <span className="text-xs font-black uppercase tracking-wider text-emerald-400">Active Homepage Hero Banner</span>
                </div>
                <span className="text-[10px] text-slate-400 font-mono">Overlay: {Math.round(config.heroBannerOverlay * 100)}%</span>
              </div>
              
              <div className="h-44 rounded-xl overflow-hidden bg-slate-900 border border-slate-800 relative">
                <img 
                  src={config.heroBannerUrl} 
                  alt="Active Hero Banner" 
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
                <div 
                  className="absolute inset-0 bg-slate-950" 
                  style={{ opacity: config.heroBannerOverlay }} 
                />
                <div className="absolute inset-0 flex flex-col items-center justify-center p-3 text-center">
                  <span className="px-3 py-1 rounded-lg bg-slate-900/80 text-xs font-bold text-cyan-300 backdrop-blur-sm border border-slate-700">
                    Live Public Hero Banner
                  </span>
                  <span className="text-[11px] text-slate-300 mt-1">Height: {config.heroBannerHeight}</span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-950 border border-slate-800 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-indigo-400">Datacenter / Cloud Graphic</span>
                <span className="text-[10px] text-slate-400 font-mono">Infrastructure Showcase</span>
              </div>
              <div className="h-44 rounded-xl overflow-hidden bg-slate-900 border border-slate-800 relative">
                <img 
                  src={config.datacenterGraphicUrl} 
                  alt="Datacenter Graphic" 
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 flex items-center justify-center p-3 text-center">
                  <span className="px-3 py-1 rounded-lg bg-slate-900/80 text-xs font-bold text-indigo-300 backdrop-blur-sm border border-slate-700">
                    Tier-3 Datacenter Showcase
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Grid of All Uploaded and Preset Images */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">
                Visual Assets Library ({config.customUploadedImages.length})
              </h3>
              <button
                onClick={() => setActiveSubTab('upload')}
                className="text-xs font-bold text-emerald-400 hover:underline flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Upload New Visual</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {config.customUploadedImages.map((img) => {
                const isHero = config.heroBannerUrl === img.url;
                const isDatacenter = config.datacenterGraphicUrl === img.url;
                const isFeature = config.featureGraphicUrl === img.url;

                return (
                  <div 
                    key={img.id}
                    className={`group relative rounded-2xl border transition-all overflow-hidden flex flex-col bg-slate-950 ${
                      isHero 
                        ? 'border-cyan-500 ring-2 ring-cyan-500/30' 
                        : 'border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    {/* Image Preview */}
                    <div className="relative h-36 w-full bg-slate-900 overflow-hidden">
                      <img 
                        src={img.url} 
                        alt={img.name} 
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        referrerPolicy="no-referrer"
                      />
                      
                      {/* Badges */}
                      <div className="absolute top-2 left-2 flex flex-col gap-1">
                        {isHero && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-cyan-500 text-slate-950 shadow-md">
                            Active Hero
                          </span>
                        )}
                        {isDatacenter && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-indigo-500 text-white shadow-md">
                            Datacenter
                          </span>
                        )}
                        {isFeature && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-amber-500 text-slate-950 shadow-md">
                            Feature
                          </span>
                        )}
                      </div>

                      {/* Delete Button (if not generated default) */}
                      {img.id !== 'gen-hero-1' && (
                        <button
                          onClick={(e) => handleDelete(img.id, e)}
                          className="absolute top-2 right-2 p-1.5 rounded-lg bg-slate-950/80 text-rose-400 hover:bg-rose-600 hover:text-white transition-colors"
                          title="Delete from Library"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Card Info & Assignment Actions */}
                    <div className="p-3.5 flex-1 flex flex-col justify-between space-y-3">
                      <div>
                        <div className="text-xs font-bold text-white truncate" title={img.name}>
                          {img.name}
                        </div>
                        <div className="text-[10px] text-slate-400 capitalize mt-0.5">
                          Category: {img.category}
                        </div>
                      </div>

                      {/* Assignment Action Buttons */}
                      <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-800">
                        <button
                          onClick={() => handleSetAsHero(img.url)}
                          className={`py-1.5 px-2 rounded-lg text-[10px] font-bold transition-colors flex items-center justify-center gap-1 ${
                            isHero
                              ? 'bg-cyan-500 text-slate-950 font-black'
                              : 'bg-slate-800 text-slate-300 hover:bg-cyan-950/50 hover:text-cyan-300 border border-slate-700'
                          }`}
                        >
                          {isHero ? <Check className="w-3 h-3" /> : null}
                          <span>Set as Hero</span>
                        </button>

                        <button
                          onClick={() => handleSetAsDatacenter(img.url)}
                          className={`py-1.5 px-2 rounded-lg text-[10px] font-bold transition-colors flex items-center justify-center gap-1 ${
                            isDatacenter
                              ? 'bg-indigo-600 text-white font-black'
                              : 'bg-slate-800 text-slate-300 hover:bg-indigo-950/50 hover:text-indigo-300 border border-slate-700'
                          }`}
                        >
                          {isDatacenter ? <Check className="w-3 h-3" /> : null}
                          <span>Datacenter</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>
      )}

      {/* TAB 2: UPLOAD CUSTOM IMAGE */}
      {activeSubTab === 'upload' && (
        <div className="space-y-6 max-w-2xl mx-auto">
          <div className="text-center space-y-1">
            <h3 className="text-base font-extrabold text-white">Upload Custom Homepage Image Asset</h3>
            <p className="text-xs text-slate-400">
              Upload high-resolution graphics directly from your device or paste an external image link.
            </p>
          </div>

          {/* Drag and Drop Box */}
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={() => fileInputRef.current?.click()}
            className={`p-8 border-2 border-dashed rounded-3xl text-center cursor-pointer transition-all ${
              isDragging
                ? 'border-emerald-500 bg-emerald-950/40'
                : 'border-slate-700 hover:border-emerald-500 bg-slate-950/50'
            }`}
          >
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])} 
              accept="image/*" 
              className="hidden" 
            />

            <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center mx-auto mb-3 shadow-inner">
              <Upload className="w-6 h-6" />
            </div>
            <div className="text-sm font-bold text-white">
              Click to select image or drag & drop file here
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Supports PNG, JPG, JPEG, WebP, SVG (Recommended 1920x1080 for hero)
            </div>
          </div>

          {/* Upload Configuration Form */}
          <div className="space-y-4 p-5 rounded-2xl bg-slate-950 border border-slate-800">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1">
                Or Enter External Image URL
              </label>
              <input
                type="url"
                value={customUrlInput}
                onChange={(e) => {
                  setCustomUrlInput(e.target.value);
                  if (e.target.value) setPreviewImage(e.target.value);
                }}
                placeholder="https://images.unsplash.com/photo-..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-xs text-white outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Image Label / Description
                </label>
                <input
                  type="text"
                  value={uploadName}
                  onChange={(e) => setUploadName(e.target.value)}
                  placeholder="e.g. Accra Datacenter Server Cluster"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-xs text-white outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Assign Directly To
                </label>
                <select
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-xs text-white outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  <option value="hero">Homepage Main Hero Banner</option>
                  <option value="datacenter">Datacenter / Infrastructure Section</option>
                  <option value="feature">Features / Technology Showcase</option>
                  <option value="custom">Save to Library Only</option>
                </select>
              </div>
            </div>

            {/* Selected Preview Box */}
            {previewImage && (
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="text-xs font-bold text-slate-300 flex items-center justify-between">
                  <span>Image Preview</span>
                  <button 
                    onClick={() => { setPreviewImage(null); setCustomUrlInput(''); }}
                    className="text-rose-400 text-[10px] hover:underline"
                  >
                    Remove
                  </button>
                </div>
                <div className="h-40 rounded-xl overflow-hidden bg-slate-900 border border-slate-700">
                  <img 
                    src={previewImage} 
                    alt="Upload Preview" 
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                </div>
              </div>
            )}

            <button
              onClick={handleSaveUploadedImage}
              disabled={!previewImage && !customUrlInput.trim()}
              className="w-full py-3 px-4 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-emerald-600/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all"
            >
              <Upload className="w-4 h-4" />
              <span>Save & Publish Visual to Homepage</span>
            </button>
          </div>

        </div>
      )}

      {/* TAB 3: BANNER & OVERLAY SETTINGS */}
      {activeSubTab === 'settings' && (
        <div className="space-y-6 max-w-2xl mx-auto">
          <div className="p-5 rounded-2xl bg-slate-950 border border-slate-800 space-y-5">
            <h3 className="text-sm font-extrabold text-white">Hero Overlay & Style Adjustments</h3>

            {/* Overlay Darkness Slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-300">
                  Background Dark Overlay (Text Readability)
                </label>
                <span className="text-xs font-mono font-bold text-emerald-400">
                  {Math.round(config.heroBannerOverlay * 100)}%
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="0.95"
                step="0.05"
                value={config.heroBannerOverlay}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  homepageMediaService.updateHeroBanner(config.heroBannerUrl, val, config.heroBannerHeight);
                }}
                className="w-full accent-emerald-500 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>0% (Full Image Vivid)</span>
                <span>50% (Balanced)</span>
                <span>95% (High Text Contrast)</span>
              </div>
            </div>

            {/* Banner Height Options */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-300">
                Hero Section Height
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(['compact', 'normal', 'cinematic'] as const).map((ht) => (
                  <button
                    key={ht}
                    onClick={() => homepageMediaService.updateHeroBanner(config.heroBannerUrl, config.heroBannerOverlay, ht)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold capitalize transition-all ${
                      config.heroBannerHeight === ht
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-slate-900 text-slate-300 border border-slate-700 hover:bg-slate-800'
                    }`}
                  >
                    {ht}
                  </button>
                ))}
              </div>
            </div>

            {/* Reset to Default Images */}
            <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-slate-200">Reset Visual Defaults</div>
                <p className="text-[11px] text-slate-400">Restore factory generated high-tech cloud hero visuals.</p>
              </div>
              <button
                onClick={() => {
                  if (pendingConfirmAction !== 'reset_media') {
                    setPendingConfirmAction('reset_media');
                    showNotification('Click "Confirm Reset Defaults" again to restore factory visuals.');
                    setTimeout(() => setPendingConfirmAction((p) => (p === 'reset_media' ? null : p)), 4000);
                    return;
                  }
                  setPendingConfirmAction(null);
                  homepageMediaService.resetToDefaults();
                  showNotification('Defaults restored!');
                }}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors ${
                  pendingConfirmAction === 'reset_media'
                    ? 'bg-rose-600 border-rose-500 text-white'
                    : 'border-slate-700 hover:bg-slate-800 text-slate-300'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{pendingConfirmAction === 'reset_media' ? 'Confirm Reset Defaults' : 'Reset Defaults'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full Slider Manager Modal */}
      <AddSliderModal
        isOpen={isSliderModalOpen}
        onClose={() => setIsSliderModalOpen(false)}
      />

    </div>
  );
};
