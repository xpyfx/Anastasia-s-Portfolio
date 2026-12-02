import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { auth, checkEditorAccess } from './firebase';
import type { Lang } from './i18n';
import { initPortfolioEngine, type PortfolioEngine } from './portfolio-engine';
import {
  DEFAULT_STATIONS,
  seedDefaultStationsIfNeeded,
  seedStarterCasesIfNeeded,
  STARTER_CASES,
  subscribeOwnerCases,
  subscribeOwnerStations,
  subscribePublicCases,
  subscribePublicStations,
  type ComputerStation,
  type PortfolioCase,
} from './portfolio-store';
import { PostDetailModal } from './PostDetailModal';
import { StudioCMS } from './StudioCMS';

export default function App() {
  const engineRef = useRef<PortfolioEngine | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [accessState, setAccessState] = useState<{ authorized: boolean; isRootOwner: boolean }>({
    authorized: false,
    isRootOwner: false,
  });
  const [cases, setCases] = useState<PortfolioCase[]>(STARTER_CASES);
  const [stations, setStations] = useState<ComputerStation[]>(DEFAULT_STATIONS);
  const [adminOpen, setAdminOpen] = useState(false);
  const [detailItem, setDetailItem] = useState<PortfolioCase | null>(null);
  const [lang, setLang] = useState<Lang>(() =>
    localStorage.getItem('haldoren_lang') === 'en' ? 'en' : 'zh'
  );

  const isOwner = accessState.authorized;

  // Initialize Haldoren scene engine once
  useEffect(() => {
    const initialLang: Lang = localStorage.getItem('haldoren_lang') === 'en' ? 'en' : 'zh';
    const engine = initPortfolioEngine(initialLang, {
      onOpenAdmin: () => setAdminOpen(true),
      onOpenDetail: (item) => setDetailItem(item),
      onToggleLanguage: () => {
        setLang((prev) => (prev === 'zh' ? 'en' : 'zh'));
      },
    });
    engineRef.current = engine;

    const hash = window.location.hash;
    const params = new URLSearchParams(window.location.search);
    if (hash === '#studio' || params.get('studio') === '1') {
      setAdminOpen(true);
    }
  }, []);

  // Sync language changes to engine and storage
  useEffect(() => {
    localStorage.setItem('haldoren_lang', lang);
    document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en';
    engineRef.current?.setLanguage(lang);
  }, [lang]);

  // Pause background stage scroll/keyboard when CMS or detail modal is open
  useEffect(() => {
    engineRef.current?.setModalOpen(adminOpen || detailItem !== null);
  }, [adminOpen, detailItem]);

  // Listen to Firebase Auth state & verify access against owner/editors rules
  useEffect(() => {
    return onAuthStateChanged(auth, async (nextUser) => {
      if (!nextUser) {
        setUser(null);
        setAccessState({ authorized: false, isRootOwner: false });
        return;
      }

      const access = await checkEditorAccess(nextUser);
      if (!access.authorized) {
        await signOut(auth);
        setUser(null);
        setAccessState({ authorized: false, isRootOwner: false });
        return;
      }

      setUser(nextUser);
      setAccessState(access);

      if (access.isRootOwner) {
        await Promise.all([
          seedStarterCasesIfNeeded(nextUser.uid, false).catch(() => false),
          seedDefaultStationsIfNeeded(nextUser.uid, false).catch(() => {}),
        ]);
      }
    });
  }, []);

  // Subscribe to Firestore portfolio cases
  useEffect(() => {
    const unsub = isOwner
      ? subscribeOwnerCases(
          (items) => {
            const list = items.length > 0 ? items : STARTER_CASES;
            setCases(list);
            const pub = list.filter((c) => c.published);
            engineRef.current?.setCases(pub.length > 0 ? pub : STARTER_CASES);
          },
          () => {
            setCases(STARTER_CASES);
            engineRef.current?.setCases(STARTER_CASES);
          }
        )
      : subscribePublicCases(
          (items) => {
            const list = items.length > 0 ? items : STARTER_CASES;
            setCases(list);
            engineRef.current?.setCases(list);
          },
          () => {
            setCases(STARTER_CASES);
            engineRef.current?.setCases(STARTER_CASES);
          }
        );

    return () => unsub();
  }, [isOwner]);

  // Subscribe to Firestore computer stations (ordered 1..4)
  useEffect(() => {
    const unsub = isOwner
      ? subscribeOwnerStations(
          (items) => {
            const list = items.length > 0 ? items : DEFAULT_STATIONS;
            setStations(list);
            const vis = list.filter((s) => s.visible);
            engineRef.current?.setStations(vis.length > 0 ? vis : DEFAULT_STATIONS);
          },
          () => {
            setStations(DEFAULT_STATIONS);
            engineRef.current?.setStations(DEFAULT_STATIONS);
          }
        )
      : subscribePublicStations(
          (items) => {
            const list = items.length > 0 ? items : DEFAULT_STATIONS;
            setStations(list);
            engineRef.current?.setStations(list);
          },
          () => {
            setStations(DEFAULT_STATIONS);
            engineRef.current?.setStations(DEFAULT_STATIONS);
          }
        );

    return () => unsub();
  }, [isOwner]);

  return (
    <>
      <StudioCMS
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        onOpenSelf={() => setAdminOpen(true)}
        user={user}
        isOwner={isOwner}
        isRootOwner={accessState.isRootOwner}
        cases={cases}
        stations={stations}
        onCaseDeleted={(deletedId) => {
          setCases((prev) => {
            const filtered = prev.filter((c) => c.id !== deletedId);
            const next = filtered.length > 0 ? filtered : STARTER_CASES;
            const pub = next.filter((c) => c.published);
            engineRef.current?.setCases(pub.length > 0 ? pub : STARTER_CASES);
            return next;
          });
        }}
        onPreviewCase={(caseId) => {
          void engineRef.current?.jumpToCase(caseId);
        }}
        onPreviewStation={(stationId) => {
          void engineRef.current?.jumpToStation(stationId);
        }}
      />
      <PostDetailModal item={detailItem} lang={lang} onClose={() => setDetailItem(null)} />
    </>
  );
}
