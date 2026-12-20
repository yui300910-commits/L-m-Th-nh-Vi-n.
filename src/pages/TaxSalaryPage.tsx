import React, { useEffect, useState } from 'react';
import { Download, Lock } from 'lucide-react';
import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { ADMIN_EMAIL, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { buildTimestampTag, downloadCsv } from '../lib/exportUtils';
import { DEFAULT_IMAGES } from '../lib/media';
import {
  formatCurrency,
  formatDateVi,
  LEDGER_TYPE_LABELS,
  makeDocId,
  type LedgerEntryType,
  type PlayerWallet,
  type TaxSalaryLedger,
} from '../types/showbiz';
import { EmptyArchive, PageMasthead } from '../components/ArchivalUI';

export function TaxSalaryPage() {
  const { appearance, isAdmin, openAuthModal, notify } = useApp();
  const [wallets, setWallets] = useState<PlayerWallet[]>([]);
  const [ledger, setLedger] = useState<TaxSalaryLedger[]>([]);
  const [loading, setLoading] = useState(false);

  // Transaction form
  const [selectedPlayerId, setSelectedPlayerId] = useState('');
  const [entryType, setEntryType] = useState<LedgerEntryType>('salary');
  const [amount, setAmount] = useState(100000);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const loadTreasury = async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [wSnap, lSnap] = await Promise.all([
        getDocs(query(collection(db, 'player_wallets'), limit(200))),
        getDocs(query(collection(db, 'tax_salary_ledger'), orderBy('createdAt', 'desc'), limit(120))),
      ]);
      const wList = wSnap.docs.map((d) => d.data() as PlayerWallet);
      wList.sort((a, b) => a.usernameLower.localeCompare(b.usernameLower));
      setWallets(wList);
      if (wList.length > 0 && !selectedPlayerId) setSelectedPlayerId(wList[0].playerId);
      setLedger(
        lSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<TaxSalaryLedger, 'id'>) }))
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'tax_salary_ledger');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTreasury();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const handleRecordEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !selectedPlayerId) return;
    const numericAmount = Math.round(Number(amount));
    if (!numericAmount || numericAmount <= 0) {
      notify('Số tiền phải lớn hơn 0.', 'error');
      return;
    }
    setBusy(true);
    try {
      const isCredit = entryType === 'salary' || entryType === 'bonus';
      await runTransaction(db, async (tx) => {
        const walletRef = doc(db, 'player_wallets', selectedPlayerId);
        const ledRef = doc(db, 'tax_salary_ledger', makeDocId('led'));
        const notifRef = doc(
          db,
          'player_notifications',
          selectedPlayerId,
          'items',
          makeDocId('ntf')
        );

        const snap = await tx.get(walletRef);
        if (!snap.exists()) throw new Error('Không tìm thấy ví người chơi.');
        const w = snap.data() as PlayerWallet;
        const nextBalance = isCredit ? w.balance + numericAmount : w.balance - numericAmount;

        tx.update(walletRef, {
          balance: nextBalance,
          totalSalary: isCredit ? w.totalSalary + numericAmount : w.totalSalary,
          totalTaxPaid:
            entryType === 'tax' || entryType === 'penalty'
              ? w.totalTaxPaid + numericAmount
              : w.totalTaxPaid,
          updatedAt: serverTimestamp(),
        });

        tx.set(ledRef, {
          playerId: selectedPlayerId,
          usernameLower: w.usernameLower,
          entryType,
          amount: numericAmount,
          reason: reason.trim(),
          createdAt: serverTimestamp(),
        });

        tx.set(notifRef, {
          playerId: selectedPlayerId,
          title: LEDGER_TYPE_LABELS[entryType],
          message: `${isCredit ? 'Bạn vừa được cộng' : 'Hệ thống đã khấu trừ'} ${formatCurrency(numericAmount)}. Lý do: ${reason.trim()}. Số dư mới: ${formatCurrency(nextBalance)}.`,
          category: 'tax_salary',
          isRead: false,
          createdAt: serverTimestamp(),
        });
      });

      setReason('');
      notify('Đã thực hiện giao dịch thuế / lương thành công.', 'success');
      await loadTreasury();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể thực hiện giao dịch.';
      notify(msg, 'error');
    } finally {
      setBusy(false);
    }
  };

  const totalCirculating = wallets.reduce((acc, w) => acc + (w.balance || 0), 0);
  const totalTax = wallets.reduce((acc, w) => acc + (w.totalTaxPaid || 0), 0);
  const totalSalary = wallets.reduce((acc, w) => acc + (w.totalSalary || 0), 0);

  return (
    <div className="animate-subtle-fade">
      <PageMasthead
        indexLabel="Sổ cái nội bộ · Chỉ Quản trị"
        title="Thuế & Nhận Lương"
        subtitle={`Trang này chỉ dành riêng cho Quản trị (${ADMIN_EMAIL}) để phát lương, thưởng dự án, thu thuế và theo dõi số dư toàn bộ tài khoản người chơi.`}
        imageSrc={appearance.treasuryImage || DEFAULT_IMAGES.treasury}
        imageAlt="Sổ cái thuế và lương Lâm Thành"
      />

      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-10 space-y-10">
        {!isAdmin ? (
          <div className="border border-[#D8D2C7] bg-white p-10 max-w-2xl mx-auto text-center space-y-4">
            <Lock className="w-7 h-7 text-[#8C2323] mx-auto" strokeWidth={1.5} />
            <h2 className="font-serif text-2xl text-[#1C1917]">Quyền truy cập hạn chế</h2>
            <p className="text-sm text-[#57534E] leading-relaxed">
              Chỉ duy nhất Quản trị đăng nhập bằng Google <span className="font-mono text-[#1C1917]">{ADMIN_EMAIL}</span> mới có quyền truy cập và sử dụng hệ thống thuế & nhận lương.
            </p>
            <button
              type="button"
              onClick={() => openAuthModal('admin')}
              className="px-5 py-2.5 text-xs font-medium bg-[#8C2323] text-white cursor-pointer"
            >
              Đăng nhập Quản trị
            </button>
          </div>
        ) : (
          <>
            {/* Summary Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 border border-[#E2DDD4] bg-white divide-y sm:divide-y-0 sm:divide-x divide-[#E2DDD4]">
              <div className="p-6">
                <p className="text-xs text-[#78716C] mb-1">Tổng số dư lưu hành</p>
                <p className="font-mono text-2xl font-medium tabular-nums text-[#1C1917]">
                  {formatCurrency(totalCirculating)}
                </p>
              </div>
              <div className="p-6">
                <p className="text-xs text-[#78716C] mb-1">Tổng lương & thưởng đã phát</p>
                <p className="font-mono text-2xl font-medium tabular-nums text-[#14532D]">
                  {formatCurrency(totalSalary)}
                </p>
              </div>
              <div className="p-6">
                <p className="text-xs text-[#78716C] mb-1">Tổng thuế & phí đã thu</p>
                <p className="font-mono text-2xl font-medium tabular-nums text-[#8C2323]">
                  {formatCurrency(totalTax)}
                </p>
              </div>
            </div>

            <div className="grid lg:grid-cols-12 gap-8 items-start">
              {/* Transaction Form */}
              <form
                onSubmit={handleRecordEntry}
                className="lg:col-span-5 border border-[#E2DDD4] bg-white p-6 space-y-4"
              >
                <h2 className="font-serif text-2xl text-[#1C1917] border-b border-[#E2DDD4] pb-3">
                  Phát lương / Thu thuế
                </h2>
                <div className="space-y-1">
                  <label className="text-xs font-medium">Chọn tài khoản người chơi</label>
                  <select
                    value={selectedPlayerId}
                    onChange={(e) => setSelectedPlayerId(e.target.value)}
                    className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm"
                  >
                    {wallets.length === 0 ? (
                      <option value="">Chưa có người chơi đăng ký</option>
                    ) : (
                      wallets.map((w) => (
                        <option key={w.playerId} value={w.playerId}>
                          {w.usernameLower} — Số dư: {formatCurrency(w.balance)}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium">Nghiệp vụ</label>
                  <select
                    value={entryType}
                    onChange={(e) => setEntryType(e.target.value as LedgerEntryType)}
                    className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm"
                  >
                    <option value="salary">Phát lương (+)</option>
                    <option value="bonus">Thưởng dự án (+)</option>
                    <option value="tax">Thu thuế (−)</option>
                    <option value="penalty">Phí phạt (−)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium">Số tiền (đ) *</label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={amount}
                    onChange={(e) => setAmount(Number(e.target.value))}
                    className="w-full border border-[#D8D2C7] px-3 py-2 text-sm font-mono tabular-nums"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium">Nội dung / lý do *</label>
                  <textarea
                    required
                    rows={3}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="VD: Lương kỳ tháng 12, Thuế thu nhập hợp đồng quảng cáo..."
                    className="w-full border border-[#D8D2C7] px-3 py-2 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy || wallets.length === 0}
                  className="w-full py-2.5 bg-[#1C1917] text-white text-sm font-medium hover:bg-[#8C2323] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {busy ? 'Đang ghi sổ...' : 'Thực hiện giao dịch'}
                </button>
              </form>

              {/* Wallets & Ledger Tables */}
              <div className="lg:col-span-7 space-y-8">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-serif text-xl text-[#1C1917]">Số dư tài khoản người chơi</h3>
                    {wallets.length > 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          downloadCsv(
                            `so_du_tai_khoan_${buildTimestampTag()}.csv`,
                            [
                              { key: 'usernameLower', label: 'Tài khoản' },
                              { key: 'balance', label: 'Số dư (đ)' },
                              { key: 'totalSalary', label: 'Tổng lương/thưởng (đ)' },
                              { key: 'totalTaxPaid', label: 'Tổng thuế đã đóng (đ)' },
                              { key: 'totalWaterArmySpent', label: 'Chi thủy quân (đ)' },
                            ],
                            wallets as unknown as Record<string, unknown>[]
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D8D2C7] bg-white text-[#1C1917] hover:border-[#1C1917] cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Xuất CSV
                      </button>
                    ) : null}
                  </div>
                  {loading ? (
                    <div className="h-28 border border-[#E2DDD4] bg-[#F2EFE9]/50 animate-pulse" />
                  ) : wallets.length === 0 ? (
                    <EmptyArchive
                      title="Chưa có tài khoản người chơi"
                      description="Danh sách ví sẽ xuất hiện khi người chơi đăng ký tài khoản."
                    />
                  ) : (
                    <div className="overflow-x-auto border border-[#E2DDD4] bg-white">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#E2DDD4] bg-[#F5F2EB] text-[#57534E]">
                          <tr>
                            <th className="py-2.5 px-4 font-medium">Tài khoản</th>
                            <th className="py-2.5 px-4 font-medium text-right">Số dư</th>
                            <th className="py-2.5 px-4 font-medium text-right">Tổng nhận</th>
                            <th className="py-2.5 px-4 font-medium text-right">Thuế đã đóng</th>
                            <th className="py-2.5 px-4 font-medium text-right">Chi thủy quân</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEEAE2]">
                          {wallets.map((w) => (
                            <tr key={w.playerId}>
                              <td className="py-2.5 px-4 font-medium text-[#1C1917]">{w.usernameLower}</td>
                              <td className="py-2.5 px-4 font-mono tabular-nums text-right">
                                {formatCurrency(w.balance)}
                              </td>
                              <td className="py-2.5 px-4 font-mono tabular-nums text-right text-[#14532D]">
                                {formatCurrency(w.totalSalary)}
                              </td>
                              <td className="py-2.5 px-4 font-mono tabular-nums text-right text-[#8C2323]">
                                {formatCurrency(w.totalTaxPaid)}
                              </td>
                              <td className="py-2.5 px-4 font-mono tabular-nums text-right text-[#57534E]">
                                {formatCurrency(w.totalWaterArmySpent)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="font-serif text-xl text-[#1C1917]">Nhật ký sổ cái gần đây</h3>
                    {ledger.length > 0 ? (
                      <button
                        type="button"
                        onClick={() =>
                          downloadCsv(
                            `so_cai_thue_luong_${buildTimestampTag()}.csv`,
                            [
                              { key: 'usernameLower', label: 'Tài khoản' },
                              { key: 'typeLabel', label: 'Nghiệp vụ' },
                              { key: 'amount', label: 'Số tiền (đ)' },
                              { key: 'reason', label: 'Nội dung' },
                              { key: 'createdAt', label: 'Thời gian' },
                            ],
                            ledger.map((item) => ({
                              ...item,
                              typeLabel: LEDGER_TYPE_LABELS[item.entryType],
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
                  {ledger.length === 0 ? (
                    <div className="border border-[#E2DDD4] bg-white p-8 text-center text-xs text-[#78716C]">
                      Chưa có giao dịch thuế / lương nào.
                    </div>
                  ) : (
                    <div className="overflow-x-auto border border-[#E2DDD4] bg-white">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#E2DDD4] bg-[#F5F2EB] text-[#57534E]">
                          <tr>
                            <th className="py-2.5 px-4 font-medium">Tài khoản</th>
                            <th className="py-2.5 px-4 font-medium">Loại</th>
                            <th className="py-2.5 px-4 font-medium text-right">Số tiền</th>
                            <th className="py-2.5 px-4 font-medium">Nội dung</th>
                            <th className="py-2.5 px-4 font-medium">Thời gian</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#EEEAE2]">
                          {ledger.map((item) => {
                            const credit = item.entryType === 'salary' || item.entryType === 'bonus';
                            return (
                              <tr key={item.id}>
                                <td className="py-2.5 px-4 font-medium">{item.usernameLower}</td>
                                <td className="py-2.5 px-4">{LEDGER_TYPE_LABELS[item.entryType]}</td>
                                <td
                                  className={`py-2.5 px-4 font-mono tabular-nums text-right ${
                                    credit ? 'text-[#14532D]' : 'text-[#8C2323]'
                                  }`}
                                >
                                  {credit ? '+' : '−'}
                                  {formatCurrency(item.amount)}
                                </td>
                                <td className="py-2.5 px-4 text-[#57534E]">{item.reason}</td>
                                <td className="py-2.5 px-4 text-[#78716C] whitespace-nowrap">
                                  {formatDateVi(item.createdAt)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
