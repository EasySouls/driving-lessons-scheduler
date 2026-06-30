export const daysOfWeek = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

export type InstructorBusy = { day: string; start: string; end: string };
export type StudentAvail = {
  name: string;
  day: string;
  start: string;
  end: string;
};
export type ScheduledLesson = {
  day: string;
  start: number;
  end: number;
  student: string;
};

export const parseTime = (tStr: string): number => {
  if (!tStr) return 0;
  const [h, m] = tStr.split(':').map(Number);
  return h + m / 60.0;
};

export const formatTime = (fTime: number): string => {
  const h = Math.floor(fTime);
  const m = Math.round((fTime - h) * 60);
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
};

export const getExactDate = (
  weekStartStr: string,
  dayName: string,
  timeFloat: number,
): Date => {
  if (!weekStartStr) return new Date();
  const [yyyy, mm, dd] = weekStartStr.split('-').map(Number);
  const baseDate = new Date(yyyy, mm - 1, dd);
  baseDate.setDate(baseDate.getDate() + daysOfWeek.indexOf(dayName));
  const hours = Math.floor(timeFloat);
  const minutes = Math.round((timeFloat - hours) * 60);
  baseDate.setHours(hours, minutes, 0, 0);
  return baseDate;
};

export const generateDrivingSchedule = (
  globalStart: string,
  globalEnd: string,
  instructorBusy: InstructorBusy[],
  students: StudentAvail[],
  lessonDuration: number = 2.0,
  targetLessons: number = 2,
  stepSize: number = 0.5,
) => {
  const gStart = parseTime(globalStart);
  const gEnd = parseTime(globalEnd);

  // 1. Process Instructor Busy Times
  const busyMap: Record<string, [number, number][]> = {};
  daysOfWeek.forEach((d) => (busyMap[d] = []));

  instructorBusy.forEach((b) => {
    const s = parseTime(b.start);
    const e = parseTime(b.end);
    if (e > s) busyMap[b.day].push([s, e]);
  });

  // 2. Process Student Availabilities
  const studentMap: Record<string, Record<string, [number, number][]>> = {};
  const availDuration: Record<string, number> = {};

  students.forEach((s) => {
    const name = s.name.trim();
    if (!name) return;
    const st = parseTime(s.start);
    const en = parseTime(s.end);

    if (en > st) {
      if (!studentMap[name]) studentMap[name] = {};
      if (!studentMap[name][s.day]) studentMap[name][s.day] = [];
      studentMap[name][s.day].push([st, en]);
      availDuration[name] = (availDuration[name] || 0) + (en - st);
    }
  });

  // 3. Initialize Tracking
  const schedule: ScheduledLesson[] = [];
  const counts: Record<string, number> = {};
  const scheduledDays: Record<string, Set<string>> = {};
  Object.keys(studentMap).forEach((s) => {
    counts[s] = 0;
    scheduledDays[s] = new Set();
  });

  // 4. Core Algorithm
  daysOfWeek.forEach((day) => {
    let currentTime = gStart;

    while (currentTime + lessonDuration <= gEnd) {
      const slotStart = currentTime;
      const slotEnd = currentTime + lessonDuration;

      // Check Instructor Conflict
      const conflict = busyMap[day].some(
        ([bStart, bEnd]) => !(slotEnd <= bStart || slotStart >= bEnd),
      );
      if (conflict) {
        currentTime += stepSize;
        continue;
      }

      // Prioritize Students
      const prioritized = Object.keys(studentMap).sort((a, b) => {
        if (counts[a] !== counts[b]) return counts[a] - counts[b]; // Fewest lessons first
        return availDuration[a] - availDuration[b]; // Tightest schedule first
      });

      let assigned = null;
      for (const st of prioritized) {
        if (counts[st] >= targetLessons) continue;
        if (scheduledDays[st].has(day)) continue; // Max 1 per day

        const isAvail = studentMap[st][day]?.some(
          ([aStart, aEnd]) => aStart <= slotStart && slotEnd <= aEnd,
        );
        if (isAvail) {
          assigned = st;
          break;
        }
      }

      if (assigned) {
        schedule.push({
          day,
          start: slotStart,
          end: slotEnd,
          student: assigned,
        });
        busyMap[day].push([slotStart, slotEnd]);
        counts[assigned]++;
        scheduledDays[assigned].add(day);
        currentTime += lessonDuration;
      } else {
        currentTime += stepSize;
      }
    }
  });

  return { schedule, counts };
};
