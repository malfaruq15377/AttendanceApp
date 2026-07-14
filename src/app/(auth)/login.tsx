import React, { useState, useEffect } from 'react';
import { StyleSheet, ActivityIndicator, View, Alert, Dimensions, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { AnimatedIcon } from '@/components/animated-icon';

export default function LoginScreen() {
  const { signInWithGoogle, user } = useAuth();
  const [signingIn, setSigningIn] = useState(false);
  const router = useRouter();

  // Guard: Redirect to home if user is logged in
  useEffect(() => {
    if (user) {
      router.replace('/(app)/home');
    }
  }, [user, router]);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (error: any) {
      // Don't show alert if the user cancelled the OAuth flow
      if (error?.code !== 'SIGN_IN_CANCELLED' && error?.message?.indexOf('developer error') === -1) {
        Alert.alert('Sign-In Gagal', error?.message || 'Terjadi kesalahan saat masuk dengan Google.');
      } else if (error?.message?.indexOf('developer error') !== -1) {
        Alert.alert(
          'Developer Error',
          'Pastikan SHA-1 certificate fingerprint dari build app Anda telah terdaftar di Firebase Console dan Google Cloud Console, serta EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID sudah dikonfigurasi dengan benar di file .env.'
        );
      }
      setSigningIn(false);
    }
  };


  return (
    <ThemedView style={styles.container}>
      {/* Background Glowing Aurora Effects */}
      <View style={[styles.glowBall, styles.glowBlue]} />
      <View style={[styles.glowBall, styles.glowPurple]} />

      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <AnimatedIcon />
          <ThemedText type="title" style={styles.title}>ProjectApp</ThemedText>
          <ThemedText type="default" style={styles.tagline}>
            Gerbang Autentikasi Native yang Cepat & Aman
          </ThemedText>
        </View>

        <View style={styles.formContainer}>
          <ThemedText type="small" style={styles.description}>
            Silakan masuk dengan akun Google Anda untuk mengakses aplikasi. Semua data disinkronkan secara aman menggunakan Firebase.
          </ThemedText>

          <TouchableOpacity
            style={[styles.googleButton, signingIn && styles.googleButtonDisabled]}
            onPress={handleGoogleSignIn}
            disabled={signingIn}
            activeOpacity={0.8}
          >
            {signingIn ? (
              <ActivityIndicator color="#1F1F1F" style={styles.spinner} />
            ) : (
              <Image
                source="https://developers.google.com/static/identity/images/g-logo.png"
                style={styles.googleIcon}
              />
            )}
            <ThemedText style={styles.googleButtonText}>
              {signingIn ? 'Menghubungkan...' : 'Sign in with Google'}
            </ThemedText>
          </TouchableOpacity>
        </View>

        <View style={styles.footer}>
          <ThemedText type="small" style={styles.footerText}>
            Expo Router v4 • Firebase Auth • TypeScript
          </ThemedText>
        </View>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  glowBall: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    opacity: 0.15,
  },
  glowBlue: {
    top: -50,
    left: -50,
    backgroundColor: '#3C9FFE',
  },
  glowPurple: {
    bottom: 100,
    right: -100,
    backgroundColor: '#A855F7',
  },
  safeArea: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  header: {
    alignItems: 'center',
    marginTop: 60,
    gap: 16,
  },
  title: {
    fontWeight: '800',
    fontSize: 40,
    letterSpacing: -1,
  },
  tagline: {
    textAlign: 'center',
    color: '#60646C',
    fontSize: 16,
    paddingHorizontal: 20,
  },
  formContainer: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    gap: 24,
  },
  description: {
    textAlign: 'center',
    color: '#60646C',
    lineHeight: 20,
    paddingHorizontal: 10,
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 30,
    width: '100%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#E8EAF0',
  },
  googleButtonDisabled: {
    opacity: 0.8,
  },
  googleIcon: {
    width: 20,
    height: 20,
    marginRight: 12,
  },
  spinner: {
    marginRight: 12,
  },
  googleButtonText: {
    color: '#1F1F1F',
    fontSize: 16,
    fontWeight: '600',
  },
  footer: {
    marginBottom: 20,
  },
  footerText: {
    color: '#B0B4BA',
    fontSize: 12,
  },
});
