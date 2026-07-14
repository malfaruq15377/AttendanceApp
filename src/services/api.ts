import axios from 'axios';

const BASE_URL = 'https://6a505d1ff45d5352b6123236.mockapi.io/projectapp';
const DEFAULT_OFFICE_LATITUDE = -6.5817537;
const DEFAULT_OFFICE_LONGITUDE = 106.8103691;
const DEFAULT_OFFICE_RADIUS = 300;

const shouldFallbackToDemo = (error: unknown) => {
  if (!axios.isAxiosError(error)) {
    return false;
  }

  const status = error.response?.status;
  return status === 404 || status === 500 || error.code === 'ERR_NETWORK' || error.message.includes('Network');
};

const buildFallbackUser = (email: string, name?: string): DBUser => ({
  id: `local-${Date.now()}`,
  email,
  name: name || 'Karyawan',
  employeeId: 'EMP-DEMO',
  workStart: '09:00',
  workEnd: '17:00',
  checkInOpen: '08:50',
  checkInClose: '09:10',
  officeLatitude: DEFAULT_OFFICE_LATITUDE,
  officeLongitude: DEFAULT_OFFICE_LONGITUDE,
  officeRadius: DEFAULT_OFFICE_RADIUS,
});

export const api = axios.create({
  baseURL: BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

export interface DBUser {
  id: string;
  email: string;
  name: string;
  employeeId: string;
  workStart: string; // Format "HH:mm", e.g., "09:00"
  workEnd: string; // Format "HH:mm", e.g., "17:00"
  checkInOpen: string; // Format "HH:mm", e.g., "08:50"
  checkInClose: string; // Format "HH:mm", e.g., "09:10"
  officeLatitude: number;
  officeLongitude: number;
  officeRadius: number; // in meters
}

export interface Attendance {
  id?: string;
  userId: string;
  date: string; // Format "YYYY-MM-DD"
  checkIn: string | null; // ISO string
  checkOut: string | null; // ISO string
  attendanceStatus: 'Hadir' | 'Sakit' | 'Izin' | 'Alpha';
  checkInStatus: 'On Time' | 'Late' | null;
  checkOutStatus: 'Normal' | 'Early' | null;
  workStatus: 'Incomplete' | 'Complete';
  lateStatus: boolean;
  lateMinutes: number;
  durationMinutes: number;
  locationStatus: 'Inside' | 'Outside';
  distance: number; // in meters
  photo: string | null; // selfie image uri
  note: string | null; // reason for sick/leave
}

export const getUserByEmail = async (email: string): Promise<DBUser | null> => {
  try {
    const response = await api.get<DBUser[]>('/user', {
      params: { email },
    });
    if (response.data && response.data.length > 0) {
      return response.data[0];
    }
    return null;
  } catch (error) {
    if (shouldFallbackToDemo(error)) {
      console.warn('MockAPI unavailable for getUserByEmail; using demo user fallback.');
      return null;
    }
    console.error('Error fetching user by email:', error);
    throw error;
  }
};

export const getUserById = async (id: string): Promise<DBUser> => {
  try {
    const response = await api.get<DBUser>(`/user/${id}`);
    return response.data;
  } catch (error) {
    if (shouldFallbackToDemo(error)) {
      return buildFallbackUser('demo@local.app', 'Demo User');
    }
    throw error;
  }
};

export const createUserProfile = async (userData: Omit<DBUser, 'id'>): Promise<DBUser> => {
  try {
    const response = await api.post<DBUser>('/user', userData);
    return response.data;
  } catch (error) {
    if (shouldFallbackToDemo(error)) {
      return {
        ...buildFallbackUser(userData.email, userData.name),
        ...userData,
      };
    }
    throw error;
  }
};

export const updateUserProfile = async (id: string, userData: Partial<DBUser>): Promise<DBUser> => {
  try {
    const response = await api.put<DBUser>(`/user/${id}`, userData);
    return response.data;
  } catch (error) {
    if (shouldFallbackToDemo(error)) {
      return {
        id,
        email: userData.email || 'demo@local.app',
        name: userData.name || 'Karyawan',
        employeeId: userData.employeeId || 'EMP-DEMO',
        workStart: userData.workStart || '09:00',
        workEnd: userData.workEnd || '17:00',
        checkInOpen: userData.checkInOpen || '08:50',
        checkInClose: userData.checkInClose || '09:10',
        officeLatitude: userData.officeLatitude ?? DEFAULT_OFFICE_LATITUDE,
        officeLongitude: userData.officeLongitude ?? DEFAULT_OFFICE_LONGITUDE,
        officeRadius: userData.officeRadius ?? DEFAULT_OFFICE_RADIUS,
      };
    }
    throw error;
  }
};

export const getAttendanceByUserAndDate = async (userId: string, date: string): Promise<Attendance | null> => {
  try {
    const response = await api.get<Attendance[]>('/attendance', {
      params: { userId, date },
    });
    if (response.data && response.data.length > 0) {
      return response.data[0];
    }
    return null;
  } catch (error) {
    if (shouldFallbackToDemo(error)) {
      return null;
    }
    console.error('Error fetching attendance:', error);
    throw error;
  }
};

export const getAttendanceHistory = async (
  userId: string,
  startDate: string,
  endDate: string
): Promise<Attendance[]> => {
  try {
    const response = await api.get<Attendance[]>('/attendance', {
      params: { userId },
    });
    return response.data.filter(
      (item) => item.date >= startDate && item.date <= endDate
    );
  } catch (error) {
    if (shouldFallbackToDemo(error)) {
      return [];
    }
    console.error('Error fetching attendance history:', error);
    throw error;
  }
};

export const createAttendance = async (data: Omit<Attendance, 'id'>): Promise<Attendance> => {
  try {
    const response = await api.post<Attendance>('/attendance', data);
    return response.data;
  } catch (error) {
    if (shouldFallbackToDemo(error)) {
      return { id: `local-att-${Date.now()}`, ...data };
    }
    throw error;
  }
};

export const updateAttendance = async (id: string, data: Partial<Attendance>): Promise<Attendance> => {
  try {
    const response = await api.put<Attendance>(`/attendance/${id}`, data);
    return response.data;
  } catch (error) {
    if (shouldFallbackToDemo(error)) {
      return { id, userId: data.userId || 'demo-user', date: data.date || '', checkIn: null, checkOut: null, attendanceStatus: 'Hadir', checkInStatus: null, checkOutStatus: null, workStatus: 'Incomplete', lateStatus: false, lateMinutes: 0, durationMinutes: 0, locationStatus: 'Inside', distance: 0, photo: null, note: null, ...data } as Attendance;
    }
    throw error;
  }
};
