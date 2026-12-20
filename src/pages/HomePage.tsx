import { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { collection, getCountFromServer, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db } from '../lib/firebase';
import { DEFAULT_IMAGES } from '../lib/media';
import { ANNOUNCEMENT_CATEGORY_LABELS, formatDateVi, type Announcement, type PageRoute } from '../types/showbiz';
import { SafeImage } from '../components/ArchivalUI';

interface DirectoryModule {
  index: string;
  route: PageRoute;
  title: string;
  description: string;
  imageKey: 'archivesImage' | 'socialImage' | 'releasesImage' | 'missionsImage' | 'treasuryImage';
  note: string;
}

const DIRECTORY_MODULES: DirectoryModule[] = [
  {
    index: '01',
    route: 'archives',
    title: 'Kho Lưu Trữ Hồ Sơ',
    description: 'Tra cứu toàn bộ nghệ sĩ, doanh nghiệp và nhân sự nghề nghiệp khác đã được Quản trị xác nhận báo danh.',
    imageKey: 'archivesImage',
    note: 'Tách biệt hoàn toàn thông tin thật',
  },
  {
    index: '02',
    route: 'social',
    title: 'Mạng Xã Hội & Confession',
    description: 'Không gian cập nhật trạng thái chỉ hiển thị nhân vật (OC) và hòm thư ẩn danh tâng bốc, hạ bệ, tin đồn.',
    imageKey: 'socialImage',
    note: 'Hỗ trợ gửi yêu cầu thuê thủy quân',
  },
  {
    index: '03',
    route: 'products',
    title: 'Sản Phẩm & Ấn Phẩm',
    description: 'Cập nhật âm nhạc, phim ảnh, trailer, show giải trí, sự kiện, tạp chí, thương hiệu và tuần san kèm mẫu đăng bài.',
    imageKey: 'releasesImage',
    note: '9 hạng mục phát hành chuẩn',
  },
  {
    index: '04',
    route: 'missions',
    title: 'Nhiệm Vụ & Chỉ Số Nghệ Sĩ',
    description: 'Bảng nhiệm vụ chính thức từ Quản trị và phòng quay chỉ số nghệ sĩ ngẫu nhiên trước khi lập hồ sơ.',
    imageKey: 'missionsImage',
    note: 'OC đã duyệt có thể bình luận nhận nhiệm vụ',
  },
  {
    index: '05',
    route: 'water_army',
    title: 'Thủy Quân & Thuế Lương',
    description: 'Bảng giá gói thuê thủy quân, nộp hồ sơ mật gửi Quản trị và sổ cái thu thuế / phát lương dành riêng cho Quản trị.',
    imageKey: 'treasuryImage',
    note: 'Danh sách người thuê được bảo mật tuyệt đối',
  },
];

export function HomePage() {
  const { navigate, appearance, isAdmin, openAuthModal, playerSession } = useApp();
  const [counts, setCounts] = useState({
    artists: 0,
    businesses: 0,
    others: 0,
    products: 0,
  });
  const [latestAnnouncements, setLatestAnnouncements] = useState<Announcement[]>([]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [a, b, o, p] = await Promise.all([
          getCountFromServer(
            query(collection(db, 'oc_profiles'), where('status', '==', 'approved'), where('type', '==', 'artist'))
          ),
          getCountFromServer(
            query(collection(db, 'oc_profiles'), where('status', '==', 'approved'), where('type', '==', 'business'))
          ),
          getCountFromServer(
            query(collection(db, 'oc_profiles'), where('status', '==', 'approved'), where('type', '==', 'other'))
          ),
          getCountFromServer(collection(db, 'products')),
        ]);
        if (active) {
          setCounts({
            artists: a.data().count,
            businesses: b.data().count,
            others: o.data().count,
            products: p.data().count,
          });
        }
        const annSnap = await getDocs(
          query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(3))
        );
        if (active) {
          setLatestAnnouncements(
            annSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Announcement, 'id'>) }))
          );
        }
      } catch (err) {
        console.error('Home summary fetch:', err);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  const imageMap: Record<DirectoryModule['imageKey'], string> = {
    archivesImage: appearance.archivesImage || DEFAULT_IMAGES.archives,
    socialImage: appearance.socialImage || DEFAULT_IMAGES.social,
    releasesImage: appearance.releasesImage || DEFAULT_IMAGES.releases,
    missionsImage: appearance.missionsImage || DEFAULT_IMAGES.missions,
    treasuryImage: appearance.treasuryImage || DEFAULT_IMAGES.treasury,
  };

  return (
    <div className="animate-subtle-fade">
      {/* Split Editorial Hero */}
      <section className="border-b border-[#E2DDD4] bg-[#F5F2EB]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12 lg:py-16">
          <div className="grid lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between gap-8">
              <div className="space-y-5">
                <p className="text-xs uppercase tracking-[0.16em] text-[#78613B] font-medium">
                  Cổng lưu trữ & điều phối giới giải trí
                </p>
                <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.35rem] leading-[1.08] text-[#1C1917] tracking-tight">
                  Lâm Thành Viện Lưu Trữ
                </h1>
                <p className="text-sm sm:text-base text-[#57534E] leading-relaxed max-w-md">
                  {appearance.siteSubtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('register')}
                  className="inline-flex items-center gap-2 px-5 py-3 text-xs font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#8C2323] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Báo danh hồ sơ
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => navigate('archives')}
                  className="inline-flex items-center px-5 py-3 text-xs font-medium border border-[#1C1917]/25 text-[#1C1917] hover:border-[#1C1917] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Xem kho lưu trữ
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 min-h-[280px] sm:min-h-[380px] lg:min-h-[430px] overflow-hidden border border-[#DCD6C9] bg-[#EAE5DA]">
              <SafeImage
                src={appearance.heroImage || DEFAULT_IMAGES.hero}
                alt="Không gian điện ảnh và sân khấu lưu trữ Lâm Thành"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Live Archive Counts Strip (real Firestore counts — starts at 0) */}
      <section className="border-b border-[#E2DDD4] bg-white">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E2DDD4]">
          {[
            { label: 'Nghệ sĩ đã duyệt', value: counts.artists },
            { label: 'Doanh nghiệp hoạt động', value: counts.businesses },
            { label: 'Nghề nghiệp khác', value: counts.others },
            { label: 'Sản phẩm đã phát hành', value: counts.products },
          ].map((item) => (
            <div key={item.label} className="py-6 px-4 lg:px-6 flex flex-col gap-1">
              <span className="font-mono text-2xl sm:text-3xl font-medium tabular-nums text-[#1C1917]">
                {item.value}
              </span>
              <span className="text-xs text-[#78716C]">{item.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Editorial Quick Access Directory */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#E2DDD4]">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-[#78613B] mb-2">Mục lục hệ thống</p>
            <h2 className="font-serif text-3xl text-[#1C1917]">Các phân khu chuyên biệt</h2>
          </div>
          <p className="text-xs text-[#57534E] max-w-sm leading-relaxed">
            Kho dữ liệu hiện khởi tạo trống hoàn toàn — chỉ tiếp nhận hồ sơ, thông báo và ấn phẩm mới từ người chơi và Quản trị.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
          {DIRECTORY_MODULES.map((mod) => (
            <article key={mod.route} className="group flex flex-col h-full">
              <button
                type="button"
                onClick={() => navigate(mod.route)}
                className="text-left flex flex-col h-full cursor-pointer"
              >
                <div className="aspect-[4/3] w-full overflow-hidden border border-[#E2DDD4] bg-[#EFECE5] mb-5">
                  <SafeImage
                    src={imageMap[mod.imageKey]}
                    alt={mod.title}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex items-center gap-2 text-xs text-[#78613B] mb-2">
                  <span className="font-mono tabular-nums">{mod.index}</span>
                  <span aria-hidden="true">·</span>
                  <span>{mod.note}</span>
                </div>
                <h3 className="font-serif text-2xl text-[#1C1917] group-hover:text-[#8C2323] transition-colors mb-2">
                  {mod.title}
                </h3>
                <p className="text-sm text-[#57534E] leading-relaxed mb-4 flex-1">
                  {mod.description}
                </p>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1C1917] group-hover:text-[#8C2323] transition-colors">
                  Mở chuyên mục
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            </article>
          ))}

          {/* Standalone Shortcut Panel for Registration & Governance */}
          <div className="border border-[#D8D2C7] bg-[#F2EFE9] p-7 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <p className="text-xs uppercase tracking-[0.14em] text-[#78613B]">Lối tắt điều phối</p>
              <h3 className="font-serif text-2xl text-[#1C1917]">Quy trình báo danh chuẩn</h3>
              <ol className="space-y-3 text-sm text-[#44403C] leading-relaxed">
                <li>
                  <span className="font-mono text-xs text-[#78613B] mr-2">01.</span>
                  Đăng ký tài khoản người chơi bằng tên đăng nhập và mật khẩu.
                </li>
                <li>
                  <span className="font-mono text-xs text-[#78613B] mr-2">02.</span>
                  Đối với Nghệ sĩ: nhận mã quay chỉ số ngẫu nhiên từ Quản trị trước khi lập hồ sơ.
                </li>
                <li>
                  <span className="font-mono text-xs text-[#78613B] mr-2">03.</span>
                  Nộp biểu mẫu báo danh và chờ Quản trị xét duyệt vào Kho lưu trữ.
                </li>
              </ol>
            </div>
            <div className="space-y-2 pt-4 border-t border-[#DCD6C9]">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => navigate('stats_random')}
                  className="py-2.5 px-3 text-xs font-medium border border-[#1C1917]/20 bg-white text-[#1C1917] hover:border-[#1C1917] transition-colors cursor-pointer"
                >
                  Random chỉ số
                </button>
                <button
                  type="button"
                  onClick={() => navigate('confession')}
                  className="py-2.5 px-3 text-xs font-medium border border-[#1C1917]/20 bg-white text-[#1C1917] hover:border-[#1C1917] transition-colors cursor-pointer"
                >
                  Confession
                </button>
                <button
                  type="button"
                  onClick={() => navigate('announcements')}
                  className="py-2.5 px-3 text-xs font-medium border border-[#1C1917]/20 bg-white text-[#1C1917] hover:border-[#1C1917] transition-colors cursor-pointer"
                >
                  Thông báo
                </button>
                <button
                  type="button"
                  onClick={() => navigate('tax_salary')}
                  className="py-2.5 px-3 text-xs font-medium border border-[#1C1917]/20 bg-white text-[#1C1917] hover:border-[#1C1917] transition-colors cursor-pointer"
                >
                  Thuế & Lương
                </button>
              </div>
              {!isAdmin && !playerSession ? (
                <button
                  type="button"
                  onClick={() => openAuthModal('player')}
                  className="w-full py-2.5 px-4 text-xs font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#8C2323] transition-colors cursor-pointer"
                >
                  Tạo tài khoản người chơi
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {/* Latest Official Announcements Strip */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 pb-8">
        <div className="border-t border-[#E2DDD4] pt-12 grid lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4 space-y-3">
            <p className="text-xs uppercase tracking-[0.14em] text-[#78613B]">Bảng tin chính thức</p>
            <h2 className="font-serif text-3xl text-[#1C1917]">Thông báo mới nhất</h2>
            <p className="text-sm text-[#57534E] leading-relaxed">
              Chỉ duy nhất Quản trị được phép phát hành thông báo, điều khoản và lịch sự kiện toàn máy chủ.
            </p>
            <button
              type="button"
              onClick={() => navigate('announcements')}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8C2323] hover:underline pt-2 cursor-pointer"
            >
              Xem toàn bộ thông báo
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="lg:col-span-8">
            {latestAnnouncements.length === 0 ? (
              <div className="border border-[#E2DDD4] bg-white/70 px-6 py-10 text-center">
                <p className="font-serif text-lg text-[#1C1917] mb-1">Chưa có thông báo nào</p>
                <p className="text-xs text-[#78716C]">
                  Mục thông báo đang trống. Các văn bản mới từ Quản trị sẽ xuất hiện tại đây.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#E2DDD4] border-y border-[#E2DDD4]">
                {latestAnnouncements.map((ann) => (
                  <button
                    key={ann.id}
                    type="button"
                    onClick={() => navigate('announcements')}
                    className="w-full py-5 text-left hover:bg-[#F5F2EB]/60 transition-colors px-2 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 text-xs text-[#78716C] mb-1.5">
                      <span>{ANNOUNCEMENT_CATEGORY_LABELS[ann.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateVi(ann.createdAt)}</span>
                      {ann.pinned ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#8C2323] font-medium">Đã ghim</span>
                        </>
                      ) : null}
                    </div>
                    <h3 className="font-serif text-xl text-[#1C1917] mb-1">{ann.title}</h3>
                    <p className="text-sm text-[#57534E] line-clamp-2">{ann.content}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
