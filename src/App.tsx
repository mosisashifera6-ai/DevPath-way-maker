import React from 'react';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { Navbar } from './components/Navbar.tsx';
import { SidebarLayout } from './components/SidebarLayout.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { AuthPage } from './pages/AuthPage.tsx';
import { OnboardingPage } from './pages/OnboardingPage.tsx';
import { CareerExplorerPage } from './pages/CareerExplorerPage.tsx';
import { CareerDetailPage } from './pages/CareerDetailPage.tsx';
import { RoadmapsPage } from './pages/RoadmapsPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { PlannerPage } from './pages/PlannerPage.tsx';
import { ResourcesPage } from './pages/ResourcesPage.tsx';
import { ProjectsPage } from './pages/ProjectsPage.tsx';
import { MentorPage } from './pages/MentorPage.tsx';
import { OpportunitiesPage } from './pages/OpportunitiesPage.tsx';
import { CertificationsPage } from './pages/CertificationsPage.tsx';
import { VaultPage } from './pages/VaultPage.tsx';
import { ChannelsPage } from './pages/ChannelsPage.tsx';
import { ProgrammerGuidePage } from './pages/ProgrammerGuidePage.tsx';
import { CommunityPage, CareerPrepPage } from './pages/CommunityAndCareerPrep.tsx';
import {
  AnalyticsPage,
  MyCareerPage,
  SettingsPage,
  SubscriptionPage,
} from './pages/AnalyticsSubscriptionSettings.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import {
  AboutPage,
  ContactPage,
  PricingPage,
  PrivacyPage,
  TermsPage,
} from './pages/InfoPages.tsx';

const WORKSPACE_PREFIXES = [
  '/dashboard',
  '/my-career',
  '/roadmaps',
  '/planner',
  '/mentor',
  '/programmer-guide',
  '/projects',
  '/vault',
  '/community',
  '/career-prep',
  '/analytics',
  '/subscription',
  '/settings',
  '/admin',
];

const AppRouter: React.FC = () => {
  const { route, firebaseUser, authReady, navigate, catalogError, refreshCatalog } = useApp();

  if (catalogError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F8FC] p-6 dark:bg-[#0B1120]">
        <div className="max-w-md rounded-xl border border-red-200 bg-white p-6 text-center dark:border-red-900 dark:bg-[#11192E]">
          <h1 className="font-display text-lg font-bold text-[#10172A] dark:text-white">
            Unable to Connect to Platform Catalog
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{catalogError}</p>
          <button
            type="button"
            onClick={() => void refreshCatalog()}
            className="mt-4 rounded-lg bg-[#635BDB] px-4 py-2 text-xs font-semibold text-white"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  const isWorkspaceRoute = WORKSPACE_PREFIXES.some((prefix) => route.startsWith(prefix));

  // Protect learner & admin workspace routes
  if (isWorkspaceRoute && authReady && !firebaseUser) {
    return (
      <div className="min-h-screen bg-[#F7F8FC] dark:bg-[#0B1120]">
        <Navbar />
        <div className="mx-auto max-w-md px-4 pt-12 text-center">
          <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">
            Sign in to access your personalized learning workspace.
          </p>
        </div>
        <AuthPage initialMode="login" />
      </div>
    );
  }

  if (isWorkspaceRoute) {
    let breadcrumb = 'Dashboard';
    let content: React.ReactNode = <DashboardPage />;

    if (route.startsWith('/my-career')) {
      breadcrumb = 'My Career';
      content = <MyCareerPage />;
    } else if (route.startsWith('/roadmaps')) {
      breadcrumb = 'Roadmaps';
      content = <RoadmapsPage />;
    } else if (route.startsWith('/planner')) {
      breadcrumb = 'Daily Planner';
      content = <PlannerPage />;
    } else if (route.startsWith('/mentor')) {
      breadcrumb = 'AI Learning Mentor';
      content = <MentorPage />;
    } else if (route.startsWith('/programmer-guide')) {
      breadcrumb = 'Programmer Rules & Order';
      content = <ProgrammerGuidePage />;
    } else if (route.startsWith('/projects')) {
      breadcrumb = 'Projects & Portfolio';
      content = <ProjectsPage />;
    } else if (route.startsWith('/vault')) {
      breadcrumb = 'Credential Vault';
      content = <VaultPage />;
    } else if (route.startsWith('/community')) {
      breadcrumb = 'Community';
      content = <CommunityPage />;
    } else if (route.startsWith('/career-prep')) {
      breadcrumb = 'Career Preparation';
      content = <CareerPrepPage />;
    } else if (route.startsWith('/analytics')) {
      breadcrumb = 'Progress Analytics';
      content = <AnalyticsPage />;
    } else if (route.startsWith('/subscription')) {
      breadcrumb = 'Subscription';
      content = <SubscriptionPage />;
    } else if (route.startsWith('/settings')) {
      breadcrumb = 'Settings';
      content = <SettingsPage />;
    } else if (route.startsWith('/admin')) {
      breadcrumb = 'Admin Console';
      content = <AdminPage />;
    }

    return <SidebarLayout breadcrumb={breadcrumb}>{content}</SidebarLayout>;
  }

  // Public & Auth Routes
  let page: React.ReactNode;
  if (route === '/' || route === '') {
    page = <HomePage />;
  } else if (route === '/careers') {
    page = <CareerExplorerPage />;
  } else if (route.startsWith('/careers/')) {
    const slug = route.replace('/careers/', '').split('?')[0];
    page = <CareerDetailPage slug={slug} />;
  } else if (route === '/resources') {
    page = firebaseUser ? (
      <SidebarLayout breadcrumb="Learning Resources">
        <ResourcesPage inWorkspace />
      </SidebarLayout>
    ) : (
      <ResourcesPage />
    );
    if (firebaseUser) return <>{page}</>;
  } else if (route === '/certifications') {
    if (firebaseUser) {
      return (
        <SidebarLayout breadcrumb="Certifications Guide">
          <CertificationsPage inWorkspace />
        </SidebarLayout>
      );
    }
    page = <CertificationsPage />;
  } else if (route === '/channels') {
    if (firebaseUser) {
      return (
        <SidebarLayout breadcrumb="Tech Channels & Hackathons">
          <ChannelsPage inWorkspace />
        </SidebarLayout>
      );
    }
    page = <ChannelsPage />;
  } else if (route === '/opportunities') {
    if (firebaseUser) {
      return (
        <SidebarLayout breadcrumb="Opportunities">
          <OpportunitiesPage inWorkspace />
        </SidebarLayout>
      );
    }
    page = <OpportunitiesPage />;
  } else if (route === '/pricing') {
    page = <PricingPage />;
  } else if (route === '/about') {
    page = <AboutPage />;
  } else if (route === '/contact') {
    page = <ContactPage />;
  } else if (route === '/privacy') {
    page = <PrivacyPage />;
  } else if (route === '/terms') {
    page = <TermsPage />;
  } else if (route === '/login') {
    page = <AuthPage initialMode="login" />;
  } else if (route === '/register') {
    page = <AuthPage initialMode="register" />;
  } else if (route === '/reset-password') {
    page = <AuthPage initialMode="reset" />;
  } else if (route === '/onboarding') {
    page = <OnboardingPage />;
  } else {
    page = (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-[#10172A] dark:text-white">Page Not Found</h1>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mt-4 rounded-lg bg-[#635BDB] px-4 py-2 text-sm font-semibold text-white"
        >
          Return Home
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8FC] text-[#202A3B] dark:bg-[#0B1120] dark:text-slate-100">
      <Navbar />
      {page}
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
}
