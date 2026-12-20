import React, { useState } from 'react';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { DEFAULT_IMAGES } from '../lib/media';
import { makeDocId, type ArtistStatRoll, type OCType } from '../types/showbiz';
import { ImageFieldEditor, PageMasthead } from '../components/ArchivalUI';

export function RegisterOCPage() {
  const {
    appearance,
    playerSession,
    openAuthModal,
    notify,
    refreshPlayerData,
    navigate,
    isAdmin,
  } = useApp();

  const [ocType, setOcType] = useState<OCType>('artist');
  const [statCodeInput, setStatCodeInput] = useState('');
  const [verifiedRoll, setVerifiedRoll] = useState<ArtistStatRoll | null>(null);
  const [rollError, setRollError] = useState('');
  const [checkingRoll, setCheckingRoll] = useState(false);

  // Common images
  const [avatarUrl, setAvatarUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState('');

  // Artist fields (I)
  const [realName, setRealName] = useState('');
  const [stageName, setStageName] = useState('');
  const [gender, setGender] = useState('');
  const [age, setAge] = useState('');
  const [debutDate, setDebutDate] = useState('');
  const [agency, setAgency] = useState('');
  const [characterSummary, setCharacterSummary] = useState('');
  const [achievements, setAchievements] = useState('');
  const [avatarOriginConfirm, setAvatarOriginConfirm] = useState(false);

  // Business fields (II)
  const [businessName, setBusinessName] = useState('');
  const [businessModel, setBusinessModel] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [district, setDistrict] = useState('');
  const [startingScale, setStartingScale] = useState('Nhỏ');
  const [visionMission, setVisionMission] = useState('');

  // Other occupation fields (III)
  const [otherFullName, setOtherFullName] = useState('');
  const [occupation, setOccupation] = useState('');

  const [submitting, setSubmitting] = useState(false);

  const handleVerifyStatCode = async () => {
    const code = statCodeInput.trim().toUpperCase();
    setRollError('');
    setVerifiedRoll(null);
    if (!code) {
      setRollError('Vui lòng nhập mã chỉ số do Quản trị cấp.');
      return;
    }
    setCheckingRoll(true);
    try {
      const snap = await getDoc(doc(db, 'artist_stat_rolls', code));
      if (!snap.exists()) {
        setRollError('Mã chỉ số không tồn tại. Bạn cần được Quản trị quay random chỉ số trước khi lập hồ sơ nghệ sĩ.');
        return;
      }
      const data = snap.data() as ArtistStatRoll;
      if (data.claimed) {
        setRollError('Mã chỉ số này đã được sử dụng cho một hồ sơ nghệ sĩ khác.');
        return;
      }
      setVerifiedRoll(data);
    } catch (err) {
      console.error(err);
      setRollError('Không thể xác minh mã chỉ số lúc này.');
    } finally {
      setCheckingRoll(false);
    }
  };

  const resetForm = () => {
    setStatCodeInput('');
    setVerifiedRoll(null);
    setAvatarUrl('');
    setCoverUrl('');
    setRealName('');
    setStageName('');
    setGender('');
    setAge('');
    setDebutDate('');
    setAgency('');
    setCharacterSummary('');
    setAchievements('');
    setAvatarOriginConfirm(false);
    setBusinessName('');
    setBusinessModel('');
    setOwnerName('');
    setDistrict('');
    setStartingScale('Nhỏ');
    setVisionMission('');
    setOtherFullName('');
    setOccupation('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerSession && !isAdmin) {
      openAuthModal('player');
      return;
    }

    if (ocType === 'artist') {
      if (!verifiedRoll) {
        notify('Bắt buộc xác minh Mã Chỉ Số Nghệ Sĩ do Quản trị random trước khi gửi hồ sơ.', 'error');
        return;
      }
      if (!avatarOriginConfirm) {
        notify('Vui lòng xác nhận ảnh đại diện nghệ sĩ tuân thủ quy định (Trung Quốc / Hàn Quốc).', 'error');
        return;
      }
    }

    setSubmitting(true);
    const ocId = makeDocId(ocType);
    const displayName =
      ocType === 'artist'
        ? stageName.trim()
        : ocType === 'business'
        ? businessName.trim()
        : otherFullName.trim();

    const payload: Record<string, unknown> = {
      ocId,
      type: ocType,
      status: 'pending',
      displayName,
      avatarUrl: avatarUrl.trim(),
      coverUrl: coverUrl.trim(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    if (ocType === 'artist') {
      payload.realName = realName.trim();
      payload.stageName = stageName.trim();
      payload.gender = gender.trim();
      payload.age = age.trim();
      payload.debutDate = debutDate.trim();
      payload.agency = agency.trim();
      payload.characterSummary = characterSummary.trim();
      payload.achievements = achievements.trim();
      payload.avatarOriginConfirm = true;
      payload.statRollCode = verifiedRoll!.rollCode;
      payload.statsSnapshot = {
        beauty: verifiedRoll!.beauty,
        vocal: verifiedRoll!.vocal,
        dance: verifiedRoll!.dance,
        acting: verifiedRoll!.acting,
        charisma: verifiedRoll!.charisma,
        initialPopularity: verifiedRoll!.initialPopularity,
        luck: verifiedRoll!.luck,
        resources: verifiedRoll!.resources,
        totalScore: verifiedRoll!.totalScore,
        tier: verifiedRoll!.tier,
      };
    } else if (ocType === 'business') {
      payload.businessModel = businessModel.trim();
      payload.ownerName = ownerName.trim();
      payload.district = district.trim();
      payload.startingScale = startingScale.trim();
      payload.visionMission = visionMission.trim();
    } else {
      payload.realName = otherFullName.trim();
      payload.age = age.trim();
      payload.gender = gender.trim();
      payload.occupation = occupation.trim();
      payload.agency = agency.trim();
      payload.characterSummary = characterSummary.trim();
    }

    try {
      await setDoc(doc(db, 'oc_profiles', ocId), payload);

      // Private linkage only visible to player session (NEVER leaked on oc_profiles!)
      if (playerSession) {
        await setDoc(doc(db, 'player_oc_links', playerSession.playerId, 'ocs', ocId), {
          ocId,
          ocType,
          displayName,
          avatarUrl: avatarUrl.trim(),
          coverUrl: coverUrl.trim(),
          status: 'pending',
          statRollCode: ocType === 'artist' ? verifiedRoll!.rollCode : '',
          createdAt: serverTimestamp(),
        });
        await refreshPlayerData();
      }

      notify('Đã gửi đơn báo danh thành công. Vui lòng chờ Quản trị xác nhận trước khi hoạt động.', 'success');
      resetForm();
      navigate(playerSession ? 'account' : 'archives');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `oc_profiles/${ocId}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="animate-subtle-fade">
      <PageMasthead
        indexLabel="02 · Báo danh nhân vật"
        title="Biểu Mẫu Báo Danh Hồ Sơ"
        subtitle="Lưu ý bắt buộc: Nghệ sĩ phải được Quản trị quay random chỉ số trước khi điền biểu mẫu báo danh. Danh tính tài khoản thật hoàn toàn không hiển thị trên hồ sơ công khai."
        imageSrc={appearance.archivesImage || DEFAULT_IMAGES.archives}
        imageAlt="Biểu mẫu báo danh Lâm Thành"
      />

      <section className="max-w-4xl mx-auto px-5 sm:px-8 py-10 space-y-8">
        {/* Form selector tabs */}
        <div className="grid grid-cols-1 sm:grid-cols-3 border border-[#E2DDD4] bg-[#F2EFE9] p-1 gap-1">
          {([
            { id: 'artist', label: 'I. Báo danh Nghệ sĩ' },
            { id: 'business', label: 'II. Báo danh Doanh nghiệp' },
            { id: 'other', label: 'III. Nghề nghiệp khác' },
          ] as const).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setOcType(tab.id)}
              className={`py-2.5 px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                ocType === tab.id ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Step 0 Gate for Artists: Verify Admin-issued Random Stat Code FIRST */}
        {ocType === 'artist' ? (
          <div className="border border-[#D8D2C7] bg-white p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-xs uppercase tracking-[0.12em] text-[#8C2323] font-medium">
                  Bước bắt buộc trước khi làm hồ sơ nghệ sĩ
                </p>
                <h2 className="font-serif text-xl text-[#1C1917] mt-1">
                  Xác nhận Mã Chỉ Số Ngẫu Nhiên
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('stats_random')}
                className="text-xs text-[#78613B] hover:underline self-start sm:self-center cursor-pointer"
              >
                Đến trang Random chỉ số
              </button>
            </div>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Nhập mã chỉ số (ví dụ: <span className="font-mono">LT-A1B2C3</span>) do Quản trị cấp sau khi quay random dành riêng cho nghệ sĩ.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={statCodeInput}
                onChange={(e) => setStatCodeInput(e.target.value.toUpperCase())}
                placeholder="Nhập mã chỉ số nghệ sĩ (LT-...)"
                className="flex-1 border border-[#D8D2C7] bg-[#FBF9F5] px-3.5 py-2.5 text-sm font-mono uppercase focus:outline-none focus:border-[#8C2323]"
              />
              <button
                type="button"
                onClick={() => void handleVerifyStatCode()}
                disabled={checkingRoll}
                className="px-5 py-2.5 text-xs font-medium bg-[#1C1917] text-white hover:bg-[#8C2323] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {checkingRoll ? 'Đang kiểm tra...' : 'Xác minh mã'}
              </button>
            </div>
            {rollError ? <p className="text-xs text-[#8C2323]">{rollError}</p> : null}
            {verifiedRoll ? (
              <div className="border-t border-[#E2DDD4] pt-4 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#14532D] font-medium">
                    Mã hợp lệ: {verifiedRoll.rollCode} ({verifiedRoll.targetLabel || 'Nghệ sĩ mới'})
                  </span>
                  <span className="font-mono font-semibold text-[#8C2323]">
                    Hạng {verifiedRoll.tier} · {verifiedRoll.totalScore}/800
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  {[
                    ['Nhan sắc', verifiedRoll.beauty],
                    ['Thanh nhạc', verifiedRoll.vocal],
                    ['Vũ đạo', verifiedRoll.dance],
                    ['Diễn xuất', verifiedRoll.acting],
                    ['Thần thái', verifiedRoll.charisma],
                    ['Nhân khí', verifiedRoll.initialPopularity],
                    ['May mắn', verifiedRoll.luck],
                    ['Tài nguyên', verifiedRoll.resources],
                  ].map(([k, v]) => (
                    <div key={String(k)} className="flex justify-between border-b border-[#EEEAE2] pb-1">
                      <span className="text-[#57534E]">{k}</span>
                      <span className="font-mono tabular-nums font-medium">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="border border-[#E2DDD4] bg-white p-6 sm:p-8 space-y-6">
          <div className="border-b border-[#E2DDD4] pb-4">
            <h2 className="font-serif text-2xl text-[#1C1917]">
              {ocType === 'artist'
                ? 'I. BÁO DANH NGHỆ SĨ'
                : ocType === 'business'
                ? 'II. BÁO DANH DOANH NGHIỆP'
                : 'III. BÁO DANH NGHỀ NGHIỆP KHÁC'}
            </h2>
          </div>

          {ocType === 'artist' ? (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Họ tên thật (nếu có)</label>
                  <input
                    type="text"
                    value={realName}
                    onChange={(e) => setRealName(e.target.value)}
                    className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Nghệ danh chính thức *</label>
                  <input
                    type="text"
                    required
                    value={stageName}
                    onChange={(e) => setStageName(e.target.value)}
                    className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Giới tính *</label>
                  <input
                    type="text"
                    required
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    placeholder="Nam / Nữ / Khác"
                    className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Tuổi tác *</label>
                  <input
                    type="text"
                    required
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="VD: 22"
                    className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Ngày xuất đạo</label>
                  <input
                    type="text"
                    value={debutDate}
                    onChange={(e) => setDebutDate(e.target.value)}
                    placeholder="VD: 15/05/2026"
                    className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Công ty chủ quản (nếu có)</label>
                <input
                  type="text"
                  value={agency}
                  onChange={(e) => setAgency(e.target.value)}
                  placeholder="Để trống nếu hoạt động tự do"
                  className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Tóm tắt kịch bản nhân vật *</label>
                <textarea
                  required
                  rows={5}
                  value={characterSummary}
                  onChange={(e) => setCharacterSummary(e.target.value)}
                  className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Thành tích (nếu có)</label>
                <textarea
                  rows={3}
                  value={achievements}
                  onChange={(e) => setAchievements(e.target.value)}
                  className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                />
              </div>
            </div>
          ) : ocType === 'business' ? (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Tên doanh nghiệp *</label>
                  <input
                    type="text"
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">
                    Mô hình hoạt động (giải trí / truyền thông / studio / hãng phim / YXH...) *
                  </label>
                  <input
                    type="text"
                    required
                    value={businessModel}
                    onChange={(e) => setBusinessModel(e.target.value)}
                    className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Chủ quản *</label>
                  <input
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Địa chỉ quận hoạt động *</label>
                  <input
                    type="text"
                    required
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Quy mô khởi điểm *</label>
                  <select
                    value={startingScale}
                    onChange={(e) => setStartingScale(e.target.value)}
                    className="w-full border border-[#D8D2C7] bg-white px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                  >
                    <option value="Nhỏ">Nhỏ</option>
                    <option value="Trung">Trung</option>
                    <option value="Lớn">Lớn</option>
                  </select>
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Tầm nhìn, sứ mệnh (ngắn gọn) *</label>
                <textarea
                  required
                  rows={4}
                  value={visionMission}
                  onChange={(e) => setVisionMission(e.target.value)}
                  className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="space-y-1.5 sm:col-span-1">
                  <label className="text-xs font-medium">Họ tên *</label>
                  <input
                    type="text"
                    required
                    value={otherFullName}
                    onChange={(e) => setOtherFullName(e.target.value)}
                    className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Tuổi tác *</label>
                  <input
                    type="text"
                    required
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Giới tính *</label>
                  <input
                    type="text"
                    required
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Nghề nghiệp *</label>
                  <input
                    type="text"
                    required
                    value={occupation}
                    onChange={(e) => setOccupation(e.target.value)}
                    placeholder="VD: Nhiếp ảnh gia, Biên kịch, Quản lý, Stylish..."
                    className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium">Công ty chủ quản (nếu có)</label>
                  <input
                    type="text"
                    value={agency}
                    onChange={(e) => setAgency(e.target.value)}
                    className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Tóm tắt kịch bản nhân vật *</label>
                <textarea
                  required
                  rows={5}
                  value={characterSummary}
                  onChange={(e) => setCharacterSummary(e.target.value)}
                  className="w-full border border-[#D8D2C7] px-3 py-2 text-sm focus:outline-none focus:border-[#8C2323]"
                />
              </div>
            </div>
          )}

          {/* Avatar & Cover Editors */}
          <div className="pt-4 border-t border-[#E2DDD4] space-y-5">
            <ImageFieldEditor
              label="Hình ảnh đại diện (Avatar)"
              value={avatarUrl}
              onChange={setAvatarUrl}
              previewShape="square"
              helperText={
                ocType === 'artist'
                  ? 'Chỉ nhận hình ảnh đại diện là nghệ sĩ Trung Quốc và Hàn Quốc.'
                  : undefined
              }
            />
            <ImageFieldEditor
              label="Ảnh bìa hồ sơ (Cover)"
              value={coverUrl}
              onChange={setCoverUrl}
              previewShape="landscape"
            />
          </div>

          {/* Mandatory Rules List verbatim from prompt */}
          <div className="border border-[#E2DDD4] bg-[#F5F2EB] p-5 space-y-2 text-xs text-[#44403C] leading-relaxed">
            <p className="font-semibold text-[#1C1917] uppercase tracking-[0.08em]">Lưu ý:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Không tự ý hoạt động khi chưa được xác nhận báo danh.</li>
              {ocType === 'artist' ? (
                <>
                  <li>Chỉ nhận hình ảnh đại diện là nghệ sĩ Trung Quốc và Hàn Quốc.</li>
                  <li>Báo danh tại phần trả lời bình luận của chủ quản công ty (nếu là nghệ sĩ trực thuộc công ty).</li>
                </>
              ) : null}
              <li>Không thay đổi nội dung hồ sơ đã duyệt nếu chưa có sự đồng ý của Quản trị.</li>
              <li>Tuân thủ đúng các điều khoản và luật.</li>
            </ul>
            {ocType === 'artist' ? (
              <label className="flex items-start gap-2.5 pt-3 cursor-pointer text-[#1C1917] font-medium">
                <input
                  type="checkbox"
                  checked={avatarOriginConfirm}
                  onChange={(e) => setAvatarOriginConfirm(e.target.checked)}
                  className="mt-0.5 accent-[#8C2323]"
                />
                <span>
                  Tôi xác nhận ảnh đại diện nghệ sĩ tuân thủ quy định (chỉ sử dụng hình ảnh nghệ sĩ Trung Quốc hoặc Hàn Quốc) và đã nhận mã chỉ số hợp lệ từ Quản trị.
                </span>
              </label>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 px-5 text-sm font-medium bg-[#1C1917] text-[#FBF9F5] hover:bg-[#8C2323] transition-colors disabled:opacity-50 cursor-pointer"
          >
            {submitting
              ? 'Đang gửi hồ sơ...'
              : !playerSession && !isAdmin
              ? 'Đăng nhập để gửi báo danh'
              : 'Gửi hồ sơ báo danh chờ duyệt'}
          </button>
        </form>
      </section>
    </div>
  );
}
