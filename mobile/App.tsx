import React, { useEffect } from 'react';
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuthStore } from './src/store/authStore';
import i18n from './src/i18n'; // auto-initializes i18n configurations

// Auth screens
import LoginScreen from './src/screens/auth/LoginScreen';
import RegisterScreen from './src/screens/auth/RegisterScreen';

// Student screens
import StudentDashboard from './src/screens/student/DashboardScreen';
import SubmitTicketScreen from './src/screens/student/SubmitTicketScreen';
import MyTicketsScreen from './src/screens/student/MyTicketsScreen';
import TicketDetailScreen from './src/screens/student/TicketDetailScreen';
import NotificationsScreen from './src/screens/student/NotificationsScreen';
import ProfileScreen from './src/screens/student/ProfileScreen';

// Staff screens
import StaffDashboard from './src/screens/staff/DashboardScreen';
import StaffInboxScreen from './src/screens/staff/InboxScreen';
import StaffTicketDetailScreen from './src/screens/staff/TicketDetailScreen';
import ReportsScreen from './src/screens/staff/ReportsScreen';

// Admin screens
import AdminDashboard from './src/screens/admin/DashboardScreen';
import AdminUsersScreen from './src/screens/admin/UsersScreen';

export const navigationRef = createNavigationContainerRef();
const Stack = createNativeStackNavigator();

export default function App() {
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isLoading = useAuthStore((s) => s.isLoading);
  const loadFromStorage = useAuthStore((s) => s.loadFromStorage);

  useEffect(() => {
    loadFromStorage();
  }, []);

  useEffect(() => {
    if (user?.language_pref) {
      i18n.changeLanguage(user.language_pref);
    }
  }, [user?.language_pref]);

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1a237e" />
      </View>
    );
  }

  return (
    <NavigationContainer ref={navigationRef}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!isAuthenticated ? (
          // Auth stack
          <>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
          </>
        ) : user?.role === 'student' ? (
          // Student stack
          <>
            <Stack.Screen name="StudentDashboard" component={StudentDashboard} />
            <Stack.Screen name="SubmitTicket" component={SubmitTicketScreen} />
            <Stack.Screen name="MyTickets" component={MyTicketsScreen} />
            <Stack.Screen name="TicketDetail" component={TicketDetailScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="Profile" component={ProfileScreen} />
          </>
        ) : user?.role === 'staff' ? (
          // Staff stack
          <>
            <Stack.Screen name="StaffDashboard" component={StaffDashboard} />
            <Stack.Screen name="StaffInbox" component={StaffInboxScreen} />
            <Stack.Screen name="StaffTicketDetail" component={StaffTicketDetailScreen} />
            <Stack.Screen name="StaffReports" component={ReportsScreen} />
            <Stack.Screen name="Profile" component={ProfileScreen} />
          </>
        ) : (
          // Admin stack
          <>
            <Stack.Screen name="AdminDashboard" component={AdminDashboard} />
            <Stack.Screen name="AdminUsers" component={AdminUsersScreen} />
            <Stack.Screen name="StaffReports" component={ReportsScreen} />
            <Stack.Screen name="Profile" component={ProfileScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f0f2f8',
  },
});
