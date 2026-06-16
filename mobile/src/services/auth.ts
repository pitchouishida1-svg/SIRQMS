import { Alert, Platform } from 'react-native';

import api from './api';
import { useAuthStore } from '../store/authStore';

export async function logoutCurrentUser() {
  try {
    await api.post('/auth/logout');
  } catch (error) {
    console.warn('Logout request failed, clearing local session anyway.', error);
  } finally {
    await useAuthStore.getState().clearAuth();
  }
}

export function confirmLogout(onConfirm: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm('Are you sure you want to logout?')) {
      onConfirm();
    }
    return;
  }

  Alert.alert('Logout', 'Are you sure you want to logout?', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Logout', style: 'destructive', onPress: onConfirm },
  ]);
}