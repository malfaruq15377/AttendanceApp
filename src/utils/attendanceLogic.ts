import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import isBetween from 'dayjs/plugin/isBetween';
import { DBUser } from '../services/api';

dayjs.extend(customParseFormat);
dayjs.extend(isBetween);

/**
 * Parses a "HH:mm" time string into a dayjs object relative to the reference date.
 */
export function parseTimeToDayjs(timeStr: string, referenceDate = dayjs()) {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return referenceDate.hour(hours).minute(minutes).second(0).millisecond(0);
}

/**
 * Checks if the current time is within the allowed check-in window.
 */
export function checkInStatusDetails(user: DBUser) {
  const now = dayjs();
  const openTime = parseTimeToDayjs(user.checkInOpen, now);
  const closeTime = parseTimeToDayjs(user.checkInClose, now);

  if (now.isBefore(openTime)) {
    return {
      allowed: false,
      reason: `Belum waktunya check-in (Buka jam ${user.checkInOpen})`,
      status: 'before' as const,
    };
  } else if (now.isAfter(closeTime)) {
    return {
      allowed: false,
      reason: 'Waktu check-in sudah lewat, silakan hubungi admin',
      status: 'after' as const,
    };
  } else {
    return {
      allowed: true,
      reason: 'Silakan lakukan check-in',
      status: 'allowed' as const,
    };
  }
}

/**
 * Evaluates whether a check-in is "On Time" or "Late" and calculates late minutes.
 */
export function calculateCheckInStatus(checkInTime: dayjs.Dayjs, workStartStr: string) {
  const workStartTime = parseTimeToDayjs(workStartStr, checkInTime);
  if (checkInTime.isAfter(workStartTime)) {
    const lateMinutes = checkInTime.diff(workStartTime, 'minute');
    return {
      checkInStatus: 'Late' as const,
      lateStatus: true,
      lateMinutes: lateMinutes > 0 ? lateMinutes : 0,
    };
  } else {
    return {
      checkInStatus: 'On Time' as const,
      lateStatus: false,
      lateMinutes: 0,
    };
  }
}

/**
 * Calculates remaining work time for early check-out notifications.
 */
export function getRemainingWorkTime(user: DBUser) {
  const now = dayjs();
  const endTime = parseTimeToDayjs(user.workEnd, now);
  if (now.isBefore(endTime)) {
    const totalMinutes = endTime.diff(now, 'minute');
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    return {
      early: true,
      hours,
      minutes,
      totalMinutes,
    };
  }
  return {
    early: false,
    hours: 0,
    minutes: 0,
    totalMinutes: 0,
  };
}

/**
 * Prepares the update values for checking out.
 */
export function processCheckOut(
  checkInISO: string,
  workEndStr: string,
  isEarlyConfirmed: boolean
) {
  const now = dayjs();
  const checkInTime = dayjs(checkInISO);
  const workEndTime = parseTimeToDayjs(workEndStr, now);
  const durationMinutes = now.diff(checkInTime, 'minute');

  const isEarly = now.isBefore(workEndTime);

  if (isEarly && isEarlyConfirmed) {
    return {
      checkOut: now.toISOString(),
      attendanceStatus: 'Alpha' as const,
      workStatus: 'Incomplete' as const,
      checkOutStatus: 'Early' as const,
      durationMinutes: durationMinutes > 0 ? durationMinutes : 0,
    };
  } else {
    return {
      checkOut: now.toISOString(),
      workStatus: 'Complete' as const,
      checkOutStatus: 'Normal' as const,
      durationMinutes: durationMinutes > 0 ? durationMinutes : 0,
    };
  }
}
