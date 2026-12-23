import { create } from 'zustand';
import { authService } from '../services/auth.service';

export const useAuthStore = create((set) => ({
  user: authService.getCurrentUser(),
  token: authService.getToken(),
  isAuthenticated: !!authService.getToken(),

  setUser: (user) => {
    const token = authService.getToken();
    set({
      user,
      token,
      isAuthenticated: !!token
    });
  },

  setToken: (token) => {
    set({ token, isAuthenticated: !!token });
  },

  logout: async () => {
    await authService.logout();
    set({ user: null, token: null, isAuthenticated: false });
  },

  // Initialize auth state from localStorage
  initAuth: () => {
    const user = authService.getCurrentUser();
    const token = authService.getToken();
    set({
      user,
      token,
      isAuthenticated: !!token
    });
  },
}));
