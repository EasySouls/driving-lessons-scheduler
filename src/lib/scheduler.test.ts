import {
  parseTime,
  formatTime,
  getExactDate,
  generateDrivingSchedule,
  StudentAvail,
  InstructorBusy,
} from './scheduler';

describe('Time Helper Functions', () => {
  test('parseTime correctly converts HH:MM to float', () => {
    expect(parseTime('08:30')).toBe(8.5);
    expect(parseTime('18:00')).toBe(18.0);
    expect(parseTime('14:15')).toBe(14.25);
  });

  test('formatTime correctly converts float to HH:MM', () => {
    expect(formatTime(8.5)).toBe('08:30');
    expect(formatTime(18.0)).toBe('18:00');
    expect(formatTime(14.25)).toBe('14:15');
  });

  test('getExactDate correctly offsets days based on week start', () => {
    const mondayStr = '2026-06-29'; // This is a Monday
    // Tuesday (Index 1), 08:30 (8.5)
    const exactDate = getExactDate(mondayStr, 'Tuesday', 8.5);

    expect(exactDate.getFullYear()).toBe(2026);
    expect(exactDate.getMonth()).toBe(5); // 0-indexed (June = 5)
    expect(exactDate.getDate()).toBe(30);
    expect(exactDate.getHours()).toBe(8);
    expect(exactDate.getMinutes()).toBe(30);
  });
});

describe('generateDrivingSchedule Algorithm', () => {
  const globalStart = '08:00';
  const globalEnd = '18:00';

  test('Handles empty arrays gracefully', () => {
    const result = generateDrivingSchedule(globalStart, globalEnd, [], []);
    expect(result.schedule).toEqual([]);
    expect(result.counts).toEqual({});
  });

  test('Assigns exactly 2 lessons to a highly available student', () => {
    const students: StudentAvail[] = [
      { name: 'Emma', day: 'Monday', start: '08:00', end: '18:00' },
      { name: 'Emma', day: 'Tuesday', start: '08:00', end: '18:00' },
    ];

    const result = generateDrivingSchedule(
      globalStart,
      globalEnd,
      [],
      students,
    );

    expect(result.schedule.length).toBe(2);
    expect(result.counts['Emma']).toBe(2);
    // Should assign Monday 08:00-10:00 and Tuesday 08:00-10:00
    expect(result.schedule[0]).toMatchObject({
      day: 'Monday',
      start: 8.0,
      end: 10.0,
      student: 'Emma',
    });
  });

  test('Limits student to 1 lesson per day', () => {
    // Student available for 10 hours on Monday, but target is 2 lessons.
    const students: StudentAvail[] = [
      { name: 'John', day: 'Monday', start: '08:00', end: '18:00' },
    ];

    const result = generateDrivingSchedule(
      globalStart,
      globalEnd,
      [],
      students,
    );

    // John should only get 1 lesson because he's only available on Monday
    expect(result.schedule.length).toBe(1);
    expect(result.counts['John']).toBe(1);
  });

  test('Instructor busy times are respected', () => {
    const busy: InstructorBusy[] = [
      { day: 'Monday', start: '08:00', end: '12:00' },
    ];
    const students: StudentAvail[] = [
      { name: 'Lucas', day: 'Monday', start: '08:00', end: '14:00' },
    ];

    const result = generateDrivingSchedule(
      globalStart,
      globalEnd,
      busy,
      students,
    );

    // Lesson must start after 12:00
    expect(result.schedule.length).toBe(1);
    expect(result.schedule[0].start).toBe(12.0);
    expect(result.schedule[0].end).toBe(14.0);
  });

  test('Prioritizes students with tighter schedules', () => {
    const students: StudentAvail[] = [
      // Emma is available all day (10 hours total)
      { name: 'Emma', day: 'Monday', start: '08:00', end: '18:00' },
      // Lucas is ONLY available for 2 hours total!
      { name: 'Lucas', day: 'Monday', start: '08:00', end: '10:00' },
    ];

    const result = generateDrivingSchedule(
      globalStart,
      globalEnd,
      [],
      students,
    );

    // Lucas should get the 08:00 - 10:00 slot, Emma should get 10:00 - 12:00
    expect(result.schedule[0].student).toBe('Lucas');
    expect(result.schedule[0].start).toBe(8.0);

    expect(result.schedule[1].student).toBe('Emma');
    expect(result.schedule[1].start).toBe(10.0);
  });
});
