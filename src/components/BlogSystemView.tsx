import React, { useState, useEffect } from 'react';
import {
  FileText,
  Search,
  Calendar,
  Clock,
  User,
  Eye,
  Heart,
  MessageSquare,
  ArrowLeft,
  Share2,
  Bookmark,
  Check,
  Star,
  Send,
  ChevronRight,
  ExternalLink,
  Sparkles,
  Server,
  Zap,
  ShieldCheck,
  Copy
} from 'lucide-react';
import { BlogPost, BlogPostComment } from '../types';
import { systemDatabase } from '../services/systemDatabase';

interface BlogSystemViewProps {
  initialSlug?: string | null;
  onNavigateHome?: () => void;
  onNavigateToHosting?: () => void;
  onNavigateToAdmin?: () => void;
}

export const BlogSystemView: React.FC<BlogSystemViewProps> = ({
  initialSlug = null,
  onNavigateHome,
  onNavigateToHosting,
  onNavigateToAdmin,
}) => {
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [activeSlug, setActiveSlug] = useState<string | null>(initialSlug);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  
  // Single Post State
  const [activePost, setActivePost] = useState<BlogPost | null>(null);
  const [hasLiked, setHasLiked] = useState(false);
  const [copyToast, setCopyToast] = useState(false);

  // Comment Form State
  const [commentName, setCommentName] = useState('');
  const [commentEmail, setCommentEmail] = useState('');
  const [commentText, setCommentText] = useState('');
  const [commentSubmitted, setCommentSubmitted] = useState(false);

  const loadPosts = () => {
    const all = systemDatabase.getBlogPosts({ publishedOnly: true });
    setPosts(all);
  };

  useEffect(() => {
    loadPosts();
    const unsubscribe = systemDatabase.subscribe(() => {
      loadPosts();
    });
    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (activeSlug) {
      const found = systemDatabase.getBlogPostBySlug(activeSlug);
      if (found) {
        setActivePost(found);
        systemDatabase.incrementBlogViews(found.id);
      } else {
        setActivePost(null);
      }
      setHasLiked(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      setActivePost(null);
    }
  }, [activeSlug, posts]);

  const categories = ['All', ...systemDatabase.getBlogCategories()];

  const filteredPosts = posts.filter(post => {
    const matchesCategory = selectedCategory === 'All' || post.category.toLowerCase() === selectedCategory.toLowerCase();
    const matchesSearch = !searchQuery.trim() ||
      post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.excerpt.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (post.tags && post.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase())));
    return matchesCategory && matchesSearch;
  });

  const featuredPost = posts.find(p => p.isFeatured) || posts[0];

  const handleLike = () => {
    if (!activePost || hasLiked) return;
    systemDatabase.likeBlogPost(activePost.id);
    setHasLiked(true);
    // update local state
    setActivePost({
      ...activePost,
      likes: (activePost.likes || 0) + 1
    });
  };

  const handleCopyLink = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
      setCopyToast(true);
      setTimeout(() => setCopyToast(false), 3000);
    }
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePost || !commentName.trim() || !commentText.trim()) return;

    systemDatabase.addBlogComment(activePost.id, {
      authorName: commentName,
      authorEmail: commentEmail || 'reader@example.com',
      content: commentText
    });

    setCommentName('');
    setCommentEmail('');
    setCommentText('');
    setCommentSubmitted(true);
    setTimeout(() => setCommentSubmitted(false), 4000);
  };

  const relatedPosts = activePost
    ? posts.filter(p => p.id !== activePost.id && (p.category === activePost.category || p.isFeatured)).slice(0, 3)
    : [];

  return (
    <div id="blog-system-main-wrapper" className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 py-10 px-4 sm:px-6 lg:px-8">
      {/* Toast Notification */}
      {copyToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white px-5 py-3 rounded-xl shadow-2xl border border-slate-700 flex items-center gap-2 animate-fade-in text-sm font-medium">
          <Check className="w-4 h-4 text-emerald-400" />
          Article link copied to clipboard!
        </div>
      )}

      <div className="max-w-7xl mx-auto space-y-10">
        {/* ========================================================================= */}
        {/* SINGLE POST ARTICLE READER VIEW */}
        {/* ========================================================================= */}
        {activePost ? (
          <div className="space-y-8 animate-fade-in">
            {/* Top Navigation & Breadcrumbs */}
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
              <button
                id="btn-blog-back-to-feed"
                type="button"
                onClick={() => setActiveSlug(null)}
                className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to All Articles
              </button>

              <div className="flex items-center gap-3">
                <button
                  id="btn-article-like"
                  type="button"
                  onClick={handleLike}
                  disabled={hasLiked}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-all ${
                    hasLiked
                      ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 border border-rose-200 dark:border-rose-800'
                      : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:border-rose-400 hover:text-rose-500'
                  }`}
                >
                  <Heart className={`w-3.5 h-3.5 ${hasLiked ? 'fill-rose-500 text-rose-500' : ''}`} />
                  <span>{activePost.likes || 0}</span>
                  <span className="hidden sm:inline">{hasLiked ? 'Liked' : 'Like'}</span>
                </button>

                <button
                  id="btn-article-share-copy"
                  type="button"
                  onClick={handleCopyLink}
                  className="px-3.5 py-1.5 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </button>
              </div>
            </div>

            {/* Article Hero Header */}
            <div className="space-y-4 max-w-4xl mx-auto">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 font-bold rounded-lg text-xs border border-blue-200 dark:border-blue-800/60">
                  {activePost.category}
                </span>
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  {new Date(activePost.publishedAt || activePost.updatedAt).toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                  })}
                </span>
                <span className="text-xs text-slate-400">•</span>
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {activePost.readTimeMinutes || 5} min read
                </span>
              </div>

              <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
                {activePost.title}
              </h1>

              <p className="text-lg sm:text-xl text-slate-600 dark:text-slate-300 font-normal leading-relaxed">
                {activePost.excerpt}
              </p>

              {/* Author Badge */}
              <div className="flex items-center gap-3 pt-2">
                <img
                  src={activePost.author.avatar}
                  alt={activePost.author.name}
                  className="w-10 h-10 rounded-full object-cover border-2 border-blue-500"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">{activePost.author.name}</h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{activePost.author.role}</p>
                </div>
              </div>
            </div>

            {/* Featured Image */}
            <div className="max-w-4xl mx-auto rounded-2xl overflow-hidden shadow-lg border border-slate-200 dark:border-slate-800 h-72 sm:h-96 md:h-[450px]">
              <img
                src={activePost.coverImage}
                alt={activePost.title}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Main Content Body */}
            <div className="max-w-3xl mx-auto space-y-8">
              <div className="prose prose-slate dark:prose-invert max-w-none text-slate-800 dark:text-slate-200 leading-relaxed text-base sm:text-lg space-y-6">
                {activePost.content.split('\n\n').map((block, idx) => {
                  if (block.startsWith('## ')) {
                    return (
                      <h2 key={idx} className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white pt-6 border-t border-slate-200 dark:border-slate-800">
                        {block.replace('## ', '')}
                      </h2>
                    );
                  }
                  if (block.startsWith('### ')) {
                    return (
                      <h3 key={idx} className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white pt-4">
                        {block.replace('### ', '')}
                      </h3>
                    );
                  }
                  if (block.startsWith('#### ')) {
                    return (
                      <h4 key={idx} className="text-lg font-bold text-slate-900 dark:text-white pt-2">
                        {block.replace('#### ', '')}
                      </h4>
                    );
                  }
                  if (block.startsWith('* ') || block.startsWith('- ')) {
                    return (
                      <ul key={idx} className="list-disc list-inside space-y-2 text-slate-700 dark:text-slate-300 pl-2">
                        {block.split('\n').map((li, lIdx) => (
                          <li key={lIdx} className="leading-relaxed">
                            {li.replace(/^[\*\-]\s+/, '')}
                          </li>
                        ))}
                      </ul>
                    );
                  }
                  if (block.startsWith('1. ') || block.startsWith('2. ') || block.startsWith('3. ')) {
                    return (
                      <ol key={idx} className="list-decimal list-inside space-y-2 text-slate-700 dark:text-slate-300 pl-2">
                        {block.split('\n').map((li, lIdx) => (
                          <li key={lIdx} className="leading-relaxed">
                            {li.replace(/^\d+\.\s+/, '')}
                          </li>
                        ))}
                      </ol>
                    );
                  }
                  if (block.startsWith('---')) {
                    return <hr key={idx} className="my-8 border-slate-200 dark:border-slate-800" />;
                  }
                  return (
                    <p key={idx} className="leading-relaxed text-slate-700 dark:text-slate-300">
                      {block}
                    </p>
                  );
                })}
              </div>

              {/* Tags Box */}
              {activePost.tags && activePost.tags.length > 0 && (
                <div className="pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider mr-2">Tags:</span>
                  {activePost.tags.map(tag => (
                    <span key={tag} className="px-3 py-1 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg text-xs font-semibold">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Hosting CTA Banner */}
              <div className="bg-gradient-to-r from-blue-600 to-indigo-700 rounded-2xl p-6 sm:p-8 text-white shadow-xl flex flex-col sm:flex-row items-center justify-between gap-6">
                <div className="space-y-2 text-center sm:text-left">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-white/20 rounded-full text-xs font-bold tracking-wide uppercase">
                    <Zap className="w-3.5 h-3.5" /> High-Performance NVMe
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold">Turbocharge Your Website with Pure NVMe Hosting</h3>
                  <p className="text-blue-100 text-sm max-w-md">
                    LiteSpeed Web Server, 1-Click WordPress, Free SSL, and instant automated provisioning.
                  </p>
                </div>
                {onNavigateToHosting && (
                  <button
                    type="button"
                    onClick={onNavigateToHosting}
                    className="px-6 py-3.5 bg-white hover:bg-slate-100 text-blue-900 font-bold rounded-xl shadow-lg transition-transform hover:scale-105 whitespace-nowrap text-sm"
                  >
                    View Hosting Plans
                  </button>
                )}
              </div>

              {/* Comments Section */}
              <div className="pt-10 border-t border-slate-200 dark:border-slate-800 space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-blue-600" />
                    Reader Discussion ({activePost.comments?.length || 0})
                  </h3>
                </div>

                {/* Comment Form */}
                <form onSubmit={handleCommentSubmit} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">Leave a Comment</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Your Name *"
                      value={commentName}
                      onChange={(e) => setCommentName(e.target.value)}
                      className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                    <input
                      type="email"
                      placeholder="Your Email (Optional)"
                      value={commentEmail}
                      onChange={(e) => setCommentEmail(e.target.value)}
                      className="w-full px-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>
                  <textarea
                    required
                    rows={3}
                    placeholder="Share your thoughts or questions about this article..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                  <div className="flex items-center justify-between">
                    {commentSubmitted ? (
                      <span className="text-xs font-semibold text-emerald-600 flex items-center gap-1">
                        <Check className="w-4 h-4" /> Comment posted successfully!
                      </span>
                    ) : <span />}
                    <button
                      type="submit"
                      className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-md transition-colors flex items-center gap-2"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Post Comment
                    </button>
                  </div>
                </form>

                {/* Comments List */}
                <div className="space-y-4">
                  {(!activePost.comments || activePost.comments.length === 0) ? (
                    <div className="text-center py-6 text-slate-400 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl">
                      Be the first to share your thoughts on this article!
                    </div>
                  ) : (
                    activePost.comments.map(comment => (
                      <div key={comment.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-bold text-slate-900 dark:text-white">
                            {comment.authorName}
                          </span>
                          <span className="text-xs text-slate-400">
                            {new Date(comment.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          {comment.content}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Related Articles */}
              {relatedPosts.length > 0 && (
                <div className="pt-10 border-t border-slate-200 dark:border-slate-800 space-y-6">
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">Related Articles</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {relatedPosts.map(rel => (
                      <div
                        key={rel.id}
                        onClick={() => setActiveSlug(rel.slug)}
                        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
                      >
                        <div className="h-32 overflow-hidden bg-slate-100 dark:bg-slate-800">
                          <img
                            src={rel.coverImage}
                            alt={rel.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        </div>
                        <div className="p-4 space-y-2">
                          <span className="text-[11px] font-bold text-blue-600 uppercase">
                            {rel.category}
                          </span>
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2 group-hover:text-blue-600 transition-colors">
                            {rel.title}
                          </h4>
                          <span className="text-xs text-slate-400 flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {rel.readTimeMinutes || 5} min read
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ========================================================================= */
          /* BLOG FEED / DIRECTORY VIEW */
          /* ========================================================================= */
          <div className="space-y-10 animate-fade-in">
            {/* Hero Header */}
            <div className="text-center max-w-3xl mx-auto space-y-4 pt-4">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/50 rounded-full text-blue-700 dark:text-blue-400 text-xs font-bold">
                <FileText className="w-4 h-4" />
                Knowledge, Guides & Tech Insights
              </div>
              <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                Cloud, Hosting & Domain Guides
              </h1>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
                In-depth tutorials, performance optimization deep-dives, and domain management strategies from our enterprise cloud engineers.
              </p>
            </div>

            {/* Search and Category Filter */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="relative w-full md:w-80">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="input-blog-frontend-search"
                  type="text"
                  placeholder="Search articles, guides, topics..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Category Pills */}
              <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
                {categories.map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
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

            {/* Featured Article Hero (if no search filter) */}
            {!searchQuery && selectedCategory === 'All' && featuredPost && (
              <div 
                onClick={() => setActiveSlug(featuredPost.slug)}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-md hover:shadow-xl transition-all cursor-pointer group grid grid-cols-1 lg:grid-cols-12 gap-0"
              >
                <div className="lg:col-span-7 h-64 sm:h-80 lg:h-auto overflow-hidden relative">
                  <img
                    src={featuredPost.coverImage}
                    alt={featuredPost.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-4 left-4 flex items-center gap-2">
                    <span className="px-3 py-1 bg-amber-500 text-slate-950 text-xs font-bold rounded-lg flex items-center gap-1 shadow-md">
                      <Star className="w-3.5 h-3.5 fill-current" /> Featured Spotlight
                    </span>
                  </div>
                </div>

                <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between space-y-6">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span className="text-blue-600 dark:text-blue-400 font-bold uppercase">{featuredPost.category}</span>
                      <span>•</span>
                      <span>{featuredPost.readTimeMinutes || 5} min read</span>
                    </div>

                    <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white leading-tight group-hover:text-blue-600 transition-colors">
                      {featuredPost.title}
                    </h2>

                    <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                      {featuredPost.excerpt}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={featuredPost.author.avatar}
                        alt={featuredPost.author.name}
                        className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                      />
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        {featuredPost.author.name}
                      </span>
                    </div>

                    <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400 group-hover:translate-x-1 transition-transform">
                      Read Guide <ChevronRight className="w-4 h-4" />
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Articles Grid */}
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                  {selectedCategory === 'All' ? 'Latest Guides & Articles' : `${selectedCategory} Articles`} ({filteredPosts.length})
                </h3>
              </div>

              {filteredPosts.length === 0 ? (
                <div className="text-center py-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6">
                  <FileText className="w-12 h-12 text-slate-400 mx-auto mb-3" />
                  <h4 className="text-base font-bold text-slate-900 dark:text-white">No Articles Found</h4>
                  <p className="text-sm text-slate-500 mt-1">Try adjusting your keyword search or category filters.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredPosts.map(post => (
                    <div
                      key={post.id}
                      onClick={() => setActiveSlug(post.slug)}
                      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition-all cursor-pointer group flex flex-col justify-between"
                    >
                      <div>
                        <div className="relative h-48 bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <img
                            src={post.coverImage}
                            alt={post.title}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute top-3 left-3">
                            <span className="px-2.5 py-1 bg-black/60 backdrop-blur-md text-white text-xs font-semibold rounded-lg">
                              {post.category}
                            </span>
                          </div>
                        </div>

                        <div className="p-5 space-y-2.5">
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

                          <h4 className="text-base font-bold text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors line-clamp-2">
                            {post.title}
                          </h4>

                          <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                            {post.excerpt}
                          </p>
                        </div>
                      </div>

                      <div className="p-5 pt-0">
                        {post.tags && post.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mb-3">
                            {post.tags.slice(0, 2).map(tag => (
                              <span key={tag} className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 rounded text-[11px]">
                                #{tag}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <img
                              src={post.author.avatar}
                              alt={post.author.name}
                              className="w-6 h-6 rounded-full object-cover"
                            />
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 truncate max-w-[120px]">
                              {post.author.name}
                            </span>
                          </div>

                          <div className="flex items-center gap-3 text-xs text-slate-400">
                            <span className="flex items-center gap-1">
                              <Heart className="w-3.5 h-3.5 text-rose-500" /> {post.likes || 0}
                            </span>
                            <span className="flex items-center gap-1">
                              <MessageSquare className="w-3.5 h-3.5 text-blue-500" /> {post.comments?.length || 0}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
