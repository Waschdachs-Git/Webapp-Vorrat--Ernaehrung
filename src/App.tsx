import { type ReactNode, Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  Navigate,
  Route,
  Routes,
  useLocation,
} from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  db,
  PROFILE_ID,
  ensureSeeded,
  backfillCategories,
} from '@/db/database';
import { migrateLegacyDatabase } from '@/db/transfer';
import { settleLoginStash } from '@/db/loginStash';
import { useTheme } from '@/hooks/useTheme';
import { SideNav, TabBar } from '@/components/TabBar';
import { UndoToastProvider } from '@/components/UndoToast';
import { CloudLoginSheet } from '@/components/CloudLoginSheet';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { reloadNow, useUpdateReady } from '@/lib/appUpdate';
import { Today } from '@/pages/Today';
import { Inventory } from '@/pages/Inventory';
import { Onboarding } from '@/pages/Onboarding';

// Heute and Vorrat are the everyday tabs and ship in the main bundle; the
// rest load on demand and are prefetched once the app is idle.
const loadShopping = () => import('@/pages/Shopping');
const loadRecipes = () => import('@/pages/Recipes');
const loadProfile = () => import('@/pages/Profile');
const loadSettings = () => import('@/pages/Settings');
const loadTraining = () => import('@/pages/Training');
const Shopping = lazy(() => loadShopping().then((m) => ({ default: m.Shopping })));
const Recipes = lazy(() => loadRecipes().then((m) => ({ default: m.Recipes })));
const Profile = lazy(() => loadProfile().then((m) => ({ default: m.Profile })));
const Training = lazy(() => loadTraining().then((m) => ({ default: m.Training })));
const Settings = lazy(() => loadSettings().then((m) => ({ default: m.Settings })));

function prefetchPages(): void {
  const run = () => {
    void loadShopping();
    void loadRecipes();
    void loadProfile();
    void loadSettings();
    void loadTraining();
  };
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(run, { timeout: 3000 });
  } else {
    setTimeout(run, 1500);
  }
}

export function App(): ReactNode {
  useTheme();
  const [seeded, setSeeded] = useState(false);
  // Coalesce the "no profile row yet" case to null so we can tell it apart
  // from the "query still loading" case (both would otherwise be undefined).
  const profile = useLiveQuery(
    async () => (await db.profile.get(PROFILE_ID)) ?? null,
    [],
  );

  useEffect(() => {
    // Ask the browser not to evict the database under storage pressure.
    // Installed apps are usually granted this silently; a "no" changes nothing.
    navigator.storage?.persist?.().catch(() => undefined);

    // Always release the splash, even if seeding fails, so the UI never hangs.
    migrateLegacyDatabase()
      .catch((err) => console.error('Migration fehlgeschlagen:', err))
      // Data parked before a login that never happened comes back here.
      .then(() => settleLoginStash())
      .catch((err) => console.error('Wiederherstellung fehlgeschlagen:', err))
      .then(() => ensureSeeded())
      // Items created before categories existed get one classified here.
      .then(() => backfillCategories())
      .catch((err) => console.error('Initialisierung fehlgeschlagen:', err))
      .finally(() => setSeeded(true));
  }, []);

  // Wait for seeding + the first profile read before deciding what to render.
  if (!seeded || profile === undefined) {
    return <SplashScreen />;
  }

  return (
    <>
      {profile === null ? (
        <Onboarding onDone={() => { /* live query re-renders automatically */ }} />
      ) : (
        <AppShell />
      )}
      {/* Login dialogs can be started from onboarding and from settings. */}
      <CloudLoginSheet />
    </>
  );
}

function AppShell(): ReactNode {
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  useEffect(prefetchPages, []);
  // All tabs share one scroll container; without this a tab would open at
  // the scroll position of the one left behind.
  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
  }, [location.pathname]);
  useEffect(() => {
    // Starter recipes, added once per account. Loaded on demand so the data
    // stays out of the main bundle.
    import('@/db/recipePack')
      .then((m) => m.ensureRecipePack())
      .catch((err) => console.error('Rezeptsammlung nicht angelegt:', err));
  }, []);

  return (
    <UndoToastProvider>
      <div className="flex h-[100dvh] flex-col md:flex-row">
        <SideNav />
        <main ref={mainRef} className="min-w-0 flex-1 overflow-y-auto pt-safe">
          <div className="mx-auto w-full max-w-3xl md:max-w-5xl md:pt-4">
          <UpdateBanner />
          {/*
          No cross-fade between tabs. AnimatePresence mode="wait" waits for the
          leaving page to report its exit, and that report gets lost when the
          page's subtree contains drag-enabled motion components (the swipe
          rows) that unmount at the same time — the old page then stays at
          opacity 0 and the new one never mounts. A fade between tabs explains
          nothing anyway (DESIGN.md: motion has to carry meaning), so the cut
          is both more robust and more correct.
        */}
        {/* A crash in one tab must not take the navigation down with it;
            keyed by path so switching tabs starts clean. */}
        <ErrorBoundary key={location.pathname} compact>
        <Suspense fallback={<div className="h-40" aria-busy="true" />}>
        <Routes location={location}>
          <Route path="/" element={<Navigate to="/heute" replace />} />
          <Route path="/heute" element={<Today />} />
          <Route path="/vorrat" element={<Inventory />} />
          <Route path="/einkauf" element={<Shopping />} />
          <Route path="/rezepte" element={<Recipes />} />
          <Route path="/training" element={<Training />} />
          <Route path="/profil" element={<Profile />} />
          <Route path="/einstellungen" element={<Settings />} />
          <Route path="*" element={<Navigate to="/heute" replace />} />
        </Routes>
        </Suspense>
        </ErrorBoundary>
          </div>
        </main>
        <div className="md:hidden">
          <TabBar />
        </div>
      </div>
    </UndoToastProvider>
  );
}

/** A new version is active; the reload waits for the user (see appUpdate). */
function UpdateBanner(): ReactNode {
  const ready = useUpdateReady();
  if (!ready) return null;
  return (
    <div
      role="status"
      className="mx-5 mb-1 mt-2 flex items-center justify-between gap-3 rounded-[12px] bg-accent-soft px-3.5 py-1.5 md:mt-0"
    >
      <p className="text-[14px] text-text">Neue Version bereit</p>
      <button
        type="button"
        onClick={reloadNow}
        className="min-h-[36px] shrink-0 text-[14px] font-semibold text-accent active:opacity-60"
      >
        Jetzt laden
      </button>
    </div>
  );
}

function SplashScreen(): ReactNode {
  return (
    <div className="flex h-[100dvh] flex-col items-center justify-center gap-3">
      <div className="h-12 w-12 animate-pulse rounded-2xl bg-accent" />
      <p className="text-[14px] text-muted">Vorrat &amp; Ernährung</p>
    </div>
  );
}
