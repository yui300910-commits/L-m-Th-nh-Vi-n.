import React, { useEffect, useState } from 'react';
import { MessageSquare, Pin, Trash2, Waves } from 'lucide-react';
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
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { DEFAULT_IMAGES } from '../lib/media';
import {
  CONFESSION_CATEGORY_LABELS,
  formatDateVi,
  makeDocId,
  type Confession,
  type ConfessionCategory,
  type ConfessionComment,
} from '../types/showbiz';
import { EmptyArchive, ImageFieldEditor, ModalShell, PageMasthead, SafeImage } from '../components/ArchivalUI';

export function ConfessionPage() {
  const { appearance, isAdmin, notify, openWaterArmyForTarget } = useApp();
  const [items, setItems] = useState<Confession[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCat, setFilterCat] = useState<'all' | ConfessionCategory>('all');

  // Anonymous form
  const [category, setCategory] = useState<ConfessionCategory>('tin_don');
  const [title, setTitle] = useState('');
  const [targetTag, setTargetTag] = useState('');
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [busy, setBusy] = useState(false);

  // Anonymous comments modal
  const [active, setActive] = useState<Confession | null>(null);
  const [comments, setComments] = useState<ConfessionComment[]>([]);
  const [alias, setAlias] = useState('Người qua đường ẩn danh');
  const [commentText, setCommentText] = useState('');

  const loadConfessions = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'confessions'), orderBy('createdAt', 'desc'), limit(80))
      );
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Confession, 'id'>),
      }));
      list.sort((a, b) => Number(b.pinned) - Number(a.pinned));
      setItems(list);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'confessions');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadConfessions();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    setBusy(true);
    const id = makeDocId('cfs');
    try {
      await setDoc(doc(db, 'confessions', id), {
        title: title.trim(),
        category,
        targetTag: targetTag.trim(),
        content: content.trim(),
        imageUrl: imageUrl.trim(),
        boostCount: 0,
        pinned: false,
        createdAt: serverTimestamp(),
      });
      setTitle('');
      setTargetTag('');
      setContent('');
      setImageUrl('');
      notify('Confession ẩn danh đã được đăng tải. Danh tính của bạn không bao giờ được lưu.', 'success');
      await loadConfessions();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `confessions/${id}`);
    } finally {
      setBusy(false);
    }
  };

  const handlePinToggle = async (cfs: Confession) => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'confessions', cfs.id), { pinned: !cfs.pinned });
      await loadConfessions();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `confessions/${cfs.id}`);
    }
  };

  const handleDelete = async (cfs: Confession) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'confessions', cfs.id));
      notify('Đã gỡ confession.', 'neutral');
      await loadConfessions();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `confessions/${cfs.id}`);
    }
  };

  const openComments = async (cfs: Confession) => {
    setActive(cfs);
    try {
      const snap = await getDocs(
        query(
          collection(db, 'confessions', cfs.id, 'comments'),
          orderBy('createdAt', 'asc'),
          limit(80)
        )
      );
      setComments(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ConfessionComment, 'id'>) }))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `confessions/${cfs.id}/comments`);
    }
  };

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !commentText.trim()) return;
    const cid = makeDocId('ccmt');
    try {
      await setDoc(doc(db, 'confessions', active.id, 'comments', cid), {
        alias: alias.trim() || 'Người qua đường ẩn danh',
        content: commentText.trim(),
        createdAt: serverTimestamp(),
      });
      setCommentText('');
      await openComments(active);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `confessions/${active.id}/comments/${cid}`);
    }
  };

  const filtered = items.filter((i) => (filterCat === 'all' ? true : i.category === filterCat));

  return (
    <div className="animate-subtle-fade">
      <PageMasthead
        indexLabel="Hòm thư ẩn danh 100%"
        title="Confession Giới Giải Trí"
        subtitle="Ai cũng có thể đăng bài hoàn toàn ẩn danh — không lưu tài khoản, email hay danh tính thật. Tâng bốc, hạ bệ, tâm sự hay tin đồn đều có thể kết nối thuê thủy quân."
        imageSrc={appearance.socialImage || DEFAULT_IMAGES.social}
        imageAlt="Confession ẩn danh Lâm Thành"
      />

      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-10 grid lg:grid-cols-12 gap-10 items-start">
        {/* Submit Anonymous Form */}
        <aside className="lg:col-span-5">
          <form onSubmit={handleSubmit} className="border border-[#E2DDD4] bg-white p-6 space-y-4">
            <div className="border-b border-[#E2DDD4] pb-3">
              <h2 className="font-serif text-xl text-[#1C1917]">Gửi confession ẩn danh</h2>
              <p className="text-xs text-[#78716C] mt-1">Không yêu cầu đăng nhập. Bảo mật danh tính tuyệt đối.</p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(['tang_boc', 'ha_be', 'tin_don', 'tam_su'] as ConfessionCategory[]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`py-2 text-xs font-medium border transition-colors cursor-pointer ${
                    category === cat
                      ? 'border-[#8C2323] bg-[#8C2323] text-white'
                      : 'border-[#D8D2C7] bg-[#FBF9F5] text-[#44403C]'
                  }`}
                >
                  {CONFESSION_CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Tiêu đề (tùy chọn)</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Bàn luận về thảm đỏ tối qua..."
                className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Nhân vật / chủ đề nhắc tới (tùy chọn)</label>
              <input
                type="text"
                value={targetTag}
                onChange={(e) => setTargetTag(e.target.value)}
                placeholder="VD: Nghệ sĩ X, Công ty Y..."
                className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium">Nội dung confession *</label>
              <textarea
                required
                rows={5}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Viết điều bạn muốn gửi ẩn danh..."
                className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
              />
            </div>

            <ImageFieldEditor
              label="Ảnh bằng chứng / minh họa (tùy chọn)"
              value={imageUrl}
              onChange={setImageUrl}
              previewShape="landscape"
            />

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 bg-[#1C1917] text-white text-sm font-medium hover:bg-[#8C2323] transition-colors cursor-pointer"
            >
              {busy ? 'Đang gửi ẩn danh...' : 'Đăng confession ẩn danh'}
            </button>
          </form>
        </aside>

        {/* Confession Stream */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex flex-wrap items-center gap-1 bg-[#EFECE5] p-1">
            {([
              { id: 'all', label: 'Tất cả' },
              { id: 'tang_boc', label: 'Tâng bốc' },
              { id: 'ha_be', label: 'Hạ bệ' },
              { id: 'tin_don', label: 'Tin đồn' },
              { id: 'tam_su', label: 'Tâm sự' },
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilterCat(t.id)}
                className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  filterCat === t.id ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="h-44 border border-[#E2DDD4] bg-[#F2EFE9]/50 animate-pulse" />
          ) : filtered.length === 0 ? (
            <EmptyArchive
              title="Chưa có confession nào"
              description="Hãy là người đầu tiên gửi confession ẩn danh vào hòm thư Lâm Thành."
            />
          ) : (
            <div className="space-y-5">
              {filtered.map((cfs, idx) => (
                <article key={cfs.id} className="border border-[#E2DDD4] bg-white p-6 space-y-3.5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C]">
                      <span className="font-mono text-[#78613B]">#{String(filtered.length - idx).padStart(3, '0')}</span>
                      <span aria-hidden="true">·</span>
                      <span className={cfs.category === 'ha_be' ? 'text-[#8C2323] font-medium' : 'text-[#1C1917]'}>
                        {CONFESSION_CATEGORY_LABELS[cfs.category]}
                      </span>
                      {cfs.targetTag ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Nhắc tới: {cfs.targetTag}</span>
                        </>
                      ) : null}
                      <span aria-hidden="true">·</span>
                      <span>{formatDateVi(cfs.createdAt)}</span>
                      {cfs.pinned ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#8C2323] font-medium">Đã ghim</span>
                        </>
                      ) : null}
                    </div>
                    {isAdmin ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handlePinToggle(cfs)}
                          className={`p-1.5 cursor-pointer ${cfs.pinned ? 'text-[#8C2323]' : 'text-[#78716C]'}`}
                          title="Ghim"
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(cfs)}
                          className="p-1.5 text-[#8C2323] cursor-pointer"
                          title="Xóa"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : null}
                  </div>

                  {cfs.title ? <h3 className="font-serif text-xl text-[#1C1917]">{cfs.title}</h3> : null}
                  <p className="text-sm text-[#292524] leading-relaxed whitespace-pre-line">{cfs.content}</p>

                  {cfs.imageUrl ? (
                    <div className="border border-[#E2DDD4] overflow-hidden max-h-80">
                      <SafeImage src={cfs.imageUrl} alt="Ảnh đính kèm confession" className="w-full h-full object-cover" />
                    </div>
                  ) : null}

                  <div className="pt-3 border-t border-[#EEEAE2] flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => void openComments(cfs)}
                        className="inline-flex items-center gap-1.5 text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                      >
                        <MessageSquare className="w-4 h-4" />
                        Bình luận ẩn danh
                      </button>
                      {cfs.boostCount > 0 ? (
                        <span className="text-[#8C2323] font-mono tabular-nums">
                          Độ nóng thủy quân: +{cfs.boostCount}
                        </span>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        openWaterArmyForTarget({
                          targetType: 'confession',
                          targetId: cfs.id,
                          targetPreview: cfs.title || cfs.content.slice(0, 80),
                        })
                      }
                      className="inline-flex items-center gap-1.5 font-medium text-[#78613B] hover:text-[#8C2323] cursor-pointer"
                    >
                      <Waves className="w-3.5 h-3.5" />
                      Thuê thủy quân
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      <ModalShell
        open={Boolean(active)}
        title="Bình luận ẩn danh"
        onClose={() => setActive(null)}
        maxWidth="max-w-lg"
      >
        <div className="space-y-5">
          <div className="divide-y divide-[#E2DDD4] max-h-64 overflow-y-auto">
            {comments.length === 0 ? (
              <p className="text-xs text-[#78716C] py-3">Chưa có bình luận nào.</p>
            ) : (
              comments.map((c) => (
                <div key={c.id} className="py-3 space-y-0.5">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-medium text-[#1C1917]">{c.alias}</span>
                    <span className="text-[#78716C]">{formatDateVi(c.createdAt)}</span>
                  </div>
                  <p className="text-sm text-[#44403C] whitespace-pre-line">{c.content}</p>
                </div>
              ))
            )}
          </div>
          <form onSubmit={handleComment} className="space-y-3 pt-4 border-t border-[#E2DDD4]">
            <input
              type="text"
              value={alias}
              onChange={(e) => setAlias(e.target.value)}
              placeholder="Biệt danh ẩn danh"
              className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-xs"
            />
            <textarea
              rows={3}
              required
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder="Nhập bình luận ẩn danh..."
              className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="px-4 py-2 text-xs font-medium bg-[#1C1917] text-white hover:bg-[#8C2323] cursor-pointer"
            >
              Gửi bình luận
            </button>
          </form>
        </div>
      </ModalShell>
    </div>
  );
}
