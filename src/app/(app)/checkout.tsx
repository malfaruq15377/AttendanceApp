import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Alert, ActivityIndicator, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import dayjs from 'dayjs';

import { useAuth } from '@/context/AuthContext';
import { useAttendance } from '@/context/AttendanceContext';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { updateAttendance } from '@/services/api';
import { getRemainingWorkTime, processCheckOut } from '@/utils/attendanceLogic';

export default function CheckOutScreen() {
  const { dbUser } = useAuth();
  const { refreshTodayAttendance, todayAttendance } = useAttendance();
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  // Verification checks on load
  useEffect(() => {
    if (!todayAttendance) {
      Alert.alert('Belum Check-In', 'Anda harus melakukan Check-In terlebih dahulu hari ini.');
      router.replace('/(app)/home');
      return;
    }

    if (todayAttendance.checkOut) {
      Alert.alert('Sudah Check-Out', 'Anda sudah melakukan Check-Out hari ini.');
      router.replace('/(app)/home');
    }
  }, [todayAttendance]);

  if (!dbUser || !todayAttendance) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator size="large" color="#3C9FFE" />
      </ThemedView>
    );
  }

  const checkInTime = dayjs(todayAttendance.checkIn);
  const remainingCheck = getRemainingWorkTime(dbUser);

  const startCheckOutFlow = async () => {
    if (remainingCheck.early) {
      // Early check-out confirmation warning
      const confirmEarly = await new Promise<boolean>((resolve) => {
        Alert.alert(
          'Konfirmasi Pulang Cepat',
          `Belum waktunya check-out (sisa ${remainingCheck.hours} jam ${remainingCheck.minutes} menit lagi).\n\nYakin ingin check-out sekarang? Kehadiran hari ini akan dianggap "Alpha".`,
          [
            { text: 'Batal', onPress: () => resolve(false), style: 'cancel' },
            { text: 'Tetap Check-Out', onPress: () => resolve(true), style: 'destructive' },
          ]
        );
      });

      if (!confirmEarly) return;
    }

    setLoading(true);

    try {
      // 1. Calculate check-out outcomes
      const resultData = processCheckOut(
        todayAttendance.checkIn!,
        dbUser.workEnd,
        remainingCheck.early
      );

      // 2. Build patch object
      const updateData = {
        checkOut: resultData.checkOut,
        checkOutStatus: resultData.checkOutStatus,
        workStatus: resultData.workStatus,
        durationMinutes: resultData.durationMinutes,
        // Only override attendanceStatus to Alpha if early checkout was chosen
        ...(remainingCheck.early ? { attendanceStatus: resultData.attendanceStatus } : {}),
      };

      // 3. Save to MockAPI
      await updateAttendance(todayAttendance.id!, updateData);

      Alert.alert('Sukses', 'Check-Out berhasil disimpan!');
      await refreshTodayAttendance();
      router.replace('/(app)/home');
    } catch (error: any) {
      console.error('Check-out error:', error);
      Alert.alert('Gagal Check-Out', error?.message || 'Terjadi kesalahan jaringan. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ThemedView style={styles.container}>
      {/* Background aurora */}
      <View style={[styles.glowBall, styles.glowOrange]} />

      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <ThemedText type="subtitle" style={styles.headerTitle}>Check-Out Kehadiran</ThemedText>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.content}>
          {/* Card Jam Kerja & CheckIn */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="enter-outline" size={20} color="#FF9F43" />
              <ThemedText style={styles.cardTitle}>Status Masuk Hari Ini</ThemedText>
            </View>
            <View style={styles.divider} />
            <View style={styles.row}>
              <View style={styles.col}>
                <ThemedText style={styles.label}>Jam Check-In Anda</ThemedText>
                <ThemedText style={styles.val}>
                  {checkInTime.format('HH:mm:ss')}
                </ThemedText>
              </View>
              <View style={styles.col}>
                <ThemedText style={styles.label}>Status Masuk</ThemedText>
                <View style={[
                  styles.badge,
                  todayAttendance.checkInStatus === 'On Time' ? styles.badgeSuccess : styles.badgeDanger
                ]}>
                  <ThemedText style={styles.badgeText}>
                    {todayAttendance.checkInStatus === 'On Time' ? 'Tepat Waktu' : `Telat ${todayAttendance.lateMinutes}m`}
                  </ThemedText>
                </View>
              </View>
            </View>
          </View>

          {/* Card Jam Pulang */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="exit-outline" size={20} color="#FF9F43" />
              <ThemedText style={styles.cardTitle}>Status Keluar/Pulang Kerja</ThemedText>
            </View>
            <View style={styles.divider} />
            <View style={styles.row}>
              <View style={styles.col}>
                <ThemedText style={styles.label}>Jam Pulang Kantor</ThemedText>
                <ThemedText style={styles.val}>{dbUser.workEnd}</ThemedText>
              </View>
              <View style={styles.col}>
                <ThemedText style={styles.label}>Waktu Sekarang</ThemedText>
                <ThemedText style={styles.val}>{dayjs().format('HH:mm')}</ThemedText>
              </View>
            </View>
          </View>

          {/* Info Status Early Checkout */}
          {remainingCheck.early ? (
            <View style={styles.earlyWarning}>
              <Ionicons name="warning-outline" size={22} color="#EF4444" />
              <View style={styles.earlyWarningTextCol}>
                <ThemedText style={styles.earlyWarningTitle}>Peringatan Pulang Awal!</ThemedText>
                <ThemedText style={styles.earlyWarningDesc}>
                  Masih tersisa {remainingCheck.hours} jam {remainingCheck.minutes} menit waktu kerja. 
                  Jika Anda check-out sekarang, status absensi hari ini akan diganti menjadi <ThemedText style={{ fontWeight: '700' }}>Alpha</ThemedText>.
                </ThemedText>
              </View>
            </View>
          ) : (
            <View style={styles.normalCheckoutAlert}>
              <Ionicons name="checkmark-circle-outline" size={22} color="#10B981" />
              <ThemedText style={styles.normalCheckoutAlertText}>
                Sudah memasuki jam pulang kerja. Kehadiran Anda hari ini sah dan aman.
              </ThemedText>
            </View>
          )}

          {/* Action Button */}
          <TouchableOpacity
            style={[
              styles.actionButton,
              remainingCheck.early ? styles.actionButtonEarly : styles.actionButtonNormal,
              loading && styles.actionButtonDisabled
            ]}
            onPress={startCheckOutFlow}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" size="small" style={styles.spinner} />
            ) : (
              <Ionicons name="log-out-outline" size={22} color="#FFFFFF" style={styles.btnIcon} />
            )}
            <ThemedText style={styles.actionButtonText}>
              {loading ? 'Memproses...' : remainingCheck.early ? 'Tetap Check-Out (Early)' : 'Lakukan Check-Out'}
            </ThemedText>
          </TouchableOpacity>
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
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  glowBall: {
    position: 'absolute',
    width: 250,
    height: 250,
    borderRadius: 125,
    opacity: 0.12,
  },
  glowOrange: {
    top: -40,
    right: -40,
    backgroundColor: '#FF9F43',
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  backButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  headerTitle: {
    fontWeight: '700',
    fontSize: 18,
    color: '#FFFFFF',
  },
  headerSpacer: {
    width: 40,
  },
  content: {
    paddingHorizontal: 20,
    gap: 20,
    marginTop: 10,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#E8EAF0',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  cardTitle: {
    fontWeight: '700',
    fontSize: 15,
    color: '#1F1F1F',
  },
  divider: {
    height: 1,
    backgroundColor: '#E8EAF0',
    width: '100%',
    marginBottom: 16,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  col: {
    flex: 1,
    gap: 4,
  },
  label: {
    color: '#60646C',
    fontSize: 12,
  },
  val: {
    color: '#1F1F1F',
    fontSize: 16,
    fontWeight: '700',
  },
  badge: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  badgeSuccess: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
  },
  badgeDanger: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1F1F1F',
  },
  earlyWarning: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: 'rgba(239, 68, 68, 0.06)',
    borderColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
  },
  earlyWarningTextCol: {
    flex: 1,
    gap: 4,
  },
  earlyWarningTitle: {
    color: '#EF4444',
    fontSize: 14,
    fontWeight: '700',
  },
  earlyWarningDesc: {
    color: '#EF4444',
    fontSize: 13,
    lineHeight: 18,
  },
  normalCheckoutAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(16, 185, 129, 0.06)',
    borderColor: 'rgba(16, 185, 129, 0.15)',
    borderWidth: 1,
  },
  normalCheckoutAlertText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#10B981',
    flex: 1,
  },
  actionButton: {
    flexDirection: 'row',
    paddingVertical: 16,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    marginTop: 10,
  },
  actionButtonNormal: {
    backgroundColor: '#10B981',
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
  },
  actionButtonEarly: {
    backgroundColor: '#EF4444',
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
  },
  actionButtonDisabled: {
    backgroundColor: '#B0B4BA',
    shadowOpacity: 0,
    elevation: 0,
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
  },
  spinner: {
    marginRight: 10,
  },
  btnIcon: {
    marginRight: 10,
  },
});
