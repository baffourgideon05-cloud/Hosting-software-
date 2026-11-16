import React, { useState, useEffect } from 'react';
import { 
  HelpCircle, 
  Plus, 
  Search, 
  Edit3, 
  Trash2, 
  ArrowUp, 
  ArrowDown, 
  CheckCircle, 
  XCircle, 
  Folder, 
  Eye, 
  ThumbsUp, 
  X, 
  Save, 
  Sparkles,
  RefreshCw,
  ExternalLink
} from 'lucide-react';
import { FaqItem } from '../types';
import { systemDatabase } from '../services/systemDatabase';

interface AdminFaqManagerProps {
  onNavigateToPreview?: () => void;
}

export const AdminFaqManager: React.FC<AdminFaqManagerProps> = ({ onNavigateToPreview }) => {
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingFaq, setEditingFaq] = useState<Partial<FaqItem> | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [customCategory, setCustomCategory] = useState('');
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'info' } | null>(null);

  const loadData = () => {
    setFaqs(systemDatabase.getFaqs(false));
  };

  useEffect(() => {
    loadData();
    const unsubscribe = systemDatabase.subscribe(() => {
      loadData();
    });
    return () => {
      unsubscribe();
    };
  }, []);

  const showToast = (message: string, type: 'success' | 'info' = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3500);
  };

  const categories = ['All', ...systemDatabase.getFaqCategories()];

  const filteredFaqs = faqs.filter(faq => {
    const matchesCat = selectedCategory === 'All' || faq.category.toLowerCase() === selectedCategory.toLowerCase();
    const matchesSearch = !searchQuery.trim() || 
      faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.answer.toLowerCase().includes(searchQuery.toLowerCase()) ||
      faq.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const handleOpenAddModal = () => {
    setEditingFaq({
      question: '',
      answer: '',
      category: selectedCategory !== 'All' ? selectedCategory : 'Shared Web Hosting',
      isActive: true,
      order: faqs.length + 1,
    });
    setIsCustomCategory(false);
    setCustomCategory('');
    setIsEditModalOpen(true);
  };

  const handleOpenEditModal = (faq: FaqItem) => {
    setEditingFaq({ ...faq });
    setIsCustomCategory(false);
    setCustomCategory('');
    setIsEditModalOpen(true);
  };

  const handleSaveFaq = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!editingFaq || !editingFaq.question?.trim() || !editingFaq.answer?.trim()) {
      setFormError('Please provide both a question and an answer.');
      return;
    }

    const finalCategory = isCustomCategory && customCategory.trim() 
      ? customCategory.trim() 
      : (editingFaq.category || 'General');

    const saved = systemDatabase.saveFaq({
      ...editingFaq,
      category: finalCategory,
    });

    setIsEditModalOpen(false);
    setEditingFaq(null);
    showToast(`Saved FAQ: "${saved.question.slice(0, 35)}..."`);
  };

  const handleDelete = (id: string) => {
    systemDatabase.deleteFaq(id);
    setDeleteConfirmId(null);
    showToast('FAQ successfully deleted.', 'info');
  };

  const handleToggleActive = (faq: FaqItem) => {
    systemDatabase.saveFaq({
      ...faq,
      isActive: !faq.isActive
    });
    showToast(`FAQ "${faq.question.slice(0, 30)}..." marked as ${!faq.isActive ? 'Active' : 'Hidden'}`);
  };

  const handleMoveOrder = (faq: FaqItem, direction: 'up' | 'down') => {
    const sorted = [...faqs].sort((a, b) => a.order - b.order);
    const currentIndex = sorted.findIndex(f => f.id === faq.id);
    if (currentIndex === -1) return;

    if (direction === 'up' && currentIndex > 0) {
      const prev = sorted[currentIndex - 1];
      const tempOrder = faq.order;
      systemDatabase.saveFaq({ ...faq, order: prev.order });
      systemDatabase.saveFaq({ ...prev, order: tempOrder });
    } else if (direction === 'down' && currentIndex < sorted.length - 1) {
      const next = sorted[currentIndex + 1];
      const tempOrder = faq.order;
      systemDatabase.saveFaq({ ...faq, order: next.order });
      systemDatabase.saveFaq({ ...next, order: tempOrder });
    }
  };

  // Stats calculation
  const totalFaqs = faqs.length;
  const activeFaqs = faqs.filter(f => f.isActive).length;
  const totalViews = faqs.reduce((acc, f) => acc + (f.views || 0), 0);
  const totalHelpful = faqs.reduce((acc, f) => acc + (f.helpfulCount || 0), 0);

  return (
    <div id="admin-faq-manager-container" className="space-y-6">
      {/* Toast Notification */}
      {notification && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-5 py-3.5 rounded-xl shadow-2xl border border-slate-700 flex items-center gap-3 animate-fade-in">
          <CheckCircle className="w-5 h-5 text-emerald-400" />
          <span className="text-sm font-medium">{notification.message}</span>
        </div>
      )}

      {/* Header & Stats */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 rounded-xl">
                <HelpCircle className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-white">Frequently Asked Questions (FAQ) Manager</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Control all questions and answers displayed across the website and hosting frontend.
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {onNavigateToPreview && (
              <button
                id="btn-preview-faqs"
                type="button"
                onClick={onNavigateToPreview}
                className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-sm font-semibold transition-colors flex items-center gap-2"
              >
                <ExternalLink className="w-4 h-4" />
                View on Site
              </button>
            )}
            <button
              id="btn-add-new-faq"
              type="button"
              onClick={handleOpenAddModal}
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-md shadow-blue-600/20 transition-all flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Add New FAQ
            </button>
          </div>
        </div>

        {/* Metric Cards Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-slate-100 dark:border-slate-800">
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-700/60">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Questions</span>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{totalFaqs}</p>
          </div>
          <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-100 dark:border-emerald-800/40">
            <span className="text-xs font-semibold text-emerald-600 uppercase tracking-wider">Active on Frontend</span>
            <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1">{activeFaqs}</p>
          </div>
          <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-100 dark:border-amber-800/40">
            <span className="text-xs font-semibold text-amber-600 uppercase tracking-wider">Categories</span>
            <p className="text-2xl font-bold text-amber-700 dark:text-amber-400 mt-1">{categories.length - 1}</p>
          </div>
          <div className="p-3.5 bg-purple-50 dark:bg-purple-950/40 rounded-xl border border-purple-100 dark:border-purple-800/40">
            <span className="text-xs font-semibold text-purple-600 uppercase tracking-wider">Helpful Votes</span>
            <p className="text-2xl font-bold text-purple-700 dark:text-purple-400 mt-1">{totalHelpful}</p>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Search */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            id="input-faq-search"
            type="text"
            placeholder="Search FAQs by keywords..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Categories Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
          {categories.map((cat) => (
            <button
              key={cat}
              id={`btn-faq-cat-${cat.toLowerCase().replace(/[^a-z0-9]/g, '-')}`}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors ${
                selectedCategory === cat
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* FAQ Items List */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
        {filteredFaqs.length === 0 ? (
          <div className="text-center py-16 px-4">
            <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
              <HelpCircle className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">No FAQ Items Found</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1">
              {searchQuery ? `No FAQs match your search "${searchQuery}".` : 'Get started by creating your first frequently asked question.'}
            </p>
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Add FAQ Now
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredFaqs.map((faq, index) => (
              <div 
                key={faq.id} 
                id={`faq-item-row-${faq.id}`}
                className="p-5 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 flex-1 pr-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-100 dark:border-blue-800/50">
                      {faq.category}
                    </span>
                    <span className="text-xs text-slate-400 font-mono">
                      Seq #{faq.order}
                    </span>
                    {faq.isActive ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        <CheckCircle className="w-3.5 h-3.5" /> Published
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400">
                        <XCircle className="w-3.5 h-3.5" /> Hidden (Draft)
                      </span>
                    )}
                  </div>
                  <h4 className="text-base font-bold text-slate-900 dark:text-white">
                    {faq.question}
                  </h4>
                  <p className="text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                    {faq.answer}
                  </p>
                  <div className="flex items-center gap-4 text-xs text-slate-400 pt-1">
                    <span className="flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" /> {faq.views || 0} views
                    </span>
                    <span className="flex items-center gap-1 text-purple-600 dark:text-purple-400">
                      <ThumbsUp className="w-3.5 h-3.5" /> {faq.helpfulCount || 0} found helpful
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                  {/* Move Up/Down */}
                  <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg p-0.5 border border-slate-200 dark:border-slate-700">
                    <button
                      id={`btn-faq-up-${faq.id}`}
                      type="button"
                      title="Move Up"
                      onClick={() => handleMoveOrder(faq, 'up')}
                      className="p-1.5 text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 transition-colors"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      id={`btn-faq-down-${faq.id}`}
                      type="button"
                      title="Move Down"
                      onClick={() => handleMoveOrder(faq, 'down')}
                      className="p-1.5 text-slate-500 hover:text-blue-600 dark:text-slate-400 dark:hover:text-blue-400 transition-colors"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Toggle Active */}
                  <button
                    id={`btn-faq-toggle-active-${faq.id}`}
                    type="button"
                    onClick={() => handleToggleActive(faq)}
                    title={faq.isActive ? 'Hide from frontend' : 'Show on frontend'}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      faq.isActive 
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/60 hover:bg-emerald-100'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {faq.isActive ? 'Active' : 'Draft'}
                  </button>

                  {/* Edit */}
                  <button
                    id={`btn-faq-edit-${faq.id}`}
                    type="button"
                    onClick={() => handleOpenEditModal(faq)}
                    className="p-2 text-slate-600 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-blue-600 dark:hover:text-blue-400 rounded-lg transition-colors"
                    title="Edit FAQ"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>

                  {/* Delete */}
                  {deleteConfirmId === faq.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        id={`btn-faq-confirm-delete-${faq.id}`}
                        type="button"
                        onClick={() => handleDelete(faq.id)}
                        className="px-2.5 py-1 bg-red-600 text-white text-xs font-bold rounded-lg hover:bg-red-700"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmId(null)}
                        className="px-2 py-1 bg-slate-200 text-slate-700 text-xs rounded-lg hover:bg-slate-300"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      id={`btn-faq-delete-${faq.id}`}
                      type="button"
                      onClick={() => setDeleteConfirmId(faq.id)}
                      className="p-2 text-slate-400 hover:bg-red-50 dark:hover:bg-red-950/50 hover:text-red-600 rounded-lg transition-colors"
                      title="Delete FAQ"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Edit / Add Modal */}
      {isEditModalOpen && editingFaq && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl animate-scale-in">
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 z-10">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-50 dark:bg-blue-950/60 text-blue-600 rounded-xl">
                  <HelpCircle className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {editingFaq.id ? 'Edit FAQ Item' : 'Create New Frequently Asked Question'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFaq} className="p-6 space-y-5">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold">
                  {formError}
                </div>
              )}
              {/* Question */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                  Question *
                </label>
                <input
                  id="input-faq-modal-question"
                  type="text"
                  required
                  placeholder="e.g. Can you migrate my existing website from another hosting provider?"
                  value={editingFaq.question || ''}
                  onChange={(e) => setEditingFaq({ ...editingFaq, question: e.target.value })}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              {/* Category */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                  Category *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {!isCustomCategory ? (
                    <select
                      id="select-faq-modal-category"
                      value={editingFaq.category || 'Shared Web Hosting'}
                      onChange={(e) => {
                        if (e.target.value === '__custom__') {
                          setIsCustomCategory(true);
                        } else {
                          setEditingFaq({ ...editingFaq, category: e.target.value });
                        }
                      }}
                      className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    >
                      <option value="Shared Web Hosting">Shared Web Hosting</option>
                      <option value="WordPress Cloud Hosting">WordPress Cloud Hosting</option>
                      <option value="Reseller Web Hosting">Reseller Web Hosting</option>
                      <option value="Cloud KVM VPS">Cloud KVM VPS</option>
                      <option value="Domains & DNS">Domains & DNS</option>
                      <option value="Billing & MoMo">Billing & MoMo</option>
                      <option value="Security & SSL">Security & SSL</option>
                      <option value="General">General</option>
                      <option value="__custom__">+ Add New Custom Category</option>
                    </select>
                  ) : (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Enter custom category name..."
                        value={customCategory}
                        onChange={(e) => setCustomCategory(e.target.value)}
                        className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setIsCustomCategory(false)}
                        className="px-3 py-2.5 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                  )}

                  {/* Order & Status */}
                  <div className="flex items-center gap-3">
                    <div className="flex-1">
                      <input
                        id="input-faq-modal-order"
                        type="number"
                        min="1"
                        placeholder="Sort Order"
                        value={editingFaq.order || 1}
                        onChange={(e) => setEditingFaq({ ...editingFaq, order: parseInt(e.target.value, 10) || 1 })}
                        className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        id="checkbox-faq-modal-active"
                        type="checkbox"
                        checked={editingFaq.isActive !== false}
                        onChange={(e) => setEditingFaq({ ...editingFaq, isActive: e.target.checked })}
                        className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                      />
                      <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">Active (Live)</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Answer */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                  Answer Content *
                </label>
                <textarea
                  id="textarea-faq-modal-answer"
                  required
                  rows={6}
                  placeholder="Provide a clear, detailed, and reassuring answer for prospective and existing customers..."
                  value={editingFaq.answer || ''}
                  onChange={(e) => setEditingFaq({ ...editingFaq, answer: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none leading-relaxed"
                />
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-sm font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  id="btn-save-faq-submit"
                  type="submit"
                  className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-md shadow-blue-600/20 transition-all flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  Save FAQ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
