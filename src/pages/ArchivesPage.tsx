import React, { useEffect, useState } from 'react';
import { Check, Download, Pencil, Search, Trash2, X } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { buildTimestampTag, downloadCsv, exportOCProfileAsText } from '../lib/exportUtils';
import { DEFAULT_IMAGES } from '../lib/media';
import {
  OC_TYPE_LABELS,
  STATUS_LABELS,
  type OCProfile,
  type OCType,
} from '../types/showbiz';
import {
  EmptyArchive,
  ImageFieldEditor,
  ModalShell,
  PageMasthead,
  SafeImage,
} from '../components/ArchivalUI';

const STAT_META = [
  { key: 'beauty', label: 'Nhan sắc' },
  { key: 'vocal', label: 'Thanh nhạc' },
  { key: 'dance', label: 'Vũ đạo' },
  { key: 'acting', label: 'Diễn xuất' },
  { key: 'charisma', label: 'Thần thái' },
  { key: 'initialPopularity', label: 'Nhân khí' },
  { key: 'luck', label: 'May mắn' },
  { key: 'resources', label: 'Tài nguyên' },
] as const;

export function ArchivesPage() {
  const { appearance, isAdmin, navigate, notify, refreshApprovedOCs } = useApp();
  const [filterType, setFilterType] = useState<'all' | OCType>('all');
  const [statusFilter, setStatusFilter] = useState<'approved' | 'pending' | 'rejected'>('approved');
  const [searchText, setSearchText] = useState('');
  const [records, setRecords] = useState<OCProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<OCProfile | null>(null);
  const [editing, setEditing] = useState<OCProfile | null>(null);
  const [editDraft, setEditDraft] = useState({
    displayName: '',
    avatarUrl: '',
    coverUrl: '',
    agency: '',
    characterSummary: '',
    achievements: '',
    visionMission: '',
    district: '',
    occupation: '',
    adminNote: '',
  });
  const [busy, setBusy] = useState(false);

  const loadProfiles = async () => {
    setLoading(true);
    try {
      const targetStatus = isAdmin ? statusFilter : 'approved';
      const q = query(
        collection(db, 'oc_profiles'),
        where('status', '==', targetStatus),
        limit(120)
      );
      const snap = await getDocs(q);
      const list = snap.docs.map((d) => d.data() as OCProfile);
      list.sort((a, b) => a.displayName.localeCompare(b.displayName, 'vi'));
      setRecords(list);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'oc_profiles');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProfiles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, statusFilter]);

  const filtered = records.filter((item) => {
    if (filterType !== 'all' && item.type !== filterType) return false;
    if (!searchText.trim()) return true;
    const term = searchText.toLowerCase();
    return (
      item.displayName.toLowerCase().includes(term) ||
      (item.agency || '').toLowerCase().includes(term) ||
      (item.businessModel || '').toLowerCase().includes(term) ||
      (item.occupation || '').toLowerCase().includes(term) ||
      (item.district || '').toLowerCase().includes(term)
    );
  });

  const handleAdminStatus = async (profile: OCProfile, nextStatus: 'approved' | 'rejected') => {
    if (!isAdmin) return;
    setBusy(true);
    try {
      if (nextStatus === 'approved' && profile.type === 'artist' && profile.statRollCode) {
        await runTransaction(db, async (tx) => {
          const rollRef = doc(db, 'artist_stat_rolls', profile.statRollCode!);
          const ocRef = doc(db, 'oc_profiles', profile.ocId);
          const rollSnap = await tx.get(rollRef);
          if (rollSnap.exists()) {
            const rollData = rollSnap.data();
            tx.update(rollRef, { claimed: true, claimedByOcId: profile.ocId });
            tx.update(ocRef, {
              status: 'approved',
              statsSnapshot: {
                beauty: rollData.beauty,
                vocal: rollData.vocal,
                dance: rollData.dance,
                acting: rollData.acting,
                charisma: rollData.charisma,
                initialPopularity: rollData.initialPopularity,
                luck: rollData.luck,
                resources: rollData.resources,
                totalScore: rollData.totalScore,
                tier: rollData.tier,
              },
              updatedAt: serverTimestamp(),
            });
          } else {
            tx.update(ocRef, { status: 'approved', updatedAt: serverTimestamp() });
          }
        });
      } else {
        await updateDoc(doc(db, 'oc_profiles', profile.ocId), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
      }
      notify(
        nextStatus === 'approved'
          ? `Đã phê duyệt hồ sơ ${profile.displayName} vào Kho lưu trữ.`
          : `Đã từ chối hồ sơ ${profile.displayName}.`,
        'success'
      );
      setSelected(null);
      await loadProfiles();
      await refreshApprovedOCs();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `oc_profiles/${profile.ocId}`);
    } finally {
      setBusy(false);
    }
  };

  const openEditor = (p: OCProfile) => {
    setEditing(p);
    setEditDraft({
      displayName: p.displayName || '',
      avatarUrl: p.avatarUrl || '',
      coverUrl: p.coverUrl || '',
      agency: p.agency || '',
      characterSummary: p.characterSummary || '',
      achievements: p.achievements || '',
      visionMission: p.visionMission || '',
      district: p.district || '',
      occupation: p.occupation || '',
      adminNote: p.adminNote || '',
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !isAdmin) return;
    setBusy(true);
    try {
      await updateDoc(doc(db, 'oc_profiles', editing.ocId), {
        displayName: editDraft.displayName.trim(),
        avatarUrl: editDraft.avatarUrl.trim(),
        coverUrl: editDraft.coverUrl.trim(),
        agency: editDraft.agency.trim(),
        characterSummary: editDraft.characterSummary.trim(),
        achievements: editDraft.achievements.trim(),
        visionMission: editDraft.visionMission.trim(),
        district: editDraft.district.trim(),
        occupation: editDraft.occupation.trim(),
        adminNote: editDraft.adminNote.trim(),
        updatedAt: serverTimestamp(),
      });
      notify('Đã cập nhật hồ sơ và ảnh đại diện / ảnh bìa.', 'success');
      setEditing(null);
      setSelected(null);
      await loadProfiles();
      await refreshApprovedOCs();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `oc_profiles/${editing.ocId}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (profile: OCProfile) => {
    if (!isAdmin) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'oc_profiles', profile.ocId));
      notify(`Đã xóa hồ sơ ${profile.displayName}.`, 'neutral');
      setSelected(null);
      await loadProfiles();
      await refreshApprovedOCs();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `oc_profiles/${profile.ocId}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="animate-subtle-fade">
      <PageMasthead
        indexLabel="01 · Kho lưu trữ"
        title="Lưu Trữ Hồ Sơ Showbiz"
        subtitle="Danh mục hoàn toàn sạch và tách biệt quyền riêng tư. Chỉ hiển thị các hồ sơ nghệ sĩ, doanh nghiệp và nhân sự nghề khác đã được Quản trị xét duyệt."
        imageSrc={appearance.archivesImage || DEFAULT_IMAGES.archives}
        imageAlt="Kho lưu trữ hồ sơ Lâm Thành"
      >
        <button
          type="button"
          onClick={() => navigate('register')}
          className="px-5 py-2.5 text-xs font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#8C2323] transition-colors cursor-pointer"
        >
          Nộp hồ sơ báo danh mới
        </button>
        {isAdmin ? (
          <button
            type="button"
            onClick={() => navigate('stats_random')}
            className="px-5 py-2.5 text-xs font-medium border border-[#8C2323] text-[#8C2323] hover:bg-[#8C2323] hover:text-white transition-colors cursor-pointer"
          >
            Quay chỉ số nghệ sĩ
          </button>
        ) : null}
      </PageMasthead>

      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-10 space-y-8">
        {/* Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#E2DDD4] pb-6">
          <div className="flex flex-wrap items-center gap-1 bg-[#EFECE5] p-1">
            {([
              { id: 'all', label: 'Tất cả' },
              { id: 'artist', label: 'Nghệ sĩ' },
              { id: 'business', label: 'Doanh nghiệp' },
              { id: 'other', label: 'Nghề khác' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className={`px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filterType === tab.id ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {isAdmin ? (
              <div className="flex items-center gap-1 bg-[#EFECE5] p-1">
                {(['approved', 'pending', 'rejected'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      statusFilter === st ? 'bg-[#1C1917] text-white' : 'text-[#57534E]'
                    }`}
                  >
                    {STATUS_LABELS[st]}
                  </button>
                ))}
              </div>
            ) : null}

            <div className="relative">
              <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Tìm nghệ danh, công ty, nghề..."
                className="w-full sm:w-64 border border-[#D8D2C7] bg-white pl-9 pr-3 py-2 text-xs text-[#1C1917] focus:outline-none focus:border-[#8C2323]"
              />
            </div>

            {filtered.length > 0 ? (
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    `kho_luu_tru_${buildTimestampTag()}.csv`,
                    [
                      { key: 'displayName', label: 'Tên hiển thị' },
                      { key: 'typeLabel', label: 'Phân loại' },
                      { key: 'statusLabel', label: 'Trạng thái' },
                      { key: 'agency', label: 'Công ty chủ quản' },
                      { key: 'district', label: 'Quận hoạt động' },
                      { key: 'occupation', label: 'Nghề nghiệp' },
                      { key: 'statRollCode', label: 'Mã chỉ số' },
                    ],
                    filtered.map((item) => ({
                      ...item,
                      typeLabel: OC_TYPE_LABELS[item.type],
                      statusLabel: STATUS_LABELS[item.status],
                    }))
                  )
                }
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#D8D2C7] bg-white text-[#1C1917] hover:border-[#1C1917] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Xuất CSV
              </button>
            ) : null}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-72 border border-[#E2DDD4] bg-[#F2EFE9]/60 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyArchive
            title="Chưa có hồ sơ nào trong danh mục này"
            description={
              statusFilter === 'pending'
                ? 'Hiện không có đơn báo danh nào đang chờ Quản trị xét duyệt.'
                : 'Kho lưu trữ khởi tạo trống hoàn toàn — chưa có nghệ sĩ, doanh nghiệp hay NPC dựng sẵn nào.'
            }
            actionLabel="Báo danh hồ sơ mới"
            onAction={() => navigate('register')}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filtered.map((item) => (
              <article
                key={item.ocId}
                className="border border-[#E2DDD4] bg-white flex flex-col overflow-hidden hover:border-[#1C1917]/40 transition-colors"
              >
                <div className="relative h-28 bg-[#EFECE5] border-b border-[#E2DDD4]">
                  <SafeImage
                    src={item.coverUrl}
                    alt={`Ảnh bìa ${item.displayName}`}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="px-5 pb-5 flex-1 flex flex-col">
                  <div className="-mt-10 mb-3 flex items-end justify-between gap-3">
                    <div className="w-20 h-20 border-2 border-white bg-[#EFECE5] overflow-hidden shrink-0 shadow-xs">
                      <SafeImage
                        src={item.avatarUrl}
                        alt={item.displayName}
                        className="w-full h-full object-cover"
                        fallbackTitle={item.displayName.slice(0, 2)}
                      />
                    </div>
                    <span className="text-xs text-[#78613B] font-medium">
                      {OC_TYPE_LABELS[item.type]}
                    </span>
                  </div>

                  <h3 className="font-serif text-xl text-[#1C1917] mb-1 truncate">
                    {item.displayName}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#78716C] mb-3">
                    {item.type === 'artist' ? (
                      <>
                        <span>{item.agency || 'Nghệ sĩ tự do'}</span>
                        {item.statsSnapshot ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums text-[#8C2323]">
                              Hạng {item.statsSnapshot.tier} ({item.statsSnapshot.totalScore})
                            </span>
                          </>
                        ) : null}
                      </>
                    ) : item.type === 'business' ? (
                      <>
                        <span>{item.businessModel || 'Chưa rõ mô hình'}</span>
                        {item.district ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{item.district}</span>
                          </>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <span>{item.occupation || 'Nghề nghiệp tự do'}</span>
                        {item.agency ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{item.agency}</span>
                          </>
                        ) : null}
                      </>
                    )}
                  </div>
                  <p className="text-xs text-[#57534E] leading-relaxed line-clamp-2 mb-5 flex-1">
                    {item.characterSummary || item.visionMission || 'Chưa cập nhật mô tả.'}
                  </p>

                  <div className="pt-3 border-t border-[#EEEAE2] flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelected(item)}
                      className="text-xs font-medium text-[#1C1917] hover:text-[#8C2323] cursor-pointer"
                    >
                      Xem hồ sơ chi tiết
                    </button>
                    {isAdmin && item.status === 'pending' ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleAdminStatus(item, 'approved')}
                          disabled={busy}
                          className="p-1.5 bg-[#1C1917] text-white hover:bg-[#14532D] cursor-pointer"
                          title="Duyệt hồ sơ"
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleAdminStatus(item, 'rejected')}
                          disabled={busy}
                          className="p-1.5 border border-[#8C2323] text-[#8C2323] hover:bg-[#8C2323] hover:text-white cursor-pointer"
                          title="Từ chối"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Dossier Detail Modal */}
      <ModalShell
        open={Boolean(selected)}
        title={selected?.displayName || 'Chi tiết hồ sơ'}
        onClose={() => setSelected(null)}
        maxWidth="max-w-2xl"
      >
        {selected ? (
          <div className="space-y-6">
            <div className="relative h-40 overflow-hidden border border-[#E2DDD4] bg-[#EFECE5]">
              <SafeImage
                src={selected.coverUrl}
                alt={`Ảnh bìa ${selected.displayName}`}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-5 items-start -mt-12 px-2">
              <div className="w-24 h-24 border-2 border-[#FBF9F5] bg-[#EFECE5] overflow-hidden shrink-0 shadow-sm">
                <SafeImage
                  src={selected.avatarUrl}
                  alt={selected.displayName}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="pt-1 sm:pt-10 space-y-1">
                <div className="flex items-center gap-2 text-xs text-[#78613B]">
                  <span>{OC_TYPE_LABELS[selected.type]}</span>
                  <span aria-hidden="true">·</span>
                  <span>{STATUS_LABELS[selected.status]}</span>
                </div>
                <h3 className="font-serif text-2xl text-[#1C1917]">{selected.displayName}</h3>
              </div>
            </div>

            <dl className="divide-y divide-[#E2DDD4] border-y border-[#E2DDD4] text-sm">
              {selected.type === 'artist' ? (
                <>
                  {selected.realName ? (
                    <div className="py-2.5 grid grid-cols-3 gap-3">
                      <dt className="text-[#78716C] text-xs">Họ tên thật</dt>
                      <dd className="col-span-2 text-[#1C1917]">{selected.realName}</dd>
                    </div>
                  ) : null}
                  <div className="py-2.5 grid grid-cols-3 gap-3">
                    <dt className="text-[#78716C] text-xs">Nghệ danh chính thức</dt>
                    <dd className="col-span-2 text-[#1C1917]">{selected.stageName || selected.displayName}</dd>
                  </div>
                  <div className="py-2.5 grid grid-cols-3 gap-3">
                    <dt className="text-[#78716C] text-xs">Giới tính / Tuổi</dt>
                    <dd className="col-span-2 text-[#1C1917]">
                      {selected.gender || '—'} · {selected.age || '—'}
                    </dd>
                  </div>
                  <div className="py-2.5 grid grid-cols-3 gap-3">
                    <dt className="text-[#78716C] text-xs">Ngày xuất đạo</dt>
                    <dd className="col-span-2 text-[#1C1917]">{selected.debutDate || 'Chưa cập nhật'}</dd>
                  </div>
                  <div className="py-2.5 grid grid-cols-3 gap-3">
                    <dt className="text-[#78716C] text-xs">Công ty chủ quản</dt>
                    <dd className="col-span-2 text-[#1C1917]">{selected.agency || 'Hoạt động tự do'}</dd>
                  </div>
                  {selected.achievements ? (
                    <div className="py-2.5 grid grid-cols-3 gap-3">
                      <dt className="text-[#78716C] text-xs">Thành tích</dt>
                      <dd className="col-span-2 text-[#1C1917] whitespace-pre-line">{selected.achievements}</dd>
                    </div>
                  ) : null}
                </>
              ) : selected.type === 'business' ? (
                <>
                  <div className="py-2.5 grid grid-cols-3 gap-3">
                    <dt className="text-[#78716C] text-xs">Mô hình hoạt động</dt>
                    <dd className="col-span-2 text-[#1C1917]">{selected.businessModel || '—'}</dd>
                  </div>
                  <div className="py-2.5 grid grid-cols-3 gap-3">
                    <dt className="text-[#78716C] text-xs">Chủ quản</dt>
                    <dd className="col-span-2 text-[#1C1917]">{selected.ownerName || '—'}</dd>
                  </div>
                  <div className="py-2.5 grid grid-cols-3 gap-3">
                    <dt className="text-[#78716C] text-xs">Địa chỉ quận hoạt động</dt>
                    <dd className="col-span-2 text-[#1C1917]">{selected.district || '—'}</dd>
                  </div>
                  <div className="py-2.5 grid grid-cols-3 gap-3">
                    <dt className="text-[#78716C] text-xs">Quy mô khởi điểm</dt>
                    <dd className="col-span-2 text-[#1C1917]">{selected.startingScale || '—'}</dd>
                  </div>
                </>
              ) : (
                <>
                  <div className="py-2.5 grid grid-cols-3 gap-3">
                    <dt className="text-[#78716C] text-xs">Giới tính / Tuổi</dt>
                    <dd className="col-span-2 text-[#1C1917]">
                      {selected.gender || '—'} · {selected.age || '—'}
                    </dd>
                  </div>
                  <div className="py-2.5 grid grid-cols-3 gap-3">
                    <dt className="text-[#78716C] text-xs">Nghề nghiệp</dt>
                    <dd className="col-span-2 text-[#1C1917]">{selected.occupation || '—'}</dd>
                  </div>
                  <div className="py-2.5 grid grid-cols-3 gap-3">
                    <dt className="text-[#78716C] text-xs">Công ty chủ quản</dt>
                    <dd className="col-span-2 text-[#1C1917]">{selected.agency || 'Tự do'}</dd>
                  </div>
                </>
              )}
            </dl>

            <div className="space-y-2">
              <h4 className="text-xs uppercase tracking-[0.12em] text-[#78613B]">
                {selected.type === 'business' ? 'Tầm nhìn & Sứ mệnh' : 'Tóm tắt kịch bản nhân vật'}
              </h4>
              <p className="text-sm text-[#44403C] leading-relaxed whitespace-pre-line">
                {selected.type === 'business' ? selected.visionMission : selected.characterSummary}
              </p>
            </div>

            {selected.type === 'artist' && selected.statsSnapshot ? (
              <div className="border border-[#E2DDD4] bg-white p-5 space-y-4">
                <div className="flex items-center justify-between border-b border-[#EEEAE2] pb-3">
                  <div>
                    <p className="text-xs uppercase tracking-[0.12em] text-[#78613B]">
                      Bảng chỉ số nghệ sĩ
                    </p>
                    <p className="text-xs text-[#78716C] font-mono mt-0.5">
                      Mã chỉ số: {selected.statRollCode}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="font-serif text-2xl text-[#8C2323]">
                      Hạng {selected.statsSnapshot.tier}
                    </span>
                    <p className="font-mono text-xs tabular-nums text-[#57534E]">
                      Tổng: {selected.statsSnapshot.totalScore}/800
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {STAT_META.map((s) => {
                    const val = selected.statsSnapshot![s.key];
                    return (
                      <div key={s.key} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[#57534E]">{s.label}</span>
                          <span className="font-mono tabular-nums font-medium text-[#1C1917]">
                            {val}
                          </span>
                        </div>
                        <div className="h-1.5 bg-[#EFECE5] overflow-hidden">
                          <div className="h-full bg-[#8C2323]" style={{ width: `${val}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div className="pt-4 border-t border-[#E2DDD4] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => exportOCProfileAsText(selected)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#D8D2C7] bg-white text-[#1C1917] hover:border-[#1C1917] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Tải hồ sơ (.txt)
              </button>

              {isAdmin ? (
                <div className="flex flex-wrap items-center gap-2">
                  {selected.status === 'pending' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleAdminStatus(selected, 'approved')}
                        disabled={busy}
                        className="px-4 py-2 text-xs font-medium bg-[#14532D] text-white cursor-pointer"
                      >
                        Duyệt hồ sơ
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleAdminStatus(selected, 'rejected')}
                        disabled={busy}
                        className="px-4 py-2 text-xs font-medium border border-[#8C2323] text-[#8C2323] cursor-pointer"
                      >
                        Từ chối
                      </button>
                    </>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => openEditor(selected)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#1C1917] text-[#1C1917] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Chỉnh sửa hồ sơ & ảnh
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(selected)}
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-[#8C2323] hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Xóa
                  </button>
                </div>
              ) : (
                <p className="text-xs text-[#78716C] max-w-sm">
                  Không thay đổi nội dung hồ sơ đã duyệt nếu chưa có sự đồng ý của Quản trị.
                </p>
              )}
            </div>
          </div>
        ) : null}
      </ModalShell>

      {/* Admin Edit Modal */}
      <ModalShell
        open={Boolean(editing)}
        title="Chỉnh sửa hồ sơ & hình ảnh"
        onClose={() => setEditing(null)}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium">Tên hiển thị</label>
            <input
              type="text"
              required
              value={editDraft.displayName}
              onChange={(e) => setEditDraft((d) => ({ ...d, displayName: e.target.value }))}
              className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm"
            />
          </div>
          <ImageFieldEditor
            label="Ảnh đại diện (Avatar)"
            value={editDraft.avatarUrl}
            onChange={(v) => setEditDraft((d) => ({ ...d, avatarUrl: v }))}
            previewShape="square"
            helperText={
              editing?.type === 'artist'
                ? 'Chỉ nhận hình ảnh đại diện nghệ sĩ Trung Quốc / Hàn Quốc.'
                : undefined
            }
          />
          <ImageFieldEditor
            label="Ảnh bìa (Cover)"
            value={editDraft.coverUrl}
            onChange={(v) => setEditDraft((d) => ({ ...d, coverUrl: v }))}
            previewShape="landscape"
          />
          {editing?.type === 'business' ? (
            <>
              <div className="space-y-1">
                <label className="text-xs font-medium">Địa chỉ quận hoạt động</label>
                <input
                  type="text"
                  value={editDraft.district}
                  onChange={(e) => setEditDraft((d) => ({ ...d, district: e.target.value }))}
                  className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Tầm nhìn, sứ mệnh</label>
                <textarea
                  rows={4}
                  value={editDraft.visionMission}
                  onChange={(e) => setEditDraft((d) => ({ ...d, visionMission: e.target.value }))}
                  className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm"
                />
              </div>
            </>
          ) : (
            <>
              <div className="space-y-1">
                <label className="text-xs font-medium">Công ty chủ quản</label>
                <input
                  type="text"
                  value={editDraft.agency}
                  onChange={(e) => setEditDraft((d) => ({ ...d, agency: e.target.value }))}
                  className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Tóm tắt kịch bản nhân vật</label>
                <textarea
                  rows={4}
                  value={editDraft.characterSummary}
                  onChange={(e) => setEditDraft((d) => ({ ...d, characterSummary: e.target.value }))}
                  className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm"
                />
              </div>
            </>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 bg-[#1C1917] text-white text-sm font-medium hover:bg-[#8C2323] transition-colors cursor-pointer"
          >
            {busy ? 'Đang lưu...' : 'Lưu thay đổi'}
          </button>
        </form>
      </ModalShell>
    </div>
  );
}
