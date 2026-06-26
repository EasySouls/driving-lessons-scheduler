import { getServerSession } from 'next-auth';
import { NextRequest, NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);

  if (!session || !session.user.accessToken) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const { schedule, weekStartDate, calendarId } = await req.json();

  const targetCalendarId = calendarId || 'primary';

  for (const lesson of schedule) {
    const event = {
      summary: `${lesson.student}`,
      start: {
        dateTime: calculateExactDate(weekStartDate, lesson.day, lesson.start),
        timeZone: 'Europe/Budapest',
      },
      end: {
        dateTime: calculateExactDate(weekStartDate, lesson.day, lesson.end),
        timeZone: 'Europe/Budapest',
      },
    };

    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(targetCalendarId)}/events`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.user.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(event),
      },
    );

    if (!res.ok) {
      return NextResponse.json(
        { error: 'Failed to create event' },
        { status: 500 },
      );
    }
  }

  return NextResponse.json({ success: true });
}

// Fetches the name of the calendar
export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);

  if (!session || !session.user?.accessToken) {
    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const calendarId = searchParams.get('calendarId') || 'primary';

  try {
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}`,
      {
        headers: { Authorization: `Bearer ${session.user.accessToken}` },
      },
    );

    console.log(res);

    if (!res.ok) throw new Error('Calendar not found');

    const data = await res.json();
    return NextResponse.json({ summary: data.summary });
  } catch (error) {
    return NextResponse.json(
      { error: 'Calendar not found or permission denied' },
      { status: 404 },
    );
  }
}

const daysOfWeek = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

function calculateExactDate(
  weekStartDate: string,
  dayName: string,
  timeFloat: number,
): string {
  // 1. Extract the year, month, and day from "YYYY-MM-DD"
  const [yyyy, mm, dd] = weekStartDate.split('-').map(Number);

  // 2. Find the index offset for the day (Monday = 0, Tuesday = 1, etc.)
  const dayIndex = daysOfWeek.indexOf(dayName);

  // 3. Create the Date strictly in UTC.
  // We add 'dayIndex' directly to 'dd'. JavaScript is smart enough to
  // automatically roll over into the next month if needed!
  const date = new Date(Date.UTC(yyyy, mm - 1, dd + dayIndex));

  // 4. Convert your float time (e.g., 8.5) to exact hours and minutes
  const hours = Math.floor(timeFloat);
  const minutes = Math.round((timeFloat - hours) * 60);

  // 5. Format to exact strings: "YYYY-MM-DD" and "HH:mm:00"
  const formattedDate = date.toISOString().split('T')[0];
  const formattedTime = `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:00`;

  // Result example: "2026-06-29T08:30:00"
  return `${formattedDate}T${formattedTime}`;
}
