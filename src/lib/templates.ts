import type { ProductCategory } from '../types/showbiz';

export interface PostTemplate {
  id: string;
  label: string;
  description: string;
  sample: string;
  hashtags?: string;
}

export const SOCIAL_POST_TEMPLATES: PostTemplate[] = [
  {
    id: 'artist_daily',
    label: 'Cập nhật thường ngày của nghệ sĩ',
    description: 'Mẫu chia sẻ lịch trình, hậu trường hoặc gửi lời chào tới người hâm mộ.',
    sample: `[CẬP NHẬT HÔM NAY]\n\nLịch trình buổi sáng vừa khép lại. Cảm ơn mọi người đã luôn đồng hành và ủng hộ trong suốt thời gian qua.\nHẹn sớm gặp lại trong dự án tiếp theo!\n\n— Ghi chú hậu trường: (Điền địa điểm / tâm trạng / lịch quay)`,
    hashtags: '#LamThanh #HauTruong #CapNhat',
  },
  {
    id: 'company_statement',
    label: 'Thông cáo từ doanh nghiệp / Studio',
    description: 'Mẫu đăng văn bản chính thức, ký kết hợp đồng hoặc đính chính tin đồn.',
    sample: `[THÔNG CÁO BÁO CHÍ]\nĐơn vị phát hành: (Tên công ty / Studio)\nNgày lập văn bản: (DD/MM/YYYY)\n\nNội dung thông báo:\n1. Xác nhận thông tin liên quan đến nghệ sĩ / dự án...\n2. Lập trường chính thức của công ty...\n3. Kính mong công chúng và giới truyền thông tiếp nhận thông tin chính xác.\n\nTrân trọng,\nBộ phận Truyền thông`,
    hashtags: '#ThongCaoChinhThuc #LamThanh',
  },
  {
    id: 'rumor_tease',
    label: 'Tin tức giải trí / Blogger (YXH)',
    description: 'Mẫu đăng bài tổng hợp, đưa tin thảm đỏ hoặc bàn luận giới giải trí.',
    sample: `[BẢN TIN TRONG GIỚI]\nTiêu đề: (Điền tiêu đề thu hút)\n\nTheo ghi nhận mới nhất trong ngày hôm nay:\n• Diễn biến chính:\n• Nguồn tin / Bối cảnh:\n• Góc nhìn dư luận:\n\nMọi người nghĩ sao về thông tin này?`,
    hashtags: '#TinTucGiaiTri #LamThanh',
  },
];

export const PRODUCT_TEMPLATES: Record<ProductCategory, { titlePlaceholder: string; summaryTemplate: string; creditsPlaceholder: string }> = {
  music: {
    titlePlaceholder: 'VD: Đêm Trắng Ở Bến Thượng Hải — Single / EP',
    summaryTemplate: `[PHÁT HÀNH ÂM NHẠC]\n• Thể loại: (Ballad / Pop / R&B / Hip-hop / OST)\n• Danh sách ca khúc (Tracklist):\n  1. ...\n  2. ...\n• Ý tưởng & thông điệp chủ đạo:\n• Nền tảng phát hành & giờ ra mắt:\n• Mục tiêu thành tích kỳ vọng:`,
    creditsPlaceholder: 'Sáng tác: ... · Phối khí: ... · Sản xuất: ...',
  },
  film: {
    titlePlaceholder: 'VD: Ánh Đèn Cuối Con Hẻm — Phim Điện Ảnh / Truyền Hình',
    summaryTemplate: `[GIỚI THIỆU DỰ ÁN PHIM]\n• Định dạng: (Điện ảnh / Truyền hình / Web-drama)\n• Thể loại & số tập: \n• Đạo diễn & Biên kịch:\n• Dàn diễn viên chính:\n• Tóm tắt cốt truyện (không tiết lộ cái kết):\n• Lịch chiếu / Nền tảng phát sóng:`,
    creditsPlaceholder: 'Đạo diễn: ... · Biên kịch: ... · Đơn vị sản xuất: ...',
  },
  mv_trailer: {
    titlePlaceholder: 'VD: Official MV Teaser — (Tên ca khúc)',
    summaryTemplate: `[TRAILER / TEASER ÂM NHẠC]\n• Thời lượng teaser: \n• Konsep hình ảnh & bối cảnh quay:\n• Đoạn âm thanh / câu hát nhá hàng:\n• Ngày phát hành MV chính thức:\n• Ghi chú ekip thực hiện:`,
    creditsPlaceholder: 'Đạo diễn MV: ... · Chỉ đạo hình ảnh: ...',
  },
  film_trailer: {
    titlePlaceholder: 'VD: Official Trailer — (Tên bộ phim)',
    summaryTemplate: `[TRAILER PHIM CHÍNH THỨC]\n• Thời lượng trailer:\n• Phân cảnh cao trào nổi bật:\n• Lời thoại ấn tượng trong trailer:\n• Ngày khởi chiếu dự kiến:\n• Lời nhắn gửi tới khán giả:`,
    creditsPlaceholder: 'Hãng phim: ... · Phát hành: ...',
  },
  variety_show: {
    titlePlaceholder: 'VD: Hành Trình Không Ngủ — Mùa 1',
    summaryTemplate: `[CHƯƠNG TRÌNH GIẢI TRÍ]\n• Định dạng chương trình: (Thực tế / Talkshow / Sống còn / Âm nhạc)\n• Khách mời / Thành viên cố định:\n• Nội dung tập phát sóng:\n• Khung giờ & đài/nền tảng chiếu:\n• Điểm nhấn đáng chú ý:`,
    creditsPlaceholder: 'Nhà sản xuất: ... · MC dẫn dắt: ...',
  },
  event: {
    titlePlaceholder: 'VD: Đêm Gala Điện Ảnh Lâm Thành 2026',
    summaryTemplate: `[THÔNG TIN SỰ KIỆN]\n• Tên sự kiện & quy mô:\n• Địa điểm & thời gian tổ chức:\n• Chủ đề / Dress code:\n• Danh sách khách mời / nghệ sĩ tham dự:\n• Các hạng mục giải thưởng / hoạt động chính:`,
    creditsPlaceholder: 'Đơn vị tổ chức: ... · Tài trợ: ...',
  },
  magazine: {
    titlePlaceholder: 'VD: Bìa Tạp Chí SỐ THÁNG 12 — (Tên nghệ sĩ)',
    summaryTemplate: `[ẤN PHẨM TẠP CHÍ]\n• Tên tạp chí & số phát hành (Khai niên / Kim cửu / Ngân thập...):\n• Chủ đề bộ ảnh & trang phục tài trợ:\n• Trích đoạn phỏng vấn độc quyền:\n• Ngày mở bán & số lượng ấn bản:`,
    creditsPlaceholder: 'Nhiếp ảnh gia: ... · Tạo hình: ... · Tổng biên tập: ...',
  },
  brand: {
    titlePlaceholder: 'VD: Tuyên Bố Danh Phận — (Tên thương hiệu)',
    summaryTemplate: `[HỢP TÁC THƯƠNG HIỆU]\n• Tên thương hiệu & phân khúc (Cao cấp / Thời trang / Mỹ phẩm / Công nghệ):\n• Danh phận công bố (Đại diện toàn cầu / Đại sứ khu vực / Bạn thân thương hiệu):\n• Chiến dịch ra mắt & hình ảnh quảng bá:\n• Thời hạn hợp đồng / kế hoạch sự kiện:`,
    creditsPlaceholder: 'Thương hiệu: ... · Khu vực phụ trách: ...',
  },
  weekly: {
    titlePlaceholder: 'VD: Tuần San Giới Giải Trí — Số 01',
    summaryTemplate: `[ẤN PHẨM TUẦN SAN]\n• Chủ đề kỳ này:\n• Điểm tin nổi bật trong tuần:\n  1. ...\n  2. ...\n  3. ...\n• Nhân vật trang bìa / Phỏng vấn ngắn:\n• Bảng xếp hạng / Thành tích nổi bật tuần qua:`,
    creditsPlaceholder: 'Ban biên tập: ... · Chịu trách nhiệm xuất bản: ...',
  },
};

export const DEFAULT_WATER_ARMY_PRESETS = [
  {
    id: 'pkg_wave_small',
    name: 'Gói Dẫn Sóng Nhỏ',
    price: 50000,
    scaleDescription: 'Triển khai bình luận tự nhiên trên một bài viết, định hướng thiện cảm bước đầu.',
    effectPoints: 120,
    duration: '12 giờ',
    orderIndex: 1,
  },
  {
    id: 'pkg_trend_mid',
    name: 'Gói Đẩy Chủ Đề Trung',
    price: 150000,
    scaleDescription: 'Tăng mật độ thảo luận diện rộng trên Mạng xã hội hoặc Confession, tạo hiệu ứng đám đông.',
    effectPoints: 400,
    duration: '24 giờ',
    orderIndex: 2,
  },
  {
    id: 'pkg_hotsearch_large',
    name: 'Gói Bão Dư Luận Lớn',
    price: 350000,
    scaleDescription: 'Chiến dịch toàn diện giúp phủ sóng thảo luận, tẩy trắng khủng hoảng hoặc áp đảo dư luận.',
    effectPoints: 1000,
    duration: '48 giờ',
    orderIndex: 3,
  },
];
