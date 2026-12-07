// Nội dung gốc của trang chủ. Admin sửa ngay trên trang thì bản đã sửa (lưu ở database) được dùng thay.
import { homeImageUrl } from '../../api/homeApi';
import festivalPhoto from '../../assets/home/ngay-hoi.jpg';
import festivalPoster from '../../assets/home/poster-ngay-hoi.jpg';
import enrollPoster from '../../assets/home/poster-tuyen-sinh.jpg';
import festivalCoaches from '../../assets/home/ngay-hoi-hlv.jpg';
import cup1 from '../../assets/home/friends-cup-1.jpg';
import cup2 from '../../assets/home/friends-cup-2.jpg';
import cup3 from '../../assets/home/friends-cup-3.jpg';
import clinic1 from '../../assets/home/tap-huan-1.jpg';
import clinic2 from '../../assets/home/tap-huan-2.jpg';
import clinic3 from '../../assets/home/tap-huan-3.jpg';
import clinic4 from '../../assets/home/tap-huan-4.jpg';
import train1 from '../../assets/home/tap-luyen-1.jpg';
import train2 from '../../assets/home/tap-luyen-2.jpg';
import train3 from '../../assets/home/tap-luyen-3.jpg';
import night1 from '../../assets/home/tap-toi-1.jpg';
import night2 from '../../assets/home/tap-toi-2.jpg';
import joy from '../../assets/home/niem-vui-ghi-ban.jpg';

/** Ảnh có sẵn. Tên đã lưu trong database nên KHÔNG đổi tên các khóa này. */
const ASSETS = {
  'ngay-hoi': festivalPhoto,
  'poster-ngay-hoi': festivalPoster,
  'poster-tuyen-sinh': enrollPoster,
  'ngay-hoi-hlv': festivalCoaches,
  'friends-cup-1': cup1,
  'friends-cup-2': cup2,
  'friends-cup-3': cup3,
  'tap-huan-1': clinic1,
  'tap-huan-2': clinic2,
  'tap-huan-3': clinic3,
  'tap-huan-4': clinic4,
  'tap-luyen-1': train1,
  'tap-luyen-2': train2,
  'tap-luyen-3': train3,
  'tap-toi-1': night1,
  'tap-toi-2': night2,
  'niem-vui-ghi-ban': joy,
};

/** "asset:ten-anh" = ảnh có sẵn; còn lại là id ảnh Admin tải lên */
export const imageUrl = (ref) => (ref.startsWith('asset:') ? ASSETS[ref.slice(6)] : homeImageUrl(ref));
export const toSlides = (pictures) => pictures.map((p) => ({ src: imageUrl(p.image), caption: p.caption || '' }));

export const DEFAULT_SLOGAN = 'Ươm mầm tài năng, kiến tạo tương lai';

/** Ảnh tập luyện dùng cho sân chưa có ảnh riêng */
export const TRAINING = [train2, night2, train3, train1, night1];
/** Sân Khu D, nơi tổ chức ngày hội và Friends' Cup */
export const KHU_D_IMAGES = [
  { src: festivalPhoto, caption: 'Ngày hội bóng đá Fireball tại sân Khu D' },
  { src: cup3, caption: "Friends' Cup 2026 tại sân Khu D" },
];

/** Các dòng chữ sửa được: { nhãn trong form sửa, nội dung gốc } */
export const TEXTS = {
  navHome: { label: 'Mục 1', value: 'Trang chủ', max: 20 },
  navFacilities: { label: 'Mục 2 (mở danh sách sân)', value: 'Sân tập', max: 20 },
  navUpcoming: { label: 'Mục 3 (tới phần thông báo)', value: 'Thông báo', max: 20 },
  navClasses: { label: 'Mục 4 (tới phần lớp học)', value: 'Lớp học', max: 20 },
  navStories: { label: 'Mục 5 (tới phần hoạt động)', value: 'Hoạt động', max: 20 },
  navReview: { label: 'Mục 6 (tới phần đánh giá HLV)', value: 'Đánh giá', max: 20 },
  navContact: { label: 'Mục 7 (tới phần liên hệ)', value: 'Liên hệ', max: 20 },
  upcomingTitle: { label: 'Tiêu đề', value: 'Hoạt động sắp tới', max: 80 },
  upcomingText: { label: 'Dòng giới thiệu khi có hoạt động', value: 'Muốn cho con tham gia, gọi trung tâm để đăng ký.', max: 300, long: true },
  upcomingEmpty: { label: 'Dòng hiện khi chưa có hoạt động', value: 'Chưa có hoạt động mới. Giải đấu, ngày hội và lịch khai giảng sẽ được thông báo tại đây.', max: 300, long: true },
  classesTitle: { label: 'Tiêu đề', value: 'Chọn lớp phù hợp với con', max: 80 },
  posterButton: { label: 'Chữ trên nút xem poster', value: 'Xem poster tuyển sinh', max: 40 },
  galleryTitle: { label: 'Tiêu đề', value: 'Khoảnh khắc trên sân', max: 80 },
  reviewTitle: { label: 'Tiêu đề', value: 'Đánh giá huấn luyện viên', max: 80 },
  reviewText: { label: 'Dòng giới thiệu', value: 'Ý kiến của phụ huynh giúp trung tâm nâng cao chất lượng buổi tập cho các con.', max: 300, long: true },
  bannerLabel: { label: 'Dòng nhỏ phía trên', value: 'Đồng hành cùng con', max: 40 },
  bannerTitle: { label: 'Tiêu đề (đặt chữ giữa hai dấu * để có màu cam)', value: 'Cùng chúng tôi xây dựng môi trường *bóng đá* tốt hơn!', max: 120 },
  bannerText: { label: 'Dòng giới thiệu', value: 'Phụ huynh có thể yên tâm về chất lượng buổi tập, HLV chuyên nghiệp và cơ sở vật chất hiện đại tại Fireball Academy.', max: 300, long: true },
  bannerButton: { label: 'Chữ trên nút (tới phần lớp học)', value: 'Tìm hiểu thêm', max: 30 },
  bannerPhoneNote: { label: 'Dòng dưới số điện thoại', value: 'Tư vấn miễn phí 24/7', max: 60 },
  joinTitle: { label: 'Tiêu đề', value: 'Fireball Academy', max: 60 },
  joinText: { label: 'Dòng giới thiệu', value: 'Nơi ươm mầm tài năng bóng đá Việt Nam', max: 160 },
  joinButton: { label: 'Chữ trên nút đăng ký', value: 'Đăng ký ngay', max: 30 },
  footerTagline: { label: 'Dòng đậm dưới logo', value: 'Nơi ươm mầm tài năng bóng đá Việt Nam', max: 80 },
  footerText: { label: 'Đoạn giới thiệu', value: 'Fireball Academy đồng hành cùng trẻ em Việt Nam trên hành trình chinh phục đam mê bóng đá.', max: 240, long: true },
  footerSlogan: { label: 'Câu ở góc dưới bên phải', value: 'Cùng con phát triển – Cùng con tỏa sáng', max: 80 },
  footerImage: { label: 'Ảnh riêng', value: '', max: 60 },
  socialFacebook: { label: 'Link Facebook', value: '', max: 300, url: true },
  socialYoutube: { label: 'Link YouTube', value: '', max: 300, url: true },
  socialZalo: { label: 'Link Zalo', value: '', max: 300, url: true },
  socialTiktok: { label: 'Link TikTok', value: '', max: 300, url: true },
  trialNote: { label: 'Dòng cạnh nút gọi (dùng chung cho mọi sân)', value: 'Buổi đầu tập thử miễn phí', max: 80 },
};

const CLASSES = [
  { name: 'Lớp cơ bản', text: 'Cho các bé mới bắt đầu làm quen với bóng.', badge: 'Cấp độ 01', image: 'asset:tap-luyen-2' },
  { name: 'Lớp nâng cao', text: 'Cho học viên đã nắm kỹ thuật cơ bản.', badge: 'Cấp độ 02', image: 'asset:tap-toi-2' },
  { name: 'Đội tuyển', text: 'Cho học viên muốn tập chuyên sâu và thi đấu.', badge: 'Cấp độ 03 • Nổi bật', featured: true, image: 'asset:friends-cup-2' },
];

/** Các câu chuyện lớn trên trang chủ; images[0] là ảnh chính */
const STORIES = [
  {
    label: 'Giải đấu',
    title: "Giải bóng đá Friends' Cup 2026",
    text: "Học viên Fireball nhận cúp và huy chương tại giải Friends' Cup lần thứ XI, tổ chức ở sân bóng Khu D, Dương Nội.",
    images: [
      { image: 'asset:friends-cup-1', caption: "Học viên Fireball nhận cúp tại Friends' Cup 2026" },
      { image: 'asset:friends-cup-3', caption: "Đội Fireball tại Friends' Cup lần thứ XI" },
      { image: 'asset:friends-cup-2', caption: 'Cúp, huy chương và niềm vui của các cầu thủ nhí' },
    ],
  },
  {
    label: 'Hoạt động đào tạo',
    title: 'Huấn luyện viên cũng đi học',
    text: 'Đội ngũ huấn luyện viên Fireball tham gia tập huấn ngoài sân để nâng cao chuyên môn và thống nhất cách dạy.',
    images: [
      { image: 'asset:tap-huan-1', caption: 'Hướng dẫn kỹ thuật trong buổi tập huấn huấn luyện viên' },
      { image: 'asset:tap-huan-3', caption: 'Buổi tập huấn của đội ngũ huấn luyện viên' },
      { image: 'asset:tap-huan-4', caption: 'Trao đổi chuyên môn trên sân' },
      { image: 'asset:tap-huan-2', caption: 'Hướng dẫn bài tập cho huấn luyện viên' },
    ],
  },
  {
    label: 'Ngày hội',
    title: 'Ngày hội bóng đá Fireball',
    text: 'Sáng Chủ nhật 15/11/2026, học viên Fireball gặp gỡ và giao lưu cùng huấn luyện viên Mai Đức Chung tại sân bóng Khu D, khu đô thị Dương Nội.',
    images: [
      { image: 'asset:ngay-hoi', caption: 'Học viên và ban huấn luyện tại ngày hội, 15/11/2026' },
      { image: 'asset:ngay-hoi-hlv', caption: 'Đội ngũ huấn luyện viên tại ngày hội' },
      { image: 'asset:poster-ngay-hoi', caption: 'Poster ngày hội' },
    ],
  },
];

const MOMENTS = [
  { image: 'asset:niem-vui-ghi-ban', caption: 'Niềm vui trên sân của các cầu thủ nhí' },
  { image: 'asset:tap-luyen-3', caption: 'Khởi động trước buổi tập' },
  { image: 'asset:tap-toi-1', caption: 'Buổi tập tối' },
  { image: 'asset:tap-luyen-1', caption: 'Tập hợp đầu giờ' },
  { image: 'asset:tap-toi-2', caption: 'Lớp tối dưới ánh đèn' },
  { image: 'asset:tap-luyen-2', caption: 'Giờ học của các bé' },
];

const POSTER = { image: 'asset:poster-tuyen-sinh', caption: 'Tuyển sinh bóng đá trẻ em, sân bóng Khu D' };

const BANNER = [{ image: 'asset:niem-vui-ghi-ban', caption: '' }];

const FEATURES = [
  { icon: 'ball', title: 'Đào tạo chuyên nghiệp', text: 'Giáo án khoa học, phù hợp từng độ tuổi' },
  { icon: 'coach', title: 'Đội ngũ HLV chất lượng', text: 'HLV giàu kinh nghiệm, tận tâm với trẻ' },
  { icon: 'field', title: 'Cơ sở vật chất hiện đại', text: 'Sân tập đạt chuẩn, an toàn tuyệt đối' },
  { icon: 'heart', title: 'Đồng hành cùng phụ huynh', text: 'Luôn lắng nghe và hỗ trợ mọi lúc, mọi nơi' },
];

/** Ghép nội dung Admin đã sửa với nội dung gốc */
export const withDefaults = (saved) => ({
  texts: Object.fromEntries(Object.entries(TEXTS).map(([k, t]) => [k, saved?.texts?.[k] || t.value])),
  classes: saved?.classes ?? CLASSES,
  stories: saved?.stories ?? STORIES,
  moments: saved?.moments ?? MOMENTS,
  poster: saved?.poster ?? POSTER,
  banner: saved?.banner ?? BANNER,
  features: saved?.features ?? FEATURES,
});
