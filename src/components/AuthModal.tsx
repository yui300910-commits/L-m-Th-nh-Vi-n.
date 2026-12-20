import React, { useState } from 'react';
import { Shield, UserRound } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ADMIN_EMAIL } from '../lib/firebase';
import { ModalShell } from './ArchivalUI';

export function AuthModal() {
  const {
    authModalOpen,
    authModalTab,
    closeAuthModal,
    registerPlayer,
    loginPlayer,
    signInAdminGoogle,
  } = useApp();

  const [tab, setTab] = useState<'player' | 'admin'>(authModalTab);
  const [playerMode, setPlayerMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  React.useEffect(() => {
    setTab(authModalTab);
    setError('');
  }, [authModalTab, authModalOpen]);

  const handlePlayerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (playerMode === 'register') {
        await registerPlayer(username, password);
      } else {
        await loginPlayer(username, password);
      }
      setUsername('');
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đã có lỗi xảy ra.');
    } finally {
      setBusy(false);
    }
  };

  const handleAdminLogin = async () => {
    setError('');
    setBusy(true);
    try {
      await signInAdminGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đăng nhập Google.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell open={authModalOpen} title="Truy cập hệ thống" onClose={closeAuthModal} maxWidth="max-w-md">
      <div className="flex border-b border-[#E2DDD4] mb-6">
        <button
          type="button"
          onClick={() => {
            setTab('player');
            setError('');
          }}
          className={`flex-1 py-2.5 text-sm font-medium inline-flex items-center justify-center gap-2 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
            tab === 'player'
              ? 'border-[#8C2323] text-[#1C1917]'
              : 'border-transparent text-[#78716C] hover:text-[#1C1917]'
          }`}
        >
          <UserRound className="w-4 h-4" />
          Người chơi
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('admin');
            setError('');
          }}
          className={`flex-1 py-2.5 text-sm font-medium inline-flex items-center justify-center gap-2 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
            tab === 'admin'
              ? 'border-[#8C2323] text-[#1C1917]'
              : 'border-transparent text-[#78716C] hover:text-[#1C1917]'
          }`}
        >
          <Shield className="w-4 h-4" />
          Quản trị
        </button>
      </div>

      {tab === 'player' ? (
        <form onSubmit={handlePlayerSubmit} className="space-y-4">
          <p className="text-xs text-[#57534E] leading-relaxed">
            Không cần Gmail hay Facebook. Bạn chỉ cần tạo hoặc đăng nhập bằng tên tài khoản và mật khẩu riêng. Danh tính thật luôn được tách biệt hoàn toàn khỏi hồ sơ nhân vật.
          </p>

          <div className="flex gap-1 bg-[#EFECE5] p-1">
            <button
              type="button"
              onClick={() => {
                setPlayerMode('login');
                setError('');
              }}
              className={`flex-1 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                playerMode === 'login' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
              }`}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => {
                setPlayerMode('register');
                setError('');
              }}
              className={`flex-1 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                playerMode === 'register' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
              }`}
            >
              Đăng ký mới
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#1C1917]">Tên đăng nhập</label>
            <input
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="VD: minh_anh_01 (chữ không dấu, số, _)"
              className="w-full border border-[#D8D2C7] bg-white px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#8C2323]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#1C1917]">Mật khẩu</label>
            <input
              type="password"
              required
              autoComplete={playerMode === 'register' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Tối thiểu 6 ký tự"
              className="w-full border border-[#D8D2C7] bg-white px-3.5 py-2.5 text-sm text-[#1C1917] focus:outline-none focus:border-[#8C2323]"
            />
          </div>

          {error ? <p className="text-xs text-[#8C2323] leading-relaxed">{error}</p> : null}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 px-4 text-sm font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#8C2323] transition-colors disabled:opacity-50"
          >
            {busy
              ? 'Đang xử lý...'
              : playerMode === 'register'
              ? 'Tạo tài khoản'
              : 'Đăng nhập tài khoản'}
          </button>
        </form>
      ) : (
        <div className="space-y-5">
          <div className="border border-[#E2DDD4] bg-white p-4 space-y-2">
            <p className="text-sm font-medium text-[#1C1917]">Quyền Quản trị giới hạn</p>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Chỉ duy nhất địa chỉ Google <span className="font-mono text-[#1C1917]">{ADMIN_EMAIL}</span> được phép xác thực để quay chỉ số nghệ sĩ, duyệt hồ sơ, đăng thông báo/nhiệm vụ, duyệt đơn thủy quân và quản lý thuế lương.
            </p>
          </div>

          {error ? <p className="text-xs text-[#8C2323] leading-relaxed">{error}</p> : null}

          <button
            type="button"
            disabled={busy}
            onClick={handleAdminLogin}
            className="w-full py-2.5 px-4 text-sm font-medium bg-[#8C2323] text-white hover:bg-[#6E1A1A] transition-colors disabled:opacity-50"
          >
            {busy ? 'Đang mở xác thực Google...' : 'Đăng nhập Quản trị bằng Google'}
          </button>
        </div>
      )}
    </ModalShell>
  );
}
