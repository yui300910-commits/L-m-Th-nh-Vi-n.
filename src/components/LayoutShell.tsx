import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { PageRoute } from '../types/showbiz';
import { AuthModal } from './AuthModal';

const PRIMARY_NAV: { route: PageRoute; label: string }[] = [
  { route: 'archives', label: 'Lưu trữ' },
  { route: 'social', label: 'Mạng xã hội' },
  { route: 'confession', label: 'Confession' },
  { route: 'products', label: 'Sản phẩm' },
  { route: 'missions', label: 'Nhiệm vụ' },
];

const FOOTER_DIRECTORY: { heading: string; links: { route: PageRoute; label: string }[] }[] = [
  {
    heading: 'Hồ sơ & Xuất đạo',
    links: [
      { route: 'archives', label: 'Kho lưu trữ OC' },
      { route: 'register', label: 'Báo danh hồ sơ mới' },
      { route: 'stats_random', label: 'Random chỉ số nghệ sĩ' },
      { route: 'announcements', label: 'Thông báo chính thức' },
    ],
  },
  {
    heading: 'Truyền thông & Hoạt động',
    links: [
      { route: 'social', label: 'Mạng xã hội OC' },
      { route: 'confession', label: 'Confession ẩn danh' },
      { route: 'products', label: 'Cập nhật sản phẩm' },
      { route: 'missions', label: 'Bảng nhiệm vụ' },
    ],
  },
  {
    heading: 'Điều phối & Quản trị',
    links: [
      { route: 'water_army', label: 'Thuê thủy quân' },
      { route: 'tax_salary', label: 'Thuế & Nhận lương' },
      { route: 'account', label: 'Tài khoản cá nhân' },
    ],
  },
];

export function LayoutShell({ children }: { children: React.ReactNode }) {
  const {
    route,
    navigate,
    isAdmin,
    playerSession,
    unreadNotifCount,
    openAuthModal,
    signOutAll,
    toasts,
    dismissToast,
  } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const go = (next: PageRoute) => {
    navigate(next);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF9F5] text-[#1C1917]">
      {/* Strictly 1-row, 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-40 h-16 border-b border-[#E2DDD4] bg-[#FBF9F5]/95 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => go('home')}
            className="font-serif text-xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Lâm Thành
          </button>

          {/* Zone 2: 5 single-line navigation links */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#57534E]">
            {PRIMARY_NAV.map((item) => (
              <button
                key={item.route}
                type="button"
                onClick={() => go(item.route)}
                className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  route === item.route
                    ? 'text-[#1C1917] after:content-[""] after:absolute after:left-0 after:right-0 after:bottom-0 after:h-[1.5px] after:bg-[#8C2323]'
                    : 'hover:text-[#1C1917]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            {isAdmin || playerSession ? (
              <button
                type="button"
                onClick={() => go('account')}
                className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#8C2323] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isAdmin
                  ? 'Quản trị'
                  : unreadNotifCount > 0
                  ? `Tài khoản (${unreadNotifCount})`
                  : 'Tài khoản'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal('player')}
                className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#8C2323] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Đăng nhập
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Mở danh mục"
              className="p-2 text-[#1C1917] lg:hidden shrink-0"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile full directory drawer */}
      {mobileOpen ? (
        <div className="lg:hidden fixed inset-x-0 top-16 bottom-0 z-30 bg-[#FBF9F5] border-t border-[#E2DDD4] overflow-y-auto px-6 py-6">
          <div className="space-y-6">
            <div>
              <p className="text-xs uppercase tracking-[0.12em] text-[#78613B] mb-3">Danh mục chính</p>
              <div className="grid grid-cols-1 divide-y divide-[#E2DDD4]">
                {[
                  { route: 'home' as PageRoute, label: 'Trang chủ' },
                  { route: 'archives' as PageRoute, label: 'Kho lưu trữ OC' },
                  { route: 'register' as PageRoute, label: 'Báo danh hồ sơ' },
                  { route: 'stats_random' as PageRoute, label: 'Random chỉ số nghệ sĩ' },
                  { route: 'social' as PageRoute, label: 'Mạng xã hội OC' },
                  { route: 'confession' as PageRoute, label: 'Confession ẩn danh' },
                  { route: 'products' as PageRoute, label: 'Sản phẩm & Phát hành' },
                  { route: 'missions' as PageRoute, label: 'Bảng nhiệm vụ' },
                  { route: 'announcements' as PageRoute, label: 'Thông báo' },
                  { route: 'water_army' as PageRoute, label: 'Thuê thủy quân' },
                  { route: 'tax_salary' as PageRoute, label: 'Thuế & Nhận lương' },
                ].map((link) => (
                  <button
                    key={link.route}
                    type="button"
                    onClick={() => go(link.route)}
                    className={`py-3 text-left text-sm font-medium ${
                      route === link.route ? 'text-[#8C2323]' : 'text-[#1C1917]'
                    }`}
                  >
                    {link.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 space-y-2.5">
              {isAdmin || playerSession ? (
                <>
                  <button
                    type="button"
                    onClick={() => go('account')}
                    className="w-full py-2.5 px-4 text-sm font-medium bg-[#1C1917] text-[#FBF9F5]"
                  >
                    {isAdmin ? 'Mở bảng Quản trị' : `Tài khoản: ${playerSession?.displayUsername}`}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      void signOutAll();
                      setMobileOpen(false);
                    }}
                    className="w-full py-2.5 px-4 text-sm font-medium border border-[#D8D2C7] text-[#1C1917]"
                  >
                    Đăng xuất
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      openAuthModal('player');
                      setMobileOpen(false);
                    }}
                    className="w-full py-2.5 px-4 text-sm font-medium bg-[#1C1917] text-[#FBF9F5]"
                  >
                    Đăng nhập người chơi
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      openAuthModal('admin');
                      setMobileOpen(false);
                    }}
                    className="w-full py-2.5 px-4 text-sm font-medium border border-[#8C2323] text-[#8C2323]"
                  >
                    Đăng nhập Quản trị
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {/* Main content */}
      <main className="flex-1">{children}</main>

      {/* Editorial Footer containing the complete secondary directory */}
      <footer className="border-t border-[#E2DDD4] bg-[#F2EFE9] mt-16">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
            <div className="md:col-span-4 space-y-3">
              <button
                type="button"
                onClick={() => go('home')}
                className="font-serif text-2xl font-semibold text-[#1C1917]"
              >
                Lâm Thành
              </button>
              <p className="text-xs text-[#57534E] leading-relaxed max-w-xs">
                Viện lưu trữ và điều phối hoạt động giới giải trí. Dữ liệu danh tính thật của người chơi được tách biệt hoàn toàn khỏi nhân vật.
              </p>
            </div>
            <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-8">
              {FOOTER_DIRECTORY.map((group) => (
                <div key={group.heading} className="space-y-3">
                  <h4 className="text-xs uppercase tracking-[0.1em] font-semibold text-[#78613B]">
                    {group.heading}
                  </h4>
                  <ul className="space-y-2">
                    {group.links.map((l) => (
                      <li key={l.route}>
                        <button
                          type="button"
                          onClick={() => go(l.route)}
                          className={`text-sm transition-colors text-left cursor-pointer ${
                            route === l.route
                              ? 'text-[#8C2323] font-medium'
                              : 'text-[#44403C] hover:text-[#1C1917]'
                          }`}
                        >
                          {l.label}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-10 pt-6 border-t border-[#DDD7CB] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#78716C]">
            <span>© 2026 Lâm Thành · Viện Lưu Trữ</span>
            <div className="flex items-center gap-4">
              {!isAdmin ? (
                <button
                  type="button"
                  onClick={() => openAuthModal('admin')}
                  className="hover:text-[#1C1917] transition-colors cursor-pointer"
                >
                  Cổng xác thực Quản trị
                </button>
              ) : (
                <span className="text-[#8C2323] font-medium">Đã kích hoạt quyền Quản trị</span>
              )}
            </div>
          </div>
        </div>
      </footer>

      {/* Toast messages */}
      {toasts.length > 0 ? (
        <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0">
          {toasts.map((t) => (
            <div
              key={t.id}
              onClick={() => dismissToast(t.id)}
              className={`border px-4 py-3 text-xs leading-relaxed shadow-lg cursor-pointer animate-subtle-fade ${
                t.tone === 'error'
                  ? 'bg-[#8C2323] border-[#6E1A1A] text-white'
                  : t.tone === 'success'
                  ? 'bg-[#1C1917] border-[#1C1917] text-[#FBF9F5]'
                  : 'bg-white border-[#D8D2C7] text-[#1C1917]'
              }`}
            >
              {t.text}
            </div>
          ))}
        </div>
      ) : null}

      <AuthModal />
    </div>
  );
}
