'use client';

import React, { useState } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Calendar, Download, Plus, Settings, Trash2 } from 'lucide-react';
import { useSession, signIn } from 'next-auth/react';

const daysOfWeek = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

// --- Helper Functions ---
const parseTime = (tStr: string) => {
  if (!tStr) return 0;
  const [h, m] = tStr.split(':').map(Number);
  return h + m / 60.0;
};

const formatTime = (fTime: number) => {
  const h = Math.floor(fTime);
  const m = Math.round((fTime - h) * 60);
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
};

// Generates an exact Javascript Date object based on the week start and the day/time of the lesson
const getExactDate = (
  weekStartStr: string,
  dayName: string,
  timeFloat: number,
) => {
  if (!weekStartStr) return new Date();
  const [yyyy, mm, dd] = weekStartStr.split('-').map(Number);
  const baseDate = new Date(yyyy, mm - 1, dd);

  const dayIndex = daysOfWeek.indexOf(dayName);
  baseDate.setDate(baseDate.getDate() + dayIndex);

  const hours = Math.floor(timeFloat);
  const minutes = Math.round((timeFloat - hours) * 60);
  baseDate.setHours(hours, minutes, 0, 0);

  return baseDate;
};

export default function DrivingScheduler() {
  // --- State Management ---
  const [weekStartDate, setWeekStartDate] = useState('');
  const [globalStart, setGlobalStart] = useState('08:00');
  const [globalEnd, setGlobalEnd] = useState('18:00');

  const [instructorBusy, setInstructorBusy] = useState([
    { id: '1', day: 'Saturday', start: '00:00', end: '23:59' },
    { id: '2', day: 'Sunday', start: '00:00', end: '23:59' },
    { id: '3', day: 'Monday', start: '12:00', end: '13:00' },
  ]);

  const [students, setStudents] = useState([
    { id: '1', name: 'Emma', day: 'Monday', start: '08:00', end: '18:00' },
    { id: '2', name: 'Lucas', day: 'Friday', start: '10:00', end: '14:00' },
  ]);

  const [scheduleResult, setScheduleResult] = useState<any[]>([]);
  const [lessonCounts, setLessonCounts] = useState<Record<string, number>>({});
  const [hasGenerated, setHasGenerated] = useState(false);

  const { data: session } = useSession();

  // --- Handlers for Adding/Removing Rows ---
  const addInstructorBusy = () => {
    setInstructorBusy([
      ...instructorBusy,
      {
        id: Date.now().toString(),
        day: 'Monday',
        start: '12:00',
        end: '13:00',
      },
    ]);
  };
  const removeInstructorBusy = (id: string) => {
    setInstructorBusy(instructorBusy.filter((item) => item.id !== id));
  };
  const updateInstructorBusy = (id: string, field: string, value: string) => {
    setInstructorBusy(
      instructorBusy.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    );
  };

  const addStudent = () => {
    setStudents([
      ...students,
      {
        id: Date.now().toString(),
        name: '',
        day: 'Monday',
        start: '08:00',
        end: '18:00',
      },
    ]);
  };
  const removeStudent = (id: string) => {
    setStudents(students.filter((item) => item.id !== id));
  };
  const updateStudent = (id: string, field: string, value: string) => {
    setStudents(
      students.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    );
  };

  // --- Core Algorithm ---
  const generateSchedule = () => {
    const gStart = parseTime(globalStart);
    const gEnd = parseTime(globalEnd);
    const lessonDuration = 2.0;
    const targetLessons = 2;
    const stepSize = 0.5;

    // Process Instructor Unavailability
    const busyMap: Record<string, [number, number][]> = {};
    daysOfWeek.forEach((d) => (busyMap[d] = []));
    instructorBusy.forEach((b) => {
      const s = parseTime(b.start);
      const e = parseTime(b.end);
      if (e > s) busyMap[b.day].push([s, e]);
    });

    // Process Students
    const studentMap: Record<string, Record<string, [number, number][]>> = {};
    const availDuration: Record<string, number> = {};

    students.forEach((s) => {
      const n = s.name.trim();
      if (!n) return;
      const st = parseTime(s.start);
      const en = parseTime(s.end);

      if (en > st) {
        if (!studentMap[n]) studentMap[n] = {};
        if (!studentMap[n][s.day]) studentMap[n][s.day] = [];
        studentMap[n][s.day].push([st, en]);
        availDuration[n] = (availDuration[n] || 0) + (en - st);
      }
    });

    const schedule: any[] = [];
    const counts: Record<string, number> = {};
    const scheduledDays: Record<string, Set<string>> = {};
    Object.keys(studentMap).forEach((s) => {
      counts[s] = 0;
      scheduledDays[s] = new Set();
    });

    // Run Logic
    daysOfWeek.forEach((day) => {
      let currentTime = gStart;

      while (currentTime + lessonDuration <= gEnd) {
        const slotStart = currentTime;
        const slotEnd = currentTime + lessonDuration;

        // Check instructor conflict
        const conflict = busyMap[day].some(
          ([bStart, bEnd]) => !(slotEnd <= bStart || slotStart >= bEnd),
        );
        if (conflict) {
          currentTime += stepSize;
          continue;
        }

        // Prioritize
        const prioritized = Object.keys(studentMap).sort((a, b) => {
          if (counts[a] !== counts[b]) return counts[a] - counts[b];
          return availDuration[a] - availDuration[b];
        });

        let assigned = null;
        for (const st of prioritized) {
          if (counts[st] >= targetLessons) continue;
          if (scheduledDays[st].has(day)) continue;

          let isAvail = false;
          if (studentMap[st][day]) {
            isAvail = studentMap[st][day].some(
              ([aStart, aEnd]) => aStart <= slotStart && slotEnd <= aEnd,
            );
          }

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

    setScheduleResult(schedule);
    setLessonCounts(counts);
    setHasGenerated(true);
  };

  // --- Export Functionality ---
  const downloadICS = () => {
    if (!weekStartDate) {
      alert(
        "Please select a 'Week Starting Date' in Global Settings before exporting.",
      );
      return;
    }

    let ics = 'BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//DrivingScheduler//EN\n';

    scheduleResult.forEach((lesson) => {
      const startDt = getExactDate(weekStartDate, lesson.day, lesson.start);
      const endDt = getExactDate(weekStartDate, lesson.day, lesson.end);

      const formatICS = (d: Date) =>
        d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

      ics += 'BEGIN:VEVENT\n';
      ics += `SUMMARY:Driving Lesson - ${lesson.student}\n`;
      ics += `DTSTART:${formatICS(startDt)}\n`;
      ics += `DTEND:${formatICS(endDt)}\n`;
      ics += 'END:VEVENT\n';
    });

    ics += 'END:VCALENDAR';

    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.setAttribute('download', `driving_schedule_${weekStartDate}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportToGoogle = async () => {
    if (!session) {
      signIn('google');
      return;
    }

    if (!weekStartDate) {
      alert(
        "Please select a 'Week Starting Date' in Global Settings before exporting.",
      );
      return;
    }

    await fetch('/api/calendar', {
      method: 'POST',
      body: JSON.stringify({ schedule: scheduleResult, weekStartDate }),
    });
  };

  return (
    <div className='max-w-4xl mx-auto py-10 px-4 space-y-6'>
      <div className='text-center space-y-2'>
        <h1 className='text-3xl font-bold tracking-tight text-primary flex justify-center items-center gap-2'>
          🚗 Driving Lesson Scheduler
        </h1>
        <p className='text-muted-foreground'>
          Automatically generate a fair schedule for your students.
        </p>
      </div>

      {/* 1. Global Settings */}
      <Card>
        <CardHeader>
          <CardTitle className='flex items-center gap-2'>
            <Settings className='w-5 h-5' /> 1. Global Settings
          </CardTitle>
        </CardHeader>
        <CardContent className='grid sm:grid-cols-2 gap-6'>
          <div className='space-y-2'>
            <label className='text-sm font-medium'>
              Week Starting Date (Monday)
            </label>
            <Input
              type='date'
              value={weekStartDate}
              onChange={(e) => setWeekStartDate(e.target.value)}
            />
            <p className='text-xs text-muted-foreground'>
              Required for Calendar Exports.
            </p>
          </div>
          <div className='space-y-2'>
            <label className='text-sm font-medium'>Default Working Hours</label>
            <div className='flex items-center gap-2'>
              <Input
                type='time'
                value={globalStart}
                onChange={(e) => setGlobalStart(e.target.value)}
              />
              <span>to</span>
              <Input
                type='time'
                value={globalEnd}
                onChange={(e) => setGlobalEnd(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Unavailability */}
      <Card>
        <CardHeader>
          <CardTitle>2. My Unavailability</CardTitle>
          <CardDescription>
            Block out your lunch breaks, appointments, or full days off (00:00
            to 23:59).
          </CardDescription>
        </CardHeader>
        <CardContent className='space-y-4'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Day</TableHead>
                <TableHead>Start Time</TableHead>
                <TableHead>End Time</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {instructorBusy.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <Select
                      value={item.day}
                      onValueChange={(val) =>
                        updateInstructorBusy(item.id, 'day', val)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {daysOfWeek.map((d) => (
                          <SelectItem key={d} value={d}>
                            {d}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Input
                      type='time'
                      value={item.start}
                      onChange={(e) =>
                        updateInstructorBusy(item.id, 'start', e.target.value)
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type='time'
                      value={item.end}
                      onChange={(e) =>
                        updateInstructorBusy(item.id, 'end', e.target.value)
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      variant='ghost'
                      size='icon'
                      onClick={() => removeInstructorBusy(item.id)}
                    >
                      <Trash2 className='w-4 h-4 text-red-500' />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Button variant='outline' onClick={addInstructorBusy}>
            <Plus className='w-4 h-4 mr-2' /> Add Unavailable Time
          </Button>
        </CardContent>
      </Card>

      {/* 3. Students */}
      <Card>
        <CardHeader>
          <CardTitle>3. Student Availabilities</CardTitle>
          <CardDescription>
            Enter the times your students are available.
          </CardDescription>
        </CardHeader>
        <CardContent className='space-y-4'>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student Name</TableHead>
                <TableHead>Day</TableHead>
                <TableHead>Available From</TableHead>
                <TableHead>Available To</TableHead>
                <TableHead></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <Input
                      placeholder='Name'
                      value={item.name}
                      onChange={(e) =>
                        updateStudent(item.id, 'name', e.target.value)
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <Select
                      value={item.day}
                      onValueChange={(val) =>
                        updateStudent(item.id, 'day', val)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {daysOfWeek.map((d) => (
                          <SelectItem key={d} value={d}>
                            {d}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Input
                      type='time'
                      value={item.start}
                      onChange={(e) =>
                        updateStudent(item.id, 'start', e.target.value)
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <Input
                      type='time'
                      value={item.end}
                      onChange={(e) =>
                        updateStudent(item.id, 'end', e.target.value)
                      }
                    />
                  </TableCell>
                  <TableCell>
                    <Button
                      variant='ghost'
                      size='icon'
                      onClick={() => removeStudent(item.id)}
                    >
                      <Trash2 className='w-4 h-4 text-red-500' />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Button variant='outline' onClick={addStudent}>
            <Plus className='w-4 h-4 mr-2' /> Add Student
          </Button>
        </CardContent>
      </Card>

      <Button
        size='lg'
        className='w-full text-lg h-14'
        onClick={generateSchedule}
      >
        ⚙️ Generate Schedule
      </Button>

      {/* Results Section */}
      {hasGenerated && (
        <Card className='bg-slate-900 text-slate-50 border-none shadow-xl mt-8 overflow-hidden'>
          <CardHeader className='bg-slate-950 pb-6'>
            <CardTitle className='text-center text-2xl font-bold'>
              🗓️ Generated Schedule
            </CardTitle>
          </CardHeader>
          <CardContent className='p-6'>
            {scheduleResult.length === 0 ? (
              <p className='text-center text-slate-400'>
                No lessons could be scheduled with the current constraints.
              </p>
            ) : (
              <div className='space-y-6'>
                <div className='grid sm:grid-cols-2 gap-x-8 gap-y-6'>
                  {daysOfWeek.map((day) => {
                    const lessonsForDay = scheduleResult.filter(
                      (l) => l.day === day,
                    );
                    if (lessonsForDay.length === 0) return null;
                    return (
                      <div key={day} className='space-y-3'>
                        <h3 className='font-semibold text-primary border-b border-slate-700 pb-2 uppercase tracking-wider'>
                          {day}
                        </h3>
                        {lessonsForDay.map((lesson, idx) => (
                          <div
                            key={idx}
                            className='flex justify-between items-center bg-slate-800 p-3 rounded-md'
                          >
                            <span className='font-mono text-sm'>
                              {formatTime(lesson.start)} -{' '}
                              {formatTime(lesson.end)}
                            </span>
                            <span className='font-medium'>
                              🚗 {lesson.student}
                            </span>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>

                <div className='mt-8 pt-6 border-t border-slate-700'>
                  <h3 className='font-semibold text-lg mb-4 text-slate-300'>
                    📊 Weekly Lesson Allocation:
                  </h3>
                  <div className='flex flex-wrap gap-4'>
                    {Object.entries(lessonCounts).map(([student, count]) => (
                      <div
                        key={student}
                        className='bg-slate-800 px-4 py-2 rounded-full text-sm'
                      >
                        <span className='font-bold'>{student}</span>: {count} /
                        2 lessons
                      </div>
                    ))}
                  </div>
                </div>

                {/* Export Buttons */}
                <div className='flex flex-col sm:flex-row gap-4 mt-8 pt-6 border-t border-slate-700'>
                  <Button
                    variant='secondary'
                    className='flex-1'
                    onClick={downloadICS}
                  >
                    <Download className='w-4 h-4 mr-2' /> Download Calendar
                    (.ics)
                  </Button>
                  <Button
                    className='flex-1 bg-blue-600 hover:bg-blue-700 text-white'
                    onClick={exportToGoogle}
                  >
                    <Calendar className='w-4 h-4 mr-2' /> Export to Google
                    Calendar
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
