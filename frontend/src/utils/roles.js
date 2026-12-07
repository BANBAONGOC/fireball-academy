export const ROLES = {
  ADMIN: 'ADMIN',
  MANAGER: 'MANAGER',
  COACH: 'COACH',
  PARENT: 'PARENT',
};

export const ROLE_LABEL = {
  ADMIN: 'Quản trị viên',
  MANAGER: 'Quản lý',
  COACH: 'Huấn luyện viên',
  PARENT: 'Phụ huynh',
};

export const ROLE_BADGE = {
  ADMIN: 'bg-red-50 text-red-700',
  MANAGER: 'bg-blue-50 text-blue-700',
  COACH: 'bg-emerald-50 text-emerald-700',
  PARENT: 'bg-violet-50 text-violet-700',
};

/** Nhân viên trung tâm (dùng giao diện quản lý) */
export const STAFF_ROLES = [ROLES.ADMIN, ROLES.MANAGER, ROLES.COACH];

/** Quản lý trở lên */
export const MANAGER_UP = [ROLES.ADMIN, ROLES.MANAGER];

export const homePathFor = (role) => (role === ROLES.PARENT ? '/parent' : '/dashboard');
