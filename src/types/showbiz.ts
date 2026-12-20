import type { Timestamp } from 'firebase/firestore';

export type OCType = 'artist' | 'business' | 'other';
export type OCStatus = 'pending' | 'approved' | 'rejected';

export type ProductCategory =
  | 'music'
  | 'film'
  | 'mv_trailer'
  | 'film_trailer'
  | 'variety_show'
  | 'event'
  | 'magazine'
  | 'brand'
  | 'weekly';

export type ConfessionCategory = 'tang_boc' | 'ha_be' | 'tam_su' | 'tin_don';
export type MissionCategory = 'personal' | 'business' | 'artist' | 'event' | 'general';
export type AnnouncementCategory = 'general' | 'rules' | 'event' | 'economy' | 'urgent';
export type WaterArmyDirection = 'tang_boc' | 'ha_be' | 'dinh_huong';
export type LedgerEntryType = 'salary' | 'bonus' | 'tax' | 'penalty' | 'water_army';

export type PageRoute =
  | 'home'
  | 'archives'
  | 'register'
  | 'stats_random'
  | 'social'
  | 'confession'
  | 'products'
  | 'missions'
  | 'announcements'
  | 'water_army'
  | 'tax_salary'
  | 'account';

export interface SiteAppearance {
  heroImage?: string;
  archivesImage?: string;
  socialImage?: string;
  releasesImage?: string;
  missionsImage?: string;
  treasuryImage?: string;
  siteSubtitle: string;
  updatedAt?: Timestamp;
}

export interface PlayerSession {
  playerId: string;
  usernameLower: string;
  displayUsername: string;
  sessionToken: string;
}

export interface PlayerWallet {
  playerId: string;
  usernameLower: string;
  balance: number;
  totalSalary: number;
  totalTaxPaid: number;
  totalWaterArmySpent: number;
  updatedAt?: Timestamp;
}

export interface PlayerNotification {
  id: string;
  playerId: string;
  title: string;
  message: string;
  category: 'water_army' | 'tax_salary' | 'profile' | 'system';
  isRead: boolean;
  createdAt?: Timestamp;
}

export interface ArtistStatRoll {
  rollCode: string;
  targetLabel: string;
  beauty: number;
  vocal: number;
  dance: number;
  acting: number;
  charisma: number;
  initialPopularity: number;
  luck: number;
  resources: number;
  totalScore: number;
  tier: 'S' | 'A' | 'B' | 'C' | 'R';
  claimed: boolean;
  claimedByOcId?: string;
  rolledAt?: Timestamp;
}

export interface OCProfile {
  ocId: string;
  type: OCType;
  status: OCStatus;
  displayName: string;
  avatarUrl?: string;
  coverUrl?: string;
  realName?: string;
  stageName?: string;
  gender?: string;
  age?: string;
  debutDate?: string;
  agency?: string;
  characterSummary?: string;
  achievements?: string;
  avatarOriginConfirm?: boolean;
  statRollCode?: string;
  statsSnapshot?: {
    beauty: number;
    vocal: number;
    dance: number;
    acting: number;
    charisma: number;
    initialPopularity: number;
    luck: number;
    resources: number;
    totalScore: number;
    tier: string;
  };
  businessModel?: string;
  ownerName?: string;
  district?: string;
  startingScale?: string;
  visionMission?: string;
  occupation?: string;
  adminNote?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PlayerOCLink {
  ocId: string;
  ocType: OCType;
  displayName: string;
  avatarUrl?: string;
  coverUrl?: string;
  status: OCStatus;
  statRollCode?: string;
  createdAt?: Timestamp;
}

export interface ProfileEditRequest {
  id: string;
  ocId: string;
  ocName: string;
  playerId: string;
  avatarUrl?: string;
  coverUrl?: string;
  summaryNote?: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: Timestamp;
}

export interface Announcement {
  id: string;
  title: string;
  category: AnnouncementCategory;
  content: string;
  coverUrl?: string;
  pinned: boolean;
  createdAt?: Timestamp;
}

export interface Mission {
  id: string;
  title: string;
  category: MissionCategory;
  description: string;
  reward?: string;
  deadline?: string;
  status: 'open' | 'closed';
  coverUrl?: string;
  createdAt?: Timestamp;
}

export interface MissionClaim {
  id: string;
  ocId: string;
  ocName: string;
  ocType: OCType;
  ocAvatarUrl?: string;
  comment: string;
  createdAt?: Timestamp;
}

export interface Confession {
  id: string;
  title?: string;
  category: ConfessionCategory;
  content: string;
  targetTag?: string;
  imageUrl?: string;
  boostCount: number;
  pinned: boolean;
  createdAt?: Timestamp;
}

export interface ConfessionComment {
  id: string;
  alias: string;
  content: string;
  createdAt?: Timestamp;
}

export interface SocialPost {
  id: string;
  ocId: string;
  ocName: string;
  ocType: OCType;
  ocAvatarUrl?: string;
  ocAgency?: string;
  postType?: string;
  content: string;
  hashtags?: string;
  imageUrl?: string;
  likesCount: number;
  boostCount: number;
  createdAt?: Timestamp;
}

export interface SocialComment {
  id: string;
  ocId: string;
  ocName: string;
  ocType: OCType;
  ocAvatarUrl?: string;
  content: string;
  createdAt?: Timestamp;
}

export interface ProductRelease {
  id: string;
  category: ProductCategory;
  title: string;
  ocId?: string;
  ocName: string;
  agencyOrPublisher?: string;
  releaseDate?: string;
  summary: string;
  mediaUrl?: string;
  coverUrl?: string;
  credits?: string;
  createdAt?: Timestamp;
}

export interface WaterArmyPackage {
  id: string;
  name: string;
  price: number;
  scaleDescription: string;
  effectPoints: number;
  duration: string;
  orderIndex: number;
}

export interface WaterArmyOrder {
  id: string;
  playerId: string;
  usernameDisplay: string;
  ocName?: string;
  packageId: string;
  packageName: string;
  price: number;
  effectPoints: number;
  targetType: 'social' | 'confession' | 'other';
  targetId?: string;
  targetPreview?: string;
  direction: WaterArmyDirection;
  brief: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string;
  createdAt?: Timestamp;
  resolvedAt?: Timestamp;
}

export interface TaxSalaryLedger {
  id: string;
  playerId: string;
  usernameLower: string;
  entryType: LedgerEntryType;
  amount: number;
  reason: string;
  createdAt?: Timestamp;
}

export const OC_TYPE_LABELS: Record<OCType, string> = {
  artist: 'Nghệ sĩ',
  business: 'Doanh nghiệp',
  other: 'Nghề nghiệp khác',
};

export const STATUS_LABELS: Record<OCStatus, string> = {
  pending: 'Chờ duyệt',
  approved: 'Đã duyệt',
  rejected: 'Từ chối',
};

export const PRODUCT_CATEGORY_LABELS: Record<ProductCategory, string> = {
  music: 'Âm nhạc',
  film: 'Phim ảnh',
  mv_trailer: 'Trailer âm nhạc',
  film_trailer: 'Trailer phim',
  variety_show: 'Show giải trí',
  event: 'Sự kiện',
  magazine: 'Tạp chí',
  brand: 'Thương hiệu',
  weekly: 'Tuần san',
};

export const CONFESSION_CATEGORY_LABELS: Record<ConfessionCategory, string> = {
  tang_boc: 'Tâng bốc',
  ha_be: 'Hạ bệ',
  tam_su: 'Tâm sự',
  tin_don: 'Tin đồn',
};

export const MISSION_CATEGORY_LABELS: Record<MissionCategory, string> = {
  personal: 'Cá nhân',
  business: 'Doanh nghiệp',
  artist: 'Nghệ sĩ',
  event: 'Sự kiện',
  general: 'Tổng hợp',
};

export const ANNOUNCEMENT_CATEGORY_LABELS: Record<AnnouncementCategory, string> = {
  general: 'Thông báo chung',
  rules: 'Nội quy & Điều khoản',
  event: 'Sự kiện',
  economy: 'Thuế & Kinh tế',
  urgent: 'Khẩn cấp',
};

export const DIRECTION_LABELS: Record<WaterArmyDirection, string> = {
  tang_boc: 'Tâng bốc / Tẩy trắng',
  ha_be: 'Hạ bệ / Phản ứng trái chiều',
  dinh_huong: 'Định hướng dư luận trung lập',
};

export const LEDGER_TYPE_LABELS: Record<LedgerEntryType, string> = {
  salary: 'Phát lương',
  bonus: 'Thưởng dự án',
  tax: 'Thu thuế',
  penalty: 'Phí phạt',
  water_army: 'Phí thủy quân',
};

export function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-5);
  return `${prefix}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('vi-VN').format(Math.round(amount)) + ' đ';
}

export function formatDateVi(ts?: Timestamp): string {
  if (!ts) return 'Vừa xong';
  try {
    const d = ts.toDate();
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return 'Vừa xong';
  }
}
