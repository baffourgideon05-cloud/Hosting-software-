import React, { useState, useEffect } from 'react';
import {
  FileText,
  Plus,
  Search,
  Edit3,
  Trash2,
  Eye,
  Heart,
  MessageSquare,
  Sparkles,
  CheckCircle,
  XCircle,
  Star,
  ExternalLink,
  Calendar,
  User,
  Clock,
  Image as ImageIcon,
  Tag,
  Save,
  X,
  Layers,
  Check,
  Globe
} from 'lucide-react';
import { BlogPost, BlogPostComment } from '../types';
import { systemDatabase } from '../services/systemDatabase';

interface AdminBlogManagerProps {
  onNavigateToPost?: (slug: string) => void;
  onNavigateToBlog?: () => void;
}

const PRESET_IMAGES = [
  { label: 'Data Center & NVMe', url: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?w=1200&auto=format&fit=crop' },
  { label: 'Cloud Infrastructure', url: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1200&auto=format&fit=crop' },
  { label: 'Domains & Networking', url: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?w=1200&auto=format&fit=crop' },
  { label: 'Cybersecurity & SSL', url: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?w=1200&auto=format&fit=crop' },
  { label: 'E-Commerce & Payments', url: 'https://images.unsplash.com/photo-1556742049-0a67e5572293?w=1200&auto=format&fit=crop' },
  { label: 'Control Panels & Analytics', url: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=1200&auto=format&fit=crop' }
];

export const AdminBlogManager: React.FC<AdminBlogManagerProps> = ({
  onNavigateToPost,
  onNavigateToBlog,
}) => {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'drafts' | 'featured'>('all');
  
  // Modals
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<Partial<BlogPost> | null>(null);
  const [previewTab, setPreviewTab] = useState<'editor' | 'preview'>('editor');
  const [tagInput, setTagInput] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [commentsModalPost, setCommentsModalPost] = useState<BlogPost | null>(null);
  const [notification, setNotification] = useState<{ message: string; type: 'success' | 'info' } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = () => {
    setPosts(systemDatabase.getBlogPosts());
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

  const categories = ['All', ...systemDatabase.getBlogCategories()];

  const filteredPosts = posts.filter(post => {
    const matchesCategory = selectedCategory === 'All' || post.category.toLowerCase() === selectedCategory.toLowerCase();
    const matchesStatus = 
      statusFilter === 'all' ? true :
      statusFilter === 'published' ? post.isPublished :
      statusFilter === 'drafts' ? !post.isPublished :
      statusFilter === 'featured' ? post.isFeatured : true;
    const matchesSearch = !searchQuery.trim() ||
      post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.excerpt.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (post.tags && post.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()))) ||
      post.author.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesStatus && matchesSearch;
  });

  const handleOpenAddModal = () => {
    const currentUser = systemDatabase.getCurrentUser();
    setEditingPost({
      title: '',
      slug: '',
      category: 'Hosting Guides',
      tags: ['Web Hosting', 'NVMe', 'WordPress'],
      excerpt: '',
      content: '## Introduction\n\nWrite your blog article content here...\n\n### Key Benefits\n\n* High speed\n* Low latency\n* 24/7 support',
      coverImage: PRESET_IMAGES[0].url,
      author: {
        name: currentUser?.fullName || 'Chief System Administrator',
        role: currentUser?.staffTitle || 'Infrastructure Architect',
        avatar: currentUser?.avatarUrl || 'https://api.dicebear.com/7.x/initials/svg?seed=Celoxa'
      },
      readTimeMinutes: 5,
      isPublished: true,
      isFeatured: false,
      publishedAt: new Date().toISOString(),
      seoTitle: '',
      seoDescription: '',
      comments: []
    });
    setTagInput('');
    setPreviewTab('editor');
    setIsEditModalOpen(true);
  };

  const handleOpenEditModal = (post: BlogPost) => {
    setEditingPost({ ...post });
    setTagInput('');
    setPreviewTab('editor');
    setIsEditModalOpen(true);
  };

  const handleSavePost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPost || !editingPost.title?.trim() || !editingPost.content?.trim()) {
      setFormError('Please provide a title and content for the blog post.');
      return;
    }
    setFormError(null);

    const saved = systemDatabase.saveBlogPost(editingPost);
    setIsEditModalOpen(false);
    setEditingPost(null);
    showToast(`Saved article: "${saved.title.slice(0, 35)}..."`);
  };

  const handleDeletePost = (id: string) => {
    systemDatabase.deleteBlogPost(id);
    setDeleteConfirmId(null);
    showToast('Blog article deleted.', 'info');
  };

  const handleTogglePublish = (post: BlogPost) => {
    systemDatabase.saveBlogPost({
      ...post,
      isPublished: !post.isPublished
    });
    showToast(`Article "${post.title.slice(0, 30)}..." is now ${!post.isPublished ? 'Published' : 'Draft'}`);
  };

  const handleToggleFeatured = (post: BlogPost) => {
    systemDatabase.saveBlogPost({
      ...post,
      isFeatured: !post.isFeatured
    });
    showToast(`Article "${post.title.slice(0, 30)}..." ${!post.isFeatured ? 'pinned to Featured' : 'unpinned'}`);
  };

  const handleAddTag = () => {
    if (!tagInput.trim() || !editingPost) return;
    const currentTags = editingPost.tags || [];
    if (!currentTags.includes(tagInput.trim())) {
      setEditingPost({
        ...editingPost,
        tags: [...currentTags, tagInput.trim()]
      });
    }
    setTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    if (!editingPost) return;
    setEditingPost({
      ...editingPost,
      tags: (editingPost.tags || []).filter(t => t !== tagToRemove)
    });
  };

  const handleDeleteComment = (commentId: string) => {
    if (!commentsModalPost) return;
    const updatedComments = (commentsModalPost.comments || []).filter(c => c.id !== commentId);
    systemDatabase.saveBlogPost({
      ...commentsModalPost,
      comments: updatedComments
    });
    setCommentsModalPost({
      ...commentsModalPost,
      comments: updatedComments
    });
    showToast('Comment deleted.', 'info');
  };

  // Stats
  const totalArticles = posts.length;
  const publishedCount = posts.filter(p => p.isPublished).length;
  const totalReads = posts.reduce((acc, p) => acc + (p.views || 0), 0);
  const totalLikes = posts.reduce((acc, p) => acc + (p.likes || 0), 0);

  return (
    <div id="admin-blog-manager-container" className="space-y-6">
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
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 rounded-xl">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Blog & Articles System</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Publish rich editorial guides, tutorials, and hosting announcements that reflect live on the website.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {onNavigateToBlog && (
              <button
                id="btn-preview-blog-frontend"
                type="button"
                onClick={onNavigateToBlog}
                className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-xl text-sm font-semibold transition-colors flex items-center gap-2"
              >
                <ExternalLink className="w-4 h-4" />
                Live Blog Page
              </button>
            )}
            <button
              id="btn-add-new-blog-post"
              type="button"
              onClick={handleOpenAddModal}
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-md shadow-blue-600/20 transition-all flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Write New Article
            </button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-slate-100 dark:border-slate-800">
          <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-700/60">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Articles</span>
            <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{totalArticles}</p>
          </div>
          <div className="p-3.5 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-100 dark:border-emerald-800/40">
            <span className="text-xs font-semibold text-emerald-600 uppercase tracking-wider">Published</span>
            <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1">{publishedCount}</p>
          </div>
          <div className="p-3.5 bg-blue-50 dark:bg-blue-950/40 rounded-xl border border-blue-100 dark:border-blue-800/40">
            <span className="text-xs font-semibold text-blue-600 uppercase tracking-wider">Total Views</span>
            <p className="text-2xl font-bold text-blue-700 dark:text-blue-400 mt-1">{totalReads.toLocaleString()}</p>
          </div>
          <div className="p-3.5 bg-rose-50 dark:bg-rose-950/40 rounded-xl border border-rose-100 dark:border-rose-800/40">
            <span className="text-xs font-semibold text-rose-600 uppercase tracking-wider">Total Likes</span>
            <p className="text-2xl font-bold text-rose-700 dark:text-rose-400 mt-1">{totalLikes}</p>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Search */}
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            id="input-blog-search"
            type="text"
            placeholder="Search articles by title, tag..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Status Filters */}
        <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto">
          {(['all', 'published', 'drafts', 'featured'] as const).map(status => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize whitespace-nowrap transition-colors ${
                statusFilter === status
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {/* Articles Grid / List */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredPosts.length === 0 ? (
          <div className="col-span-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl text-center py-16 px-4 shadow-sm">
            <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
              <FileText className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">No Articles Found</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1">
              {searchQuery ? `No articles match your search "${searchQuery}".` : 'Start publishing guides and announcements to grow your organic traffic.'}
            </p>
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Write First Article
            </button>
          </div>
        ) : (
          filteredPosts.map(post => (
            <div
              key={post.id}
              id={`blog-post-card-${post.id}`}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col group"
            >
              {/* Cover Image & Badges */}
              <div className="relative h-48 bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <img
                  src={post.coverImage}
                  alt={post.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
                <div className="absolute top-3 left-3 flex items-center gap-2">
                  <span className="px-2.5 py-1 bg-black/60 backdrop-blur-md text-white text-xs font-semibold rounded-lg">
                    {post.category}
                  </span>
                  {post.isFeatured && (
                    <span className="px-2 py-1 bg-amber-500 text-slate-950 text-xs font-bold rounded-lg flex items-center gap-1 shadow-sm">
                      <Star className="w-3 h-3 fill-current" /> Featured
                    </span>
                  )}
                </div>
                <div className="absolute top-3 right-3">
                  <span className={`px-2.5 py-1 text-xs font-bold rounded-lg shadow-sm ${
                    post.isPublished 
                      ? 'bg-emerald-500 text-white' 
                      : 'bg-slate-800 text-slate-200'
                  }`}>
                    {post.isPublished ? 'Published' : 'Draft'}
                  </span>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {new Date(post.publishedAt || post.updatedAt).toLocaleDateString()}
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {post.readTimeMinutes || 5} min read
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 dark:text-white line-clamp-2 hover:text-blue-600 transition-colors">
                    {post.title}
                  </h3>

                  <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {post.excerpt}
                  </p>
                </div>

                {/* Tags */}
                {post.tags && post.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {post.tags.slice(0, 3).map(tag => (
                      <span key={tag} className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded-md text-[11px] font-medium">
                        #{tag}
                      </span>
                    ))}
                    {post.tags.length > 3 && (
                      <span className="text-[11px] text-slate-400 self-center">
                        +{post.tags.length - 3}
                      </span>
                    )}
                  </div>
                )}

                {/* Author & Metrics */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <img
                      src={post.author.avatar}
                      alt={post.author.name}
                      className="w-6 h-6 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate max-w-[110px]">
                      {post.author.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-400">
                    <span className="flex items-center gap-1" title="Views">
                      <Eye className="w-3.5 h-3.5" /> {post.views || 0}
                    </span>
                    <span className="flex items-center gap-1 text-rose-500" title="Likes">
                      <Heart className="w-3.5 h-3.5 fill-rose-500/20" /> {post.likes || 0}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCommentsModalPost(post)}
                      className="flex items-center gap-1 text-blue-600 hover:underline"
                      title="Manage Comments"
                    >
                      <MessageSquare className="w-3.5 h-3.5" /> {post.comments?.length || 0}
                    </button>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="pt-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      id={`btn-toggle-featured-${post.id}`}
                      type="button"
                      onClick={() => handleToggleFeatured(post)}
                      title={post.isFeatured ? 'Unpin Featured' : 'Pin to Featured'}
                      className={`p-2 rounded-lg border transition-colors ${
                        post.isFeatured
                          ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-600 border-amber-200 dark:border-amber-800'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-400 border-slate-200 dark:border-slate-700 hover:text-amber-500'
                      }`}
                    >
                      <Star className={`w-3.5 h-3.5 ${post.isFeatured ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      id={`btn-toggle-publish-${post.id}`}
                      type="button"
                      onClick={() => handleTogglePublish(post)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                        post.isPublished
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {post.isPublished ? 'Live' : 'Draft'}
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    {onNavigateToPost && (
                      <button
                        type="button"
                        onClick={() => onNavigateToPost(post.slug)}
                        title="View Article"
                        className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      id={`btn-edit-post-${post.id}`}
                      type="button"
                      onClick={() => handleOpenEditModal(post)}
                      title="Edit Article"
                      className="p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/50 rounded-lg transition-colors"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    {deleteConfirmId === post.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          id={`btn-confirm-delete-post-${post.id}`}
                          type="button"
                          onClick={() => handleDeletePost(post.id)}
                          className="px-2 py-1 bg-red-600 text-white text-xs font-bold rounded-lg"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmId(null)}
                          className="px-1.5 py-1 bg-slate-200 text-slate-700 text-xs rounded-lg"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        id={`btn-delete-post-${post.id}`}
                        type="button"
                        onClick={() => setDeleteConfirmId(post.id)}
                        title="Delete Article"
                        className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Create / Edit Article Modal */}
      {isEditModalOpen && editingPost && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-4xl max-h-[92vh] overflow-y-auto shadow-2xl animate-scale-in">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 z-20">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 rounded-xl">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    {editingPost.id ? 'Edit Blog Article' : 'Write New Blog Article'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Changes immediately sync across the website and blog feed.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {/* Editor / Preview Tabs */}
                <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setPreviewTab('editor')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      previewTab === 'editor' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    Editor
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTab('preview')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      previewTab === 'preview' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    Preview
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="p-2 text-slate-400 hover:text-slate-600 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <form onSubmit={handleSavePost} className="p-6 space-y-6">
              {formError && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-xl text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center justify-between">
                  <span>{formError}</span>
                  <button type="button" onClick={() => setFormError(null)} className="ml-2 font-black">✕</button>
                </div>
              )}
              {previewTab === 'editor' ? (
                <>
                  {/* Title & Slug */}
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                        Article Title *
                      </label>
                      <input
                        id="input-blog-modal-title"
                        type="text"
                        required
                        placeholder="e.g. How LiteSpeed Web Server & NVMe SSDs Turbocharge WordPress in 2026"
                        value={editingPost.title || ''}
                        onChange={(e) => {
                          const newTitle = e.target.value;
                          const newSlug = newTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
                          setEditingPost({
                            ...editingPost,
                            title: newTitle,
                            slug: editingPost.slug || newSlug
                          });
                        }}
                        className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-base font-bold text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                          URL Slug
                        </label>
                        <div className="flex items-center">
                          <span className="px-3 py-2.5 bg-slate-100 dark:bg-slate-800 border border-r-0 border-slate-200 dark:border-slate-700 rounded-l-xl text-xs text-slate-500 font-mono">
                            /blog/
                          </span>
                          <input
                            type="text"
                            placeholder="url-friendly-slug"
                            value={editingPost.slug || ''}
                            onChange={(e) => setEditingPost({ ...editingPost, slug: e.target.value })}
                            className="w-full px-3 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-r-xl text-xs font-mono text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                          Category *
                        </label>
                        <select
                          value={editingPost.category || 'Hosting Guides'}
                          onChange={(e) => setEditingPost({ ...editingPost, category: e.target.value })}
                          className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        >
                          <option value="WordPress Performance">WordPress Performance</option>
                          <option value="Hosting Guides">Hosting Guides</option>
                          <option value="Domain Strategy">Domain Strategy</option>
                          <option value="Cybersecurity">Cybersecurity</option>
                          <option value="E-Commerce">E-Commerce</option>
                          <option value="Cloud Infrastructure">Cloud Infrastructure</option>
                          <option value="Tutorials & Tips">Tutorials & Tips</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Excerpt */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                      Excerpt / Summary *
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Brief teaser summary that appears on blog cards and Google snippets..."
                      value={editingPost.excerpt || ''}
                      onChange={(e) => setEditingPost({ ...editingPost, excerpt: e.target.value })}
                      className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none leading-relaxed"
                    />
                  </div>

                  {/* Cover Image */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                      Cover Image URL
                    </label>
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="url"
                          placeholder="https://images.unsplash.com/..."
                          value={editingPost.coverImage || ''}
                          onChange={(e) => setEditingPost({ ...editingPost, coverImage: e.target.value })}
                          className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        />
                      </div>
                      {/* Presets selector */}
                      <div className="flex items-center gap-2 overflow-x-auto pb-1">
                        <span className="text-xs text-slate-400 whitespace-nowrap">Presets:</span>
                        {PRESET_IMAGES.map((img, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => setEditingPost({ ...editingPost, coverImage: img.url })}
                            className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded-lg text-xs whitespace-nowrap"
                          >
                            {img.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Markdown Content Editor */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                        Article Content (Markdown) *
                      </label>
                      <span className="text-xs text-slate-400">
                        Supports # Headings, **Bold**, tables, lists, and code blocks
                      </span>
                    </div>
                    <textarea
                      id="textarea-blog-content"
                      required
                      rows={12}
                      placeholder="Write your article in Markdown..."
                      value={editingPost.content || ''}
                      onChange={(e) => {
                        const newContent = e.target.value;
                        const wordCount = newContent.split(/\s+/).length;
                        setEditingPost({
                          ...editingPost,
                          content: newContent,
                          readTimeMinutes: Math.max(1, Math.ceil(wordCount / 200))
                        });
                      }}
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none leading-relaxed"
                    />
                  </div>

                  {/* Tags & Author */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                        Tags
                      </label>
                      <div className="flex items-center gap-2 mb-2">
                        <input
                          type="text"
                          placeholder="Type tag and press enter..."
                          value={tagInput}
                          onChange={(e) => setTagInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddTag();
                            }
                          }}
                          className="flex-1 px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleAddTag}
                          className="px-3 py-2 bg-slate-200 dark:bg-slate-700 text-xs font-bold rounded-xl"
                        >
                          Add
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(editingPost.tags || []).map(t => (
                          <span
                            key={t}
                            className="px-2.5 py-1 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 rounded-lg text-xs font-medium flex items-center gap-1.5"
                          >
                            #{t}
                            <button
                              type="button"
                              onClick={() => handleRemoveTag(t)}
                              className="text-blue-400 hover:text-blue-600"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Author & Visibility */}
                    <div className="space-y-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
                          Author Name
                        </label>
                        <input
                          type="text"
                          value={editingPost.author?.name || ''}
                          onChange={(e) => setEditingPost({
                            ...editingPost,
                            author: {
                              ...(editingPost.author || { avatar: '', role: '' }),
                              name: e.target.value
                            }
                          })}
                          className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                        />
                      </div>

                      <div className="flex items-center gap-6 pt-2">
                        <label className="flex items-center gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={editingPost.isPublished !== false}
                            onChange={(e) => setEditingPost({ ...editingPost, isPublished: e.target.checked })}
                            className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                          />
                          <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                            Publish Live
                          </span>
                        </label>

                        <label className="flex items-center gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={Boolean(editingPost.isFeatured)}
                            onChange={(e) => setEditingPost({ ...editingPost, isFeatured: e.target.checked })}
                            className="w-4 h-4 text-amber-500 rounded border-slate-300 focus:ring-amber-500"
                          />
                          <span className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1">
                            <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" /> Featured
                          </span>
                        </label>
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                /* Preview Tab */
                <div className="space-y-6">
                  <div className="relative h-64 rounded-2xl overflow-hidden">
                    <img
                      src={editingPost.coverImage}
                      alt={editingPost.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-end p-6 text-white">
                      <span className="px-3 py-1 bg-blue-600 text-xs font-bold rounded-lg w-max mb-2">
                        {editingPost.category}
                      </span>
                      <h1 className="text-2xl font-bold">{editingPost.title || 'Untitled Post'}</h1>
                      <div className="flex items-center gap-4 text-xs text-slate-300 mt-2">
                        <span>By {editingPost.author?.name}</span>
                        <span>•</span>
                        <span>{editingPost.readTimeMinutes || 5} min read</span>
                      </div>
                    </div>
                  </div>

                  <div className="prose dark:prose-invert max-w-none text-slate-800 dark:text-slate-200 space-y-4">
                    <p className="text-lg font-medium text-slate-600 dark:text-slate-300 italic border-l-4 border-blue-500 pl-4">
                      {editingPost.excerpt}
                    </p>
                    <div className="whitespace-pre-wrap font-sans leading-relaxed">
                      {editingPost.content}
                    </div>
                  </div>
                </div>
              )}

              {/* Modal Footer */}
              <div className="flex items-center justify-end gap-3 pt-6 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 rounded-xl text-sm font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  id="btn-save-blog-post-submit"
                  type="submit"
                  className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold shadow-md shadow-blue-600/20 transition-all flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  Save Article
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Comments Moderation Modal */}
      {commentsModalPost && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl max-h-[85vh] overflow-y-auto shadow-2xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <MessageSquare className="w-5 h-5 text-blue-600" />
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    Reader Comments ({commentsModalPost.comments?.length || 0})
                  </h3>
                  <p className="text-xs text-slate-400 truncate max-w-sm">
                    {commentsModalPost.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCommentsModalPost(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-4">
              {!commentsModalPost.comments || commentsModalPost.comments.length === 0 ? (
                <div className="text-center py-8 text-slate-400 text-sm">
                  No reader comments submitted yet.
                </div>
              ) : (
                commentsModalPost.comments.map(c => (
                  <div key={c.id} className="py-3.5 space-y-1.5 flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">{c.authorName}</span>
                        <span className="text-xs text-slate-400">({c.authorEmail})</span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{c.content}</p>
                      <span className="text-[11px] text-slate-400">{new Date(c.createdAt).toLocaleString()}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteComment(c.id)}
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg"
                      title="Delete comment"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
