import { Ionicons } from '@expo/vector-icons';
import dayjs from 'dayjs';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useAttendance } from '@/context/AttendanceContext';
import { useAuth } from '@/context/AuthContext';
import { Attendance, createAttendance, getAttendanceByUserAndDate, updateAttendance } from '@/services/api';

export default function LeaveRequestScreen() {
  const { dbUser } = useAuth();
  const { refreshTodayAttendance } = useAttendance();
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [leaveType, setLeaveType] = useState<'Sakit' | 'Izin'>('Sakit');
  const [date, setDate] = useState<string>(dayjs().format('YYYY-MM-DD'));
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);

  if (!dbUser) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator size="large" color="#3C9FFE" />
      </ThemedView>
    );
  }

  const pickImage = async (useCamera: boolean) => {
    try {
      let result;
      if (useCamera) {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Izin Ditolak', 'Aplikasi membutuhkan izin kamera untuk mengambil foto.');
          return;
        }
        result = await ImagePicker.launchCameraAsync({
          allowsEditing: true,
          quality: 0.5,
        });
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Izin Ditolak', 'Aplikasi membutuhkan izin galeri untuk mengunggah foto.');
          return;
        }
        result = await ImagePicker.launchImageLibraryAsync({
          allowsEditing: true,
          quality: 0.5,
        });
      }

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setPhoto(result.assets[0].uri);
      }
    } catch (error) {
      console.error('Image picking error:', error);
      Alert.alert('Gagal mengambil gambar', 'Terjadi kesalahan saat memilih media.');
    }
  };

  const handleUploadOption = () => {
    Alert.alert(
      'Lampirkan Bukti Foto',
      'Pilih sumber foto bukti (misal: Surat Sakit/Surat Keterangan Dokter):',
      [
        { text: 'Kamera', onPress: () => pickImage(true) },
        { text: 'Galeri Foto', onPress: () => pickImage(false) },
        { text: 'Batal', style: 'cancel' },
      ]
    );
  };

  const submitLeave = async () => {
    // Validation
    if (!date.trim() || !dayjs(date, 'YYYY-MM-DD', true).isValid()) {
      Alert.alert('Input Tidak Valid', 'Format tanggal salah. Gunakan format YYYY-MM-DD (contoh: 2026-07-13).');
      return;
    }

    if (!note.trim()) {
      Alert.alert('Input Tidak Valid', 'Alasan pengajuan harus diisi.');
      return;
    }

    setLoading(true);

    try {
      // Check if there is already an attendance record for the selected date
      const existingRecord = await getAttendanceByUserAndDate(dbUser.id, date);
      const leavePayload: Omit<Attendance, 'id'> = {
        userId: dbUser.id,
        date,
        checkIn: null,
        checkOut: null,
        attendanceStatus: leaveType,
        checkInStatus: null,
        checkOutStatus: null,
        workStatus: 'Complete',
        lateStatus: false,
        lateMinutes: 0,
        durationMinutes: 0,
        locationStatus: 'Inside',
        distance: 0,
        photo: photo,
        note: note,
      };

      if (existingRecord) {
        const confirmOverwrite = await new Promise<boolean>((resolve) => {
          Alert.alert(
            'Absensi Sudah Ada',
            `Sudah ada data absensi untuk tanggal ${date} (${existingRecord.attendanceStatus}).\n\nApakah Anda ingin memperbarui tanggal ini dengan pengajuan ${leaveType}?`,
            [
              { text: 'Batal', onPress: () => resolve(false), style: 'cancel' },
              { text: 'Ya, Ajukan', onPress: () => resolve(true) },
            ]
          );
        });

        if (!confirmOverwrite) {
          setLoading(false);
          return;
        }

        await updateAttendance(existingRecord.id!, leavePayload);
      } else {
        await createAttendance(leavePayload);
      }

      Alert.alert('Sukses', `Pengajuan ${leaveType} berhasil dikirim!`);
      
      // If it's today's date, refresh context
      if (date === dayjs().format('YYYY-MM-DD')) {
        await refreshTodayAttendance();
      }
      
      router.replace('/(app)/home');
    } catch (error: any) {
      console.error('Leave submit error:', error);
      Alert.alert('Gagal Mengajukan', error?.message || 'Terjadi kesalahan jaringan. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ThemedView style={styles.container}>
      {/* Background aurora */}
      <View style={[styles.glowBall, styles.glowPurple]} />

      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <ThemedText type="subtitle" style={styles.headerTitle}>Form Izin / Sakit</ThemedText>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {/* Tipe Izin Toggle */}
          <View style={styles.card}>
            <ThemedText style={styles.label}>Pilih Tipe Pengajuan</ThemedText>
            <View style={styles.toggleRow}>
              <TouchableOpacity
                style={[styles.toggleBtn, leaveType === 'Sakit' && styles.toggleBtnActiveSakit]}
                onPress={() => setLeaveType('Sakit')}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="medical-outline"
                  size={20}
                  color={leaveType === 'Sakit' ? '#FFFFFF' : '#60646C'}
                />
                <ThemedText style={[styles.toggleText, leaveType === 'Sakit' && styles.toggleTextActive]}>
                  Sakit
                </ThemedText>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.toggleBtn, leaveType === 'Izin' && styles.toggleBtnActiveIzin]}
                onPress={() => setLeaveType('Izin')}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="calendar-outline"
                  size={20}
                  color={leaveType === 'Izin' ? '#FFFFFF' : '#60646C'}
                />
                <ThemedText style={[styles.toggleText, leaveType === 'Izin' && styles.toggleTextActive]}>
                  Izin
                </ThemedText>
              </TouchableOpacity>
            </View>
          </View>

          {/* Form Input */}
          <View style={styles.card}>
            <View style={styles.inputContainer}>
              <ThemedText style={styles.label}>Tanggal Pengajuan (YYYY-MM-DD)</ThemedText>
              <TextInput
                style={styles.textInput}
                value={date}
                onChangeText={setDate}
                placeholder="2026-07-13"
                placeholderTextColor="#B0B4BA"
              />
            </View>

            <View style={styles.inputContainer}>
              <ThemedText style={styles.label}>Alasan Pengajuan</ThemedText>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                value={note}
                onChangeText={setNote}
                placeholder="Tulis alasan lengkap Anda di sini..."
                placeholderTextColor="#B0B4BA"
                multiline
                numberOfLines={4}
                textAlignVertical="top"
              />
            </View>
          </View>

          {/* Upload Bukti */}
          <View style={styles.card}>
            <ThemedText style={styles.label}>Foto Bukti Lampiran (Opsional)</ThemedText>
            {photo ? (
              <View style={styles.photoContainer}>
                <Image source={{ uri: photo }} style={styles.photoPreview} contentFit="cover" />
                <TouchableOpacity style={styles.removePhotoBtn} onPress={() => setPhoto(null)}>
                  <Ionicons name="trash-outline" size={16} color="#FFFFFF" />
                  <ThemedText style={styles.removePhotoText}>Hapus Foto</ThemedText>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity style={styles.uploadBox} onPress={handleUploadOption} activeOpacity={0.7}>
                <Ionicons name="cloud-upload-outline" size={32} color="#60646C" />
                <ThemedText style={styles.uploadBoxText}>Ketuk untuk mengambil/mengunggah foto</ThemedText>
                <ThemedText style={styles.uploadSubtext}>Bisa berupa surat sakit, resep dokter, atau dokumen pendukung</ThemedText>
              </TouchableOpacity>
            )}
          </View>

          {/* Submit Button */}
          <TouchableOpacity
            style={[styles.submitButton, loading && styles.submitButtonDisabled]}
            onPress={submitLeave}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" size="small" style={styles.spinner} />
            ) : (
              <Ionicons name="send-outline" size={18} color="#FFFFFF" style={styles.btnIcon} />
            )}
            <ThemedText style={styles.submitButtonText}>
              {loading ? 'Mengirim Pengajuan...' : 'Kirim Pengajuan'}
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
    opacity: 0.1,
  },
  glowPurple: {
    top: -40,
    right: -40,
    backgroundColor: '#A855F7',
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
  label: {
    color: '#60646C',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 10,
  },
  toggleRow: {
    flexDirection: 'row',
    gap: 12,
  },
  toggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8EAF0',
    backgroundColor: '#F8F9FC',
  },
  toggleBtnActiveSakit: {
    backgroundColor: '#EF4444',
    borderColor: '#EF4444',
  },
  toggleBtnActiveIzin: {
    backgroundColor: '#3C9FFE',
    borderColor: '#3C9FFE',
  },
  toggleText: {
    fontSize: 14,
    color: '#60646C',
    fontWeight: '600',
  },
  toggleTextActive: {
    color: '#FFFFFF',
  },
  inputContainer: {
    gap: 6,
    marginBottom: 14,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#E8EAF0',
    backgroundColor: '#F8F9FC',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 14,
    color: '#1F1F1F',
  },
  textArea: {
    height: 100,
  },
  uploadBox: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#B0B4BA',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#F8F9FC',
  },
  uploadBoxText: {
    fontSize: 14,
    color: '#4B5563',
    fontWeight: '600',
  },
  uploadSubtext: {
    fontSize: 11,
    color: '#B0B4BA',
    textAlign: 'center',
  },
  photoContainer: {
    alignItems: 'center',
    gap: 12,
  },
  photoPreview: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E8EAF0',
  },
  removePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EF4444',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  removePhotoText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  submitButton: {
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
  submitButtonDisabled: {
    backgroundColor: '#B0B4BA',
    shadowOpacity: 0,
    elevation: 0,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 16,
  },
  spinner: {
    marginRight: 8,
  },
  btnIcon: {
    marginRight: 8,
  },
});
