import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { ThemedView } from '@/components/themed-view';

export default function IndexPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // Wait until the authentication check is completed
    if (loading) return;

    if (user) {
      // Redirect to the protected dashboard
      router.replace('/(app)/home');
    } else {
      // Redirect to the login screen
      router.replace('/(auth)/login');
    }
  }, [user, loading, router]);

  return (
    <ThemedView style={styles.container}>
      <ActivityIndicator size="large" color="#208AEF" />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
