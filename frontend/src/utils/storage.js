const TOKEN_KEY = 'fireball_token';
const USER_KEY = 'fireball_user';

const safe = (fn, fallback = null) => {
  try {
    return fn();
  } catch (e) {
    return fallback;
  }
};

export const storage = {
  getToken: () => safe(() => localStorage.getItem(TOKEN_KEY)),
  setToken: (token) => safe(() => localStorage.setItem(TOKEN_KEY, token)),
  getUser: () => safe(() => JSON.parse(localStorage.getItem(USER_KEY) || 'null')),
  setUser: (user) => safe(() => localStorage.setItem(USER_KEY, JSON.stringify(user))),
  clear: () =>
    safe(() => {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }),
};
