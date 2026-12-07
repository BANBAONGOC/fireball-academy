import axiosClient from './axiosClient';

export const BILLING_TYPE = {
  MONTHLY: 'Theo tháng',
  COURSE: 'Theo khóa',
};

const feePolicyApi = {
  /** Chính sách học phí của các cơ sở trong phạm vi (Admin: tất cả) */
  list: async () => (await axiosClient.get('/fee-policies')).data,
  /**
   * payload: { facilityName, billingType: 'MONTHLY'|'COURSE', classFees: [{ className, fee }],
   *            packages: [{ name, sessions, fee }] (COURSE: học phí mỗi khóa chung cho cả cơ sở), courseSessions, uniformFee, uniformFreeFromCourses, dueDay, sessionsPerMonth, note }
   */
  save: async (payload) => (await axiosClient.put('/fee-policies', payload)).data,
  /** Lịch sử đổi chính sách học phí của một cơ sở (mới nhất trước) */
  history: async (facilityName) => (await axiosClient.get('/fee-policies/history', { params: { facilityName } })).data,
  /** Bỏ chính sách riêng của cơ sở → dùng mức chung của trung tâm (tính theo tháng) */
  remove: async (facilityName) => axiosClient.delete('/fee-policies', { params: { facilityName } }),
};

export const isCoursePolicy = (p) => p?.billingType === 'COURSE';

/** Học phí của một khóa: mức chung của cơ sở; dữ liệu cũ (theo lớp) lấy mức đầu tiên có giá. */
export function packageFee(pack) {
  if (!pack) return 0;
  if (pack.fee > 0) return pack.fee;
  const own = (pack.classFees || []).find((c) => c.fee > 0);
  return own ? own.fee : 0;
}

/**
 * Các gói khóa của một chính sách. Chính sách cũ (chưa có gói) được coi là một gói duy nhất
 * lấy từ classFees + courseSessions.
 */
export function policyPackages(policy) {
  if (policy?.packages?.length) return policy.packages;
  if (policy?.courseSessions) {
    return [{ name: `Khóa ${policy.courseSessions} buổi`, sessions: policy.courseSessions, classFees: policy.classFees || [] }];
  }
  return [];
}

/**
 * Tính học phí khi đăng ký khóa `packageName` (mặc định khóa đầu tiên) theo chính sách `policy`.
 * Mỗi khóa có số buổi và học phí riêng, chung cho cả cơ sở (không chia theo lớp).
 * `courses` là số lần mua khóa (mặc định 1). Trả về null nếu khóa chưa có học phí.
 * Đồng phục: tính phí/bộ, miễn từ khóa thứ `uniformFreeFromCourses` (hoặc mua từ chừng ấy lần);
 * includeUniform=false nếu học viên đã có đồng phục.
 */
export function courseQuote(policy, courses = 1, includeUniform = true, packageName) {
  if (!policy) return null;
  const packs = policyPackages(policy);
  const idx = packageName ? packs.findIndex((x) => x.name.toLowerCase() === packageName.toLowerCase()) : 0;
  const pack = idx >= 0 ? packs[idx] : null;
  const fee = packageFee(pack);
  if (!pack || !fee) return null;
  const tuition = fee * courses;
  const freeFrom = policy.uniformFreeFromCourses || 0;
  const uniformFree = freeFrom > 0 && (idx + 1 >= freeFrom || courses >= freeFrom);
  const uniform = includeUniform && !uniformFree ? policy.uniformFee || 0 : 0;
  const sessions = (pack.sessions || 0) * courses;
  return {
    packageName: pack.name,
    fee,
    tuition,
    perSession: sessions > 0 ? Math.round(tuition / sessions) : 0,
    uniform,
    uniformFree,
    sessions,
    total: tuition + uniform,
  };
}

export default feePolicyApi;
