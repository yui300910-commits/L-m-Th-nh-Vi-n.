import { useEffect, useState } from 'react';
import { Copy, Dices, Download, Lock, Trash2 } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { buildTimestampTag, downloadCsv } from '../lib/exportUtils';
import { DEFAULT_IMAGES } from '../lib/media';
import { formatDateVi, type ArtistStatRoll } from '../types/showbiz';
import { EmptyArchive, PageMasthead } from '../components/ArchivalUI';

const AXES = [
  { key: 'beauty', label: 'Nhan sắc' },
  { key: 'vocal', label: 'Thanh nhạc' },
  { key: 'dance', label: 'Vũ đạo' },
  { key: 'acting', label: 'Diễn xuất' },
  { key: 'charisma', label: 'Thần thái' },
  { key: 'initialPopularity', label: 'Nhân khí' },
  { key: 'luck', label: 'May mắn' },
  { key: 'resources', label: 'Tài nguyên' },
] as const;

function StatRadarSVG({ roll }: { roll: ArtistStatRoll }) {
  const cx = 130;
  const cy = 130;
  const maxR = 92;
  const count = AXES.length;

  const pt = (index: number, val: number) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    const r = (Math.max(0, Math.min(100, val)) / 100) * maxR;
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r] as const;
  };

  const rings = [25, 50, 75, 100];
  const polyPoints = AXES.map((a, i) => pt(i, roll[a.key]).join(',')).join(' ');

  return (
    <svg viewBox="0 0 260 260" className="w-full max-w-[260px] mx-auto" role="img" aria-label="Biểu đồ chỉ số nghệ sĩ">
      {rings.map((r) => (
        <polygon
          key={r}
          points={AXES.map((_, i) => pt(i, r).join(',')).join(' ')}
          fill="none"
          stroke="#E2DDD4"
          strokeWidth="1"
        />
      ))}
      {AXES.map((a, i) => {
        const [x, y] = pt(i, 100);
        const [lx, ly] = pt(i, 118);
        return (
          <g key={a.key}>
            <line x1={cx} y1={cy} x2={x} y2={y} stroke="#E2DDD4" strokeWidth="1" />
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-[#57534E] text-[9px] font-sans"
            >
              {a.label}
            </text>
          </g>
        );
      })}
      <polygon
        points={polyPoints}
        fill="rgba(140, 35, 35, 0.16)"
        stroke="#8C2323"
        strokeWidth="1.5"
      />
      {AXES.map((a, i) => {
        const [x, y] = pt(i, roll[a.key]);
        return <circle key={a.key} cx={x} cy={y} r="3" fill="#8C2323" />;
      })}
    </svg>
  );
}

export function StatsRandomPage() {
  const { appearance, isAdmin, openAuthModal, notify } = useApp();
  const [targetLabel, setTargetLabel] = useState('');
  const [rolling, setRolling] = useState(false);
  const [currentRoll, setCurrentRoll] = useState<ArtistStatRoll | null>(null);
  const [history, setHistory] = useState<ArtistStatRoll[]>([]);
  const [loading, setLoading] = useState(false);

  const loadHistory = async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'artist_stat_rolls'), orderBy('rolledAt', 'desc'), limit(80))
      );
      setHistory(snap.docs.map((d) => d.data() as ArtistStatRoll));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'artist_stat_rolls');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHistory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const handleRoll = async () => {
    if (!isAdmin) return;
    setRolling(true);
    try {
      const resp = await fetch('/api/stats/preview-roll', { method: 'POST' });
      const data = await resp.json();
      if (!resp.ok) throw new Error('Không thể quay chỉ số.');

      const payload: ArtistStatRoll = {
        rollCode: data.rollCode,
        targetLabel: targetLabel.trim() || 'Nghệ sĩ chưa đặt tên',
        beauty: data.beauty,
        vocal: data.vocal,
        dance: data.dance,
        acting: data.acting,
        charisma: data.charisma,
        initialPopularity: data.initialPopularity,
        luck: data.luck,
        resources: data.resources,
        totalScore: data.totalScore,
        tier: data.tier,
        claimed: false,
      };

      await setDoc(doc(db, 'artist_stat_rolls', payload.rollCode), {
        ...payload,
        rolledAt: serverTimestamp(),
      });

      setCurrentRoll(payload);
      setTargetLabel('');
      notify(`Đã quay và lưu mã chỉ số ${payload.rollCode} (Hạng ${payload.tier}).`, 'success');
      await loadHistory();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'artist_stat_rolls');
    } finally {
      setRolling(false);
    }
  };

  const handleDeleteRoll = async (rollCode: string) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'artist_stat_rolls', rollCode));
      if (currentRoll?.rollCode === rollCode) setCurrentRoll(null);
      notify(`Đã xóa mã ${rollCode}.`, 'neutral');
      await loadHistory();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `artist_stat_rolls/${rollCode}`);
    }
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      notify(`Đã sao chép mã ${code}.`, 'success');
    } catch {
      notify(`Mã chỉ số: ${code}`, 'neutral');
    }
  };

  return (
    <div className="animate-subtle-fade">
      <PageMasthead
        indexLabel="Chỉ dành cho Nghệ sĩ"
        title="Random Chỉ Số Nghệ Sĩ"
        subtitle={`Quyền quay ngẫu nhiên chỉ mở duy nhất cho Quản trị (${ADMIN_EMAIL}). Doanh nghiệp và nghề nghiệp khác không sử dụng bảng chỉ số này.`}
        imageSrc={appearance.missionsImage || DEFAULT_IMAGES.missions}
        imageAlt="Phòng quay chỉ số nghệ sĩ"
      />

      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-10 space-y-10">
        {!isAdmin ? (
          <div className="border border-[#D8D2C7] bg-white p-10 max-w-2xl mx-auto text-center space-y-4">
            <Lock className="w-7 h-7 text-[#8C2323] mx-auto" strokeWidth={1.5} />
            <h2 className="font-serif text-2xl text-[#1C1917]">Khu vực khóa quyền Quản trị</h2>
            <p className="text-sm text-[#57534E] leading-relaxed">
              Chỉ duy nhất Quản trị đăng nhập bằng Google <span className="font-mono text-[#1C1917]">{ADMIN_EMAIL}</span> mới có thể thực hiện quay random chỉ số nghệ sĩ và quản lý danh sách mã đã cấp. Người chơi sau khi nhận mã chỉ số từ Quản trị có thể nhập mã trực tiếp tại trang <strong>Báo danh hồ sơ</strong>.
            </p>
            <button
              type="button"
              onClick={() => openAuthModal('admin')}
              className="px-5 py-2.5 text-xs font-medium bg-[#8C2323] text-white hover:bg-[#6E1A1A] transition-colors cursor-pointer"
            >
              Đăng nhập Quản trị
            </button>
          </div>
        ) : (
          <>
            <div className="grid lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-5 border border-[#E2DDD4] bg-white p-6 space-y-5">
                <div className="space-y-1">
                  <p className="text-xs uppercase tracking-[0.12em] text-[#78613B]">Quay mới</p>
                  <h2 className="font-serif text-2xl text-[#1C1917]">Tạo lượt quay ngẫu nhiên</h2>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-[#1C1917]">
                    Ghi chú tên người nhận / nghệ danh dự kiến
                  </label>
                  <input
                    type="text"
                    value={targetLabel}
                    onChange={(e) => setTargetLabel(e.target.value)}
                    placeholder="VD: Thí sinh K.M hoặc Nghệ sĩ A"
                    className="w-full border border-[#D8D2C7] bg-[#FBF9F5] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#8C2323]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void handleRoll()}
                  disabled={rolling}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-medium bg-[#8C2323] text-white hover:bg-[#6E1A1A] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <Dices className="w-4 h-4" />
                  {rolling ? 'Đang quay chỉ số...' : 'Quay random chỉ số nghệ sĩ'}
                </button>
                <p className="text-xs text-[#78716C] leading-relaxed">
                  Mỗi lượt quay sử dụng bộ sinh ngẫu nhiên mật mã từ máy chủ, tự động tạo một mã độc nhất và lưu vào hệ thống để người chơi điền khi báo danh hồ sơ nghệ sĩ.
                </p>
              </div>

              <div className="lg:col-span-7 border border-[#E2DDD4] bg-white p-6">
                {currentRoll ? (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2DDD4] pb-4">
                      <div>
                        <p className="text-xs text-[#78716C]">{currentRoll.targetLabel}</p>
                        <div className="flex items-center gap-3 mt-1">
                          <span className="font-mono text-xl font-semibold text-[#1C1917]">
                            {currentRoll.rollCode}
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyCode(currentRoll.rollCode)}
                            className="inline-flex items-center gap-1 text-xs text-[#8C2323] hover:underline cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            Sao chép mã
                          </button>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="font-serif text-3xl text-[#8C2323]">
                          Hạng {currentRoll.tier}
                        </span>
                        <p className="font-mono text-xs tabular-nums text-[#57534E]">
                          Tổng điểm: {currentRoll.totalScore}/800
                        </p>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-6 items-center">
                      <StatRadarSVG roll={currentRoll} />
                      <div className="space-y-3">
                        {AXES.map((a) => (
                          <div key={a.key} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="text-[#44403C]">{a.label}</span>
                              <span className="font-mono tabular-nums font-medium">
                                {currentRoll[a.key]}
                              </span>
                            </div>
                            <div className="h-1.5 bg-[#EFECE5]">
                              <div
                                className="h-full bg-[#8C2323]"
                                style={{ width: `${currentRoll[a.key]}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="py-16 text-center">
                    <p className="font-serif text-xl text-[#1C1917] mb-1">Sẵn sàng quay chỉ số</p>
                    <p className="text-xs text-[#78716C]">
                      Kết quả 8 hạng mục nghệ sĩ sẽ hiển thị ngay tại đây sau khi Quản trị nhấn quay.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* History Table */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-serif text-2xl text-[#1C1917]">Lịch sử mã chỉ số đã phát hành</h3>
                {history.length > 0 ? (
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsv(
                        `chi_so_nghe_si_${buildTimestampTag()}.csv`,
                        [
                          { key: 'rollCode', label: 'Mã chỉ số' },
                          { key: 'targetLabel', label: 'Ghi chú' },
                          { key: 'beauty', label: 'Nhan sắc' },
                          { key: 'vocal', label: 'Thanh nhạc' },
                          { key: 'dance', label: 'Vũ đạo' },
                          { key: 'acting', label: 'Diễn xuất' },
                          { key: 'charisma', label: 'Thần thái' },
                          { key: 'initialPopularity', label: 'Nhân khí' },
                          { key: 'luck', label: 'May mắn' },
                          { key: 'resources', label: 'Tài nguyên' },
                          { key: 'totalScore', label: 'Tổng điểm' },
                          { key: 'tier', label: 'Hạng' },
                          { key: 'claimedText', label: 'Trạng thái' },
                          { key: 'rolledAt', label: 'Thời gian' },
                        ],
                        history.map((r) => ({
                          ...r,
                          claimedText: r.claimed ? 'Đã sử dụng' : 'Chưa báo danh',
                        }))
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#D8D2C7] bg-white text-[#1C1917] hover:border-[#1C1917] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Xuất CSV chỉ số
                  </button>
                ) : null}
              </div>
              {loading ? (
                <div className="h-32 border border-[#E2DDD4] bg-[#F2EFE9]/50 animate-pulse" />
              ) : history.length === 0 ? (
                <EmptyArchive
                  title="Chưa có lượt quay nào"
                  description="Tất cả các mã chỉ số do Quản trị quay cho nghệ sĩ sẽ được lưu trữ tại đây."
                />
              ) : (
                <div className="overflow-x-auto border border-[#E2DDD4] bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#E2DDD4] bg-[#F5F2EB] text-[#57534E]">
                      <tr>
                        <th className="py-3 px-4 font-medium">Mã chỉ số</th>
                        <th className="py-3 px-4 font-medium">Ghi chú</th>
                        <th className="py-3 px-4 font-medium text-right">Tổng</th>
                        <th className="py-3 px-4 font-medium text-center">Hạng</th>
                        <th className="py-3 px-4 font-medium">Trạng thái</th>
                        <th className="py-3 px-4 font-medium">Thời gian</th>
                        <th className="py-3 px-4 font-medium text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEEAE2]">
                      {history.map((r) => (
                        <tr key={r.rollCode} className="hover:bg-[#FBF9F5]">
                          <td className="py-3 px-4 font-mono font-medium text-[#1C1917]">
                            {r.rollCode}
                          </td>
                          <td className="py-3 px-4 text-[#44403C]">{r.targetLabel}</td>
                          <td className="py-3 px-4 font-mono tabular-nums text-right">
                            {r.totalScore}
                          </td>
                          <td className="py-3 px-4 font-mono font-semibold text-center text-[#8C2323]">
                            {r.tier}
                          </td>
                          <td className="py-3 px-4">
                            {r.claimed ? 'Đã sử dụng' : 'Chưa báo danh'}
                          </td>
                          <td className="py-3 px-4 text-[#78716C]">{formatDateVi(r.rolledAt)}</td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => void copyCode(r.rollCode)}
                              className="text-[#1C1917] hover:text-[#8C2323] mr-3 cursor-pointer"
                            >
                              Sao chép
                            </button>
                            <button
                              type="button"
                              onClick={() => setCurrentRoll(r)}
                              className="text-[#78613B] hover:underline mr-3 cursor-pointer"
                            >
                              Xem
                            </button>
                            {!r.claimed ? (
                              <button
                                type="button"
                                onClick={() => void handleDeleteRoll(r.rollCode)}
                                className="text-[#8C2323] hover:underline cursor-pointer"
                                title="Xóa"
                              >
                                <Trash2 className="w-3.5 h-3.5 inline" />
                              </button>
                            ) : null}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
