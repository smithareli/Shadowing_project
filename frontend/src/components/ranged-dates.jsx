import moment from 'moment';

const CURRENT_COLOR = '#D662B7';
const PREDICTED_COLOR = '#EBB0DC'; 
const SELECTED_CYCLE_COLOR = '#B0438F';  // a selected day that is also a cycle day
const SELECTED_NONE_COLOR = '#bebbbb';   // a selected day with no cycle
const LATE_COLOR = '#9c9b9b';


// merge task dots into the cycle marks: { '2026-12-03': [{ key, color }] }
export const withDots = (marks, dotsByDay) => {
  const out = { ...marks };
  Object.entries(dotsByDay).forEach(([day, dots]) => {
    out[day] = { ...out[day], dots };
  });
  return out;
};

// highlight the chosen day: darker pink on a cycle day, grey otherwise
export const withSelection = (marks, day) => {
  const existing = marks[day];
  const isCycleDay = !!existing?.selectedColor;
  return {
    ...marks,
    [day]: {
      ...existing,
      selected: true,
      selectedColor: isCycleDay ? SELECTED_CYCLE_COLOR : SELECTED_NONE_COLOR,
      selectedTextColor: isCycleDay ? 'white' : 'black',
    },
  };
};
const getMarkedRange = (startDateStr, endDateStr, color = CURRENT_COLOR) => {
  const end = moment(endDateStr);
  const current = moment(startDateStr);
  const markedDates = {};

  while (current.isSameOrBefore(end)) {
    markedDates[current.format('YYYY-MM-DD')] = {
      selected: true,
      selectedColor: color,
      selectedTextColor: 'white', 
    };
    current.add(1, 'day');
  }

  return markedDates;
};

export const toMarkedDates = (cycles) =>
  cycles.reduce(
    (marked, c) => ({
      ...marked,
      ...getMarkedRange(c.start_date, c.end_date, c.is_predicted ? PREDICTED_COLOR : CURRENT_COLOR),
      ...(c.late_start ? getMarkedRange(c.late_start, c.late_end, LATE_COLOR) : {}),
    }),
    {},
  );

export const toDraftMarkedDates = (days) =>
  Object.fromEntries(
    [...days].map((day) => [
      day,
      { selected: true, selectedColor: CURRENT_COLOR, selectedTextColor: 'white' },
    ]),
  );

export default getMarkedRange;