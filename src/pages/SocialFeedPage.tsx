import React, { useEffect, useState } from 'react';
import { Heart, MessageSquare, Trash2, Waves } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  increment,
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
import { SOCIAL_POST_TEMPLATES } from '../lib/templates';
import {
  formatDateVi,
  makeDocId,
  OC_TYPE_LABELS,
  type OCProfile,
  type SocialComment,
  type SocialPost,
} from '../types/showbiz';
import { EmptyArchive, ImageFieldEditor, ModalShell, PageMasthead, SafeImage } from '../components/ArchivalUI';

export function SocialFeedPage() {
  const {
    appearance,
    approvedOCs,
    isAdmin,
    navigate,
    notify,
    openWaterArmyForTarget,
  } = useApp();

  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<'all' | 'artist' | 'business' | 'other'>('all');

  // Composer state
  const [selectedOcId, setSelectedOcId] = useState('');
  const [postType, setPostType] = useState('Cập nhật thường ngày');
  const [content, setContent] = useState('');
  const [hashtags, setHashtags] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Comments modal
  const [activePost, setActivePost] = useState<SocialPost | null>(null);
  const [comments, setComments] = useState<SocialComment[]>([]);
  const [commentOcId, setCommentOcId] = useState('');
  const [commentText, setCommentText] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);

  const loadPosts = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'social_posts'), orderBy('createdAt', 'desc'), limit(60))
      );
      setPosts(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SocialPost, 'id'>) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'social_posts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPosts();
  }, []);

  useEffect(() => {
    if (!selectedOcId && approvedOCs.length > 0) setSelectedOcId(approvedOCs[0].ocId);
    if (!commentOcId && approvedOCs.length > 0) setCommentOcId(approvedOCs[0].ocId);
  }, [approvedOCs, selectedOcId, commentOcId]);

  const applyTemplate = (tplId: string) => {
    const found = SOCIAL_POST_TEMPLATES.find((t) => t.id === tplId);
    if (!found) return;
    setPostType(found.label);
    setContent(found.sample);
    setHashtags(found.hashtags || '');
    notify(`Đã áp dụng mẫu: ${found.label}.`, 'neutral');
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    const oc: OCProfile | undefined = approvedOCs.find((o) => o.ocId === selectedOcId);
    if (!oc) {
      notify('Cần chọn một hồ sơ OC đã được Quản trị duyệt để đăng bài.', 'error');
      return;
    }
    if (!content.trim()) return;
    setSubmitting(true);
    const postId = makeDocId('post');
    try {
      await setDoc(doc(db, 'social_posts', postId), {
        ocId: oc.ocId,
        ocName: oc.displayName,
        ocType: oc.type,
        ocAvatarUrl: oc.avatarUrl || '',
        ocAgency: oc.agency || oc.district || '',
        postType: postType.trim() || 'Cập nhật',
        content: content.trim(),
        hashtags: hashtags.trim(),
        imageUrl: imageUrl.trim(),
        likesCount: 0,
        boostCount: 0,
        createdAt: serverTimestamp(),
      });
      setContent('');
      setHashtags('');
      setImageUrl('');
      notify('Đã đăng bài lên Mạng xã hội OC.', 'success');
      await loadPosts();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `social_posts/${postId}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleLike = async (post: SocialPost) => {
    try {
      await updateDoc(doc(db, 'social_posts', post.id), {
        likesCount: increment(1),
      });
      setPosts((prev) =>
        prev.map((p) => (p.id === post.id ? { ...p, likesCount: p.likesCount + 1 } : p))
      );
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeletePost = async (post: SocialPost) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'social_posts', post.id));
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      notify('Đã xóa bài đăng.', 'neutral');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `social_posts/${post.id}`);
    }
  };

  const openComments = async (post: SocialPost) => {
    setActivePost(post);
    setLoadingComments(true);
    try {
      const snap = await getDocs(
        query(
          collection(db, 'social_posts', post.id, 'comments'),
          orderBy('createdAt', 'asc'),
          limit(60)
        )
      );
      setComments(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SocialComment, 'id'>) }))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, `social_posts/${post.id}/comments`);
    } finally {
      setLoadingComments(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePost || !commentText.trim()) return;
    const oc = approvedOCs.find((o) => o.ocId === commentOcId);
    if (!oc) {
      notify('Cần chọn một hồ sơ OC đã duyệt để bình luận.', 'error');
      return;
    }
    const cId = makeDocId('cmt');
    try {
      await setDoc(doc(db, 'social_posts', activePost.id, 'comments', cId), {
        ocId: oc.ocId,
        ocName: oc.displayName,
        ocType: oc.type,
        ocAvatarUrl: oc.avatarUrl || '',
        content: commentText.trim(),
        createdAt: serverTimestamp(),
      });
      setCommentText('');
      await openComments(activePost);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `social_posts/${activePost.id}/comments/${cId}`);
    }
  };

  const visible = posts.filter((p) => (filterType === 'all' ? true : p.ocType === filterType));

  return (
    <div className="animate-subtle-fade">
      <PageMasthead
        indexLabel="Không gian nhân vật · Ẩn danh tính thật"
        title="Mạng Xã Hội OC"
        subtitle="Tất cả thông tin tài khoản thật đều bị ẩn tuyệt đối. Chỉ hiển thị nghệ danh, ảnh đại diện và nội dung phát ngôn của Nghệ sĩ, Doanh nghiệp hoặc Nhân sự nghề khác đã được duyệt."
        imageSrc={appearance.socialImage || DEFAULT_IMAGES.social}
        imageAlt="Mạng xã hội Lâm Thành"
      />

      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-10">
        <div className="grid lg:grid-cols-12 gap-10 items-start">
          {/* Left Composer + Post Templates */}
          <aside className="lg:col-span-5 space-y-6">
            <form onSubmit={handlePublish} className="border border-[#E2DDD4] bg-white p-6 space-y-4">
              <div className="border-b border-[#E2DDD4] pb-3">
                <h2 className="font-serif text-xl text-[#1C1917]">Đăng bài mới (hiển thị OC)</h2>
                <p className="text-xs text-[#78716C] mt-1">
                  Hỗ trợ mẫu bài đăng chuẩn cho nghệ sĩ, thông cáo doanh nghiệp và blogger.
                </p>
              </div>

              {approvedOCs.length === 0 ? (
                <div className="bg-[#F5F2EB] border border-[#E2DDD4] p-4 space-y-3 text-xs text-[#57534E]">
                  <p>
                    Hiện chưa có hồ sơ OC nào được Quản trị duyệt. Chỉ nhân vật đã duyệt mới được phép đăng bài trên Mạng xã hội OC.
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate('register')}
                    className="px-4 py-2 bg-[#1C1917] text-white font-medium cursor-pointer"
                  >
                    Đến trang báo danh OC
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Đăng với tư cách OC</label>
                    <select
                      value={selectedOcId}
                      onChange={(e) => setSelectedOcId(e.target.value)}
                      className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                    >
                      {approvedOCs.map((oc) => (
                        <option key={oc.ocId} value={oc.ocId}>
                          {oc.displayName} ({OC_TYPE_LABELS[oc.type]})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-xs font-medium text-[#78613B]">Mẫu bài đăng nhanh:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {SOCIAL_POST_TEMPLATES.map((tpl) => (
                        <button
                          key={tpl.id}
                          type="button"
                          onClick={() => applyTemplate(tpl.id)}
                          className="px-2.5 py-1.5 text-xs border border-[#D8D2C7] bg-[#FBF9F5] hover:border-[#8C2323] text-[#1C1917] transition-colors cursor-pointer"
                        >
                          {tpl.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium">Chủ đề / Phân loại</label>
                    <input
                      type="text"
                      value={postType}
                      onChange={(e) => setPostType(e.target.value)}
                      className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium">Nội dung bài đăng *</label>
                    <textarea
                      required
                      rows={6}
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      placeholder="Chia sẻ lịch trình, thông cáo, hình ảnh hậu trường hoặc bất kỳ thông tin gì dưới góc nhìn nhân vật..."
                      className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium">Hashtag (tùy chọn)</label>
                    <input
                      type="text"
                      value={hashtags}
                      onChange={(e) => setHashtags(e.target.value)}
                      placeholder="#LamThanh #ThongCao #SuKien"
                      className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                    />
                  </div>

                  <ImageFieldEditor
                    label="Ảnh đính kèm (tùy chọn)"
                    value={imageUrl}
                    onChange={setImageUrl}
                    previewShape="landscape"
                  />

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 bg-[#1C1917] text-white text-sm font-medium hover:bg-[#8C2323] transition-colors cursor-pointer"
                  >
                    {submitting ? 'Đang đăng...' : 'Đăng lên bảng tin'}
                  </button>
                </>
              )}
            </form>
          </aside>

          {/* Right Feed */}
          <div className="lg:col-span-7 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2DDD4] pb-4">
              <div className="flex items-center gap-1 bg-[#EFECE5] p-1">
                {([
                  { id: 'all', label: 'Tất cả' },
                  { id: 'artist', label: 'Nghệ sĩ' },
                  { id: 'business', label: 'Doanh nghiệp' },
                  { id: 'other', label: 'Nghề khác' },
                ] as const).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setFilterType(t.id)}
                    className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                      filterType === t.id ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => navigate('confession')}
                className="text-xs font-medium text-[#8C2323] hover:underline cursor-pointer"
              >
                Chuyển sang Confession ẩn danh
              </button>
            </div>

            {loading ? (
              <div className="space-y-4">
                {[1, 2].map((n) => (
                  <div key={n} className="h-48 border border-[#E2DDD4] bg-[#F2EFE9]/60 animate-pulse" />
                ))}
              </div>
            ) : visible.length === 0 ? (
              <EmptyArchive
                title="Bảng tin mạng xã hội đang trống"
                description="Khi các nghệ sĩ, doanh nghiệp hoặc nhân sự khác đăng bài, toàn bộ nội dung chỉ hiển thị nhân vật (không lộ danh tính thật)."
              />
            ) : (
              <div className="space-y-6">
                {visible.map((post) => (
                  <article key={post.id} className="border border-[#E2DDD4] bg-white p-6 space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 overflow-hidden border border-[#E2DDD4] bg-[#EFECE5] shrink-0">
                          <SafeImage
                            src={post.ocAvatarUrl}
                            alt={post.ocName}
                            className="w-full h-full object-cover"
                            fallbackTitle={post.ocName.slice(0, 2)}
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="font-serif text-lg text-[#1C1917] truncate">
                            {post.ocName}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#78716C]">
                            <span>{OC_TYPE_LABELS[post.ocType]}</span>
                            {post.postType ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{post.postType}</span>
                              </>
                            ) : null}
                            <span aria-hidden="true">·</span>
                            <span>{formatDateVi(post.createdAt)}</span>
                          </div>
                        </div>
                      </div>
                      {isAdmin ? (
                        <button
                          type="button"
                          onClick={() => void handleDeletePost(post)}
                          className="p-1.5 text-[#8C2323] hover:bg-[#F5F2EB] cursor-pointer"
                          title="Xóa bài"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : null}
                    </div>

                    <p className="text-sm text-[#292524] leading-relaxed whitespace-pre-line">
                      {post.content}
                    </p>

                    {post.hashtags ? (
                      <p className="text-xs text-[#78613B] font-medium">{post.hashtags}</p>
                    ) : null}

                    {post.imageUrl ? (
                      <div className="overflow-hidden border border-[#E2DDD4] bg-[#EFECE5] max-h-96">
                        <SafeImage
                          src={post.imageUrl}
                          alt={`Ảnh bài viết của ${post.ocName}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : null}

                    <div className="pt-3 border-t border-[#EEEAE2] flex flex-wrap items-center justify-between gap-3 text-xs text-[#57534E]">
                      <div className="flex items-center gap-5">
                        <button
                          type="button"
                          onClick={() => void handleLike(post)}
                          className="inline-flex items-center gap-1.5 hover:text-[#8C2323] transition-colors cursor-pointer"
                        >
                          <Heart className="w-4 h-4" />
                          <span className="font-mono tabular-nums">{post.likesCount}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void openComments(post)}
                          className="inline-flex items-center gap-1.5 hover:text-[#1C1917] transition-colors cursor-pointer"
                        >
                          <MessageSquare className="w-4 h-4" />
                          <span>Bình luận</span>
                        </button>
                        {post.boostCount > 0 ? (
                          <span className="text-[#8C2323] font-mono tabular-nums">
                            Độ nóng thủy quân: +{post.boostCount}
                          </span>
                        ) : null}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          openWaterArmyForTarget({
                            targetType: 'social',
                            targetId: post.id,
                            targetPreview: `${post.ocName}: ${post.content.slice(0, 80)}`,
                          })
                        }
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#78613B] hover:text-[#8C2323] transition-colors cursor-pointer"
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
        </div>
      </section>

      {/* Social Post Comments Modal */}
      <ModalShell
        open={Boolean(activePost)}
        title={`Bình luận — ${activePost?.ocName || ''}`}
        onClose={() => setActivePost(null)}
        maxWidth="max-w-lg"
      >
        <div className="space-y-5">
          {loadingComments ? (
            <p className="text-xs text-[#78716C]">Đang tải bình luận...</p>
          ) : comments.length === 0 ? (
            <p className="text-xs text-[#78716C]">Chưa có bình luận nào cho bài đăng này.</p>
          ) : (
            <div className="divide-y divide-[#E2DDD4] max-h-64 overflow-y-auto">
              {comments.map((c) => (
                <div key={c.id} className="py-3 flex gap-3">
                  <div className="w-8 h-8 border border-[#E2DDD4] overflow-hidden shrink-0">
                    <SafeImage src={c.ocAvatarUrl} alt={c.ocName} className="w-full h-full object-cover" />
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-medium text-[#1C1917]">{c.ocName}</span>
                      <span className="text-[#78716C]">{formatDateVi(c.createdAt)}</span>
                    </div>
                    <p className="text-sm text-[#44403C] whitespace-pre-line">{c.content}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {approvedOCs.length > 0 ? (
            <form onSubmit={handleAddComment} className="space-y-3 pt-4 border-t border-[#E2DDD4]">
              <select
                value={commentOcId}
                onChange={(e) => setCommentOcId(e.target.value)}
                className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-xs"
              >
                {approvedOCs.map((oc) => (
                  <option key={oc.ocId} value={oc.ocId}>
                    Bình luận với tên: {oc.displayName}
                  </option>
                ))}
              </select>
              <textarea
                rows={2}
                required
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Viết bình luận dưới góc nhìn nhân vật..."
                className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium bg-[#1C1917] text-white hover:bg-[#8C2323] cursor-pointer"
              >
                Gửi bình luận
              </button>
            </form>
          ) : (
            <p className="text-xs text-[#78716C]">
              Cần có ít nhất một OC đã được duyệt để bình luận tại Mạng xã hội OC.
            </p>
          )}
        </div>
      </ModalShell>
    </div>
  );
}
