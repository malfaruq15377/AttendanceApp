import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import dayjs from 'dayjs';
import { useAuth } from './AuthContext';
import {
  Attendance,
  getAttendanceByUserAndDate,
  createAttendance,
} from '../services/api';
import { parseTimeToDayjs } from '../utils/attendanceLogic';

interface AttendanceContextType {
  todayAttendance: Attendance | null;
  loadingAttendance: boolean;
  refreshTodayAttendance: () => Promise<void>;
}

const AttendanceContext = createContext<AttendanceContextType | undefined>(undefined);

export function AttendanceProvider({ children }: { children: ReactNode }) {
  const { dbUser } = useAuth();
  const [todayAttendance, setTodayAttendance] = useState<Attendance | null>(null);
  const [loadingAttendance, setLoadingAttendance] = useState(true);

  const refreshTodayAttendance = async () => {
    if (!dbUser) {
      setTodayAttendance(null);
      setLoadingAttendance(false);
      return;
    }

    setLoadingAttendance(true);
    try {
      const todayStr = dayjs().format('YYYY-MM-DD');
      let record = await getAttendanceByUserAndDate(dbUser.id, todayStr);

      // Logika auto-create Alpha:
      // Jika tidak ada record absensi hari ini, dan waktu saat ini telah melewati checkInClose
      if (!record) {
        const now = dayjs();
        const checkInCloseTime = parseTimeToDayjs(dbUser.checkInClose, now);
        
        if (now.isAfter(checkInCloseTime)) {
          record = await createAttendance({
            userId: dbUser.id,
            date: todayStr,
            checkIn: null,
            checkOut: null,
            attendanceStatus: 'Alpha',
            checkInStatus: null,
            checkOutStatus: null,
            workStatus: 'Incomplete',
            lateStatus: false,
            lateMinutes: 0,
            durationMinutes: 0,
            locationStatus: 'Outside',
            distance: 0,
            photo: null,
            note: 'Sistem: Alpha (tidak melakukan check-in hingga batas waktu)',
          });
        }
      }

      setTodayAttendance(record);
    } catch (error) {
      console.error('Error loading today attendance:', error);
    } finally {
      setLoadingAttendance(false);
    }
  };

  useEffect(() => {
    refreshTodayAttendance();
  }, [dbUser]);

  return (
    <AttendanceContext.Provider
      value={{
        todayAttendance,
        loadingAttendance,
        refreshTodayAttendance,
      }}
    >
      {children}
    </AttendanceContext.Provider>
  );
}

export function useAttendance() {
  const context = useContext(AttendanceContext);
  if (context === undefined) {
    throw new Error('useAttendance must be used within an AttendanceProvider');
  }
  return context;
}
