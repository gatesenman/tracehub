'use strict';

// Calendar days match the Today and Timeline views in the system time zone.
function dayKeyLocal(ms) {
  const date = new Date(ms);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function dayBoundsLocal(day) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const date = new Date(`${day}T00:00:00`);
  const start = date.getTime();
  if (!Number.isFinite(start) || dayKeyLocal(start) !== day) return null;
  date.setDate(date.getDate() + 1);
  date.setHours(0, 0, 0, 0);
  return { start, end: date.getTime() };
}

module.exports = { dayKeyLocal, dayBoundsLocal };
