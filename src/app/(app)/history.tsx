import React, { useState, useEffect } from 'react';
import { StyleSheet, View, ActivityIndicator, TouchableOpacity, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import dayjs from 'dayjs';

import { useAuth } from '@/context/AuthContext';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { getAttendanceHistory, Attendance } from '@/services/api';

export default function HistoryScreen() {
  const { dbUser } = useAuth();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [activeDate, setActiveDate] = useState(dayjs());
  const [records, setRecords] = useState<Attendance[]>([]);

  // Calculate Monday to Sunday of the active date's week
  const dayIndex = activeDate.day(); // 0 is Sunday, 1 is Monday ...
  const mondayOffset = dayIndex === 0 ? -6 : 1 - dayIndex;
  const startOfWeek = activeDate.add(mondayOffset, 'day').startOf('day');
  const endOfWeek = startOfWeek.add(6, 'day').endOf('day');

  const weekDays = Array.from({ length: 7 }).map((_, idx) => startOfWeek.add(idx, 'day'));

  const fetchHistory = async () => {
    if (!dbUser) return;
    setLoading(true);
    try {
      const startDateStr = startOfWeek.format('YYYY-MM-DD');
      const endDateStr = endOfWeek.format('YYYY-MM-DD');
      const history = await getAttendanceHistory(dbUser.id, startDateStr, endDateStr);
      setRecords(history);
    } catch (error: any) {
      console.error('Fetch history error:', error);
      Alert.alert('Gagal Memuat Riwayat', error?.message || 'Terjadi kesalahan jaringan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [dbUser, activeDate]);

  if (!dbUser) {
    return (
      <ThemedView style={styles.centered}>
        <ActivityIndicator size="large" color="#3C9FFE" />
      </ThemedView>
    );
  }

  const handlePrevWeek = () => {
    setActiveDate(activeDate.subtract(1, 'week'));
  };

  const handleNextWeek = () => {
    setActiveDate(activeDate.add(1, 'week'));
  };

  const getStatusBadgeStyle = (status: string, isLate: boolean) => {
    if (status === 'Hadir') {
      return isLate ? styles.badgeLate : styles.badgeHadir;
    }
    if (status === 'Sakit') return styles.badgeSakit;
    if (status === 'Izin') return styles.badgeIzin;
    if (status === 'Alpha') return styles.badgeAlpha;
    return styles.badgePlaceholder;
  };

  const getStatusBadgeText = (status: string, isLate: boolean) => {
    if (status === 'Hadir') {
      return isLate ? 'Telat' : 'Hadir';
    }
    return status || '-';
  };

  const getStatusTextColor = (status: string, isLate: boolean) => {
    if (status === 'Hadir') {
      return isLate ? '#FF9F43' : '#10B981';
    }
    if (status === 'Sakit') return '#EF4444';
    if (status === 'Izin') return '#3C9FFE';
    if (status === 'Alpha') return '#60646C';
    return '#B0B4BA';
  };

  const formatDuration = (minutes: number) => {
    if (!minutes) return '0 jam';
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hrs > 0 ? `${hrs}j ${mins}m` : `${mins}m`;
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
          <ThemedText type="subtitle" style={styles.headerTitle}>Riwayat Absensi</ThemedText>
          <View style={styles.headerSpacer} />
        </View>

        {/* Navigation Week */}
        <View style={styles.weekNavigator}>
          <TouchableOpacity onPress={handlePrevWeek} style={styles.navBtn}>
            <Ionicons name="chevron-back" size={20} color="#1F1F1F" />
          </TouchableOpacity>
          <ThemedText style={styles.weekRangeText}>
            {startOfWeek.format('DD MMM')} - {endOfWeek.format('DD MMM YYYY')}
          </ThemedText>
          <TouchableOpacity onPress={handleNextWeek} style={styles.navBtn}>
            <Ionicons name="chevron-forward" size={20} color="#1F1F1F" />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View style={styles.centered}>
            <ActivityIndicator size="large" color="#3C9FFE" />
            <ThemedText style={styles.loadingText}>Memuat riwayat kehadiran...</ThemedText>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            {weekDays.map((day, index) => {
              const dateStr = day.format('YYYY-MM-DD');
              const record = records.find((r) => r.date === dateStr);
              const isFuture = day.isAfter(dayjs(), 'day');

              const dayName = day.format('dddd');
              const dayNameIndo = 
                dayName === 'Monday' ? 'Senin' :
                dayName === 'Tuesday' ? 'Selasa' :
                dayName === 'Wednesday' ? 'Rabu' :
                dayName === 'Thursday' ? 'Kamis' :
                dayName === 'Friday' ? 'Jumat' :
                dayName === 'Saturday' ? 'Sabtu' : 'Minggu';

              const formattedDateLabel = `${dayNameIndo}, ${day.format('DD MMM')}`;

              return (
                <View key={index} style={styles.historyCard}>
                  <View style={styles.cardMain}>
                    <View style={styles.dateCol}>
                      <ThemedText style={styles.cardDayLabel}>{formattedDateLabel}</ThemedText>
                      {isFuture ? (
                        <ThemedText style={styles.subtextPlaceholder}>Belum Terlewati</ThemedText>
                      ) : record ? (
                        <View style={styles.recordTimesRow}>
                          <View style={styles.timeInfo}>
                            <Ionicons name="enter-outline" size={12} color="#60646C" />
                            <ThemedText style={styles.timeVal}>
                              {record.checkIn ? dayjs(record.checkIn).format('HH:mm') : '-'}
                            </ThemedText>
                          </View>
                          <View style={styles.timeInfo}>
                            <Ionicons name="exit-outline" size={12} color="#60646C" />
                            <ThemedText style={styles.timeVal}>
                              {record.checkOut ? dayjs(record.checkOut).format('HH:mm') : '-'}
                            </ThemedText>
                          </View>
                        </View>
                      ) : (
                        <ThemedText style={styles.subtextPlaceholder}>Tidak ada data</ThemedText>
                      )}
                    </View>

                    <View style={styles.statusCol}>
                      <View style={[
                        styles.badge,
                        getStatusBadgeStyle(record?.attendanceStatus || '', record?.lateStatus || false)
                      ]}>
                        <ThemedText style={[
                          styles.badgeText,
                          { color: getStatusTextColor(record?.attendanceStatus || '', record?.lateStatus || false) }
                        ]}>
                          {isFuture ? '-' : getStatusBadgeText(record?.attendanceStatus || '', record?.lateStatus || false)}
                        </ThemedText>
                      </View>
                    </View>
                  </View>

                  {/* Additional info footer inside card */}
                  {record && !isFuture && (
                    <View style={styles.cardFooter}>
                      {record.attendanceStatus === 'Hadir' && (
                        <>
                          <ThemedText style={styles.footerInfoText}>
                            Durasi Kerja: <ThemedText style={styles.boldInfo}>{formatDuration(record.durationMinutes)}</ThemedText>
                          </ThemedText>
                          {record.lateStatus && (
                            <ThemedText style={styles.lateWarningText}>
                              (Telat {record.lateMinutes} menit)
                            </ThemedText>
                          )}
                        </>
                      )}
                      {(record.attendanceStatus === 'Sakit' || record.attendanceStatus === 'Izin') && (
                        <ThemedText style={styles.footerNoteText} numberOfLines={1}>
                          Ket: {record.note || 'Pengajuan Izin'}
                        </ThemedText>
                      )}
                      {record.attendanceStatus === 'Alpha' && (
                        <ThemedText style={styles.alphaWarningText}>
                          {record.note || 'Alpha (Tidak Check-In)'}
                        </ThemedText>
                      )}
                    </View>
                  )}
                </View>
              );
            })}
          </ScrollView>
        )}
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
    gap: 8,
  },
  loadingText: {
    color: '#60646C',
    fontSize: 14,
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
  weekNavigator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    marginHorizontal: 20,
    marginBottom: 16,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8EAF0',
  },
  navBtn: {
    padding: 6,
    backgroundColor: '#F8F9FC',
    borderRadius: 8,
  },
  weekRangeText: {
    fontWeight: '700',
    fontSize: 14,
    color: '#1F1F1F',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 12,
  },
  historyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8EAF0',
    padding: 16,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  cardMain: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateCol: {
    gap: 4,
  },
  cardDayLabel: {
    fontWeight: '700',
    fontSize: 15,
    color: '#1F1F1F',
  },
  recordTimesRow: {
    flexDirection: 'row',
    gap: 12,
  },
  timeInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  timeVal: {
    fontSize: 12,
    color: '#4B5563',
    fontWeight: '600',
  },
  subtextPlaceholder: {
    color: '#B0B4BA',
    fontSize: 12,
  },
  statusCol: {
    alignItems: 'flex-end',
  },
  badge: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  badgeHadir: {
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    borderColor: 'rgba(16, 185, 129, 0.15)',
  },
  badgeLate: {
    backgroundColor: 'rgba(255, 159, 67, 0.08)',
    borderColor: 'rgba(255, 159, 67, 0.15)',
  },
  badgeSakit: {
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderColor: 'rgba(239, 68, 68, 0.15)',
  },
  badgeIzin: {
    backgroundColor: 'rgba(60, 159, 254, 0.08)',
    borderColor: 'rgba(60, 159, 254, 0.15)',
  },
  badgeAlpha: {
    backgroundColor: 'rgba(96, 100, 108, 0.08)',
    borderColor: 'rgba(96, 100, 108, 0.15)',
  },
  badgePlaceholder: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#F3F4F6',
    paddingTop: 10,
    gap: 8,
  },
  footerInfoText: {
    fontSize: 12,
    color: '#60646C',
  },
  boldInfo: {
    fontWeight: '600',
    color: '#1F1F1F',
  },
  lateWarningText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FF9F43',
  },
  footerNoteText: {
    fontSize: 12,
    color: '#60646C',
    flex: 1,
  },
  alphaWarningText: {
    fontSize: 12,
    color: '#60646C',
    fontStyle: 'italic',
  },
});
