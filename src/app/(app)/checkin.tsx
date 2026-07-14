import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Alert, ActivityIndicator, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import dayjs from 'dayjs';

import { useAuth } from '@/context/AuthContext';
import { useAttendance } from '@/context/AttendanceContext';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { createAttendance } from '@/services/api';
import { isWithinRadius } from '@/utils/location';
import { checkInStatusDetails, calculateCheckInStatus } from '@/utils/attendanceLogic';

export default function CheckInScreen() {
  const { dbUser } = useAuth();
  const { refreshTodayAttendance, todayAttendance } = useAttendance();
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [locationStatus, setLocationStatus] = useState<'idle' | 'fetching' | 'success' | 'error'>('idle');
  const [userCoords, setUserCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);

  // If user has already checked in today, prevent access to this page
  useEffect(() => {
    if (todayAttendance && todayAttendance.attendanceStatus !== 'Alpha' && todayAttendance.checkIn) {
      Alert.alert('Sudah Absen', 'Anda sudah melakukan check-in hari ini.');
      router.replace('/(app)/home');
    }
  }, [todayAttendance]);

  if (!dbUser) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator size="large" color="#3C9FFE" />
      </ThemedView>
    );
  }

  const checkWindow = checkInStatusDetails(dbUser);

  const startCheckInFlow = async () => {
    // 1. Double check time window
    if (!checkWindow.allowed) {
      Alert.alert('Batas Waktu', checkWindow.reason);
      return;
    }

    setLoading(true);

    try {
      // 2. Request location permissions and get coordinate
      setLocationStatus('fetching');
      const { status: locPermission } = await Location.requestForegroundPermissionsAsync();
      if (locPermission !== 'granted') {
        Alert.alert('Izin Ditolak', 'Aplikasi membutuhkan izin lokasi untuk memverifikasi posisi Anda.');
        setLocationStatus('error');
        setLoading(false);
        return;
      }

      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const { latitude, longitude } = location.coords;
      setUserCoords({ latitude, longitude });
      setLocationStatus('success');

      // 3. Check office radius
      const radiusCheck = isWithinRadius(
        latitude,
        longitude,
        dbUser.officeLatitude,
        dbUser.officeLongitude,
        dbUser.officeRadius
      );
      setDistance(radiusCheck.distance);

      let isInside = radiusCheck.within;

      if (!isInside) {
        // Warning alert if outside radius
        const confirmOutside = await new Promise<boolean>((resolve) => {
          Alert.alert(
            'Di Luar Radius Kantor',
            `Anda terdeteksi berada di luar radius kantor (${radiusCheck.distance} meter dari kantor). Tetap lakukan check-in?`,
            [
              { text: 'Batal', onPress: () => resolve(false), style: 'cancel' },
              { text: 'Ya, Tetap Check-In', onPress: () => resolve(true) },
            ]
          );
        });

        if (!confirmOutside) {
          setLoading(false);
          return;
        }
      }

      // 4. Request camera permission and take selfie photo
      const { status: camPermission } = await ImagePicker.requestCameraPermissionsAsync();
      if (camPermission !== 'granted') {
        Alert.alert('Izin Ditolak', 'Aplikasi membutuhkan izin kamera untuk mengambil selfie bukti kehadiran.');
        setLoading(false);
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        cameraType: ImagePicker.CameraType.front,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.4,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        setLoading(false);
        return;
      }

      const selfieUri = result.assets[0].uri;
      setPhoto(selfieUri);

      // 5. Calculate check-in status (On Time vs Late)
      const now = dayjs();
      const statusCheck = calculateCheckInStatus(now, dbUser.workStart);

      // 6. Submit to MockAPI
      await createAttendance({
        userId: dbUser.id,
        date: now.format('YYYY-MM-DD'),
        checkIn: now.toISOString(),
        checkOut: null,
        attendanceStatus: 'Hadir',
        checkInStatus: statusCheck.checkInStatus,
        checkOutStatus: null,
        workStatus: 'Incomplete',
        lateStatus: statusCheck.lateStatus,
        lateMinutes: statusCheck.lateMinutes,
        durationMinutes: 0,
        locationStatus: isInside ? 'Inside' : 'Outside',
        distance: radiusCheck.distance,
        photo: selfieUri,
        note: null,
      });

      Alert.alert('Sukses', 'Check-In berhasil disimpan!');
      await refreshTodayAttendance();
      router.replace('/(app)/home');
    } catch (error: any) {
      console.error('Check-in error:', error);
      Alert.alert('Gagal Check-In', error?.message || 'Terjadi kesalahan jaringan. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ThemedView style={styles.container}>
      {/* Background aurora */}
      <View style={[styles.glowBall, styles.glowBlue]} />

      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <ThemedText type="subtitle" style={styles.headerTitle}>Check-In Kehadiran</ThemedText>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Card Waktu & Aturan */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="time-outline" size={20} color="#3C9FFE" />
              <ThemedText style={styles.cardTitle}>Ketentuan Absensi Hari Ini</ThemedText>
            </View>
            <View style={styles.divider} />
            <View style={styles.row}>
              <View style={styles.col}>
                <ThemedText style={styles.label}>Jam Masuk Kerja</ThemedText>
                <ThemedText style={styles.val}>{dbUser.workStart}</ThemedText>
              </View>
              <View style={styles.col}>
                <ThemedText style={styles.label}>Jendela Check-In</ThemedText>
                <ThemedText style={styles.val}>{dbUser.checkInOpen} - {dbUser.checkInClose}</ThemedText>
              </View>
            </View>
          </View>

          {/* Info Status Jendela Checkin */}
          <View style={[
            styles.statusAlert,
            checkWindow.allowed ? styles.statusAlertSuccess : styles.statusAlertDanger
          ]}>
            <Ionicons
              name={checkWindow.allowed ? "checkmark-circle-outline" : "alert-circle-outline"}
              size={22}
              color={checkWindow.allowed ? "#10B981" : "#EF4444"}
            />
            <ThemedText style={[
              styles.statusAlertText,
              { color: checkWindow.allowed ? "#10B981" : "#EF4444" }
            ]}>
              {checkWindow.reason}
            </ThemedText>
          </View>

          {/* Preview Location */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="location-outline" size={20} color="#3C9FFE" />
              <ThemedText style={styles.cardTitle}>Status Lokasi</ThemedText>
            </View>
            <View style={styles.divider} />
            {locationStatus === 'fetching' && (
              <View style={styles.statusRow}>
                <ActivityIndicator size="small" color="#3C9FFE" />
                <ThemedText style={styles.statusText}>Mendapatkan titik koordinat GPS...</ThemedText>
              </View>
            )}
            {locationStatus === 'success' && userCoords && (
              <View style={styles.locationDetails}>
                <ThemedText style={styles.locationCoordinates}>
                  Latitude: {userCoords.latitude.toFixed(6)}, Longitude: {userCoords.longitude.toFixed(6)}
                </ThemedText>
                <ThemedText style={styles.locationDistance}>
                  Jarak ke kantor: <ThemedText style={{ fontWeight: '700', color: '#3C9FFE' }}>{distance} meter</ThemedText>
                </ThemedText>
                <View style={styles.badgeRow}>
                  <View style={[
                    styles.badge,
                    distance !== null && distance <= dbUser.officeRadius ? styles.badgeSuccess : styles.badgeDanger
                  ]}>
                    <ThemedText style={styles.badgeText}>
                      {distance !== null && distance <= dbUser.officeRadius ? 'Dalam Radius' : 'Di Luar Radius'}
                    </ThemedText>
                  </View>
                </View>
              </View>
            )}
            {locationStatus === 'idle' && (
              <ThemedText style={styles.emptyText}>Tekan mulai absensi untuk membaca lokasi GPS</ThemedText>
            )}
            {locationStatus === 'error' && (
              <ThemedText style={styles.errorText}>Gagal mengambil lokasi. Pastikan GPS aktif.</ThemedText>
            )}
          </View>

          {/* Selfie Preview */}
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="camera-outline" size={20} color="#3C9FFE" />
              <ThemedText style={styles.cardTitle}>Bukti Foto Selfie</ThemedText>
            </View>
            <View style={styles.divider} />
            {photo ? (
              <View style={styles.photoContainer}>
                <Image source={{ uri: photo }} style={styles.photoPreview} contentFit="cover" />
              </View>
            ) : (
              <View style={styles.photoPlaceholder}>
                <Ionicons name="person-circle-outline" size={60} color="#60646C" />
                <ThemedText style={styles.emptyText}>Foto selfie akan diambil saat menekan tombol check-in</ThemedText>
              </View>
            )}
          </View>

          {/* Tombol Aksi */}
          <TouchableOpacity
            style={[
              styles.actionButton,
              (!checkWindow.allowed || loading) && styles.actionButtonDisabled
            ]}
            onPress={startCheckInFlow}
            disabled={!checkWindow.allowed || loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" size="small" style={styles.spinner} />
            ) : (
              <Ionicons name="finger-print-outline" size={22} color="#FFFFFF" style={styles.btnIcon} />
            )}
            <ThemedText style={styles.actionButtonText}>
              {loading ? 'Memproses Absensi...' : 'Lakukan Check-In Sekarang'}
            </ThemedText>
          </TouchableOpacity>
        </ScrollView>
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
  glowBlue: {
    top: -40,
    right: -40,
    backgroundColor: '#3C9FFE',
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
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 20,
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
  statusAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  statusAlertSuccess: {
    backgroundColor: 'rgba(16, 185, 129, 0.06)',
    borderColor: 'rgba(16, 185, 129, 0.15)',
  },
  statusAlertText: {
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
  },
  statusAlertDanger: {
    backgroundColor: 'rgba(239, 68, 68, 0.06)',
    borderColor: 'rgba(239, 68, 68, 0.15)',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statusText: {
    color: '#4B5563',
    fontSize: 14,
  },
  locationDetails: {
    gap: 8,
  },
  locationCoordinates: {
    color: '#4B5563',
    fontSize: 13,
  },
  locationDistance: {
    color: '#1F1F1F',
    fontSize: 14,
  },
  badgeRow: {
    flexDirection: 'row',
    marginTop: 4,
  },
  badge: {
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
    fontSize: 11,
    fontWeight: '700',
    color: '#1F1F1F',
  },
  emptyText: {
    color: '#B0B4BA',
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 8,
  },
  errorText: {
    color: '#EF4444',
    fontSize: 13,
    textAlign: 'center',
    paddingVertical: 8,
  },
  photoPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 20,
    gap: 8,
  },
  photoContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoPreview: {
    width: 200,
    height: 200,
    borderRadius: 100,
    borderWidth: 4,
    borderColor: '#3C9FFE',
  },
  actionButton: {
    flexDirection: 'row',
    backgroundColor: '#3C9FFE',
    paddingVertical: 16,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#3C9FFE',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 4,
    marginTop: 10,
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
