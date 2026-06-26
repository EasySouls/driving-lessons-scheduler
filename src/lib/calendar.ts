export function downloadICS(schedule, weekStartDate) {
  let icsContent =
    'BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//DrivingScheduler//EN\n';

  schedule.forEach((lesson) => {
    // Convert "Monday" and "08:00" to actual Date objects based on weekStartDate
    const startDateTime = calculateExactDate(
      weekStartDate,
      lesson.day,
      lesson.start,
    );
    const endDateTime = calculateExactDate(
      weekStartDate,
      lesson.day,
      lesson.end,
    );

    icsContent += 'BEGIN:VEVENT\n';
    icsContent += `SUMMARY:Driving Lesson - ${lesson.student}\n`;
    icsContent += `DTSTART:${formatICSDate(startDateTime)}\n`;
    icsContent += `DTEND:${formatICSDate(endDateTime)}\n`;
    icsContent += 'END:VEVENT\n';
  });

  icsContent += 'END:VCALENDAR';

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const link = document.createElement('a');
  link.href = window.URL.createObjectURL(blob);
  link.setAttribute('download', 'driving_schedule.ics');
  document.body.appendChild(link);
  link.click();
}
