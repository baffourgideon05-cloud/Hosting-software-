import React, { useState, useEffect } from 'react';
import {
  HelpCircle,
  Search,
  ChevronDown,
  ChevronUp,
  ThumbsUp,
  MessageSquare,
  Sparkles,
  Server,
  ArrowRight,
  Filter,
  CheckCircle2,
  ShieldCheck,
  Zap,
  Globe
} from 'lucide-react';
import { FaqItem } from '../types';
import { systemDatabase } from '../services/systemDatabase';

interface FaqPageViewProps {
  onNavigateHome?: () => void;
  onNavigateToHosting?: () => void;
  onNavigateToBlog?: () => void;
  onNavigateToAdmin?: () => void;
}

export const FaqPageView: React.FC<FaqPageViewProps> = ({
  onNavigateHome,
  onNavigateToHosting,
  onNavigateToBlog,
  onNavigateToAdmin
}) => {
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>(null);
  const [votedMap, setVotedMap] = useState<{ [key: string]: boolean }>({});

  const loadFaqs = () => {
    const data = systemDatabase.getFaqs(true);
    setFaqs(data);
    if (data.length > 0 && !expandedFaqId) {
      setExpandedFaqId(data[0].id);
    }
  };

  useEffect(() => {
    loadFaqs();
    const unsub = systemDatabase.subscribe(() => {
      loadFaqs();
    });
    return () => unsub();
  }, []);

  const categories = ['all', ...Array.from(new Set(faqs.map((f) => f.category)))];

  const filteredFaqs = faqs.filter((item) => {
    const matchesCategory = selectedCategory === 'all' || item.category.toLowerCase() === selectedCategory.toLowerCase();
    const matchesSearch =
      !searchQuery ||
      item.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.answer.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.category.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const handleVote = (id: string) => {
    if (votedMap[id]) return;
    systemDatabase.voteFaqHelpful(id);
    setVotedMap((prev) => ({ ...prev, [id]: true }));
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-10">

        {/* Hero Header */}
        <div className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 text-xs font-extrabold border border-amber-500/20">
            <HelpCircle className="w-4 h-4" />
            <span>Knowledgebase & Support Center</span>
          </div>
          <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 dark:text-white tracking-tight">
            Frequently Asked Questions
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            Find answers to common questions about NVMe SSD Web Hosting, domain registrations, instant migrations, automated backups, and billing cycles.
          </p>
        </div>

        {/* Search & Category Filter Bar */}
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="relative">
            <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search knowledgebase topics (e.g. migration, cPanel, domain, NVMe)..."
              className="w-full pl-12 pr-4 py-3.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl text-sm font-medium focus:outline-none focus:ring-2 focus:ring-amber-500/50"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600"
              >
                Clear
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/60">
            <span className="text-xs font-bold text-slate-400 flex items-center gap-1.5 mr-2">
              <Filter className="w-3.5 h-3.5" />
              <span>Categories:</span>
            </span>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold capitalize transition-all ${
                  selectedCategory === cat
                    ? 'bg-amber-600 text-white shadow-md shadow-amber-600/20'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* FAQ Accordion List */}
        <div className="space-y-4">
          {filteredFaqs.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-12 text-center space-y-3">
              <HelpCircle className="w-12 h-12 text-slate-400 mx-auto opacity-50" />
              <h3 className="font-extrabold text-base text-slate-800 dark:text-slate-200">No questions found</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                We couldn't find any questions matching "{searchQuery}". Try searching for another topic or clear the category filter.
              </p>
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('all');
                }}
                className="px-4 py-2 bg-amber-600 text-white rounded-xl text-xs font-bold shadow-sm hover:bg-amber-700"
              >
                Reset Search Filters
              </button>
            </div>
          ) : (
            filteredFaqs.map((faq) => {
              const isExpanded = expandedFaqId === faq.id;
              const hasVoted = votedMap[faq.id];

              return (
                <div
                  key={faq.id}
                  id={`faq-${faq.id}`}
                  className={`bg-white dark:bg-slate-900 rounded-2xl border transition-all shadow-sm ${
                    isExpanded
                      ? 'border-amber-500/50 dark:border-amber-500/40 ring-2 ring-amber-500/10'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <button
                    onClick={() => setExpandedFaqId(isExpanded ? null : faq.id)}
                    className="w-full p-5 sm:p-6 text-left flex items-start justify-between gap-4"
                  >
                    <div className="space-y-1.5 pr-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 text-[10px] font-extrabold uppercase tracking-wider border border-amber-200/60 dark:border-amber-900/40">
                          {faq.category}
                        </span>
                        {faq.isFeatured && (
                          <span className="px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 text-[10px] font-extrabold uppercase tracking-wider">
                            Popular
                          </span>
                        )}
                      </div>
                      <h3 className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-white leading-snug">
                        {faq.question}
                      </h3>
                    </div>
                    <div className={`p-2 rounded-xl shrink-0 transition-transform ${isExpanded ? 'bg-amber-500 text-white rotate-180' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
                      <ChevronDown className="w-4 h-4" />
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="px-5 sm:px-6 pb-6 pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-4">
                      <div className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                        {faq.answer}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800/50 text-xs">
                        <span className="text-slate-400">Did this resolve your question?</span>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleVote(faq.id)}
                            disabled={hasVoted}
                            className={`px-3 py-1.5 rounded-xl font-bold transition-all flex items-center gap-1.5 ${
                              hasVoted
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                                : 'bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-600 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                            <span>{hasVoted ? 'Thank you!' : `Helpful (${faq.helpfulCount || 0})`}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Bottom CTA Block */}
        <div className="bg-gradient-to-br from-indigo-900 via-slate-900 to-slate-950 rounded-3xl p-8 sm:p-10 border border-indigo-500/20 text-white relative overflow-hidden shadow-xl">
          <div className="relative z-10 max-w-2xl space-y-4">
            <h3 className="text-2xl sm:text-3xl font-black">Still have questions?</h3>
            <p className="text-slate-300 text-sm leading-relaxed">
              Our 24/7 technical team is ready to assist you with migrations, DNS routing, cPanel setup, and enterprise hosting consultations.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              {onNavigateToHosting && (
                <button
                  onClick={onNavigateToHosting}
                  className="px-5 py-2.5 bg-indigo-500 hover:bg-indigo-600 text-white rounded-xl text-xs font-extrabold transition-all shadow-md flex items-center gap-2"
                >
                  <Server className="w-4 h-4" />
                  <span>View NVMe Hosting Plans</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              {onNavigateToBlog && (
                <button
                  onClick={onNavigateToBlog}
                  className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-extrabold transition-all border border-slate-700 flex items-center gap-2"
                >
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>Read Blog Guides</span>
                </button>
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
