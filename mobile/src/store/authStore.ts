import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface User {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  role: 'student' | 'staff' | 'admin';
  phone?: string;
  language_pref?: string;
  student_id?: string;
  school_id?: number | null;
  program_id?: number;
  section?: string;
  level?: string;
  year_of_study?: number;
  school?: {
    id: number;
    code?: string;
    name_en?: string;
    name_fr?: string;
    logo_url?: string;
  } | null;
  departments?: { department_id: number; name_en: string; name_fr: string; is_head: number }[];
  profile_picture_url?: string | null;
}

interface AuthState {
  token: string | null;
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  setAuth: (token: string, user: User) => Promise<void>;
  /** Patch individual fields on the stored user without a full re-login */
  updateUser: (partial: Partial<User>) => Promise<void>;
  clearAuth: () => Promise<void>;
  loadFromStorage: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  user: null,
  isLoading: true,
  isAuthenticated: false,

  setAuth: async (token, user) => {
    await AsyncStorage.setItem('sirqms_token', token);
    await AsyncStorage.setItem('sirqms_user', JSON.stringify(user));
    set({ token, user, isAuthenticated: true });
  },

  updateUser: async (partial) => {
    const current = get().user;
    if (!current) return;
    const merged = { ...current, ...partial };
    await AsyncStorage.setItem('sirqms_user', JSON.stringify(merged));
    set({ user: merged });
  },

  clearAuth: async () => {
    await AsyncStorage.multiRemove(['sirqms_token', 'sirqms_user']);
    set({ token: null, user: null, isAuthenticated: false });
  },

  loadFromStorage: async () => {
    try {
      const token = await AsyncStorage.getItem('sirqms_token');
      const userStr = await AsyncStorage.getItem('sirqms_user');
      if (token && userStr) {
        set({ token, user: JSON.parse(userStr), isAuthenticated: true });
      }
    } finally {
      set({ isLoading: false });
    }
  },
}));
