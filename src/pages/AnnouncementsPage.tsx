import React, { useEffect, useState } from 'react';
import { Pin, Plus, Trash2 } from 'lucide-react';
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
  ANNOUNCEMENT_CATEGORY_LABELS,
  formatDateVi,
  makeDocId,
  type Announcement,
  type AnnouncementCategory,
} from '../types/showbiz';
import { EmptyArchive, ImageFieldEditor, ModalShell, PageMasthead, SafeImage } from '../components/ArchivalUI';

export function AnnouncementsPage() {
  const { appearance, isAdmin, notify } = useApp();
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [openComposer, setOpenComposer] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AnnouncementCategory>('general');
  const [content, setContent] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [pinned, setPinned] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadAnnouncements = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(60))
      );
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Announcement, 'id'>),
      }));
      list.sort((a, b) => Number(b.pinned) - Number(a.pinned));
      setItems(list);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'announcements');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAnnouncements();
  }, []);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setBusy(true);
    const id = makeDocId('ann');
    try {
      await setDoc(doc(db, 'announcements', id), {
        title: title.trim(),
        category,
        content: content.trim(),
        coverUrl: coverUrl.trim(),
        pinned,
        createdAt: serverTimestamp(),
      });
      setTitle('');
      setContent('');
      setCoverUrl('');
      setPinned(false);
      setOpenComposer(false);
      notify('Đã đăng thông báo chính thức.', 'success');
      await loadAnnouncements();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `announcements/${id}`);
    } finally {
      setBusy(false);
    }
  };

  const togglePin = async (ann: Announcement) => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'announcements', ann.id), { pinned: !ann.pinned });
      await loadAnnouncements();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `announcements/${ann.id}`);
    }
  };

  const handleDelete = async (ann: Announcement) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'announcements', ann.id));
      notify('Đã xóa thông báo.', 'neutral');
      await loadAnnouncements();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `announcements/${ann.id}`);
    }
  };

  return (
    <div className="animate-subtle-fade">
      <PageMasthead
        indexLabel="Văn bản điều hành"
        title="Thông Báo Chính Thức"
        subtitle={`Chỉ duy nhất Quản trị (${ADMIN_EMAIL}) được phép đăng tải, ghim hoặc chỉnh sửa thông báo trên toàn hệ thống.`}
        imageSrc={appearance.heroImage || DEFAULT_IMAGES.hero}
        imageAlt="Thông báo Lâm Thành"
      >
        {isAdmin ? (
          <button
            type="button"
            onClick={() => setOpenComposer(true)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-medium bg-[#8C2323] text-white hover:bg-[#6E1A1A] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Đăng thông báo mới
          </button>
        ) : null}
      </PageMasthead>

      <section className="max-w-4xl mx-auto px-5 sm:px-8 py-10 space-y-6">
        {loading ? (
          <div className="h-44 border border-[#E2DDD4] bg-[#F2EFE9]/60 animate-pulse" />
        ) : items.length === 0 ? (
          <EmptyArchive
            title="Chưa có thông báo nào"
            description="Trang thông báo hiện đang trống. Các văn bản mới từ Quản trị sẽ được cập nhật tại đây."
          />
        ) : (
          <div className="space-y-6">
            {items.map((ann) => (
              <article key={ann.id} className="border border-[#E2DDD4] bg-white overflow-hidden">
                {ann.coverUrl ? (
                  <div className="h-56 overflow-hidden border-b border-[#E2DDD4]">
                    <SafeImage src={ann.coverUrl} alt={ann.title} className="w-full h-full object-cover" />
                  </div>
                ) : null}
                <div className="p-6 sm:p-8 space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#78716C]">
                      <span className="text-[#78613B] font-medium">
                        {ANNOUNCEMENT_CATEGORY_LABELS[ann.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatDateVi(ann.createdAt)}</span>
                      {ann.pinned ? (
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
                          onClick={() => void togglePin(ann)}
                          className={`p-1.5 cursor-pointer ${ann.pinned ? 'text-[#8C2323]' : 'text-[#78716C]'}`}
                          title="Ghim"
                        >
                          <Pin className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(ann)}
                          className="p-1.5 text-[#8C2323] cursor-pointer"
                          title="Xóa"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ) : null}
                  </div>
                  <h2 className="font-serif text-2xl sm:text-3xl text-[#1C1917]">{ann.title}</h2>
                  <p className="text-sm text-[#44403C] leading-relaxed whitespace-pre-line max-w-prose">
                    {ann.content}
                  </p>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <ModalShell open={openComposer} title="Đăng thông báo mới" onClose={() => setOpenComposer(false)}>
        <form onSubmit={handlePublish} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium">Tiêu đề thông báo *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Chuyên mục</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as AnnouncementCategory)}
              className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm"
            >
              {(Object.keys(ANNOUNCEMENT_CATEGORY_LABELS) as AnnouncementCategory[]).map((k) => (
                <option key={k} value={k}>
                  {ANNOUNCEMENT_CATEGORY_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Nội dung *</label>
            <textarea
              required
              rows={6}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm"
            />
          </div>
          <ImageFieldEditor
            label="Ảnh minh họa (tùy chọn)"
            value={coverUrl}
            onChange={setCoverUrl}
            previewShape="landscape"
          />
          <label className="flex items-center gap-2 text-xs text-[#1C1917] cursor-pointer">
            <input
              type="checkbox"
              checked={pinned}
              onChange={(e) => setPinned(e.target.checked)}
              className="accent-[#8C2323]"
            />
            Ghim thông báo lên đầu trang
          </label>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 bg-[#8C2323] text-white text-sm font-medium cursor-pointer"
          >
            {busy ? 'Đang đăng...' : 'Phát hành thông báo'}
          </button>
        </form>
      </ModalShell>
    </div>
  );
}
