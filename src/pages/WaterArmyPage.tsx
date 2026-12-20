import React, { useEffect, useState } from 'react';
import { Check, Download, Lock, Plus, X } from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { buildTimestampTag, downloadCsv } from '../lib/exportUtils';
import { DEFAULT_IMAGES } from '../lib/media';
import { DEFAULT_WATER_ARMY_PRESETS } from '../lib/templates';
import {
  DIRECTION_LABELS,
  formatCurrency,
  formatDateVi,
  makeDocId,
  type WaterArmyDirection,
  type WaterArmyOrder,
  type WaterArmyPackage,
} from '../types/showbiz';
import { EmptyArchive, ModalShell, PageMasthead } from '../components/ArchivalUI';

export function WaterArmyPage() {
  const {
    appearance,
    isAdmin,
    playerSession,
    playerWallet,
    openAuthModal,
    notify,
    waterArmyPrefill,
    clearWaterArmyPrefill,
    refreshPlayerData,
  } = useApp();

  const [packages, setPackages] = useState<WaterArmyPackage[]>([]);
  const [orders, setOrders] = useState<WaterArmyOrder[]>([]);
  const [loadingPkgs, setLoadingPkgs] = useState(true);
  const [loadingOrders, setLoadingOrders] = useState(false);

  // Order form
  const [selectedPkgId, setSelectedPkgId] = useState('');
  const [ocName, setOcName] = useState('');
  const [targetType, setTargetType] = useState<'social' | 'confession' | 'other'>('social');
  const [targetId, setTargetId] = useState('');
  const [targetPreview, setTargetPreview] = useState('');
  const [direction, setDirection] = useState<WaterArmyDirection>('tang_boc');
  const [brief, setBrief] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Admin package creator
  const [pkgModalOpen, setPkgModalOpen] = useState(false);
  const [pkgDraft, setPkgDraft] = useState({
    name: '',
    price: 50000,
    scaleDescription: '',
    effectPoints: 100,
    duration: '12 giờ',
  });

  // Admin reject note modal
  const [rejectTarget, setRejectTarget] = useState<WaterArmyOrder | null>(null);
  const [rejectReason, setRejectReason] = useState('Chưa đủ điều kiện hoặc nội dung không phù hợp.');

  useEffect(() => {
    if (waterArmyPrefill) {
      setTargetType(waterArmyPrefill.targetType);
      setTargetId(waterArmyPrefill.targetId);
      setTargetPreview(waterArmyPrefill.targetPreview);
      clearWaterArmyPrefill();
    }
  }, [waterArmyPrefill, clearWaterArmyPrefill]);

  const loadPackages = async () => {
    setLoadingPkgs(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'water_army_packages'), orderBy('orderIndex', 'asc'), limit(20))
      );
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<WaterArmyPackage, 'id'>),
      }));
      setPackages(list);
      if (list.length > 0 && !selectedPkgId) setSelectedPkgId(list[0].id);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'water_army_packages');
    } finally {
      setLoadingPkgs(false);
    }
  };

  const loadOrders = async () => {
    if (!isAdmin) return;
    setLoadingOrders(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'water_army_orders'), orderBy('createdAt', 'desc'), limit(100))
      );
      setOrders(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<WaterArmyOrder, 'id'>) })));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'water_army_orders');
    } finally {
      setLoadingOrders(false);
    }
  };

  useEffect(() => {
    void loadPackages();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const seedDefaultPackages = async () => {
    if (!isAdmin) return;
    try {
      for (const preset of DEFAULT_WATER_ARMY_PRESETS) {
        const { id, ...rest } = preset;
        await setDoc(doc(db, 'water_army_packages', id), rest);
      }
      notify('Đã khởi tạo 3 gói bảng giá thủy quân mặc định.', 'success');
      await loadPackages();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'water_army_packages');
    }
  };

  const handleAddPackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const id = makeDocId('pkg');
    try {
      await setDoc(doc(db, 'water_army_packages', id), {
        name: pkgDraft.name.trim(),
        price: Number(pkgDraft.price),
        scaleDescription: pkgDraft.scaleDescription.trim(),
        effectPoints: Number(pkgDraft.effectPoints),
        duration: pkgDraft.duration.trim(),
        orderIndex: packages.length + 1,
      });
      setPkgModalOpen(false);
      setPkgDraft({ name: '', price: 50000, scaleDescription: '', effectPoints: 100, duration: '12 giờ' });
      notify('Đã thêm gói thủy quân mới.', 'success');
      await loadPackages();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `water_army_packages/${id}`);
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerSession) {
      openAuthModal('player');
      return;
    }
    const pkg = packages.find((p) => p.id === selectedPkgId);
    if (!pkg) {
      notify('Hiện chưa có gói thủy quân nào được mở.', 'error');
      return;
    }
    setSubmitting(true);
    const orderId = makeDocId('wa');
    try {
      await setDoc(doc(db, 'water_army_orders', orderId), {
        playerId: playerSession.playerId,
        usernameDisplay: playerSession.displayUsername,
        ocName: ocName.trim(),
        packageId: pkg.id,
        packageName: pkg.name,
        price: pkg.price,
        effectPoints: pkg.effectPoints,
        targetType,
        targetId: targetId.trim(),
        targetPreview: targetPreview.trim(),
        direction,
        brief: brief.trim(),
        status: 'pending',
        createdAt: serverTimestamp(),
      });
      setBrief('');
      setTargetId('');
      setTargetPreview('');
      notify(
        'Đã gửi hồ sơ thuê thủy quân bảo mật tới Quản trị. Kết quả duyệt sẽ gửi về hòm thư Tài khoản của bạn.',
        'success'
      );
      if (isAdmin) await loadOrders();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `water_army_orders/${orderId}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleApproveOrder = async (order: WaterArmyOrder) => {
    if (!isAdmin) return;
    try {
      await runTransaction(db, async (tx) => {
        const orderRef = doc(db, 'water_army_orders', order.id);
        const walletRef = doc(db, 'player_wallets', order.playerId);
        const ledgerRef = doc(db, 'tax_salary_ledger', makeDocId('led'));
        const notifRef = doc(
          db,
          'player_notifications',
          order.playerId,
          'items',
          makeDocId('ntf')
        );

        const walletSnap = await tx.get(walletRef);
        if (!walletSnap.exists()) {
          throw new Error('Không tìm thấy ví của người chơi này.');
        }
        const wallet = walletSnap.data();
        const nextBalance = Number(wallet.balance) - Number(order.price);

        tx.update(walletRef, {
          balance: nextBalance,
          totalWaterArmySpent: Number(wallet.totalWaterArmySpent || 0) + Number(order.price),
          updatedAt: serverTimestamp(),
        });

        tx.update(orderRef, {
          status: 'approved',
          adminNote: 'Đã duyệt và khấu trừ trực tiếp.',
          resolvedAt: serverTimestamp(),
        });

        tx.set(ledgerRef, {
          playerId: order.playerId,
          usernameLower: wallet.usernameLower || order.usernameDisplay.toLowerCase(),
          entryType: 'water_army',
          amount: Number(order.price),
          reason: `Duyệt đơn thủy quân: ${order.packageName}`,
          createdAt: serverTimestamp(),
        });

        tx.set(notifRef, {
          playerId: order.playerId,
          title: 'Đơn thuê thủy quân đã được duyệt',
          message: `Quản trị đã chấp nhận gói "${order.packageName}" và khấu trừ trực tiếp ${formatCurrency(order.price)} từ số dư của bạn. Số dư còn lại: ${formatCurrency(nextBalance)}.`,
          category: 'water_army',
          isRead: false,
          createdAt: serverTimestamp(),
        });
      });

      // Boost target post or confession if targetId matches an existing document
      if (order.targetId) {
        try {
          if (order.targetType === 'social') {
            await updateDoc(doc(db, 'social_posts', order.targetId), {
              boostCount: increment(order.effectPoints),
            });
          } else if (order.targetType === 'confession') {
            await updateDoc(doc(db, 'confessions', order.targetId), {
              boostCount: increment(order.effectPoints),
            });
          }
        } catch {
          // Target may be external or removed; ignore silently
        }
      }

      notify(`Đã duyệt đơn và trừ ${formatCurrency(order.price)} trực tiếp.`, 'success');
      await loadOrders();
      await refreshPlayerData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể duyệt đơn.';
      notify(msg, 'error');
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !rejectTarget) return;
    try {
      await updateDoc(doc(db, 'water_army_orders', rejectTarget.id), {
        status: 'rejected',
        adminNote: rejectReason.trim(),
        resolvedAt: serverTimestamp(),
      });
      await setDoc(
        doc(db, 'player_notifications', rejectTarget.playerId, 'items', makeDocId('ntf')),
        {
          playerId: rejectTarget.playerId,
          title: 'Đơn thuê thủy quân không được chấp nhận',
          message: `Yêu cầu thuê gói "${rejectTarget.packageName}" của bạn không được Quản trị chấp nhận. Lý do: ${rejectReason.trim()}`,
          category: 'water_army',
          isRead: false,
          createdAt: serverTimestamp(),
        }
      );
      setRejectTarget(null);
      notify('Đã từ chối đơn và gửi thông báo riêng cho người chơi.', 'neutral');
      await loadOrders();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `water_army_orders/${rejectTarget.id}`);
    }
  };

  return (
    <div className="animate-subtle-fade">
      <PageMasthead
        indexLabel="Bảo mật danh tính người thuê"
        title="Dịch Vụ Thuê Thủy Quân"
        subtitle={`Bảng giá công khai, hồ sơ đặt dịch vụ được mã hóa quyền truy cập — danh sách người thuê chỉ duy nhất Quản trị (${ADMIN_EMAIL}) nắm được và xét duyệt.`}
        imageSrc={appearance.treasuryImage || DEFAULT_IMAGES.treasury}
        imageAlt="Hồ sơ thuê thủy quân Lâm Thành"
      >
        {isAdmin ? (
          <button
            type="button"
            onClick={() => setPkgModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium bg-[#1C1917] text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Thêm gói bảng giá
          </button>
        ) : null}
      </PageMasthead>

      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-10 space-y-12">
        {/* Pricing Tiers */}
        <div className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs uppercase tracking-[0.14em] text-[#78613B]">Bảng giá niêm yết</p>
              <h2 className="font-serif text-3xl text-[#1C1917] mt-1">Các gói điều hướng dư luận</h2>
            </div>
            {isAdmin && packages.length === 0 ? (
              <button
                type="button"
                onClick={() => void seedDefaultPackages()}
                className="px-4 py-2 text-xs font-medium border border-[#8C2323] text-[#8C2323] hover:bg-[#8C2323] hover:text-white cursor-pointer"
              >
                Khởi tạo 3 gói giá mẫu
              </button>
            ) : null}
          </div>

          {loadingPkgs ? (
            <div className="h-36 border border-[#E2DDD4] bg-[#F2EFE9]/50 animate-pulse" />
          ) : packages.length === 0 ? (
            <EmptyArchive
              title="Chưa niêm yết bảng giá thủy quân"
              description="Quản trị có thể thêm các gói thủy quân và đơn giá ngay phía trên."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {packages.map((pkg) => {
                const active = selectedPkgId === pkg.id;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => setSelectedPkgId(pkg.id)}
                    className={`text-left border p-6 transition-colors flex flex-col gap-3 cursor-pointer ${
                      active ? 'border-[#8C2323] bg-white' : 'border-[#E2DDD4] bg-white hover:border-[#1C1917]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs text-[#78716C]">
                      <span>Thời lượng: {pkg.duration}</span>
                      <span className="font-mono text-[#78613B]">+{pkg.effectPoints} độ nóng</span>
                    </div>
                    <h3 className="font-serif text-2xl text-[#1C1917]">{pkg.name}</h3>
                    <p className="font-mono text-2xl font-medium tabular-nums text-[#8C2323]">
                      {formatCurrency(pkg.price)}
                    </p>
                    <p className="text-xs text-[#57534E] leading-relaxed">{pkg.scaleDescription}</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Hiring Dossier Form */}
        <div className="grid lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-6 border border-[#E2DDD4] bg-white p-6 sm:p-8 space-y-5">
            <div className="border-b border-[#E2DDD4] pb-3 flex items-center justify-between">
              <div>
                <h2 className="font-serif text-2xl text-[#1C1917]">Hồ sơ thuê thủy quân</h2>
                <p className="text-xs text-[#78716C] mt-1">
                  Đơn gửi trực tiếp về Quản trị, tuyệt đối không công khai danh tính.
                </p>
              </div>
              {playerWallet ? (
                <div className="text-right">
                  <p className="text-xs text-[#78716C]">Số dư hiện tại</p>
                  <p className="font-mono text-sm font-medium tabular-nums text-[#1C1917]">
                    {formatCurrency(playerWallet.balance)}
                  </p>
                </div>
              ) : null}
            </div>

            <form onSubmit={handleSubmitOrder} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-medium">Chọn gói thủy quân *</label>
                <select
                  value={selectedPkgId}
                  onChange={(e) => setSelectedPkgId(e.target.value)}
                  className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm"
                >
                  {packages.length === 0 ? (
                    <option value="">Chưa có gói nào</option>
                  ) : (
                    packages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — {formatCurrency(p.price)}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium">Nhân vật / bên đứng ra thuê</label>
                  <input
                    type="text"
                    value={ocName}
                    onChange={(e) => setOcName(e.target.value)}
                    placeholder="Tùy chọn (chỉ Admin xem)"
                    className="w-full border border-[#D8D2C7] px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Nơi triển khai</label>
                  <select
                    value={targetType}
                    onChange={(e) => setTargetType(e.target.value as 'social' | 'confession' | 'other')}
                    className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm"
                  >
                    <option value="social">Mạng xã hội OC</option>
                    <option value="confession">Confession ẩn danh</option>
                    <option value="other">Chiến dịch khác</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium">Mã bài viết / mô tả mục tiêu</label>
                <input
                  type="text"
                  value={targetPreview}
                  onChange={(e) => setTargetPreview(e.target.value)}
                  placeholder="VD: Bài đăng / Confession muốn tác động"
                  className="w-full border border-[#D8D2C7] px-3 py-2 text-sm"
                />
                {targetId ? (
                  <p className="text-xs font-mono text-[#78716C]">Mã liên kết: {targetId}</p>
                ) : null}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium">Hướng điều hướng dư luận</label>
                <select
                  value={direction}
                  onChange={(e) => setDirection(e.target.value as WaterArmyDirection)}
                  className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm"
                >
                  {(Object.keys(DIRECTION_LABELS) as WaterArmyDirection[]).map((k) => (
                    <option key={k} value={k}>
                      {DIRECTION_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium">Kịch bản / yêu cầu chi tiết *</label>
                <textarea
                  required
                  rows={4}
                  value={brief}
                  onChange={(e) => setBrief(e.target.value)}
                  placeholder="Ghi rõ từ khóa, nội dung bình luận mong muốn, đối tượng nhắc tới..."
                  className="w-full border border-[#D8D2C7] px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || packages.length === 0}
                className="w-full py-3 bg-[#1C1917] text-white text-sm font-medium hover:bg-[#8C2323] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? 'Đang gửi đơn mật...'
                  : !playerSession
                  ? 'Đăng nhập để gửi hồ sơ thuê'
                  : 'Gửi hồ sơ thuê thủy quân'}
              </button>
            </form>
          </div>

          {/* Admin-Only Confidential Order List */}
          <div className="lg:col-span-6 space-y-4">
            {!isAdmin ? (
              <div className="border border-[#D8D2C7] bg-[#F5F2EB] p-8 space-y-3 text-center">
                <Lock className="w-6 h-6 text-[#8C2323] mx-auto" strokeWidth={1.5} />
                <h3 className="font-serif text-xl text-[#1C1917]">Danh sách người thuê được khóa mật</h3>
                <p className="text-xs text-[#57534E] leading-relaxed">
                  Toàn bộ hồ sơ thuê thủy quân được bảo mật tuyệt đối và chỉ duy nhất tài khoản Quản trị (<span className="font-mono">{ADMIN_EMAIL}</span>) có quyền xem, duyệt (trừ tiền/điểm trực tiếp) hoặc từ chối kèm thông báo riêng tới người chơi.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-serif text-2xl text-[#1C1917]">
                    Danh sách hồ sơ thuê mật (Chỉ Quản trị thấy)
                  </h3>
                  {orders.length > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        downloadCsv(
                          `don_thuy_quan_mat_${buildTimestampTag()}.csv`,
                          [
                            { key: 'usernameDisplay', label: 'Tài khoản' },
                            { key: 'ocName', label: 'Nhân vật' },
                            { key: 'packageName', label: 'Gói thuê' },
                            { key: 'price', label: 'Giá (đ)' },
                            { key: 'directionLabel', label: 'Hướng dư luận' },
                            { key: 'targetPreview', label: 'Mục tiêu' },
                            { key: 'brief', label: 'Yêu cầu' },
                            { key: 'status', label: 'Trạng thái' },
                            { key: 'adminNote', label: 'Ghi chú Admin' },
                            { key: 'createdAt', label: 'Thời gian' },
                          ],
                          orders.map((ord) => ({
                            ...ord,
                            directionLabel: DIRECTION_LABELS[ord.direction],
                          }))
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D8D2C7] bg-white text-[#1C1917] hover:border-[#1C1917] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Xuất CSV
                    </button>
                  ) : null}
                </div>
                {loadingOrders ? (
                  <div className="h-32 border border-[#E2DDD4] bg-[#F2EFE9]/60 animate-pulse" />
                ) : orders.length === 0 ? (
                  <EmptyArchive
                    title="Chưa có đơn thuê thủy quân nào"
                    description="Mọi đơn đặt mới từ người chơi sẽ xuất hiện riêng tư tại đây."
                  />
                ) : (
                  <div className="space-y-4">
                    {orders.map((ord) => (
                      <div key={ord.id} className="border border-[#E2DDD4] bg-white p-5 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <p className="text-sm font-medium text-[#1C1917]">
                              {ord.usernameDisplay}
                              {ord.ocName ? ` · ${ord.ocName}` : ''}
                            </p>
                            <p className="text-xs text-[#78716C] mt-0.5">
                              {ord.packageName} · {formatCurrency(ord.price)} · {formatDateVi(ord.createdAt)}
                            </p>
                          </div>
                          <span className={`text-xs font-medium ${
                            ord.status === 'approved'
                              ? 'text-[#14532D]'
                              : ord.status === 'rejected'
                              ? 'text-[#8C2323]'
                              : 'text-[#78613B]'
                          }`}>
                            {ord.status === 'approved'
                              ? 'Đã duyệt'
                              : ord.status === 'rejected'
                              ? 'Đã từ chối'
                              : 'Chờ duyệt'}
                          </span>
                        </div>
                        <p className="text-xs text-[#78613B]">
                          Hướng: {DIRECTION_LABELS[ord.direction]}
                          {ord.targetPreview ? ` · Mục tiêu: ${ord.targetPreview}` : ''}
                        </p>
                        <p className="text-sm text-[#44403C] whitespace-pre-line">{ord.brief}</p>
                        {ord.status === 'pending' ? (
                          <div className="flex gap-2 pt-3 border-t border-[#EEEAE2]">
                            <button
                              type="button"
                              onClick={() => void handleApproveOrder(ord)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#14532D] text-white cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              Duyệt & trừ tiền ngay
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setRejectTarget(ord);
                                setRejectReason('Chưa đủ điều kiện hoặc nội dung không phù hợp.');
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium border border-[#8C2323] text-[#8C2323] cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                              Không duyệt
                            </button>
                          </div>
                        ) : ord.adminNote ? (
                          <p className="text-xs text-[#78716C] border-t border-[#EEEAE2] pt-2">
                            Ghi chú: {ord.adminNote}
                          </p>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Admin Add Package Modal */}
      <ModalShell open={pkgModalOpen} title="Thêm gói bảng giá thủy quân" onClose={() => setPkgModalOpen(false)}>
        <form onSubmit={handleAddPackage} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium">Tên gói *</label>
            <input
              required
              type="text"
              value={pkgDraft.name}
              onChange={(e) => setPkgDraft((d) => ({ ...d, name: e.target.value }))}
              className="w-full border border-[#D8D2C7] px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-medium">Giá (đ / điểm) *</label>
              <input
                required
                type="number"
                min={0}
                value={pkgDraft.price}
                onChange={(e) => setPkgDraft((d) => ({ ...d, price: Number(e.target.value) }))}
                className="w-full border border-[#D8D2C7] px-3 py-2 text-sm font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Điểm độ nóng *</label>
              <input
                required
                type="number"
                min={1}
                value={pkgDraft.effectPoints}
                onChange={(e) => setPkgDraft((d) => ({ ...d, effectPoints: Number(e.target.value) }))}
                className="w-full border border-[#D8D2C7] px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Thời lượng</label>
            <input
              type="text"
              value={pkgDraft.duration}
              onChange={(e) => setPkgDraft((d) => ({ ...d, duration: e.target.value }))}
              className="w-full border border-[#D8D2C7] px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium">Mô tả quy mô</label>
            <textarea
              rows={3}
              value={pkgDraft.scaleDescription}
              onChange={(e) => setPkgDraft((d) => ({ ...d, scaleDescription: e.target.value }))}
              className="w-full border border-[#D8D2C7] px-3 py-2 text-sm"
            />
          </div>
          <button type="submit" className="w-full py-2.5 bg-[#1C1917] text-white text-sm font-medium cursor-pointer">
            Lưu gói giá
          </button>
        </form>
      </ModalShell>

      {/* Admin Reject Modal */}
      <ModalShell open={Boolean(rejectTarget)} title="Từ chối đơn thuê thủy quân" onClose={() => setRejectTarget(null)}>
        <form onSubmit={handleConfirmReject} className="space-y-4">
          <p className="text-xs text-[#57534E]">
            Hệ thống sẽ gửi thông báo trực tiếp tới hòm thư riêng của <strong>{rejectTarget?.usernameDisplay}</strong> báo rằng đơn không được chấp nhận.
          </p>
          <textarea
            required
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            className="w-full border border-[#D8D2C7] px-3 py-2 text-sm"
          />
          <button type="submit" className="w-full py-2.5 bg-[#8C2323] text-white text-sm font-medium cursor-pointer">
            Xác nhận từ chối & gửi thông báo
          </button>
        </form>
      </ModalShell>
    </div>
  );
}
