import React, { useMemo, useState } from 'react';
import { ArrowRight, Bookmark, Check, Search } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';

export const CareerExplorerPage: React.FC = () => {
  const { catalog, locale, navigate, firebaseUser, profile, refreshMe, notify } = useApp();
  const params = new URLSearchParams(window.location.search);
  const initialCategory = params.get('category') ?? 'all';

  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [levelFilter, setLevelFilter] = useState<'all' | 'beginner' | 'intermediate' | 'advanced'>('all');
  const [compareSlugs, setCompareSlugs] = useState<string[]>([]);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('devpath_fav_careers') || '[]');
    } catch {
      return [];
    }
  });

  const categories = catalog?.categories ?? [];
  const careers = catalog?.careers ?? [];

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return careers.filter((c) => {
      const cat = categoryById.get(c.categoryId);
      if (selectedCategory !== 'all' && cat?.slug !== selectedCategory) return false;
      if (levelFilter === 'beginner' && c.beginnerPrereqs.length === 0) return false;
      if (levelFilter === 'intermediate' && c.intermediateReqs.length === 0) return false;
      if (levelFilter === 'advanced' && c.advancedReqs.length === 0) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.summary.toLowerCase().includes(q) ||
        c.technologies.some((t) => t.toLowerCase().includes(q)) ||
        c.languages.some((l) => l.toLowerCase().includes(q))
      );
    });
  }, [careers, categoryById, selectedCategory, levelFilter, query]);

  const toggleCompare = (slug: string) => {
    setCompareSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : prev.length < 3 ? [...prev, slug] : prev,
    );
  };

  const toggleFavorite = (slug: string) => {
    setFavorites((prev) => {
      const next = prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug];
      localStorage.setItem('devpath_fav_careers', JSON.stringify(next));
      return next;
    });
  };

  const selectPrimaryCareer = async (slug: string) => {
    if (!firebaseUser) {
      navigate('/login');
      return;
    }
    try {
      await authFetch('/api/roadmaps/generate', {
        method: 'POST',
        body: JSON.stringify({ careerSlug: slug }),
      });
      await refreshMe();
      notify('Primary career updated and roadmap activated.', 'success');
      navigate('/roadmaps');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to set primary career.', 'error');
    }
  };

  const comparedCareers = careers.filter((c) => compareSlugs.includes(c.slug));

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#10172A] dark:text-white">
            Technology Career Explorer
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            Browse 10 departments, inspect real prerequisites and tools, and compare paths side-by-side.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search roles, TypeScript, Python, SQL..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Filters */}
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <select
          aria-label="Filter by department"
          value={selectedCategory}
          onChange={(e) => setSelectedCategory(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        >
          <option value="all">All 10 Departments</option>
          {categories.map((cat) => (
            <option key={cat.slug} value={cat.slug}>
              {locale === 'om' ? cat.nameOm : locale === 'am' ? cat.nameAm : cat.name}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
          {(['all', 'beginner', 'intermediate', 'advanced'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setLevelFilter(lvl)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                levelFilter === lvl
                  ? 'bg-[#10172A] text-white dark:bg-[#635BDB]'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              {lvl}
            </button>
          ))}
        </div>
      </div>

      {/* Comparison Matrix */}
      {comparedCareers.length > 0 && (
        <section className="mt-8 rounded-xl border border-[#635BDB]/40 bg-white p-6 dark:bg-[#11192E]">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-[#10172A] dark:text-white">
              Career Path Comparison ({comparedCareers.length}/3)
            </h2>
            <button
              type="button"
              onClick={() => setCompareSlugs([])}
              className="text-xs font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400"
            >
              Clear comparison
            </button>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2 pr-4 font-semibold text-slate-500">Dimension</th>
                  {comparedCareers.map((c) => (
                    <th key={c.slug} className="py-2 pr-4 font-semibold text-[#10172A] dark:text-white">
                      {c.title}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                <tr>
                  <td className="py-2.5 pr-4 font-medium text-slate-500">Languages</td>
                  {comparedCareers.map((c) => (
                    <td key={c.slug} className="py-2.5 pr-4 text-slate-700 dark:text-slate-300">
                      {c.languages.join(', ')}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-medium text-slate-500">Core Tech</td>
                  {comparedCareers.map((c) => (
                    <td key={c.slug} className="py-2.5 pr-4 text-slate-700 dark:text-slate-300">
                      {c.technologies.join(', ')}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-4 font-medium text-slate-500">Progression</td>
                  {comparedCareers.map((c) => (
                    <td key={c.slug} className="py-2.5 pr-4 text-slate-700 dark:text-slate-300">
                      {c.progressionPaths.join(' → ')}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Careers Grid */}
      <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((career) => {
          const cat = categoryById.get(career.categoryId);
          const isFav = favorites.includes(career.slug);
          const isCompared = compareSlugs.includes(career.slug);
          const isPrimary = profile?.selectedCareerSlug === career.slug;

          return (
            <article
              key={career.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>{cat ? (locale === 'om' ? cat.nameOm : locale === 'am' ? cat.nameAm : cat.name) : 'Technology'}</span>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(career.slug)}
                    aria-label={isFav ? 'Remove favorite career' : 'Save favorite career'}
                    className={`rounded p-1 transition-colors ${isFav ? 'text-[#635BDB]' : 'text-slate-400 hover:text-slate-700'}`}
                  >
                    <Bookmark className="h-4 w-4" fill={isFav ? 'currentColor' : 'none'} />
                  </button>
                </div>

                <h2 className="mt-2 font-display text-lg font-bold text-[#10172A] dark:text-white">
                  {locale === 'om' ? career.titleOm : locale === 'am' ? career.titleAm : career.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {career.summary}
                </p>

                <div className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-medium text-slate-700 dark:text-slate-200">Core stack: </span>
                  {career.languages.slice(0, 3).join(' · ')}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => navigate(`/careers/${career.slug}`)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#635BDB] hover:underline dark:text-[#8E87FF]"
                >
                  <span>Full Career Guide</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleCompare(career.slug)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                      isCompared
                        ? 'border-[#635BDB] bg-[#635BDB]/10 text-[#635BDB]'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {isCompared ? 'Compared' : 'Compare'}
                  </button>
                  <button
                    type="button"
                    onClick={() => selectPrimaryCareer(career.slug)}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium ${
                      isPrimary
                        ? 'bg-[#16A36A] text-white'
                        : 'bg-[#10172A] text-white hover:bg-[#1E293B] dark:bg-[#635BDB]'
                    }`}
                  >
                    {isPrimary && <Check className="h-3 w-3" />}
                    <span>{isPrimary ? 'Primary' : 'Select Path'}</span>
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
