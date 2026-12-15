import React from 'react';
import { ArrowLeft, CheckCircle2, ExternalLink } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { authFetch } from '../lib/firebase.ts';

interface CareerDetailPageProps {
  slug: string;
}

export const CareerDetailPage: React.FC<CareerDetailPageProps> = ({ slug }) => {
  const { catalog, navigate, firebaseUser, refreshMe, notify } = useApp();

  const career = catalog?.careers.find((c) => c.slug === slug);
  if (!career) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <p className="text-sm text-slate-600 dark:text-slate-300">Career path not found.</p>
        <button
          type="button"
          onClick={() => navigate('/careers')}
          className="mt-4 text-sm font-semibold text-[#635BDB] hover:underline"
        >
          ← Return to Career Explorer
        </button>
      </div>
    );
  }

  const category = catalog?.categories.find((cat) => cat.id === career.categoryId);
  const learningPath = catalog?.learningPaths.find((lp) => lp.careerId === career.id);
  const relatedProjects = (catalog?.projects ?? []).filter((p) => p.careerId === career.id);
  const relatedResources = (catalog?.resources ?? []).filter((r) => r.careerId === career.id);
  const relatedOpportunities = (catalog?.opportunities ?? []).slice(0, 3);
  const relatedCareers = (catalog?.careers ?? [])
    .filter((c) => c.categoryId === career.categoryId && c.id !== career.id)
    .slice(0, 3);

  const handleActivate = async () => {
    if (!firebaseUser) {
      navigate('/login');
      return;
    }
    try {
      await authFetch('/api/roadmaps/generate', {
        method: 'POST',
        body: JSON.stringify({ careerSlug: career.slug }),
      });
      await refreshMe();
      notify(`Activated ${career.title} roadmap.`, 'success');
      navigate('/roadmaps');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to activate career roadmap.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div>
        <button
          type="button"
          onClick={() => navigate('/careers')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#10172A] dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Career Explorer</span>
        </button>

        <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-medium text-[#635BDB] dark:text-[#8E87FF]">
              {category?.name ?? 'Technology Department'}
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold text-[#10172A] dark:text-white">
              {career.title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
              {career.overview}
            </p>
          </div>
          <button
            type="button"
            onClick={handleActivate}
            className="rounded-lg bg-[#635BDB] px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#5249C9]"
          >
            Start This Roadmap
          </button>
        </div>
      </div>

      {/* 1. Overview & 2. What the professional does */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]">
          <h2 className="font-display text-base font-bold text-[#10172A] dark:text-white">
            01. Daily Responsibilities
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-300">
            {career.responsibilities.map((r) => (
              <li key={r} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#16A36A]" />
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* 3. Required technical skills & 5. Essential tools */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 dark:border-slate-800 dark:bg-[#11192E]">
          <h2 className="font-display text-base font-bold text-[#10172A] dark:text-white">
            02. Technical Stack & Essential Tools
          </h2>
          <div className="space-y-2 text-sm">
            <p><strong className="text-slate-900 dark:text-white">Languages:</strong> <span className="text-slate-600 dark:text-slate-300">{career.languages.join(' · ')}</span></p>
            <p><strong className="text-slate-900 dark:text-white">Technologies:</strong> <span className="text-slate-600 dark:text-slate-300">{career.technologies.join(' · ')}</span></p>
            <p><strong className="text-slate-900 dark:text-white">Essential Tools:</strong> <span className="text-slate-600 dark:text-slate-300">{career.tools.join(' · ')}</span></p>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {career.demandNote} Note: DevPath AI guides skill mastery without guaranteeing employment.
          </p>
        </section>
      </div>

      {/* 4. Recommended Learning Order */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]">
        <h2 className="font-display text-base font-bold text-[#10172A] dark:text-white">
          03. Recommended Learning Order (Beginner → Advanced)
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#16A36A]">Beginner Prerequisites</h3>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
              {career.beginnerPrereqs.map((item) => <li key={item}>• {item}</li>)}
            </ul>
          </div>
          <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#3987FF]">Intermediate Core</h3>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
              {career.intermediateReqs.map((item) => <li key={item}>• {item}</li>)}
            </ul>
          </div>
          <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wide text-[#635BDB]">Advanced Production</h3>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
              {career.advancedReqs.map((item) => <li key={item}>• {item}</li>)}
            </ul>
          </div>
        </div>
        {learningPath && (
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
            Structured Path Available: <strong>{learningPath.title}</strong> ({learningPath.estimatedWeeks} weeks · {learningPath.modules?.length ?? 0} stages)
          </p>
        )}
      </section>

      {/* 6. Projects & 7. External Resources */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]">
          <h2 className="font-display text-base font-bold text-[#10172A] dark:text-white">
            04. Recommended Portfolio Projects
          </h2>
          {relatedProjects.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">Explore all projects in the Project Center.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {relatedProjects.map((p) => (
                <li key={p.id} className="border-b border-slate-100 pb-3 last:border-0 dark:border-slate-800">
                  <p className="text-sm font-semibold text-[#10172A] dark:text-white">{p.title}</p>
                  <p className="text-xs text-slate-500">{p.level} · {p.technologies.join(', ')}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]">
          <h2 className="font-display text-base font-bold text-[#10172A] dark:text-white">
            05. Verified External Learning Resources
          </h2>
          <ul className="mt-3 space-y-3">
            {(relatedResources.length ? relatedResources : (catalog?.resources ?? []).slice(0, 4)).map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3 border-b border-slate-100 pb-2.5 last:border-0 dark:border-slate-800">
                <div>
                  <p className="text-sm font-medium text-[#10172A] dark:text-white">{r.title}</p>
                  <p className="text-xs text-slate-500">{r.provider} · {r.difficultyLevel}</p>
                </div>
                <a
                  href={r.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#3987FF] hover:underline shrink-0"
                >
                  <span>Open</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* 8. Opportunities, 9. Interview Prep, 10. Progression */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]">
          <h2 className="font-display text-sm font-bold text-[#10172A] dark:text-white">06. Interview Focus</h2>
          <ul className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            {career.interviewTopics.map((topic) => <li key={topic}>• {topic}</li>)}
          </ul>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]">
          <h2 className="font-display text-sm font-bold text-[#10172A] dark:text-white">07. Career Progression</h2>
          <ul className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            {career.progressionPaths.map((p) => <li key={p}>→ {p}</li>)}
          </ul>
          {relatedCareers.length > 0 && (
            <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-500">Related Paths:</p>
              <div className="mt-1 flex flex-wrap gap-2">
                {relatedCareers.map((rc) => (
                  <button
                    key={rc.slug}
                    type="button"
                    onClick={() => navigate(`/careers/${rc.slug}`)}
                    className="text-xs text-[#635BDB] hover:underline"
                  >
                    {rc.title}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#11192E]">
          <h2 className="font-display text-sm font-bold text-[#10172A] dark:text-white">08. Opportunity Portals</h2>
          <ul className="mt-3 space-y-2 text-xs">
            {relatedOpportunities.map((opp) => (
              <li key={opp.id} className="flex items-center justify-between gap-2">
                <span className="truncate text-slate-700 dark:text-slate-300">{opp.organization}</span>
                <a
                  href={opp.applicationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#3987FF] hover:underline shrink-0"
                >
                  Portal ↗
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
};
