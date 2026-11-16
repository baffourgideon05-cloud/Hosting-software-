import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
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
  ExternalLink
} from 'lucide-react';
import { homepageMediaService, HomepageVisualConfig } from '../services/homepageMediaService';

interface HomepageImageCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const HomepageImageCustomizerModal: React.FC<HomepageImageCustomizerModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [config, setConfig] = useState<HomepageVisualConfig>(() => homepageMediaService.getConfig());
  const [activeTab, setActiveTab] = useState<'gallery' | 'upload' | 'settings'>('gallery');
  const [uploadName, setUploadName] = useState('');
  const [uploadCategory, setUploadCategory] = useState<'hero' | 'feature' | 'datacenter' | 'custom'>('hero');
  const [customUrlInput, setCustomUrlInput] = useState('');
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDeleteImgId, setConfirmDeleteImgId] = useState<string | null>(null);
  const [confirmResetDefaults, setConfirmResetDefaults] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsub = homepageMediaService.subscribe((newCfg) => {
      setConfig(newCfg);
    });
    return unsub;
  }, []);

  if (!isOpen) return null;

  const handleFileSelect = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please upload an image file (PNG, JPEG, WebP, SVG).');
      setTimeout(() => setErrorMsg(null), 4000);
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
      setErrorMsg('Please select a file or enter an image URL.');
      setTimeout(() => setErrorMsg(null), 4000);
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
    setActiveTab('gallery');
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
    if (confirmDeleteImgId !== id) {
      setConfirmDeleteImgId(id);
      setTimeout(() => setConfirmDeleteImgId(prev => (prev === id ? null : prev)), 5000);
      return;
    }
    setConfirmDeleteImgId(null);
    homepageMediaService.deleteUploadedImage(id);
    showNotification('Custom image deleted from library.');
  };

  const showNotification = (msg: string) => {
    setSaveSuccessMsg(msg);
    setTimeout(() => {
      setSaveSuccessMsg(null);
    }, 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in">
      <div 
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-950/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-slate-900 dark:text-white">Homepage Visual & Banner Studio</h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20">
                  Custom Media
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Upload custom graphics, change high-tech hero backgrounds, and customize visual styling.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector & Toast */}
        <div className="px-6 pt-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('gallery')}
              className={`px-4 py-2.5 text-xs font-bold rounded-t-xl border-b-2 flex items-center gap-2 transition-all ${
                activeTab === 'gallery'
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/20'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <ImageIcon className="w-4 h-4" />
              <span>Media Library ({config.customUploadedImages.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('upload')}
              className={`px-4 py-2.5 text-xs font-bold rounded-t-xl border-b-2 flex items-center gap-2 transition-all ${
                activeTab === 'upload'
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/20'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <Upload className="w-4 h-4" />
              <span>Upload New Image</span>
            </button>

            <button
              onClick={() => setActiveTab('settings')}
              className={`px-4 py-2.5 text-xs font-bold rounded-t-xl border-b-2 flex items-center gap-2 transition-all ${
                activeTab === 'settings'
                  ? 'border-blue-600 text-blue-600 dark:text-blue-400 bg-blue-50/50 dark:bg-blue-950/20'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              <Sliders className="w-4 h-4" />
              <span>Banner & Overlay Settings</span>
            </button>
          </div>

          {saveSuccessMsg && (
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs font-bold animate-in fade-in">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{saveSuccessMsg}</span>
            </div>
          )}
          {errorMsg && (
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold animate-in fade-in">
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          
          {/* TAB 1: MEDIA GALLERY & SELECTION */}
          {activeTab === 'gallery' && (
            <div className="space-y-6">
              
              {/* Active Hero Banner Preview Card */}
              <div className="p-4 rounded-2xl bg-slate-900 text-white border border-slate-800 space-y-3 relative overflow-hidden">
                <div className="flex items-center justify-between relative z-10">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                    <span className="text-xs font-black uppercase tracking-wider text-emerald-400">Currently Active Homepage Hero Banner</span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">Overlay: {Math.round(config.heroBannerOverlay * 100)}%</span>
                </div>

                <div className="relative h-44 rounded-xl overflow-hidden border border-slate-700">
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
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                    <span className="text-xs font-bold text-cyan-300 uppercase tracking-widest">Live Hero Preview</span>
                    <h3 className="text-lg font-black text-white mt-1">Accredited Registrar & High-Performance Cloud</h3>
                    <p className="text-xs text-slate-300 max-w-md mt-1">Instant registration, Ghana cPanel & WHM hosting clusters, Anycast DNS</p>
                  </div>
                </div>
              </div>

              {/* Gallery Items Grid */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Available Images ({config.customUploadedImages.length})
                  </h3>
                  <button
                    onClick={() => setActiveTab('upload')}
                    className="text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Upload Custom Image</span>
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
                        className={`group relative rounded-2xl border transition-all overflow-hidden flex flex-col bg-slate-50 dark:bg-slate-800/40 ${
                          isHero 
                            ? 'border-cyan-500 ring-2 ring-cyan-500/30' 
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        {/* Image Preview */}
                        <div className="relative h-32 w-full bg-slate-950 overflow-hidden">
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
                                Hero Banner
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
                              className={`absolute top-2 right-2 px-2 py-1.5 rounded-lg text-[10px] font-bold flex items-center gap-1 transition-colors ${
                                confirmDeleteImgId === img.id
                                  ? 'bg-rose-600 text-white shadow-md'
                                  : 'bg-slate-950/70 text-rose-400 hover:bg-rose-600 hover:text-white'
                              }`}
                              title="Delete from Library"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              {confirmDeleteImgId === img.id && <span>Confirm?</span>}
                            </button>
                          )}
                        </div>

                        {/* Card Info & Actions */}
                        <div className="p-3.5 flex-1 flex flex-col justify-between space-y-3">
                          <div>
                            <div className="text-xs font-bold text-slate-900 dark:text-white truncate" title={img.name}>
                              {img.name}
                            </div>
                            <div className="text-[10px] text-slate-400 capitalize mt-0.5">
                              Category: {img.category}
                            </div>
                          </div>

                          {/* Assignment Action Buttons */}
                          <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-slate-200/60 dark:border-slate-700/60">
                            <button
                              onClick={() => handleSetAsHero(img.url)}
                              className={`py-1.5 px-2 rounded-lg text-[10px] font-bold transition-colors flex items-center justify-center gap-1 ${
                                isHero
                                  ? 'bg-cyan-500 text-slate-950 font-black'
                                  : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-cyan-50 dark:hover:bg-cyan-950/40 border border-slate-200 dark:border-slate-600'
                              }`}
                            >
                              {isHero ? <Check className="w-3 h-3" /> : null}
                              <span>Use as Hero</span>
                            </button>

                            <button
                              onClick={() => handleSetAsDatacenter(img.url)}
                              className={`py-1.5 px-2 rounded-lg text-[10px] font-bold transition-colors flex items-center justify-center gap-1 ${
                                isDatacenter
                                  ? 'bg-indigo-600 text-white font-black'
                                  : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-slate-200 dark:border-slate-600'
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
          {activeTab === 'upload' && (
            <div className="space-y-6 max-w-2xl mx-auto">
              <div className="text-center space-y-1">
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Upload or Link Custom Image</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Upload your own high-resolution image banner, or paste an external image URL.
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
                    ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/40'
                    : 'border-slate-300 dark:border-slate-700 hover:border-blue-400 bg-slate-50/50 dark:bg-slate-800/30'
                }`}
              >
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={(e) => e.target.files?.[0] && handleFileSelect(e.target.files[0])} 
                  accept="image/*" 
                  className="hidden" 
                />

                <div className="w-14 h-14 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-3 shadow-inner">
                  <Upload className="w-6 h-6" />
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  Click to select file or drag & drop here
                </div>
                <div className="text-xs text-slate-400 mt-1">
                  Supports PNG, JPG, JPEG, WebP, SVG (Recommended 1920x1080 for hero)
                </div>
              </div>

              {/* Upload Configuration Form */}
              <div className="space-y-4 p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Or Enter Image URL
                  </label>
                  <input
                    type="url"
                    value={customUrlInput}
                    onChange={(e) => {
                      setCustomUrlInput(e.target.value);
                      if (e.target.value) setPreviewImage(e.target.value);
                    }}
                    placeholder="https://images.unsplash.com/photo-..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Visual Title / Label
                    </label>
                    <input
                      type="text"
                      value={uploadName}
                      onChange={(e) => setUploadName(e.target.value)}
                      placeholder="e.g. Accra Super-Datacenter Cluster"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Apply Directly To
                    </label>
                    <select
                      value={uploadCategory}
                      onChange={(e) => setUploadCategory(e.target.value as any)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-blue-500"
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
                  <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                    <div className="text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center justify-between">
                      <span>Image Preview</span>
                      <button 
                        onClick={() => { setPreviewImage(null); setCustomUrlInput(''); }}
                        className="text-rose-500 text-[10px] hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                    <div className="h-40 rounded-xl overflow-hidden bg-slate-950 border border-slate-700">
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
                  className="w-full py-3 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 transition-all"
                >
                  <Upload className="w-4 h-4" />
                  <span>Save & Apply Visual to Homepage</span>
                </button>
              </div>

            </div>
          )}

          {/* TAB 3: BANNER & OVERLAY SETTINGS */}
          {activeTab === 'settings' && (
            <div className="space-y-6 max-w-2xl mx-auto">
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-5">
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">Hero Overlay & Style Adjustments</h3>

                {/* Overlay Darkness Slider */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Background Dark Overlay (Text Readability)
                    </label>
                    <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400">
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
                    className="w-full accent-blue-600 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>0% (Full Image Vivid)</span>
                    <span>50% (Balanced)</span>
                    <span>95% (High Text Contrast)</span>
                  </div>
                </div>

                {/* Banner Height Options */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    Hero Section Height
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['compact', 'normal', 'cinematic'] as const).map((ht) => (
                      <button
                        key={ht}
                        onClick={() => homepageMediaService.updateHeroBanner(config.heroBannerUrl, config.heroBannerOverlay, ht)}
                        className={`py-2 px-3 rounded-xl text-xs font-bold capitalize transition-all ${
                          config.heroBannerHeight === ht
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {ht}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Reset to Default Images */}
                <div className="pt-4 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-200">Reset Visual Defaults</div>
                    <p className="text-[11px] text-slate-500">Restore factory generated high-tech cloud hero visuals.</p>
                  </div>
                  <button
                    onClick={() => {
                      if (!confirmResetDefaults) {
                        setConfirmResetDefaults(true);
                        setTimeout(() => setConfirmResetDefaults(false), 5000);
                        return;
                      }
                      setConfirmResetDefaults(false);
                      homepageMediaService.resetToDefaults();
                      showNotification('Defaults restored!');
                    }}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors ${
                      confirmResetDefaults
                        ? 'bg-rose-600 border-rose-600 text-white shadow-sm'
                        : 'border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{confirmResetDefaults ? 'Confirm Reset Defaults?' : 'Reset Defaults'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Changes are saved in real-time and visible across the homepage.
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-extrabold text-xs hover:opacity-90 transition-opacity"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
