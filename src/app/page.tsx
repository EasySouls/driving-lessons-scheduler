'use client';

import React, { useState, useEffect } from 'react';
import { useSession, signIn } from 'next-auth/react';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Calendar,
  Download,
  Plus,
  Settings,
  Trash2,
  HelpCircle,
  CheckCircle2,
  Loader2,
  Info,
  Check,
} from 'lucide-react';
import { downloadICS } from '@/lib/calendar';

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

const getExactDate = (
  weekStartStr: string,
  dayName: string,
  timeFloat: number,
) => {
  if (!weekStartStr) return new Date();
  const [yyyy, mm, dd] = weekStartStr.split('-').map(Number);
  const baseDate = new Date(yyyy, mm - 1, dd);
  baseDate.setDate(baseDate.getDate() + daysOfWeek.indexOf(dayName));
  const hours = Math.floor(timeFloat);
  const minutes = Math.round((timeFloat - hours) * 60);
  baseDate.setHours(hours, minutes, 0, 0);
  return baseDate;
};

export default function DrivingScheduler() {
  const { data: session } = useSession();

  // --- Core State ---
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

  // --- Google Calendar State ---
  const [calendarIdInput, setCalendarIdInput] = useState('primary');
  const [savedCalendarId, setSavedCalendarId] = useState('primary');
  const [fetchedCalendarName, setFetchedCalendarName] = useState<string>(
    'Waiting to check...',
  );
  const [isValidating, setIsValidating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);

  // 1. On Mount & Sign In: Load and verify the Calendar ID
  useEffect(() => {
    if (!session?.user) return;

    const storedId = localStorage.getItem('driving_calendar_id') || 'primary';
    setCalendarIdInput(storedId);
    setSavedCalendarId(storedId);

    const checkInitialCalendar = async () => {
      setIsValidating(true);
      setFetchedCalendarName('Checking calendar info...');
      try {
        const res = await fetch(
          `/api/calendar?calendarId=${encodeURIComponent(storedId)}`,
        );
        if (res.ok) {
          const data = await res.json();
          setFetchedCalendarName(data.summary);
        } else {
          setFetchedCalendarName(
            '❌ Calendar not found or missing permissions',
          );
        }
      } catch (error) {
        setFetchedCalendarName('❌ Error communicating with Google API');
      }
      setIsValidating(false);
    };

    checkInitialCalendar();
  }, [session?.user]);

  // 2. Manual Trigger: Verify new ID and save to local storage on success
  const handleVerifyAndSave = async () => {
    if (!calendarIdInput.trim()) return;

    setIsValidating(true);
    setFetchedCalendarName('Verifying...');
    try {
      const res = await fetch(
        `/api/calendar?calendarId=${encodeURIComponent(calendarIdInput)}`,
      );
      if (res.ok) {
        const data = await res.json();
        setFetchedCalendarName(data.summary);
        setSavedCalendarId(calendarIdInput);
        localStorage.setItem('driving_calendar_id', calendarIdInput); // Only overwrite on success
      } else {
        setFetchedCalendarName('❌ Calendar not found or missing permissions');
      }
    } catch (error) {
      setFetchedCalendarName('❌ Error communicating with Google API');
    }
    setIsValidating(false);
  };

  // --- Handlers ---
  const addInstructorBusy = () =>
    setInstructorBusy([
      ...instructorBusy,
      {
        id: Date.now().toString(),
        day: 'Monday',
        start: '12:00',
        end: '13:00',
      },
    ]);
  const removeInstructorBusy = (id: string) =>
    setInstructorBusy(instructorBusy.filter((item) => item.id !== id));
  const updateInstructorBusy = (id: string, field: string, value: string) =>
    setInstructorBusy(
      instructorBusy.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    );

  const addStudent = () =>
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
  const removeStudent = (id: string) =>
    setStudents(students.filter((item) => item.id !== id));
  const updateStudent = (id: string, field: string, value: string) =>
    setStudents(
      students.map((item) =>
        item.id === id ? { ...item, [field]: value } : item,
      ),
    );

  const generateSchedule = () => {
    const gStart = parseTime(globalStart);
    const gEnd = parseTime(globalEnd);

    const busyMap: Record<string, [number, number][]> = {};
    daysOfWeek.forEach((d) => (busyMap[d] = []));
    instructorBusy.forEach((b) => {
      if (parseTime(b.end) > parseTime(b.start))
        busyMap[b.day].push([parseTime(b.start), parseTime(b.end)]);
    });

    const studentMap: Record<string, Record<string, [number, number][]>> = {};
    const availDuration: Record<string, number> = {};
    students.forEach((s) => {
      if (!s.name.trim() || parseTime(s.end) <= parseTime(s.start)) return;
      if (!studentMap[s.name]) studentMap[s.name] = {};
      if (!studentMap[s.name][s.day]) studentMap[s.name][s.day] = [];
      studentMap[s.name][s.day].push([parseTime(s.start), parseTime(s.end)]);
      availDuration[s.name] =
        (availDuration[s.name] || 0) + (parseTime(s.end) - parseTime(s.start));
    });

    const schedule: any[] = [];
    const counts: Record<string, number> = {};
    const scheduledDays: Record<string, Set<string>> = {};
    Object.keys(studentMap).forEach((s) => {
      counts[s] = 0;
      scheduledDays[s] = new Set();
    });

    daysOfWeek.forEach((day) => {
      let currentTime = gStart;
      while (currentTime + 2.0 <= gEnd) {
        const slotEnd = currentTime + 2.0;
        if (
          busyMap[day].some(
            ([bStart, bEnd]) => !(slotEnd <= bStart || currentTime >= bEnd),
          )
        ) {
          currentTime += 0.5;
          continue;
        }

        const prioritized = Object.keys(studentMap).sort((a, b) =>
          counts[a] !== counts[b]
            ? counts[a] - counts[b]
            : availDuration[a] - availDuration[b],
        );

        let assigned = prioritized.find(
          (st) =>
            counts[st] < 2 &&
            !scheduledDays[st].has(day) &&
            studentMap[st][day]?.some(
              ([aStart, aEnd]) => aStart <= currentTime && slotEnd <= aEnd,
            ),
        );

        if (assigned) {
          schedule.push({
            day,
            start: currentTime,
            end: slotEnd,
            student: assigned,
          });
          busyMap[day].push([currentTime, slotEnd]);
          counts[assigned]++;
          scheduledDays[assigned].add(day);
          currentTime += 2.0;
        } else {
          currentTime += 0.5;
        }
      }
    });

    setScheduleResult(schedule);
    setLessonCounts(counts);
    setHasGenerated(true);
  };

  const handleDownloadICS = () => {
    if (!weekStartDate)
      return alert("Please select a 'Week Starting Date' first.");

    downloadICS(scheduleResult, weekStartDate);
    let ics = 'BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//DrivingScheduler//EN\n';
    scheduleResult.forEach((lesson) => {
      const startDt = getExactDate(weekStartDate, lesson.day, lesson.start);
      const endDt = getExactDate(weekStartDate, lesson.day, lesson.end);
      const formatICS = (d: Date) =>
        d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
      ics += `BEGIN:VEVENT\nSUMMARY:Driving Lesson - ${lesson.student}\nDTSTART:${formatICS(startDt)}\nDTEND:${formatICS(endDt)}\nEND:VEVENT\n`;
    });
    ics += 'END:VCALENDAR';
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.setAttribute('download', `schedule_${weekStartDate}.ics`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const exportToGoogleAPI = async () => {
    if (!weekStartDate)
      return alert(
        "Please select a 'Week Starting Date' in Global Settings before exporting.",
      );
    setIsExporting(true);
    try {
      const res = await fetch('/api/calendar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // IMPORTANT: We send 'savedCalendarId', guaranteeing we export to the validated calendar.
        body: JSON.stringify({
          schedule: scheduleResult,
          weekStartDate,
          calendarId: savedCalendarId,
        }),
      });
      if (res.ok) setShowSuccessDialog(true);
      else
        alert(
          'Failed to export events. Did you provide the correct calendar permissions?',
        );
    } catch (e) {
      alert('A network error occurred.');
    }
    setIsExporting(false);
  };

  return (
    <div className='max-w-4xl mx-auto py-10 px-4 space-y-6'>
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
                className='text-primary'
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Unavailability */}
      <Card>
        <CardHeader>
          <CardTitle>2. My Unavailability</CardTitle>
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
        <div className='space-y-6 mt-8'>
          <Card className='bg-slate-900 text-slate-50 border-none shadow-xl overflow-hidden'>
            <CardHeader className='bg-slate-950 pb-6'>
              <CardTitle className='text-center text-2xl font-bold'>
                🗓️ Generated Schedule
              </CardTitle>
            </CardHeader>
            <CardContent className='p-6'>
              {scheduleResult.length === 0 ? (
                <p className='text-center text-slate-400'>
                  No lessons could be scheduled.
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
                          <h3 className='font-semibold text-secondary border-b border-slate-700 pb-2 uppercase tracking-wider'>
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
                  <div className='flex flex-col sm:flex-row gap-4 mt-8 pt-6 border-t border-slate-700'>
                    <Button
                      variant='secondary'
                      className='w-full'
                      onClick={handleDownloadICS}
                    >
                      <Download className='w-4 h-4 mr-2' /> Download Calendar
                      (.ics)
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* 4. Google Calendar Export Section */}
          <Card className='border-blue-200 shadow-sm'>
            <CardHeader className='bg-blue-50/50 pb-4 border-b border-blue-100'>
              <CardTitle className='text-blue-900 flex items-center gap-2'>
                <Calendar className='w-5 h-5' /> 4. Export to Google Calendar
              </CardTitle>
              <CardDescription>
                Send the generated schedule directly to your Google account.
              </CardDescription>
            </CardHeader>
            <CardContent className='pt-6'>
              {!session?.user ? (
                <Alert className='bg-amber-50 text-amber-900 border-amber-200'>
                  <Info className='h-4 w-4 stroke-amber-600' />
                  <AlertTitle>Authentication Required</AlertTitle>
                  <AlertDescription className='flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mt-2'>
                    <span>
                      You must be signed in with Google to export events
                      directly to your calendar.
                    </span>
                    <Button
                      onClick={() => signIn('google')}
                      variant='outline'
                      className='shrink-0 bg-white hover:bg-slate-50'
                    >
                      Sign In with Google
                    </Button>
                  </AlertDescription>
                </Alert>
              ) : (
                <div className='space-y-4'>
                  <div className='p-4 rounded-md bg-slate-50 border space-y-4'>
                    <div>
                      <label className='text-sm font-semibold text-slate-700 block mb-1'>
                        Target Calendar ID
                      </label>
                      <div className='flex flex-col sm:flex-row gap-3'>
                        <Input
                          value={calendarIdInput}
                          onChange={(e) => setCalendarIdInput(e.target.value)}
                          placeholder='e.g., primary or c_12345@group.calendar.google.com'
                          className='font-mono text-sm flex-1'
                        />
                        <Button
                          variant='secondary'
                          onClick={handleVerifyAndSave}
                          disabled={
                            isValidating || calendarIdInput === savedCalendarId
                          }
                          className='shrink-0'
                        >
                          {isValidating ? (
                            <Loader2 className='w-4 h-4 mr-2 animate-spin' />
                          ) : (
                            <Check className='w-4 h-4 mr-2' />
                          )}
                          Verify & Save
                        </Button>
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button
                              variant='outline'
                              className='shrink-0 text-slate-600 px-3'
                            >
                              <HelpCircle className='w-4 h-4' />
                            </Button>
                          </DialogTrigger>
                          <DialogContent className='sm:max-w-md w-[90%] rounded-md'>
                            <DialogHeader>
                              <DialogTitle>
                                Finding your Calendar ID
                              </DialogTitle>
                              <DialogDescription className='space-y-4 pt-4 text-slate-600 text-left'>
                                <p>
                                  By default, typing <strong>primary</strong>{' '}
                                  will save events to your main personal
                                  calendar.
                                </p>
                                <p>
                                  To use a specific calendar (like
                                  "Autósoktatás"):
                                </p>
                                <ol className='list-decimal pl-5 space-y-2 text-sm'>
                                  <li>Open Google Calendar on a computer.</li>
                                  <li>
                                    Hover over your calendar on the left sidebar
                                    and click the three dots (⋮).
                                  </li>
                                  <li>
                                    Select <strong>Settings and sharing</strong>
                                    .
                                  </li>
                                  <li>
                                    Scroll down to the{' '}
                                    <strong>Integrate calendar</strong> section.
                                  </li>
                                  <li>
                                    Copy the <strong>Calendar ID</strong> (it
                                    ends in{' '}
                                    <code>@group.calendar.google.com</code>).
                                  </li>
                                </ol>
                              </DialogDescription>
                            </DialogHeader>
                          </DialogContent>
                        </Dialog>
                      </div>
                    </div>

                    {/* Status Feedback Area */}
                    <div className='flex flex-col sm:flex-row items-start sm:items-center gap-2 text-sm text-slate-600 bg-white p-3 border rounded'>
                      <div className='flex items-center gap-2 w-full'>
                        <span className='font-medium shrink-0'>
                          Active Calendar:
                        </span>
                        <span
                          className={
                            fetchedCalendarName.includes('❌')
                              ? 'text-red-500 font-medium truncate'
                              : 'text-green-600 font-medium truncate'
                          }
                        >
                          {fetchedCalendarName}
                        </span>
                      </div>
                      {/* Warning if they typed something but haven't saved it yet */}
                      {calendarIdInput !== savedCalendarId && (
                        <span className='text-amber-600 text-xs font-semibold bg-amber-50 px-2 py-1 rounded shrink-0 w-full sm:w-auto mt-2 sm:mt-0 text-center border border-amber-200'>
                          Unsaved changes in input
                        </span>
                      )}
                    </div>
                  </div>

                  <Button
                    className='w-full bg-blue-600 hover:bg-blue-700 text-white h-12 text-lg'
                    onClick={exportToGoogleAPI}
                    disabled={
                      isExporting ||
                      scheduleResult.length === 0 ||
                      fetchedCalendarName.includes('❌')
                    }
                  >
                    {isExporting ? (
                      <>
                        <Loader2 className='w-5 h-5 mr-2 animate-spin' />{' '}
                        Exporting Events...
                      </>
                    ) : (
                      '📤 Export Events to Google Calendar'
                    )}
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Success Dialog */}
      <Dialog open={showSuccessDialog} onOpenChange={setShowSuccessDialog}>
        <DialogContent className='sm:max-w-sm w-[90%] rounded-xl text-center py-10'>
          <div className='flex flex-col items-center justify-center space-y-4'>
            <CheckCircle2 className='w-16 h-16 text-green-500' />
            <DialogTitle className='text-2xl'>Success!</DialogTitle>
            <DialogDescription className='text-base text-slate-600 pb-2'>
              All driving lessons have been successfully added to the{' '}
              <strong>{fetchedCalendarName.replace('❌', '')}</strong> calendar.
            </DialogDescription>
            <Button
              onClick={() => setShowSuccessDialog(false)}
              className='w-full'
            >
              Awesome!
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
