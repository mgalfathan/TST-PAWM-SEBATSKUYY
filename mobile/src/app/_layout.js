import { ActivityIndicator, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  useFonts,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { colors, font } from '../components/ui';

function Loading() {
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.bg }}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

function RootStack() {
  const { isSignedIn, loading } = useAuth();
  if (loading) return <Loading />;
  return (
    <Stack
      screenOptions={{
        headerTintColor: colors.ink,
        headerBackTitle: 'Kembali',
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.bg },
        headerTitleStyle: { fontFamily: font.bold, fontSize: 16, color: colors.ink },
        contentStyle: { backgroundColor: colors.bg },
        // Transisi native (react-native-screens): halaman baru masuk dari kanan ala iOS, juga di Android.
        animation: 'ios_from_right',
        animationDuration: 320,
        gestureEnabled: true,
      }}
    >
      {/* Layar setelah login */}
      <Stack.Protected guard={isSignedIn} redirectTo="/login">
        <Stack.Screen name="(tabs)" options={{ headerShown: false, animation: 'fade' }} />
        <Stack.Screen name="zone/[id]" options={{ title: 'Detail Zona' }} />
        {/* Form aksi naik dari bawah, terasa seperti langkah lanjutan dari Detail Zona. */}
        <Stack.Screen name="reserve" options={{ title: 'Reservasi Slot', animation: 'fade_from_bottom' }} />
        <Stack.Screen name="checkin" options={{ title: 'Check-In Parkir', animation: 'fade_from_bottom' }} />
        <Stack.Screen name="meal" options={{ title: 'Parkir & Makan' }} />
      </Stack.Protected>
      {/* Layar sebelum login */}
      <Stack.Protected guard={!isSignedIn} redirectTo="/">
        <Stack.Screen name="login" options={{ headerShown: false, animation: 'fade' }} />
        <Stack.Screen name="register" options={{ title: 'Daftar Akun' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  // Kalau font gagal dimuat, app tetap jalan dengan font bawaan.
  if (!fontsLoaded && !fontError) return <Loading />;
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <RootStack />
    </AuthProvider>
  );
}
