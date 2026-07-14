import { Ionicons } from '@expo/vector-icons';
import dayjs from 'dayjs';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { useAttendance } from '@/context/AttendanceContext';
import { useAuth } from '@/context/AuthContext';
import { Attendance, getAttendanceHistory } from '@/services/api';

export default function HomeScreen() {
  const { user, dbUser, signOut } = useAuth();
  const { todayAttendance, loadingAttendance, refreshTodayAttendance } = useAttendance();
  const router = useRouter();

  const [signingOut, setSigningOut] = useState(false);
  const [weeklyHistory, setWeeklyHistory] = useState<Attendance[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Redirect to login if Firebase user becomes null
  useEffect(() => {
    if (!user) {
      router.replace('/(auth)/login');
    }
  }, [user, router]);

  // Fetch weekly history stats
  const fetchWeeklyHistory = async () => {
    if (!dbUser) return;
    setLoadingHistory(true);
    try {
      const now = dayjs();
      const dayIndex = now.day();
      const mondayOffset = dayIndex === 0 ? -6 : 1 - dayIndex;
      const startOfWeekStr = now.add(mondayOffset, 'day').format('YYYY-MM-DD');
      const endOfWeekStr = now.add(mondayOffset + 6, 'day').format('YYYY-MM-DD');

      const history = await getAttendanceHistory(dbUser.id, startOfWeekStr, endOfWeekStr);
      setWeeklyHistory(history);
    } catch (error) {
      console.error('Error fetching weekly stats:', error);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchWeeklyHistory();
  }, [dbUser, todayAttendance]);

  if (!user || !dbUser) {
    return null;
  }

  const handleSignOut = async () => {
    Alert.alert(
      'Keluar Aplikasi',
      'Apakah Anda yakin ingin keluar dari akun Anda?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Keluar',
          style: 'destructive',
          onPress: async () => {
            setSigningOut(true);
            try {
              await signOut();
            } catch (error: any) {
              Alert.alert('Gagal Keluar', error?.message || 'Terjadi kesalahan saat keluar.');
            } finally {
              setSigningOut(false);
            }
          },
        },
      ]
    );
  };

  // Generate greeting based on local time
  const getGreeting = () => {
    const hours = new Date().getHours();
    if (hours < 12) return 'Selamat Pagi';
    if (hours < 15) return 'Selamat Siang';
    if (hours < 18) return 'Selamat Sore';
    return 'Selamat Malam';
  };

  const initialLetter = dbUser.name ? dbUser.name.charAt(0).toUpperCase() : 'U';

  // Stats calculation
  const countHadir = weeklyHistory.filter(r => r.attendanceStatus === 'Hadir').length;
  const countTelat = weeklyHistory.filter(r => r.lateStatus).length;
  const countSakit = weeklyHistory.filter(r => r.attendanceStatus === 'Sakit').length;
  const countIzin = weeklyHistory.filter(r => r.attendanceStatus === 'Izin').length;

  const formatDuration = (minutes: number) => {
    if (!minutes) return '0j';
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hrs > 0 ? `${hrs}j ${mins}m` : `${mins}m`;
  };

  return (
    <ThemedView style={styles.container}>
      {/* Background soft glowing circles */}
      <View style={[styles.glowBall, styles.glowBlue]} />
      <View style={[styles.glowBall, styles.glowGreen]} />

      <SafeAreaView style={styles.safeArea}>
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerInfo}>
              {user.photoURL ? (
                <Image source={{ uri: user.photoURL }} style={styles.smallAvatar} contentFit="cover" />
              ) : (
                <View style={styles.smallAvatarPlaceholder}>
                  <ThemedText style={styles.smallAvatarText}>{initialLetter}</ThemedText>
                </View>
              )}
              <View>
                <ThemedText style={styles.greetingLabel}>{getGreeting()},</ThemedText>
                <ThemedText style={styles.userNameHeader}>{dbUser.name}</ThemedText>
              </View>
            </View>
            <TouchableOpacity onPress={handleSignOut} style={styles.logoutIconButton}>
              <Ionicons name="log-out-outline" size={22} color="#EF4444" />
            </TouchableOpacity>
          </View>

          {/* Quick Profile Summary Card */}
          <View style={styles.miniProfileCard}>
            <View style={styles.miniProfileCol}>
              <ThemedText style={styles.miniLabel}>ID Karyawan</ThemedText>
              <ThemedText style={styles.miniVal}>{dbUser.employeeId}</ThemedText>
            </View>
            <View style={styles.miniProfileDivider} />
            <View style={styles.miniProfileCol}>
              <ThemedText style={styles.miniLabel}>Jam Kerja</ThemedText>
              <ThemedText style={styles.miniVal}>{dbUser.workStart} - {dbUser.workEnd}</ThemedText>
            </View>
          </View>

          {/* Title Rekap */}
          <ThemedText style={styles.sectionTitle}>Rekap Minggu Ini</ThemedText>

          {/* Stats 2x2 Grid */}
          <View style={styles.statsGrid}>
            <View style={styles.statsRow}>
              <View style={[styles.statsCard, styles.statsCardHadir]}>
                <View style={styles.statsHeader}>
                  <Ionicons name="checkmark-circle" size={18} color="#10B981" />
                  <ThemedText style={[styles.statsLabelText, { color: '#10B981' }]}>Hadir</ThemedText>
                </View>
                <ThemedText style={[styles.statsNumber, { color: '#10B981' }]}>
                  {loadingHistory ? '-' : countHadir}
                </ThemedText>
              </View>

              <View style={[styles.statsCard, styles.statsCardTelat]}>
                <View style={styles.statsHeader}>
                  <Ionicons name="time" size={18} color="#FF9F43" />
                  <ThemedText style={[styles.statsLabelText, { color: '#FF9F43' }]}>Telat</ThemedText>
                </View>
                <ThemedText style={[styles.statsNumber, { color: '#FF9F43' }]}>
                  {loadingHistory ? '-' : countTelat}
                </ThemedText>
              </View>
            </View>

            <View style={styles.statsRow}>
              <View style={[styles.statsCard, styles.statsCardSakit]}>
                <View style={styles.statsHeader}>
                  <Ionicons name="medical" size={18} color="#EF4444" />
                  <ThemedText style={[styles.statsLabelText, { color: '#EF4444' }]}>Sakit</ThemedText>
                </View>
                <ThemedText style={[styles.statsNumber, { color: '#EF4444' }]}>
                  {loadingHistory ? '-' : countSakit}
                </ThemedText>
              </View>

              <View style={[styles.statsCard, styles.statsCardIzin]}>
                <View style={styles.statsHeader}>
                  <Ionicons name="calendar" size={18} color="#3C9FFE" />
                  <ThemedText style={[styles.statsLabelText, { color: '#3C9FFE' }]}>Izin</ThemedText>
                </View>
                <ThemedText style={[styles.statsNumber, { color: '#3C9FFE' }]}>
                  {loadingHistory ? '-' : countIzin}
                </ThemedText>
              </View>
            </View>
          </View>

          {/* Today's Status section */}
          <ThemedText style={styles.sectionTitle}>Status Hari Ini</ThemedText>

          {loadingAttendance ? (
            <View style={styles.attendanceLoader}>
              <ActivityIndicator size="small" color="#3C9FFE" />
              <ThemedText style={styles.loaderText}>Memuat status absensi...</ThemedText>
            </View>
          ) : (
            <View style={styles.todayCard}>
              <View style={styles.todayCardHeader}>
                <ThemedText style={styles.todayDateText}>{dayjs().format('DD MMMM YYYY')}</ThemedText>
                <View style={[
                  styles.todayBadge,
                  !todayAttendance ? styles.todayBadgeNone :
                    todayAttendance.attendanceStatus === 'Hadir' ? (todayAttendance.lateStatus ? styles.todayBadgeLate : styles.todayBadgeSuccess) :
                      todayAttendance.attendanceStatus === 'Alpha' ? styles.todayBadgeAlpha : styles.todayBadgeIzin
                ]}>
                  <ThemedText style={[
                    styles.todayBadgeText,
                    {
                      color: !todayAttendance ? '#60646C' :
                        todayAttendance.attendanceStatus === 'Hadir' ? (todayAttendance.lateStatus ? '#FF9F43' : '#10B981') :
                          todayAttendance.attendanceStatus === 'Alpha' ? '#EF4444' : '#3C9FFE'
                    }
                  ]}>
                    {!todayAttendance ? 'Belum Absen' :
                      todayAttendance.attendanceStatus === 'Hadir' ? (todayAttendance.lateStatus ? 'Telat' : 'Hadir') :
                        todayAttendance.attendanceStatus}
                  </ThemedText>
                </View>
              </View>
              <View style={styles.cardDivider} />

              {/* Attendance States */}
              {!todayAttendance && (
                <View style={styles.attendanceStateContent}>
                  <ThemedText style={styles.infoText}>Anda belum melakukan absen masuk hari ini. Silakan absen di dalam jendela waktu check-in ({dbUser.checkInOpen} - {dbUser.checkInClose}).</ThemedText>
                  <TouchableOpacity
                    style={styles.checkInButton}
                    onPress={() => router.push('/(app)/checkin')}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="finger-print-outline" size={20} color="#FFFFFF" />
                    <ThemedText style={styles.btnText}>Lakukan Check-In</ThemedText>
                  </TouchableOpacity>
                </View>
              )}

              {todayAttendance && todayAttendance.attendanceStatus === 'Hadir' && !todayAttendance.checkOut && (
                <View style={styles.attendanceStateContent}>
                  <View style={styles.timeInfoRow}>
                    <View style={styles.timeInfoCol}>
                      <ThemedText style={styles.timeInfoLabel}>Check-In Masuk</ThemedText>
                      <ThemedText style={styles.timeInfoVal}>
                        {dayjs(todayAttendance.checkIn).format('HH:mm:ss')}
                      </ThemedText>
                    </View>
                    <View style={styles.timeInfoCol}>
                      <ThemedText style={styles.timeInfoLabel}>Status Keterlambatan</ThemedText>
                      <ThemedText style={[
                        styles.timeInfoVal,
                        { color: todayAttendance.lateStatus ? '#FF9F43' : '#10B981' }
                      ]}>
                        {todayAttendance.lateStatus ? `Telat ${todayAttendance.lateMinutes} menit` : 'Tepat Waktu'}
                      </ThemedText>
                    </View>
                  </View>
                  <TouchableOpacity
                    style={styles.checkOutButton}
                    onPress={() => router.push('/(app)/checkout')}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="log-out-outline" size={20} color="#FFFFFF" />
                    <ThemedText style={styles.btnText}>Lakukan Check-Out</ThemedText>
                  </TouchableOpacity>
                </View>
              )}

              {todayAttendance && todayAttendance.attendanceStatus === 'Hadir' && todayAttendance.checkOut && (
                <View style={styles.attendanceStateSummary}>
                  <View style={styles.summaryGrid}>
                    <View style={styles.summaryItem}>
                      <ThemedText style={styles.summaryLabel}>Masuk</ThemedText>
                      <ThemedText style={styles.summaryVal}>
                        {dayjs(todayAttendance.checkIn).format('HH:mm')}
                      </ThemedText>
                    </View>
                    <View style={styles.summaryItem}>
                      <ThemedText style={styles.summaryLabel}>Pulang</ThemedText>
                      <ThemedText style={styles.summaryVal}>
                        {dayjs(todayAttendance.checkOut).format('HH:mm')}
                      </ThemedText>
                    </View>
                    <View style={styles.summaryItem}>
                      <ThemedText style={styles.summaryLabel}>Durasi</ThemedText>
                      <ThemedText style={styles.summaryVal}>
                        {formatDuration(todayAttendance.durationMinutes)}
                      </ThemedText>
                    </View>
                  </View>
                  <View style={styles.successNote}>
                    <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                    <ThemedText style={styles.successNoteText}>Absensi hari ini lengkap & selesai.</ThemedText>
                  </View>
                </View>
              )}

              {todayAttendance && (todayAttendance.attendanceStatus === 'Sakit' || todayAttendance.attendanceStatus === 'Izin') && (
                <View style={styles.excusedStateContent}>
                  <Ionicons
                    name={todayAttendance.attendanceStatus === 'Sakit' ? 'medical' : 'calendar'}
                    size={36}
                    color="#3C9FFE"
                  />
                  <ThemedText style={styles.excusedTitle}>
                    Anda Terdaftar: {todayAttendance.attendanceStatus}
                  </ThemedText>
                  <ThemedText style={styles.excusedNote}>
                    Alasan: {todayAttendance.note || '-'}
                  </ThemedText>
                </View>
              )}

              {todayAttendance && todayAttendance.attendanceStatus === 'Alpha' && (
                <View style={styles.excusedStateContent}>
                  <Ionicons name="alert-circle" size={36} color="#EF4444" />
                  <ThemedText style={[styles.excusedTitle, { color: '#EF4444' }]}>
                    Status Hari Ini: Alpha
                  </ThemedText>
                  <ThemedText style={styles.excusedNote}>
                    {todayAttendance.note || 'Tidak melakukan absensi masuk hingga batas waktu.'}
                  </ThemedText>
                </View>
              )}
            </View>
          )}

          {/* Quick Actions / Navigation */}
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={styles.navCard}
              onPress={() => router.push('/(app)/history')}
              activeOpacity={0.7}
            >
              <View style={[styles.navIconContainer, { backgroundColor: 'rgba(60, 159, 254, 0.1)' }]}>
                <Ionicons name="calendar-outline" size={22} color="#3C9FFE" />
              </View>
              <ThemedText style={styles.navCardText}>Riwayat Absensi</ThemedText>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.navCard}
              onPress={() => router.push('/(app)/leave-request')}
              activeOpacity={0.7}
            >
              <View style={[styles.navIconContainer, { backgroundColor: 'rgba(168, 85, 247, 0.1)' }]}>
                <Ionicons name="document-text-outline" size={22} color="#A855F7" />
              </View>
              <ThemedText style={styles.navCardText}>Izin / Sakit</ThemedText>
            </TouchableOpacity>
          </View>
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
  glowBall: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    opacity: 0.12,
  },
  glowBlue: {
    top: -30,
    right: -50,
    backgroundColor: '#3C9FFE',
  },
  glowGreen: {
    bottom: -50,
    left: -50,
    backgroundColor: '#10B981',
  },
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 40,
    gap: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  headerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  smallAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#E6F4FE',
  },
  smallAvatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#3C9FFE',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E6F4FE',
  },
  smallAvatarText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 18,
  },
  greetingLabel: {
    color: '#60646C',
    fontSize: 12,
  },
  userNameHeader: {
    fontWeight: '700',
    fontSize: 20,
    color: '#FFFFFF',
  },
  logoutIconButton: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
  },
  miniProfileCard: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#E8EAF0',
  },
  miniProfileCol: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  miniLabel: {
    fontSize: 10,
    color: '#B0B4BA',
  },
  miniVal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1F1F1F',
  },
  miniProfileDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#E8EAF0',
  },
  sectionTitle: {
    fontWeight: '700',
    fontSize: 16,
    color: '#FFFFFF',
    marginTop: 8,
  },
  statsGrid: {
    gap: 12,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statsCard: {
    flex: 1,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    gap: 8,
  },
  statsCardHadir: {
    backgroundColor: 'rgba(16, 185, 129, 0.06)',
    borderColor: 'rgba(16, 185, 129, 0.15)',
  },
  statsCardTelat: {
    backgroundColor: 'rgba(255, 159, 67, 0.06)',
    borderColor: 'rgba(255, 159, 67, 0.15)',
  },
  statsCardSakit: {
    backgroundColor: 'rgba(239, 68, 68, 0.06)',
    borderColor: 'rgba(239, 68, 68, 0.15)',
  },
  statsCardIzin: {
    backgroundColor: 'rgba(60, 159, 254, 0.06)',
    borderColor: 'rgba(60, 159, 254, 0.15)',
  },
  statsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statsLabelText: {
    fontSize: 12,
    fontWeight: '700',
  },
  statsNumber: {
    fontSize: 28,
    fontWeight: '800',
  },
  todayCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E8EAF0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },
  todayCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  todayDateText: {
    fontWeight: '700',
    fontSize: 15,
    color: '#1F1F1F',
  },
  todayBadge: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  todayBadgeNone: {
    backgroundColor: 'rgba(96, 100, 108, 0.08)',
  },
  todayBadgeSuccess: {
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
  },
  todayBadgeLate: {
    backgroundColor: 'rgba(255, 159, 67, 0.08)',
  },
  todayBadgeAlpha: {
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
  },
  todayBadgeIzin: {
    backgroundColor: 'rgba(60, 159, 254, 0.08)',
  },
  todayBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#E8EAF0',
    width: '100%',
    marginVertical: 14,
  },
  attendanceStateContent: {
    gap: 16,
  },
  infoText: {
    color: '#60646C',
    fontSize: 13,
    lineHeight: 18,
  },
  checkInButton: {
    flexDirection: 'row',
    backgroundColor: '#10B981',
    paddingVertical: 14,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 2,
  },
  checkOutButton: {
    flexDirection: 'row',
    backgroundColor: '#EF4444',
    paddingVertical: 14,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 2,
  },
  btnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  timeInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#F8F9FC',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E8EAF0',
  },
  timeInfoCol: {
    gap: 4,
  },
  timeInfoLabel: {
    color: '#B0B4BA',
    fontSize: 11,
  },
  timeInfoVal: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F1F1F',
  },
  attendanceStateSummary: {
    gap: 12,
  },
  summaryGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#F8F9FC',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E8EAF0',
  },
  summaryItem: {
    alignItems: 'center',
    flex: 1,
    gap: 2,
  },
  summaryLabel: {
    fontSize: 10,
    color: '#B0B4BA',
  },
  summaryVal: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1F1F1F',
  },
  successNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    justifyContent: 'center',
  },
  successNoteText: {
    color: '#10B981',
    fontWeight: '600',
    fontSize: 13,
  },
  excusedStateContent: {
    alignItems: 'center',
    paddingVertical: 10,
    gap: 8,
  },
  excusedTitle: {
    fontWeight: '700',
    fontSize: 15,
    color: '#1F1F1F',
  },
  excusedNote: {
    color: '#60646C',
    fontSize: 13,
    textAlign: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
  },
  navCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#E8EAF0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  navIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navCardText: {
    fontWeight: '700',
    fontSize: 13,
    color: '#1F1F1F',
  },
  attendanceLoader: {
    padding: 30,
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E8EAF0',
  },
  loaderText: {
    color: '#60646C',
    fontSize: 12,
  },
});
