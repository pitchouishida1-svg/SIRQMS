import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { useAuthStore } from '../store/authStore';

// ── Backend server configuration ──────────────────────────────────────────────
// Prefer an explicit environment override, then fall back to a platform-safe default.
const WEB_BASE_URL = 'http://localhost/sirqms/backend/api';
const NATIVE_BASE_URL = 'http://192.168.11.24/sirqms/backend/api';

export const BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL ||
  (Platform.OS === 'web' ? WEB_BASE_URL : NATIVE_BASE_URL);

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token to every request
api.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('sirqms_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 globally — clear storage and redirect to login
api.interceptors.response.use(
  (res) => res,
  async (err) => {
    if (err.response?.status === 401) {
      await AsyncStorage.multiRemove(['sirqms_token', 'sirqms_user']);
      await useAuthStore.getState().clearAuth();
    }
    return Promise.reject(err);
  }
);

export default api;
