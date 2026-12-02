import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Calendar } from 'react-native-calendars';
import { useFocusEffect } from 'expo-router';
import { toMarkedDates, toDraftMarkedDates, withDots, withSelection } from '../../components/ranged-dates';
import { useCycleEdit, Cycle } from '../../components/edit_cycle';
import EditCycleUI from '../../components/edit_cycle_ui';
import { useAuth } from '@/lib/auth-context';
import { CalTask, mapCalTask, ymd, tasksOnDay, toDots } from '@/lib/calendar-tasks';
import { formatTime } from '@/lib/format-time';

const BACKEND_URL = 'https://shadowing-project.onrender.com';

const windowFor = (year: number, month: number) => {
  const s = new Date(year, month - 1, 1); s.setDate(s.getDate() - 7);   // includes the greyed-out days
  const e = new Date(year, month, 0);     e.setDate(e.getDate() + 7);
  return { start: ymd(s), end: ymd(e) };
};

export default function Explore() {
  const { userId } = useAuth();
  const [selectedDate, setSelectedDate] = useState(() => ymd(new Date()));   // today is selected on open
  const [loading, setLoading] = useState(true);
  const [cycles, setCycles] = useState<Cycle[]>([]);
  const [tasks, setTasks] = useState<CalTask[]>([]);
  const [win, setWin] = useState(() => {
    const n = new Date();
    return windowFor(n.getFullYear(), n.getMonth() + 1);
  });
  const { editMode, draft, isSaving, startEditing, toggleDay, cancel, save } =
    useCycleEdit(cycles, BACKEND_URL, setCycles);

  // cycles
  useEffect(() => {
    if (!userId) return;
    fetch(BACKEND_URL, { headers: { 'X-User-Id': userId } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((json: { cycles?: Cycle[] }) => {
        if (!Array.isArray(json.cycles)) throw new Error('Backend response must contain a cycles array.');
        setCycles(json.cycles);
      })
      .catch((e) => console.error('Error fetching data:', e))
      .finally(() => setLoading(false));
  }, [userId]);

  // tasks for the visible month; refetched when you return to this tab or change month
  const loadTasks = useCallback(() => {
    if (!userId) return;
    fetch(`${BACKEND_URL}/tasks?start=${win.start}&end=${win.end}`, { headers: { 'X-User-Id': userId } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((json) => setTasks((json.tasks ?? []).map(mapCalTask)))
      .catch((e) => console.error('Error loading tasks:', e));
  }, [userId, win.start, win.end]);
  useFocusEffect(loadTasks);

  const markedDates = useMemo(() => {
    if (editMode) return toDraftMarkedDates(draft);
    return withSelection(
      withDots(toMarkedDates(cycles), toDots(tasks, win.start, win.end)),
      selectedDate,
    );
  }, [editMode, draft, cycles, tasks, win, selectedDate]);

  const dayTasks = useMemo(() => tasksOnDay(tasks, selectedDate), [tasks, selectedDate]);

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#1F092A" />
      </View>
    );
  }

  const isToday = selectedDate === ymd(new Date());
  const dayLabel = isToday
    ? 'Today'
    : new Date(`${selectedDate}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
      <View style={styles.container}>
        <Text style={styles.header}>Calendar</Text>
        <Calendar
          firstDay={1}
          markingType="multi-dot"
          onDayPress={(day) => (editMode ? toggleDay(day.dateString) : setSelectedDate(day.dateString))}
          onMonthChange={(m) => setWin(windowFor(m.year, m.month))}
          markedDates={markedDates}
          theme={{
            todayTextColor: '#50cebb',
            backgroundColor: '#f0f0f0',
            calendarBackground: '#f0f0f0',
            textSectionTitleColor: '#000000',
            dayTextColor: '#000000',
            arrowColor: '#000000',
          }}
        />
      </View>

      <EditCycleUI
        editMode={editMode}
        saving={isSaving}
        onEdit={startEditing}
        onSave={save}
        onCancel={cancel}
      />

      {!editMode && (
        <View style={styles.tasksSection}>
          <Text style={styles.tasksHeading}>Tasks</Text>
          {dayTasks.length === 0 ? (
            <Text style={styles.empty}>Nothing scheduled for this day.</Text>
          ) : (
            dayTasks.map((t) => (
              <View key={t.id} style={styles.taskRow}>
                <View style={[styles.bullet, { backgroundColor: t.done ? '#BDBDBD' : '#4A90E2' }]} />
                <View style={styles.taskBody}>
                  <Text style={styles.taskMeta}>
                    {dayLabel}{t.startTime ? `, ${formatTime(t.startTime)}` : ''}
                  </Text>
                  <Text style={[styles.taskName, t.done && styles.taskDone]}>{t.name}</Text>
                  {t.location ? <Text style={styles.chip}>{t.location}</Text> : null}
                </View>
              </View>
            ))
          )}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loading: { 
    flex: 1, 
    backgroundColor: '#f0f0f0', 
    alignItems: 'center', 
    justifyContent: 'center' 
  },
  scroll: { 
    flex: 1, 
    backgroundColor: '#f0f0f0' 
  },
  scrollContent: { 
    alignItems: 'center', 
    paddingHorizontal: 12, 
    paddingTop: 100, 
    paddingBottom: 140 },
  container: {
    width: '90%', 
    maxWidth: 420, 
    alignSelf: 'center', 
    backgroundColor: '#f0f0f0',
    alignItems: 'center', 
    paddingVertical: 12,
    shadowColor: '#000000', 
    shadowOffset: { width: 0, height: 2 }, 
    shadowOpacity: 0.4, 
    shadowRadius: 4,
    borderRadius: 8,
  },
  header: { 
  width: '100%', 
  textAlign: 'center', 
  fontSize: 24, 
  fontWeight: 'normal', 
  marginBottom: 15 
},
  tasksSection: { 
  width: '90%', 
  maxWidth: 420, 
  marginTop: 24 
},
  tasksHeading: { 
  fontSize: 22, 
  fontWeight: '700', 
  color: '#444444', 
  marginBottom: 12 
},
  empty: { 
  color: '#888888', 
  fontSize: 14 
},
  taskRow: { 
  flexDirection: 'row', 
  gap: 12, 
  marginBottom: 18 
},
  bullet: { 
    width: 8, 
    height: 8, 
    borderRadius: 4, 
    marginTop: 6 
  },
  taskBody: { 
    flex: 1 
  },
  taskMeta: { 
  fontSize: 12, 
  color: '#888888' 
},
  taskName: { 
  fontSize: 16, 
  fontWeight: '700', 
  color: '#333333', 
  marginVertical: 2 
},
  taskDone: { 
    textDecorationLine: 'line-through', 
    color: '#999999', 
    fontWeight: '400' 
  },
  chip: {
    alignSelf: 'flex-start', 
    fontSize: 12, 
    color: '#666666', 
    backgroundColor: '#E6E6E6',
    paddingHorizontal: 10, 
    paddingVertical: 3, 
    borderRadius: 10,
    overflow: 'hidden',
  },
});