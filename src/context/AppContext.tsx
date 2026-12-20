import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../lib/firebase';
import { DEFAULT_IMAGES } from '../lib/media';
import type {
  OCProfile,
  PageRoute,
  PlayerNotification,
  PlayerOCLink,
  PlayerSession,
  PlayerWallet,
  SiteAppearance,
} from '../types/showbiz';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'neutral' | 'success' | 'error';
}

interface WaterArmyPrefill {
  targetType: 'social' | 'confession' | 'other';
  targetId: string;
  targetPreview: string;
}

interface AppContextValue {
  route: PageRoute;
  navigate: (next: PageRoute) => void;
  authReady: boolean;
  firebaseUser: User | null;
  isAdmin: boolean;
  playerSession: PlayerSession | null;
  playerWallet: PlayerWallet | null;
  playerOCs: PlayerOCLink[];
  approvedOCs: OCProfile[];
  playerNotifications: PlayerNotification[];
  unreadNotifCount: number;
  appearance: SiteAppearance;
  authModalOpen: boolean;
  authModalTab: 'player' | 'admin';
  openAuthModal: (tab?: 'player' | 'admin') => void;
  closeAuthModal: () => void;
  signInAdminGoogle: () => Promise<void>;
  signOutAll: () => Promise<void>;
  registerPlayer: (username: string, password: string) => Promise<void>;
  loginPlayer: (username: string, password: string) => Promise<void>;
  refreshPlayerData: (sessionOverride?: PlayerSession) => Promise<void>;
  refreshApprovedOCs: () => Promise<void>;
  refreshAppearance: () => Promise<void>;
  notify: (text: string, tone?: 'neutral' | 'success' | 'error') => void;
  toasts: ToastMessage[];
  dismissToast: (id: number) => void;
  waterArmyPrefill: WaterArmyPrefill | null;
  openWaterArmyForTarget: (prefill: WaterArmyPrefill) => void;
  clearWaterArmyPrefill: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const DEFAULT_APPEARANCE: SiteAppearance = {
  heroImage: DEFAULT_IMAGES.hero,
  archivesImage: DEFAULT_IMAGES.archives,
  socialImage: DEFAULT_IMAGES.social,
  releasesImage: DEFAULT_IMAGES.releases,
  missionsImage: DEFAULT_IMAGES.missions,
  treasuryImage: DEFAULT_IMAGES.treasury,
  siteSubtitle:
    'Hệ thống lưu trữ hồ sơ nghệ sĩ, doanh nghiệp, mạng xã hội nhân vật và điều phối giới giải trí bảo mật tuyệt đối.',
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<PageRoute>('home');
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [playerSession, setPlayerSession] = useState<PlayerSession | null>(null);
  const [playerWallet, setPlayerWallet] = useState<PlayerWallet | null>(null);
  const [playerOCs, setPlayerOCs] = useState<PlayerOCLink[]>([]);
  const [approvedOCs, setApprovedOCs] = useState<OCProfile[]>([]);
  const [playerNotifications, setPlayerNotifications] = useState<PlayerNotification[]>([]);
  const [appearance, setAppearance] = useState<SiteAppearance>(DEFAULT_APPEARANCE);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'player' | 'admin'>('player');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [waterArmyPrefill, setWaterArmyPrefill] = useState<WaterArmyPrefill | null>(null);

  const isAdmin =
    Boolean(firebaseUser) &&
    firebaseUser?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase() &&
    firebaseUser?.emailVerified === true;

  const notify = useCallback((text: string, tone: 'neutral' | 'success' | 'error' = 'neutral') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const navigate = useCallback((next: PageRoute) => {
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openAuthModal = useCallback((tab: 'player' | 'admin' = 'player') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const openWaterArmyForTarget = useCallback((prefill: WaterArmyPrefill) => {
    setWaterArmyPrefill(prefill);
    setRoute('water_army');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const clearWaterArmyPrefill = useCallback(() => {
    setWaterArmyPrefill(null);
  }, []);

  const refreshAppearance = useCallback(async () => {
    try {
      const snap = await getDoc(doc(db, 'site_settings', 'appearance'));
      if (snap.exists()) {
        const data = snap.data() as SiteAppearance;
        setAppearance({
          heroImage: data.heroImage || DEFAULT_IMAGES.hero,
          archivesImage: data.archivesImage || DEFAULT_IMAGES.archives,
          socialImage: data.socialImage || DEFAULT_IMAGES.social,
          releasesImage: data.releasesImage || DEFAULT_IMAGES.releases,
          missionsImage: data.missionsImage || DEFAULT_IMAGES.missions,
          treasuryImage: data.treasuryImage || DEFAULT_IMAGES.treasury,
          siteSubtitle: data.siteSubtitle || DEFAULT_APPEARANCE.siteSubtitle,
          updatedAt: data.updatedAt,
        });
      }
    } catch (error) {
      console.error('Could not load appearance settings:', error);
    }
  }, []);

  const refreshApprovedOCs = useCallback(async () => {
    try {
      const q = query(
        collection(db, 'oc_profiles'),
        where('status', '==', 'approved'),
        limit(120)
      );
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => d.data() as OCProfile);
      list.sort((a, b) => a.displayName.localeCompare(b.displayName, 'vi'));
      setApprovedOCs(list);
    } catch (error) {
      console.error('Could not load approved OCs:', error);
    }
  }, []);

  const refreshPlayerData = useCallback(
    async (sessionOverride?: PlayerSession) => {
      const active = sessionOverride || playerSession;
      if (!active) {
        setPlayerWallet(null);
        setPlayerOCs([]);
        setPlayerNotifications([]);
        return;
      }
      try {
        const walletSnap = await getDoc(doc(db, 'player_wallets', active.playerId));
        if (walletSnap.exists()) {
          setPlayerWallet(walletSnap.data() as PlayerWallet);
        }

        const ocSnap = await getDocs(
          query(collection(db, 'player_oc_links', active.playerId, 'ocs'), limit(30))
        );
        const links = ocSnap.docs.map((d) => d.data() as PlayerOCLink);
        setPlayerOCs(links);

        const notifSnap = await getDocs(
          query(
            collection(db, 'player_notifications', active.playerId, 'items'),
            orderBy('createdAt', 'desc'),
            limit(30)
          )
        );
        setPlayerNotifications(
          notifSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<PlayerNotification, 'id'>),
          }))
        );
      } catch (error) {
        console.error('Could not refresh player data:', error);
      }
    },
    [playerSession]
  );

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void refreshAppearance();
    void refreshApprovedOCs();
  }, [authReady, refreshAppearance, refreshApprovedOCs]);

  const signInAdminGoogle = useCallback(async () => {
    try {
      const res = await signInWithPopup(auth, googleProvider);
      const email = res.user.email?.toLowerCase() || '';
      if (email !== ADMIN_EMAIL.toLowerCase()) {
        await signOut(auth);
        notify(
          `Tài khoản ${email || 'này'} không có quyền Quản trị. Chỉ duy nhất ${ADMIN_EMAIL} được phép truy cập khu vực Quản trị.`,
          'error'
        );
        return;
      }
      notify('Đã đăng nhập quyền Quản trị tối cao thành công.', 'success');
      setAuthModalOpen(false);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Không thể đăng nhập Google.';
      notify(msg, 'error');
    }
  }, [notify]);

  const signOutAll = useCallback(async () => {
    if (firebaseUser) {
      await signOut(auth);
    }
    setPlayerSession(null);
    setPlayerWallet(null);
    setPlayerOCs([]);
    setPlayerNotifications([]);
    notify('Đã đăng xuất an toàn.', 'neutral');
    if (route === 'tax_salary' || route === 'stats_random' || route === 'account') {
      setRoute('home');
    }
  }, [firebaseUser, notify, route]);

  const registerPlayer = useCallback(
    async (username: string, password: string) => {
      const clean = username.trim();
      if (!/^[a-zA-Z0-9_]{3,32}$/.test(clean)) {
        throw new Error('Tên đăng nhập gồm 3–32 ký tự, chỉ dùng chữ không dấu, số và dấu gạch dưới (_).');
      }
      if (password.length < 6) {
        throw new Error('Mật khẩu cần tối thiểu 6 ký tự.');
      }
      const lower = clean.toLowerCase();

      // Check existing username first
      const existingSnap = await getDoc(doc(db, 'player_credentials', lower));
      if (existingSnap.exists()) {
        throw new Error('Tên đăng nhập này đã có người sử dụng. Vui lòng chọn tên khác.');
      }

      const resp = await fetch('/api/auth/prepare-registration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: clean, password }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'Không thể tạo tài khoản.');
      }

      try {
        await setDoc(doc(db, 'player_credentials', data.usernameLower), {
          usernameLower: data.usernameLower,
          displayUsername: data.displayUsername,
          playerId: data.playerId,
          passwordHash: data.passwordHash,
          passwordSalt: data.passwordSalt,
          createdAt: serverTimestamp(),
        });

        await setDoc(doc(db, 'player_wallets', data.playerId), {
          playerId: data.playerId,
          usernameLower: data.usernameLower,
          balance: 0,
          totalSalary: 0,
          totalTaxPaid: 0,
          totalWaterArmySpent: 0,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, 'player_credentials');
      }

      const session: PlayerSession = {
        playerId: data.playerId,
        usernameLower: data.usernameLower,
        displayUsername: data.displayUsername,
        sessionToken: data.sessionToken,
      };
      setPlayerSession(session);
      await refreshPlayerData(session);
      notify(`Đăng ký thành công tài khoản ${data.displayUsername}.`, 'success');
      setAuthModalOpen(false);
    },
    [notify, refreshPlayerData]
  );

  const loginPlayer = useCallback(
    async (username: string, password: string) => {
      const clean = username.trim();
      if (!/^[a-zA-Z0-9_]{3,32}$/.test(clean)) {
        throw new Error('Tên đăng nhập không hợp lệ.');
      }
      const lower = clean.toLowerCase();
      const credSnap = await getDoc(doc(db, 'player_credentials', lower));
      if (!credSnap.exists()) {
        throw new Error('Tên đăng nhập hoặc mật khẩu không chính xác.');
      }
      const cred = credSnap.data();

      const resp = await fetch('/api/auth/verify-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: clean,
          password,
          storedHash: cred.passwordHash,
          storedSalt: cred.passwordSalt,
          playerId: cred.playerId,
          displayUsername: cred.displayUsername,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.verified) {
        throw new Error(data.error || 'Tên đăng nhập hoặc mật khẩu không chính xác.');
      }

      const session: PlayerSession = {
        playerId: cred.playerId,
        usernameLower: cred.usernameLower,
        displayUsername: cred.displayUsername,
        sessionToken: data.sessionToken,
      };
      setPlayerSession(session);
      await refreshPlayerData(session);
      notify(`Chào mừng trở lại, ${cred.displayUsername}.`, 'success');
      setAuthModalOpen(false);
    },
    [notify, refreshPlayerData]
  );

  const unreadNotifCount = playerNotifications.filter((n) => !n.isRead).length;

  return (
    <AppContext.Provider
      value={{
        route,
        navigate,
        authReady,
        firebaseUser,
        isAdmin,
        playerSession,
        playerWallet,
        playerOCs,
        approvedOCs,
        playerNotifications,
        unreadNotifCount,
        appearance,
        authModalOpen,
        authModalTab,
        openAuthModal,
        closeAuthModal,
        signInAdminGoogle,
        signOutAll,
        registerPlayer,
        loginPlayer,
        refreshPlayerData,
        refreshApprovedOCs,
        refreshAppearance,
        notify,
        toasts,
        dismissToast,
        waterArmyPrefill,
        openWaterArmyForTarget,
        clearWaterArmyPrefill,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
