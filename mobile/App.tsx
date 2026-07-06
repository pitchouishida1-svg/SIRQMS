import React, { useEffect } from 'react';
import { ActivityIndicator, View, StyleSheet } from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuthStore } from './src/store/authStore';
import i18n from './src/i18n';
import { ThemeProvider, useTheme } from './src/theme';

// Auth screens
import LoginScreen from './src/screens/auth/LoginScreen';
import RegisterScreen from './src/screens/auth/RegisterScreen';
import OtpVerificationScreen from './src/screens/auth/OtpVerificationScreen';
import SetPasswordScreen from './src/screens/auth/SetPasswordScreen';
import ForgotPasswordScreen from './src/screens/auth/ForgotPasswordScreen';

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
const Tab = createBottomTabNavigator();

function StudentTabNavigator() {
  const { colors } = useTheme();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ color, size }) => {
          let iconName: keyof typeof MaterialCommunityIcons.glyphMap = 'home';
          if (route.name === 'Home') iconName = 'home';
          else if (route.name === 'Tickets') iconName = 'ticket-confirmation';
          else if (route.name === 'Profile') iconName = 'account';
          return <MaterialCommunityIcons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
      })}
    >
      <Tab.Screen name="Home" component={StudentDashboard} />
      <Tab.Screen name="Tickets" component={MyTicketsScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

function StaffTabNavigator() {
  const { colors } = useTheme();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ color, size }) => {
          let iconName: keyof typeof MaterialCommunityIcons.glyphMap = 'home';
          if (route.name === 'Home') iconName = 'home';
          else if (route.name === 'Inbox') iconName = 'inbox';
          else if (route.name === 'Profile') iconName = 'account';
          return <MaterialCommunityIcons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
      })}
    >
      <Tab.Screen name="Home" component={StaffDashboard} />
      <Tab.Screen name="Inbox" component={StaffInboxScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

function AdminTabNavigator() {
  const { colors } = useTheme();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ color, size }) => {
          let iconName: keyof typeof MaterialCommunityIcons.glyphMap = 'home';
          if (route.name === 'Home') iconName = 'home';
          else if (route.name === 'Users') iconName = 'account-group';
          else if (route.name === 'Profile') iconName = 'account';
          return <MaterialCommunityIcons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border },
      })}
    >
      <Tab.Screen name="Home" component={AdminDashboard} />
      <Tab.Screen name="Users" component={AdminUsersScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}

function MainApp() {
  const user = useAuthStore((s) => s.user);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isLoading = useAuthStore((s) => s.isLoading);
  const loadFromStorage = useAuthStore((s) => s.loadFromStorage);
  const { colors } = useTheme();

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
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator size="large" color={colors.primary} />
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
            <Stack.Screen name="OtpVerification" component={OtpVerificationScreen} />
            <Stack.Screen name="SetPassword" component={SetPasswordScreen} />
            <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
          </>
        ) : user?.role === 'student' ? (
          // Student stack
          <>
            <Stack.Screen name="StudentMain" component={StudentTabNavigator} />
            <Stack.Screen name="SubmitTicket" component={SubmitTicketScreen} />
            <Stack.Screen name="TicketDetail" component={TicketDetailScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
          </>
        ) : user?.role === 'staff' ? (
          // Staff stack
          <>
            <Stack.Screen name="StaffMain" component={StaffTabNavigator} />
            <Stack.Screen name="StaffTicketDetail" component={StaffTicketDetailScreen} />
            <Stack.Screen name="StaffReports" component={ReportsScreen} />
          </>
        ) : (
          // Admin stack
          <>
            <Stack.Screen name="AdminMain" component={AdminTabNavigator} />
            <Stack.Screen name="StaffReports" component={ReportsScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <MainApp />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
