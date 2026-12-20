import React, { useEffect, useState } from 'react';
import { Copy, ExternalLink, Plus, Trash2 } from 'lucide-react';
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
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { DEFAULT_IMAGES, sanitizeExternalUrl } from '../lib/media';
import { PRODUCT_TEMPLATES } from '../lib/templates';
import {
  formatDateVi,
  makeDocId,
  PRODUCT_CATEGORY_LABELS,
  type ProductCategory,
  type ProductRelease,
} from '../types/showbiz';
import { EmptyArchive, ImageFieldEditor, ModalShell, PageMasthead, SafeImage } from '../components/ArchivalUI';

const CATEGORIES = Object.keys(PRODUCT_CATEGORY_LABELS) as ProductCategory[];

export function ProductsPage() {
  const { appearance, approvedOCs, isAdmin, notify } = useApp();
  const [activeCat, setActiveCat] = useState<'all' | ProductCategory>('all');
  const [products, setProducts] = useState<ProductRelease[]>([]);
  const [loading, setLoading] = useState(true);
  const [composerOpen, setComposerOpen] = useState(false);

  // Composer form
  const [category, setCategory] = useState<ProductCategory>('music');
  const [title, setTitle] = useState('');
  const [selectedOcId, setSelectedOcId] = useState('');
  const [ocNameManual, setOcNameManual] = useState('');
  const [agencyOrPublisher, setAgencyOrPublisher] = useState('');
  const [releaseDate, setReleaseDate] = useState('');
  const [summary, setSummary] = useState(PRODUCT_TEMPLATES.music.summaryTemplate);
  const [credits, setCredits] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [busy, setBusy] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState<ProductRelease | null>(null);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'products'), orderBy('createdAt', 'desc'), limit(90))
      );
      setProducts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProductRelease, 'id'>) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'products');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProducts();
  }, []);

  useEffect(() => {
    if (!selectedOcId && approvedOCs.length > 0) setSelectedOcId(approvedOCs[0].ocId);
  }, [approvedOCs, selectedOcId]);

  const switchComposerCategory = (next: ProductCategory) => {
    setCategory(next);
    setSummary(PRODUCT_TEMPLATES[next].summaryTemplate);
  };

  const copyTemplate = async (cat: ProductCategory) => {
    try {
      await navigator.clipboard.writeText(PRODUCT_TEMPLATES[cat].summaryTemplate);
      notify(`Đã sao chép mẫu bài đăng: ${PRODUCT_CATEGORY_LABELS[cat]}.`, 'success');
    } catch {
      notify('Không thể sao chép tự động, vui lòng mở biểu mẫu đăng bài.', 'neutral');
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin && approvedOCs.length === 0) {
      notify('Cần ít nhất một hồ sơ OC đã được duyệt (hoặc quyền Quản trị) để cập nhật sản phẩm.', 'error');
      return;
    }
    const oc = approvedOCs.find((o) => o.ocId === selectedOcId);
    const displayOwner = isAdmin
      ? ocNameManual.trim() || oc?.displayName || 'Ban biên tập Lâm Thành'
      : oc?.displayName || '';
    if (!displayOwner) {
      notify('Vui lòng chọn hồ sơ OC.', 'error');
      return;
    }
    setBusy(true);
    const id = makeDocId('prod');
    try {
      await setDoc(doc(db, 'products', id), {
        category,
        title: title.trim(),
        ocId: oc?.ocId || '',
        ocName: displayOwner,
        agencyOrPublisher: agencyOrPublisher.trim() || oc?.agency || '',
        releaseDate: releaseDate.trim(),
        summary: summary.trim(),
        credits: credits.trim(),
        mediaUrl: sanitizeExternalUrl(mediaUrl),
        coverUrl: coverUrl.trim(),
        createdAt: serverTimestamp(),
      });
      setTitle('');
      setCredits('');
      setMediaUrl('');
      setCoverUrl('');
      setReleaseDate('');
      setComposerOpen(false);
      notify('Đã phát hành sản phẩm mới lên bảng cập nhật.', 'success');
      await loadProducts();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `products/${id}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (item: ProductRelease) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'products', item.id));
      setSelectedProduct(null);
      notify('Đã gỡ sản phẩm.', 'neutral');
      await loadProducts();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `products/${item.id}`);
    }
  };

  const filtered = products.filter((p) => (activeCat === 'all' ? true : p.category === activeCat));

  return (
    <div className="animate-subtle-fade">
      <PageMasthead
        indexLabel="9 hạng mục phát hành"
        title="Sản Phẩm & Ấn Phẩm"
        subtitle="Cập nhật âm nhạc, phim ảnh, trailer âm nhạc / phim, show giải trí, sự kiện, tạp chí, thương hiệu và tuần san. Mỗi hạng mục đi kèm mẫu bài đăng chuẩn."
        imageSrc={appearance.releasesImage || DEFAULT_IMAGES.releases}
        imageAlt="Sản phẩm và ấn phẩm Lâm Thành"
      >
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#8C2323] transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Đăng sản phẩm mới
        </button>
      </PageMasthead>

      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-10 space-y-10">
        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-[#E2DDD4] pb-5">
          <button
            type="button"
            onClick={() => setActiveCat('all')}
            className={`px-3.5 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeCat === 'all'
                ? 'border-[#1C1917] bg-[#1C1917] text-white'
                : 'border-[#D8D2C7] bg-white text-[#57534E] hover:border-[#1C1917]'
            }`}
          >
            Tất cả
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setActiveCat(c)}
              className={`px-3.5 py-1.5 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeCat === c
                  ? 'border-[#8C2323] bg-[#8C2323] text-white'
                  : 'border-[#D8D2C7] bg-white text-[#57534E] hover:border-[#1C1917]'
              }`}
            >
              {PRODUCT_CATEGORY_LABELS[c]}
            </button>
          ))}
        </div>

        {/* Standard Template Reference Ribbon */}
        {activeCat !== 'all' ? (
          <div className="border border-[#D8D2C7] bg-[#F5F2EB] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-[0.1em] text-[#78613B] font-medium">
                Mẫu bài đăng chuẩn — {PRODUCT_CATEGORY_LABELS[activeCat]}
              </p>
              <p className="text-xs text-[#57534E]">
                Bạn có thể sao chép biểu mẫu sẵn có hoặc mở khung đăng bài để điền trực tiếp.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void copyTemplate(activeCat)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#1C1917]/25 bg-white text-[#1C1917] hover:border-[#1C1917] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Sao chép mẫu
              </button>
              <button
                type="button"
                onClick={() => {
                  switchComposerCategory(activeCat);
                  setComposerOpen(true);
                }}
                className="px-3.5 py-2 text-xs font-medium bg-[#1C1917] text-white hover:bg-[#8C2323] cursor-pointer"
              >
                Dùng mẫu & đăng bài
              </button>
            </div>
          </div>
        ) : null}

        {/* Product Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-72 border border-[#E2DDD4] bg-[#F2EFE9]/50 animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <EmptyArchive
            title="Chưa có sản phẩm nào được cập nhật"
            description="Tất cả ấn phẩm âm nhạc, phim ảnh, trailer, tạp chí, show giải trí, sự kiện, thương hiệu và tuần san sẽ hiển thị tại đây."
            actionLabel="Đăng sản phẩm đầu tiên"
            onAction={() => setComposerOpen(true)}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {filtered.map((item) => (
              <article
                key={item.id}
                onClick={() => setSelectedProduct(item)}
                className="group border border-[#E2DDD4] bg-white overflow-hidden flex flex-col cursor-pointer hover:border-[#1C1917]/40 transition-colors"
              >
                <div className="aspect-[4/3] overflow-hidden bg-[#EFECE5] border-b border-[#E2DDD4]">
                  <SafeImage
                    src={item.coverUrl}
                    alt={item.title}
                    fallbackTitle={PRODUCT_CATEGORY_LABELS[item.category]}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col space-y-2">
                  <div className="flex items-center gap-2 text-xs text-[#78613B]">
                    <span>{PRODUCT_CATEGORY_LABELS[item.category]}</span>
                    {item.releaseDate ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{item.releaseDate}</span>
                      </>
                    ) : null}
                  </div>
                  <h3 className="font-serif text-xl text-[#1C1917] group-hover:text-[#8C2323] transition-colors line-clamp-2">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#57534E]">{item.ocName}</p>
                  <p className="text-xs text-[#78716C] line-clamp-2 pt-1 flex-1">{item.summary}</p>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Complete Template Directory Reference */}
        <div className="pt-8 border-t border-[#E2DDD4] space-y-5">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-[#78613B]">Thư viện mẫu</p>
            <h2 className="font-serif text-2xl text-[#1C1917] mt-1">
              Mẫu bài đăng cho từng loại sản phẩm
            </h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {CATEGORIES.map((c) => (
              <div key={c} className="border border-[#E2DDD4] bg-white p-4 flex flex-col justify-between gap-3">
                <div>
                  <h3 className="font-serif text-lg text-[#1C1917] mb-1">
                    {PRODUCT_CATEGORY_LABELS[c]}
                  </h3>
                  <p className="text-xs text-[#78716C] line-clamp-3 whitespace-pre-line">
                    {PRODUCT_TEMPLATES[c].summaryTemplate}
                  </p>
                </div>
                <div className="flex items-center gap-3 pt-2 border-t border-[#EEEAE2] text-xs">
                  <button
                    type="button"
                    onClick={() => void copyTemplate(c)}
                    className="text-[#57534E] hover:text-[#1C1917] cursor-pointer"
                  >
                    Sao chép
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      switchComposerCategory(c);
                      setComposerOpen(true);
                    }}
                    className="font-medium text-[#8C2323] hover:underline cursor-pointer"
                  >
                    Dùng mẫu này
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Product Composer Modal */}
      <ModalShell
        open={composerOpen}
        title="Đăng sản phẩm / ấn phẩm mới"
        onClose={() => setComposerOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handlePublish} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium">Hạng mục *</label>
              <select
                value={category}
                onChange={(e) => switchComposerCategory(e.target.value as ProductCategory)}
                className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {PRODUCT_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Ngày phát hành / diễn ra</label>
              <input
                type="text"
                value={releaseDate}
                onChange={(e) => setReleaseDate(e.target.value)}
                placeholder="VD: 20/12/2026"
                className="w-full border border-[#D8D2C7] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium">Tiêu đề sản phẩm *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={PRODUCT_TEMPLATES[category].titlePlaceholder}
              className="w-full border border-[#D8D2C7] px-3 py-2 text-sm"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            {approvedOCs.length > 0 ? (
              <div className="space-y-1">
                <label className="text-xs font-medium">Nghệ sĩ / Đơn vị OC</label>
                <select
                  value={selectedOcId}
                  onChange={(e) => setSelectedOcId(e.target.value)}
                  className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm"
                >
                  {approvedOCs.map((oc) => (
                    <option key={oc.ocId} value={oc.ocId}>
                      {oc.displayName}
                    </option>
                  ))}
                </select>
              </div>
            ) : isAdmin ? (
              <div className="space-y-1">
                <label className="text-xs font-medium">Tên nghệ sĩ / đơn vị</label>
                <input
                  type="text"
                  value={ocNameManual}
                  onChange={(e) => setOcNameManual(e.target.value)}
                  placeholder="Ban biên tập Lâm Thành"
                  className="w-full border border-[#D8D2C7] px-3 py-2 text-sm"
                />
              </div>
            ) : null}

            <div className="space-y-1">
              <label className="text-xs font-medium">Công ty / Tạp chí / Nhà phát hành</label>
              <input
                type="text"
                value={agencyOrPublisher}
                onChange={(e) => setAgencyOrPublisher(e.target.value)}
                className="w-full border border-[#D8D2C7] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-medium">Nội dung theo mẫu *</label>
            <textarea
              required
              rows={7}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full border border-[#D8D2C7] px-3 py-2 text-sm font-sans"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium">Credits / Ekip</label>
              <input
                type="text"
                value={credits}
                onChange={(e) => setCredits(e.target.value)}
                placeholder={PRODUCT_TEMPLATES[category].creditsPlaceholder}
                className="w-full border border-[#D8D2C7] px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Đường dẫn Trailer / MV / Bài gốc</label>
              <input
                type="url"
                value={mediaUrl}
                onChange={(e) => setMediaUrl(e.target.value)}
                placeholder="https://..."
                className="w-full border border-[#D8D2C7] px-3 py-2 text-sm"
              />
            </div>
          </div>

          <ImageFieldEditor
            label="Ảnh bìa / Poster sản phẩm"
            value={coverUrl}
            onChange={setCoverUrl}
            previewShape="landscape"
          />

          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 bg-[#1C1917] text-white text-sm font-medium hover:bg-[#8C2323] transition-colors cursor-pointer"
          >
            {busy ? 'Đang phát hành...' : 'Đăng sản phẩm'}
          </button>
        </form>
      </ModalShell>

      {/* Product Detail Modal */}
      <ModalShell
        open={Boolean(selectedProduct)}
        title={selectedProduct?.title || 'Chi tiết sản phẩm'}
        onClose={() => setSelectedProduct(null)}
        maxWidth="max-w-2xl"
      >
        {selectedProduct ? (
          <div className="space-y-5">
            {selectedProduct.coverUrl ? (
              <div className="overflow-hidden border border-[#E2DDD4] max-h-80">
                <SafeImage
                  src={selectedProduct.coverUrl}
                  alt={selectedProduct.title}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : null}
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#78613B]">
              <span>{PRODUCT_CATEGORY_LABELS[selectedProduct.category]}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedProduct.ocName}</span>
              {selectedProduct.agencyOrPublisher ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{selectedProduct.agencyOrPublisher}</span>
                </>
              ) : null}
              <span aria-hidden="true">·</span>
              <span>{formatDateVi(selectedProduct.createdAt)}</span>
            </div>
            <p className="text-sm text-[#292524] leading-relaxed whitespace-pre-line">
              {selectedProduct.summary}
            </p>
            {selectedProduct.credits ? (
              <p className="text-xs text-[#57534E] border-t border-[#E2DDD4] pt-3">
                Ekip: {selectedProduct.credits}
              </p>
            ) : null}
            <div className="flex items-center justify-between pt-3 border-t border-[#E2DDD4]">
              {selectedProduct.mediaUrl ? (
                <a
                  href={selectedProduct.mediaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8C2323] hover:underline"
                >
                  Mở liên kết phát hành
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              ) : (
                <span />
              )}
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => void handleDelete(selectedProduct)}
                  className="inline-flex items-center gap-1.5 text-xs text-[#8C2323] hover:underline cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Gỡ sản phẩm
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
      </ModalShell>
    </div>
  );
}
