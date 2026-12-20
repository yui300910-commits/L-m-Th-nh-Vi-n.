import React, { useEffect, useState } from 'react';
import { Check, Download, LogOut, X } from 'lucide-react';
import {
  collection,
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
import { buildTimestampTag, downloadCsv, downloadJson } from '../lib/exportUtils';
import { DEFAULT_IMAGES } from '../lib/media';
import {
  formatCurrency,
  formatDateVi,
  makeDocId,
  OC_TYPE_LABELS,
  STATUS_LABELS,
  type PlayerOCLink,
  type ProfileEditRequest,
} from '../types/showbiz';
import { EmptyArchive, ImageFieldEditor, ModalShell, PageMasthead, SafeImage } from '../components/ArchivalUI';

export function AccountPage() {
  const {
    isAdmin,
    playerSession,
    playerWallet,
    playerOCs,
    approvedOCs,
    playerNotifications,
    appearance,
    refreshAppearance,
    refreshPlayerData,
    refreshApprovedOCs,
    signOutAll,
    openAuthModal,
    navigate,
    notify,
  } = useApp();

  // Player avatar/cover edit request modal
  const [editTarget, setEditTarget] = useState<PlayerOCLink | null>(null);
  const [avatarDraft, setAvatarDraft] = useState('');
  const [coverDraft, setCoverDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [busy, setBusy] = useState(false);

  // Admin appearance settings
  const [heroImage, setHeroImage] = useState(appearance.heroImage || DEFAULT_IMAGES.hero);
  const [archivesImage, setArchivesImage] = useState(appearance.archivesImage || DEFAULT_IMAGES.archives);
  const [socialImage, setSocialImage] = useState(appearance.socialImage || DEFAULT_IMAGES.social);
  const [releasesImage, setReleasesImage] = useState(appearance.releasesImage || DEFAULT_IMAGES.releases);
  const [missionsImage, setMissionsImage] = useState(appearance.missionsImage || DEFAULT_IMAGES.missions);
  const [treasuryImage, setTreasuryImage] = useState(appearance.treasuryImage || DEFAULT_IMAGES.treasury);
  const [siteSubtitle, setSiteSubtitle] = useState(appearance.siteSubtitle);

  // Admin pending edit requests
  const [editRequests, setEditRequests] = useState<ProfileEditRequest[]>([]);

  useEffect(() => {
    setHeroImage(appearance.heroImage || DEFAULT_IMAGES.hero);
    setArchivesImage(appearance.archivesImage || DEFAULT_IMAGES.archives);
    setSocialImage(appearance.socialImage || DEFAULT_IMAGES.social);
    setReleasesImage(appearance.releasesImage || DEFAULT_IMAGES.releases);
    setMissionsImage(appearance.missionsImage || DEFAULT_IMAGES.missions);
    setTreasuryImage(appearance.treasuryImage || DEFAULT_IMAGES.treasury);
    setSiteSubtitle(appearance.siteSubtitle);
  }, [appearance]);

  const loadAdminEditRequests = async () => {
    if (!isAdmin) return;
    try {
      const snap = await getDocs(
        query(collection(db, 'oc_edit_requests'), orderBy('createdAt', 'desc'), limit(40))
      );
      setEditRequests(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ProfileEditRequest, 'id'>) }))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'oc_edit_requests');
    }
  };

  useEffect(() => {
    if (isAdmin) void loadAdminEditRequests();
    if (playerSession) void refreshPlayerData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin, playerSession?.playerId]);

  const handleMarkRead = async (notifId: string) => {
    if (!playerSession) return;
    try {
      await updateDoc(doc(db, 'player_notifications', playerSession.playerId, 'items', notifId), {
        isRead: true,
      });
      await refreshPlayerData();
    } catch (err) {
      console.error(err);
    }
  };

  const handleSubmitImageEditRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerSession || !editTarget) return;
    setBusy(true);
    const reqId = makeDocId('ereq');
    try {
      await updateDoc(doc(db, 'player_oc_links', playerSession.playerId, 'ocs', editTarget.ocId), {
        avatarUrl: avatarDraft.trim(),
        coverUrl: coverDraft.trim(),
      });
      await setDoc(doc(db, 'oc_edit_requests', reqId), {
        ocId: editTarget.ocId,
        ocName: editTarget.displayName,
        playerId: playerSession.playerId,
        avatarUrl: avatarDraft.trim(),
        coverUrl: coverDraft.trim(),
        summaryNote: noteDraft.trim(),
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      setEditTarget(null);
      setNoteDraft('');
      notify('Đã gửi yêu cầu cập nhật ảnh đại diện / ảnh bìa tới Quản trị để đồng bộ lên Kho lưu trữ.', 'success');
      await refreshPlayerData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `oc_edit_requests/${reqId}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSaveAppearance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setBusy(true);
    try {
      await setDoc(doc(db, 'site_settings', 'appearance'), {
        heroImage: heroImage.trim(),
        archivesImage: archivesImage.trim(),
        socialImage: socialImage.trim(),
        releasesImage: releasesImage.trim(),
        missionsImage: missionsImage.trim(),
        treasuryImage: treasuryImage.trim(),
        siteSubtitle: siteSubtitle.trim(),
        updatedAt: serverTimestamp(),
      });
      await refreshAppearance();
      notify('Đã lưu cấu hình ảnh bìa và giao diện cho tất cả các mục.', 'success');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'site_settings/appearance');
    } finally {
      setBusy(false);
    }
  };

  const handleResolveEditReq = async (req: ProfileEditRequest, approve: boolean) => {
    if (!isAdmin) return;
    try {
      if (approve) {
        const updatePayload: Record<string, unknown> = { updatedAt: serverTimestamp() };
        if (req.avatarUrl !== undefined) updatePayload.avatarUrl = req.avatarUrl;
        if (req.coverUrl !== undefined) updatePayload.coverUrl = req.coverUrl;
        await updateDoc(doc(db, 'oc_profiles', req.ocId), updatePayload);
        await updateDoc(doc(db, 'oc_edit_requests', req.id), { status: 'approved' });
        await setDoc(doc(db, 'player_notifications', req.playerId, 'items', makeDocId('ntf')), {
          playerId: req.playerId,
          title: 'Đã duyệt cập nhật ảnh hồ sơ',
          message: `Ảnh đại diện / ảnh bìa mới cho hồ sơ ${req.ocName} đã được cập nhật lên Kho lưu trữ.`,
          category: 'profile',
          isRead: false,
          createdAt: serverTimestamp(),
        });
        await refreshApprovedOCs();
      } else {
        await updateDoc(doc(db, 'oc_edit_requests', req.id), { status: 'rejected' });
        await setDoc(doc(db, 'player_notifications', req.playerId, 'items', makeDocId('ntf')), {
          playerId: req.playerId,
          title: 'Từ chối yêu cầu đổi ảnh hồ sơ',
          message: `Yêu cầu đổi ảnh đại diện / ảnh bìa cho hồ sơ ${req.ocName} chưa được chấp nhận.`,
          category: 'profile',
          isRead: false,
          createdAt: serverTimestamp(),
        });
      }
      notify(approve ? 'Đã cập nhật ảnh lên Kho lưu trữ.' : 'Đã từ chối yêu cầu.', 'neutral');
      await loadAdminEditRequests();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `oc_edit_requests/${req.id}`);
    }
  };

  if (!isAdmin && !playerSession) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center space-y-5">
        <h1 className="font-serif text-3xl text-[#1C1917]">Tài khoản & Điều hành</h1>
        <p className="text-sm text-[#57534E]">
          Đăng nhập tài khoản người chơi (tên đăng nhập & mật khẩu) hoặc đăng nhập Quản trị bằng Google.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => openAuthModal('player')}
            className="px-5 py-2.5 text-xs font-medium bg-[#1C1917] text-white cursor-pointer"
          >
            Đăng nhập người chơi
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('admin')}
            className="px-5 py-2.5 text-xs font-medium border border-[#8C2323] text-[#8C2323] cursor-pointer"
          >
            Đăng nhập Quản trị
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-subtle-fade">
      <PageMasthead
        indexLabel={isAdmin ? 'Trung tâm Quản trị tối cao' : 'Tài khoản riêng tư'}
        title={isAdmin ? 'Bảng Điều Khiển Quản Trị' : `Xin chào, ${playerSession?.displayUsername}`}
        subtitle={
          isAdmin
            ? `Đang xác thực với quyền duy nhất: ${ADMIN_EMAIL}.`
            : 'Mọi thông tin tài khoản, số dư và thông báo tại đây được bảo mật riêng tư, không hiển thị công khai trên trang OC.'
        }
      >
        <button
          type="button"
          onClick={() => void signOutAll()}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#1C1917]/30 text-[#1C1917] hover:border-[#8C2323] hover:text-[#8C2323] cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Đăng xuất
        </button>
      </PageMasthead>

      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-10 space-y-12">
        {/* Player Private Dashboard */}
        {playerSession ? (
          <div className="space-y-10">
            <div className="grid sm:grid-cols-3 border border-[#E2DDD4] bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#E2DDD4]">
              <div className="p-6">
                <p className="text-xs text-[#78716C] mb-1">Số dư tài khoản</p>
                <p className="font-mono text-2xl font-medium tabular-nums text-[#1C1917]">
                  {formatCurrency(playerWallet?.balance || 0)}
                </p>
              </div>
              <div className="p-6">
                <p className="text-xs text-[#78716C] mb-1">Tổng lương / thưởng đã nhận</p>
                <p className="font-mono text-2xl font-medium tabular-nums text-[#14532D]">
                  {formatCurrency(playerWallet?.totalSalary || 0)}
                </p>
              </div>
              <div className="p-6">
                <p className="text-xs text-[#78716C] mb-1">Thuế & thủy quân đã trừ</p>
                <p className="font-mono text-2xl font-medium tabular-nums text-[#8C2323]">
                  {formatCurrency(
                    (playerWallet?.totalTaxPaid || 0) + (playerWallet?.totalWaterArmySpent || 0)
                  )}
                </p>
              </div>
            </div>

            <div className="grid lg:grid-cols-12 gap-8 items-start">
              {/* Player OC List + Image Edit */}
              <div className="lg:col-span-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-2xl text-[#1C1917]">Hồ sơ nhân vật của bạn</h2>
                  <button
                    type="button"
                    onClick={() => navigate('register')}
                    className="text-xs font-medium text-[#8C2323] hover:underline cursor-pointer"
                  >
                    + Báo danh mới
                  </button>
                </div>
                {playerOCs.length === 0 ? (
                  <EmptyArchive
                    title="Chưa có hồ sơ OC nào"
                    description="Báo danh Nghệ sĩ, Doanh nghiệp hoặc Nghề nghiệp khác để bắt đầu."
                    actionLabel="Đi tới Báo danh"
                    onAction={() => navigate('register')}
                  />
                ) : (
                  <div className="space-y-4">
                    {playerOCs.map((oc) => {
                      const isLiveApproved = approvedOCs.some((a) => a.ocId === oc.ocId);
                      const displayStatus = isLiveApproved ? 'approved' : oc.status;
                      return (
                        <div key={oc.ocId} className="border border-[#E2DDD4] bg-white p-4 flex gap-4 items-center">
                          <div className="w-16 h-16 border border-[#E2DDD4] overflow-hidden shrink-0">
                            <SafeImage src={oc.avatarUrl} alt={oc.displayName} className="w-full h-full object-cover" />
                          </div>
                          <div className="flex-1 min-w-0 space-y-0.5">
                            <p className="font-serif text-lg text-[#1C1917] truncate">{oc.displayName}</p>
                            <p className="text-xs text-[#78716C]">
                              {OC_TYPE_LABELS[oc.ocType]} · {STATUS_LABELS[displayStatus]}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setEditTarget(oc);
                              setAvatarDraft(oc.avatarUrl || '');
                              setCoverDraft(oc.coverUrl || '');
                              setNoteDraft('');
                            }}
                            className="px-3 py-1.5 text-xs border border-[#D8D2C7] hover:border-[#1C1917] cursor-pointer whitespace-nowrap shrink-0"
                          >
                            Đổi ảnh
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Player Private Notifications */}
              <div className="lg:col-span-6 space-y-4">
                <h2 className="font-serif text-2xl text-[#1C1917]">Thông báo riêng từ Quản trị</h2>
                {playerNotifications.length === 0 ? (
                  <div className="border border-[#E2DDD4] bg-white p-8 text-center text-xs text-[#78716C]">
                    Chưa có thông báo mới (kết quả duyệt thủy quân, thuế, lương sẽ hiển thị tại đây).
                  </div>
                ) : (
                  <div className="divide-y divide-[#E2DDD4] border border-[#E2DDD4] bg-white">
                    {playerNotifications.map((n) => (
                      <div key={n.id} className={`p-4 space-y-1.5 ${n.isRead ? 'opacity-75' : 'bg-[#FBF9F5]'}`}>
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-sm font-medium text-[#1C1917]">{n.title}</p>
                          {!n.isRead ? (
                            <button
                              type="button"
                              onClick={() => void handleMarkRead(n.id)}
                              className="text-xs text-[#8C2323] hover:underline cursor-pointer shrink-0"
                            >
                              Đánh dấu đã đọc
                            </button>
                          ) : null}
                        </div>
                        <p className="text-xs text-[#44403C] leading-relaxed">{n.message}</p>
                        <p className="text-xs text-[#78716C]">{formatDateVi(n.createdAt)}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : null}

        {/* Admin Control Console */}
        {isAdmin ? (
          <div className="space-y-12">
            {/* Quick Links */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Random chỉ số nghệ sĩ', route: 'stats_random' as const, desc: 'Tạo mã & quay 8 chỉ số' },
                { label: 'Duyệt đơn thủy quân', route: 'water_army' as const, desc: 'Danh sách người thuê mật' },
                { label: 'Thuế & Nhận lương', route: 'tax_salary' as const, desc: 'Phát lương, thu thuế & sổ cái' },
                { label: 'Duyệt hồ sơ báo danh', route: 'archives' as const, desc: 'Xem đơn chờ duyệt & sửa ảnh' },
              ].map((tile) => (
                <button
                  key={tile.route}
                  type="button"
                  onClick={() => navigate(tile.route)}
                  className="text-left border border-[#D8D2C7] bg-white p-5 hover:border-[#8C2323] transition-colors cursor-pointer"
                >
                  <p className="font-serif text-lg text-[#1C1917] mb-1">{tile.label}</p>
                  <p className="text-xs text-[#78716C]">{tile.desc}</p>
                </button>
              ))}
            </div>

            {/* Review Avatar/Cover Edit Requests */}
            <div className="space-y-4">
              <h2 className="font-serif text-2xl text-[#1C1917]">Yêu cầu đổi ảnh đại diện / ảnh bìa từ người chơi</h2>
              {editRequests.filter((r) => r.status === 'pending').length === 0 ? (
                <div className="border border-[#E2DDD4] bg-white p-6 text-xs text-[#78716C]">
                  Hiện không có yêu cầu thay đổi ảnh nào đang chờ duyệt.
                </div>
              ) : (
                <div className="grid md:grid-cols-2 gap-4">
                  {editRequests
                    .filter((r) => r.status === 'pending')
                    .map((req) => (
                      <div key={req.id} className="border border-[#E2DDD4] bg-white p-5 space-y-3">
                        <div className="flex items-center justify-between">
                          <p className="font-serif text-lg text-[#1C1917]">{req.ocName}</p>
                          <span className="text-xs text-[#78716C]">{formatDateVi(req.createdAt)}</span>
                        </div>
                        <div className="flex gap-3">
                          {req.avatarUrl ? (
                            <div className="w-16 h-16 border border-[#E2DDD4] overflow-hidden">
                              <SafeImage src={req.avatarUrl} alt="Avatar mới" className="w-full h-full object-cover" />
                            </div>
                          ) : null}
                          {req.coverUrl ? (
                            <div className="w-36 h-16 border border-[#E2DDD4] overflow-hidden">
                              <SafeImage src={req.coverUrl} alt="Cover mới" className="w-full h-full object-cover" />
                            </div>
                          ) : null}
                        </div>
                        {req.summaryNote ? (
                          <p className="text-xs text-[#57534E]">{req.summaryNote}</p>
                        ) : null}
                        <div className="flex gap-2 pt-2 border-t border-[#EEEAE2]">
                          <button
                            type="button"
                            onClick={() => void handleResolveEditReq(req, true)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-[#14532D] text-white cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Duyệt ảnh
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleResolveEditReq(req, false)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs border border-[#8C2323] text-[#8C2323] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            Từ chối
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* Site Cover Images & Subtitle Customization */}
            <form onSubmit={handleSaveAppearance} className="border border-[#E2DDD4] bg-white p-6 sm:p-8 space-y-6">
              <div className="border-b border-[#E2DDD4] pb-3">
                <h2 className="font-serif text-2xl text-[#1C1917]">Tùy chỉnh ảnh bìa & mô tả từng chuyên mục</h2>
                <p className="text-xs text-[#78716C] mt-1">
                  Thay đổi ảnh banner trang chủ và ảnh đại diện của tất cả các chuyên mục trực tiếp bằng URL hoặc tải ảnh từ máy.
                </p>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium">Dòng mô tả trang chủ</label>
                <textarea
                  rows={2}
                  value={siteSubtitle}
                  onChange={(e) => setSiteSubtitle(e.target.value)}
                  className="w-full border border-[#D8D2C7] px-3 py-2 text-sm"
                />
              </div>

              <div className="grid md:grid-cols-2 gap-6">
                <ImageFieldEditor label="Ảnh bìa Trang chủ (Hero)" value={heroImage} onChange={setHeroImage} />
                <ImageFieldEditor label="Ảnh bìa Kho lưu trữ & Báo danh" value={archivesImage} onChange={setArchivesImage} />
                <ImageFieldEditor label="Ảnh bìa Mạng xã hội & Confession" value={socialImage} onChange={setSocialImage} />
                <ImageFieldEditor label="Ảnh bìa Sản phẩm & Ấn phẩm" value={releasesImage} onChange={setReleasesImage} />
                <ImageFieldEditor label="Ảnh bìa Nhiệm vụ & Random chỉ số" value={missionsImage} onChange={setMissionsImage} />
                <ImageFieldEditor label="Ảnh bìa Thủy quân & Thuế lương" value={treasuryImage} onChange={setTreasuryImage} />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="px-6 py-2.5 text-sm font-medium bg-[#1C1917] text-white hover:bg-[#8C2323] transition-colors cursor-pointer"
              >
                {busy ? 'Đang lưu...' : 'Lưu giao diện & ảnh các mục'}
              </button>
            </form>

            {/* Free Admin Data Export Center */}
            <div className="border border-[#E2DDD4] bg-white p-6 sm:p-8 space-y-5">
              <div className="border-b border-[#E2DDD4] pb-3">
                <h2 className="font-serif text-2xl text-[#1C1917]">Xuất dữ liệu & sao lưu miễn phí</h2>
                <p className="text-xs text-[#78716C] mt-1">
                  Tải trực tiếp toàn bộ dữ liệu về máy dưới dạng tệp CSV (mở được bằng Excel / Google Sheets) hoặc bản sao lưu JSON hoàn toàn miễn phí. Chỉ Quản trị mới có thể xuất toàn bộ kho dữ liệu bảo mật.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const colNames = [
                        'oc_profiles',
                        'artist_stat_rolls',
                        'announcements',
                        'missions',
                        'confessions',
                        'social_posts',
                        'products',
                        'water_army_packages',
                        'water_army_orders',
                        'player_wallets',
                        'tax_salary_ledger',
                      ];
                      const backup: Record<string, unknown[]> = {};
                      for (const name of colNames) {
                        const snap = await getDocs(query(collection(db, name), limit(500)));
                        backup[name] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
                      }
                      downloadJson(`lam_thanh_backup_${buildTimestampTag()}.json`, {
                        exportedAt: new Date().toISOString(),
                        data: backup,
                      });
                      notify('Đã tải bản sao lưu toàn bộ dữ liệu (.json) miễn phí.', 'success');
                    } catch (err) {
                      handleFirestoreError(err, OperationType.LIST, 'backup_export');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium bg-[#1C1917] text-white hover:bg-[#8C2323] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  Tải sao lưu đầy đủ (.json)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const snap = await getDocs(query(collection(db, 'oc_profiles'), limit(500)));
                      const rows = snap.docs.map((d) => d.data() as Record<string, unknown>);
                      downloadCsv(
                        `ho_so_oc_${buildTimestampTag()}.csv`,
                        [
                          { key: 'displayName', label: 'Tên hiển thị' },
                          { key: 'type', label: 'Loại hồ sơ' },
                          { key: 'status', label: 'Trạng thái' },
                          { key: 'agency', label: 'Công ty chủ quản' },
                          { key: 'gender', label: 'Giới tính' },
                          { key: 'age', label: 'Tuổi' },
                          { key: 'debutDate', label: 'Ngày xuất đạo' },
                          { key: 'statRollCode', label: 'Mã chỉ số' },
                          { key: 'district', label: 'Quận hoạt động' },
                          { key: 'occupation', label: 'Nghề nghiệp' },
                          { key: 'characterSummary', label: 'Tóm tắt nhân vật' },
                          { key: 'visionMission', label: 'Tầm nhìn sứ mệnh' },
                        ],
                        rows
                      );
                      notify('Đã xuất danh sách hồ sơ OC (.csv).', 'success');
                    } catch (err) {
                      handleFirestoreError(err, OperationType.LIST, 'oc_profiles');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border border-[#1C1917] text-[#1C1917] hover:bg-[#F5F2EB] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  Xuất hồ sơ OC (.csv)
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const snap = await getDocs(query(collection(db, 'products'), limit(500)));
                      const rows = snap.docs.map((d) => d.data() as Record<string, unknown>);
                      downloadCsv(
                        `san_pham_lam_thanh_${buildTimestampTag()}.csv`,
                        [
                          { key: 'category', label: 'Hạng mục' },
                          { key: 'title', label: 'Tiêu đề' },
                          { key: 'ocName', label: 'Nghệ sĩ / Đơn vị' },
                          { key: 'agencyOrPublisher', label: 'Nhà phát hành' },
                          { key: 'releaseDate', label: 'Ngày phát hành' },
                          { key: 'credits', label: 'Ekip' },
                          { key: 'summary', label: 'Nội dung' },
                        ],
                        rows
                      );
                      notify('Đã xuất danh sách sản phẩm (.csv).', 'success');
                    } catch (err) {
                      handleFirestoreError(err, OperationType.LIST, 'products');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium border border-[#D8D2C7] text-[#1C1917] hover:border-[#1C1917] transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  Xuất sản phẩm (.csv)
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </section>

      {/* Player Avatar/Cover Request Modal */}
      <ModalShell
        open={Boolean(editTarget)}
        title={`Đổi ảnh — ${editTarget?.displayName || ''}`}
        onClose={() => setEditTarget(null)}
      >
        <form onSubmit={handleSubmitImageEditRequest} className="space-y-4">
          <ImageFieldEditor
            label="Ảnh đại diện mới (Avatar)"
            value={avatarDraft}
            onChange={setAvatarDraft}
            previewShape="square"
            helperText={
              editTarget?.ocType === 'artist'
                ? 'Chỉ nhận hình ảnh nghệ sĩ Trung Quốc hoặc Hàn Quốc.'
                : undefined
            }
          />
          <ImageFieldEditor
            label="Ảnh bìa mới (Cover)"
            value={coverDraft}
            onChange={setCoverDraft}
            previewShape="landscape"
          />
          <div className="space-y-1">
            <label className="text-xs font-medium">Ghi chú gửi Quản trị (tùy chọn)</label>
            <input
              type="text"
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              className="w-full border border-[#D8D2C7] px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full py-2.5 bg-[#1C1917] text-white text-sm font-medium hover:bg-[#8C2323] cursor-pointer"
          >
            {busy ? 'Đang gửi...' : 'Gửi yêu cầu cập nhật ảnh'}
          </button>
        </form>
      </ModalShell>
    </div>
  );
}
