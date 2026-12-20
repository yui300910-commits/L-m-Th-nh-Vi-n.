import React, { useEffect, useState } from 'react';
import { MessageSquare, Plus, Trash2 } from 'lucide-react';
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
  updateDoc,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { DEFAULT_IMAGES } from '../lib/media';
import {
  formatDateVi,
  makeDocId,
  MISSION_CATEGORY_LABELS,
  OC_TYPE_LABELS,
  type Mission,
  type MissionCategory,
  type MissionClaim,
} from '../types/showbiz';
import { EmptyArchive, ImageFieldEditor, ModalShell, PageMasthead, SafeImage } from '../components/ArchivalUI';

const CATS = Object.keys(MISSION_CATEGORY_LABELS) as MissionCategory[];

export function MissionsPage() {
  const { appearance, approvedOCs, isAdmin, notify, navigate } = useApp();
  const [missions, setMissions] = useState<Mission[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCat, setFilterCat] = useState<'all' | MissionCategory>('all');
  const [composerOpen, setComposerOpen] = useState(false);

  // Admin composer
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MissionCategory>('artist');
  const [description, setDescription] = useState('');
  const [reward, setReward] = useState('');
  const [deadline, setDeadline] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [busy, setBusy] = useState(false);

  // Claims modal
  const [activeMission, setActiveMission] = useState<Mission | null>(null);
  const [claims, setClaims] = useState<MissionClaim[]>([]);
  const [claimOcId, setClaimOcId] = useState('');
  const [claimComment, setClaimComment] = useState('');

  const loadMissions = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'missions'), orderBy('createdAt', 'desc'), limit(60))
      );
      setMissions(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Mission, 'id'>) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'missions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadMissions();
  }, []);

  useEffect(() => {
    if (!claimOcId && approvedOCs.length > 0) setClaimOcId(approvedOCs[0].ocId);
  }, [approvedOCs, claimOcId]);

  const handleCreateMission = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setBusy(true);
    const id = makeDocId('msn');
    try {
      await setDoc(doc(db, 'missions', id), {
        title: title.trim(),
        category,
        description: description.trim(),
        reward: reward.trim(),
        deadline: deadline.trim(),
        status: 'open',
        coverUrl: coverUrl.trim(),
        createdAt: serverTimestamp(),
      });
      setTitle('');
      setDescription('');
      setReward('');
      setDeadline('');
      setCoverUrl('');
      setComposerOpen(false);
      notify('Đã đăng nhiệm vụ mới.', 'success');
      await loadMissions();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `missions/${id}`);
    } finally {
      setBusy(false);
    }
  };

  const toggleStatus = async (m: Mission) => {
    if (!isAdmin) return;
    try {
      const next = m.status === 'open' ? 'closed' : 'open';
      await updateDoc(doc(db, 'missions', m.id), { status: next });
      await loadMissions();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `missions/${m.id}`);
    }
  };

  const handleDelete = async (m: Mission) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'missions', m.id));
      notify('Đã xóa nhiệm vụ.', 'neutral');
      await loadMissions();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `missions/${m.id}`);
    }
  };

  const openClaims = async (m: Mission) => {
    setActiveMission(m);
    try {
      const snap = await getDocs(
        query(collection(db, 'missions', m.id, 'claims'), orderBy('createdAt', 'asc'), limit(80))
      );
      setClaims(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MissionClaim, 'id'>) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `missions/${m.id}/claims`);
    }
  };

  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMission || !claimComment.trim()) return;
    const oc = approvedOCs.find((o) => o.ocId === claimOcId);
    if (!oc) {
      notify('Chỉ OC đã được Quản trị duyệt mới có thể bình luận nhận nhiệm vụ.', 'error');
      return;
    }
    const cid = makeDocId('clm');
    try {
      await setDoc(doc(db, 'missions', activeMission.id, 'claims', cid), {
        ocId: oc.ocId,
        ocName: oc.displayName,
        ocType: oc.type,
        ocAvatarUrl: oc.avatarUrl || '',
        comment: claimComment.trim(),
        createdAt: serverTimestamp(),
      });
      setClaimComment('');
      notify(`Đã gửi bình luận nhận nhiệm vụ bằng hồ sơ ${oc.displayName}.`, 'success');
      await openClaims(activeMission);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `missions/${activeMission.id}/claims/${cid}`);
    }
  };

  const filtered = missions.filter((m) => (filterCat === 'all' ? true : m.category === filterCat));

  return (
    <div className="animate-subtle-fade">
      <PageMasthead
        indexLabel="Bảng nhiệm vụ chính thức"
        title="Nhiệm Vụ & Sự Kiện"
        subtitle={`Chỉ duy nhất Quản trị (${ADMIN_EMAIL}) được phép đăng nhiệm vụ (cá nhân, doanh nghiệp, nghệ sĩ, sự kiện...). Mọi OC đã được duyệt đều có thể bình luận nhận nhiệm vụ.`}
        imageSrc={appearance.missionsImage || DEFAULT_IMAGES.missions}
        imageAlt="Bảng nhiệm vụ Lâm Thành"
      >
        {isAdmin ? (
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-medium bg-[#8C2323] text-white hover:bg-[#6E1A1A] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Đăng nhiệm vụ mới
          </button>
        ) : null}
      </PageMasthead>

      <section className="max-w-6xl mx-auto px-5 sm:px-8 py-10 space-y-8">
        <div className="flex flex-wrap gap-1 bg-[#EFECE5] p-1 w-fit">
          <button
            type="button"
            onClick={() => setFilterCat('all')}
            className={`px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              filterCat === 'all' ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
            }`}
          >
            Tất cả
          </button>
          {CATS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setFilterCat(c)}
              className={`px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                filterCat === c ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
              }`}
            >
              {MISSION_CATEGORY_LABELS[c]}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="h-44 border border-[#E2DDD4] bg-[#F2EFE9]/60 animate-pulse" />
        ) : filtered.length === 0 ? (
          <EmptyArchive
            title="Chưa có nhiệm vụ nào được đăng"
            description="Khi Quản trị phát hành nhiệm vụ mới, các nhân vật đã được duyệt có thể vào bình luận nhận nhiệm vụ tại đây."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filtered.map((m) => (
              <article key={m.id} className="border border-[#E2DDD4] bg-white flex flex-col overflow-hidden">
                {m.coverUrl ? (
                  <div className="h-44 overflow-hidden border-b border-[#E2DDD4]">
                    <SafeImage src={m.coverUrl} alt={m.title} className="w-full h-full object-cover" />
                  </div>
                ) : null}
                <div className="p-6 flex-1 flex flex-col space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C]">
                      <span className="text-[#78613B] font-medium">
                        {MISSION_CATEGORY_LABELS[m.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={m.status === 'open' ? 'text-[#14532D]' : 'text-[#8C2323]'}>
                        {m.status === 'open' ? 'Đang mở' : 'Đã đóng'}
                      </span>
                    </div>
                    {isAdmin ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void toggleStatus(m)}
                          className="text-xs text-[#78613B] hover:underline cursor-pointer"
                        >
                          {m.status === 'open' ? 'Đóng' : 'Mở lại'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(m)}
                          className="p-1 text-[#8C2323] cursor-pointer"
                          title="Xóa"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : null}
                  </div>
                  <h3 className="font-serif text-2xl text-[#1C1917]">{m.title}</h3>
                  <p className="text-sm text-[#44403C] leading-relaxed whitespace-pre-line flex-1">
                    {m.description}
                  </p>
                  <div className="text-xs text-[#57534E] space-y-1 pt-2 border-t border-[#EEEAE2]">
                    {m.reward ? <p>Thù lao / phần thưởng: {m.reward}</p> : null}
                    {m.deadline ? <p>Thời hạn: {m.deadline}</p> : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => void openClaims(m)}
                    className="mt-2 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 text-xs font-medium border border-[#1C1917] text-[#1C1917] hover:bg-[#1C1917] hover:text-white transition-colors cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Xem & bình luận nhận nhiệm vụ
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Admin Mission Composer */}
      <ModalShell open={composerOpen} title="Đăng nhiệm vụ mới" onClose={() => setComposerOpen(false)}>
        <form onSubmit={handleCreateMission} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium">Loại nhiệm vụ</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as MissionCategory)}
                className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm"
              >
                {CATS.map((c) => (
                  <option key={c} value={c}>
                    {MISSION_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Hạn hoàn thành</label>
              <input
                type="text"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                placeholder="VD: 31/12/2026"
                className="w-full border border-[#D8D2C7] px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Tiêu đề nhiệm vụ *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full border border-[#D8D2C7] px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Thù lao / phần thưởng</label>
            <input
              type="text"
              value={reward}
              onChange={(e) => setReward(e.target.value)}
              placeholder="VD: 150.000 đ + danh vọng sự kiện"
              className="w-full border border-[#D8D2C7] px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Mô tả yêu cầu *</label>
            <textarea
              required
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full border border-[#D8D2C7] px-3 py-2 text-sm"
            />
          </div>
          <ImageFieldEditor
            label="Ảnh bìa nhiệm vụ (tùy chọn)"
            value={coverUrl}
            onChange={setCoverUrl}
            previewShape="landscape"
          />
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 bg-[#8C2323] text-white text-sm font-medium cursor-pointer"
          >
            {busy ? 'Đang đăng...' : 'Phát hành nhiệm vụ'}
          </button>
        </form>
      </ModalShell>

      {/* Mission Claims Modal */}
      <ModalShell
        open={Boolean(activeMission)}
        title={`Nhận nhiệm vụ — ${activeMission?.title || ''}`}
        onClose={() => setActiveMission(null)}
        maxWidth="max-w-lg"
      >
        <div className="space-y-5">
          <div className="divide-y divide-[#E2DDD4] max-h-64 overflow-y-auto">
            {claims.length === 0 ? (
              <p className="text-xs text-[#78716C] py-3">Chưa có OC nào bình luận nhận nhiệm vụ này.</p>
            ) : (
              claims.map((c) => (
                <div key={c.id} className="py-3 flex gap-3">
                  <div className="w-8 h-8 border border-[#E2DDD4] overflow-hidden shrink-0">
                    <SafeImage src={c.ocAvatarUrl} alt={c.ocName} className="w-full h-full object-cover" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-medium text-[#1C1917]">{c.ocName}</span>
                      <span className="text-[#78613B]">{OC_TYPE_LABELS[c.ocType]}</span>
                      <span className="text-[#78716C]">{formatDateVi(c.createdAt)}</span>
                    </div>
                    <p className="text-sm text-[#44403C] whitespace-pre-line">{c.comment}</p>
                  </div>
                </div>
              ))
            )}
          </div>

          {activeMission?.status === 'closed' ? (
            <p className="text-xs text-[#8C2323] border-t border-[#E2DDD4] pt-4">
              Nhiệm vụ này đã đóng tiếp nhận.
            </p>
          ) : approvedOCs.length > 0 ? (
            <form onSubmit={handleSubmitClaim} className="space-y-3 pt-4 border-t border-[#E2DDD4]">
              <select
                value={claimOcId}
                onChange={(e) => setClaimOcId(e.target.value)}
                className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-xs"
              >
                {approvedOCs.map((oc) => (
                  <option key={oc.ocId} value={oc.ocId}>
                    {oc.displayName} ({OC_TYPE_LABELS[oc.type]})
                  </option>
                ))}
              </select>
              <textarea
                required
                rows={3}
                value={claimComment}
                onChange={(e) => setClaimComment(e.target.value)}
                placeholder="Bình luận xác nhận nhận nhiệm vụ và ghi chú ngắn..."
                className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium bg-[#1C1917] text-white hover:bg-[#8C2323] cursor-pointer"
              >
                Gửi bình luận nhận nhiệm vụ
              </button>
            </form>
          ) : (
            <div className="border-t border-[#E2DDD4] pt-4 space-y-2 text-xs text-[#57534E]">
              <p>Chỉ OC đã được Quản trị duyệt mới có thể bình luận nhận nhiệm vụ.</p>
              <button
                type="button"
                onClick={() => navigate('register')}
                className="text-[#8C2323] font-medium hover:underline cursor-pointer"
              >
                Đi tới trang Báo danh hồ sơ
              </button>
            </div>
          )}
        </div>
      </ModalShell>
    </div>
  );
}
