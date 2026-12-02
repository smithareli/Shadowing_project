import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ThemedView } from '@/components/themed-view';
import { ThemedText } from '@/components/themed-text';
import { Colors } from '@/constants/theme';
import AddTaskModal from '@/components/add_tasks';

import { Calendar } from 'react-native-calendars';
import { useFocusEffect } from 'expo-router';
import { toMarkedDates, toDraftMarkedDates, withDots, withSelection } from '../../components/ranged-dates';
import { useCycleEdit, Cycle } from '../../components/edit_cycle';
import EditCycleUI from '../../components/edit_cycle_ui';
import { useAuth } from '@/lib/auth-context';
import { CalTask, mapCalTask, ymd, tasksOnDay, toDots } from '@/lib/calendar-tasks';
import { formatTime } from '@/lib/format-time';
import { calTaskToForm } from '@/lib/task-form';


const BACKEND_URL = 'https://shadowing-project.onrender.com';


const windowFor = (year: number, month: number) => {
  const s = new Date(year, month - 1, 1); s.setDate(s.getDate() - 7);   // includes the greyed-out days
  const e = new Date(year, month, 0);     e.setDate(e.getDate() + 7);
  return { start: ymd(s), end: ymd(e) };
};

export default function Explore() {
  const { userId } = useAuth();
  const scheme = useColorScheme() ?? 'light';
  const theme = Colors[scheme];
  const [selectedDate, setSelectedDate] = useState(() => ymd(new Date()));   // today is selected on open
  const [loading, setLoading] = useState(true);
  const [cycles, setCycles] = useState<Cycle[]>([]);
  const [tasks, setTasks] = useState<CalTask[]>([]);
  const [addTaskModalVisible, setAddTaskModalVisible] = useState(false);
  const [editingTask, setEditingTask] = useState<CalTask | null>(null);

  const modalData = useMemo(
    () => (editingTask
      ? calTaskToForm(editingTask)
      : { start_date: selectedDate, end_date: selectedDate }),
    [editingTask, selectedDate],
  );

  const openAdd = () => { setEditingTask(null); setAddTaskModalVisible(true); };
  const openEdit = (t: CalTask) => { setEditingTask(t); setAddTaskModalVisible(true); };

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
  const addTaskInitialData = useMemo(
    () => ({ start_date: selectedDate, end_date: selectedDate }),
    [selectedDate],
  );

  if (loading) {
      return (
        <View style={styles.loadingScreen}>
          <ActivityIndicator size="large" color='#edc1bf' />
        </View>
      );
  }

  const isToday = selectedDate === ymd(new Date());
  const dayLabel = isToday
    ? 'Today'
    : new Date(`${selectedDate}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  return (
    <ThemedView style={[styles.screen, { backgroundColor: theme.background }]}>
      <ThemedView style={styles.title_container}>
        <ThemedText type="title" style={[styles.title, { color: theme.headerText, paddingTop: 60,}]}>
          {"Calendar"}
        </ThemedText>
        <ThemedView style={styles.divider} />
      </ThemedView>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.container}>
        <Calendar
          firstDay={1}
          markingType="multi-dot"
          onDayPress={(day) => (editMode ? toggleDay(day.dateString) : setSelectedDate(day.dateString))}
          onMonthChange={(m) => setWin(windowFor(m.year, m.month))}
          markedDates={markedDates}
          theme={{
            todayTextColor: '#50cebb',
            backgroundColor: '#E8CFDA',
            calendarBackground: '#E8CFDA',
            textSectionTitleColor: '#561532',
            dayTextColor: '#561532',
            arrowColor: '#561532',
            monthTextColor: '#561532',
            textMonthFontWeight: 'bold'
          }}
        />
        </View>

        <View style={styles.actionButtons}>
          <EditCycleUI
            editMode={editMode}
            saving={isSaving}
            onEdit={startEditing}
            onSave={save}
            onCancel={cancel}
          />
          
        </View>

        {!editMode && (
          <View style={styles.tasksSection}>
            <View style={styles.tasksHeader}>
              <Text style={styles.tasksHeading}>Tasks</Text>
              <Pressable style={styles.addButton} onPress={openAdd}>
                <MaterialCommunityIcons
                  name="plus-thick"
                  size={24}
                  color='#561532'
                />
              </Pressable>
            </View>
            <ThemedView style={[styles.divider, { backgroundColor: '#561532' }]} />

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
                {t.source !== 'google' && (
                  <Pressable
                    style={styles.editButton}
                    onPress={() => openEdit(t)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${t.name}`}
                  >
                    <MaterialCommunityIcons name="pencil" size={20} color="#561532" />
                  </Pressable>
                )}
              </View>
              ))
            )}
          </View>
        )}
      </ScrollView>
      <AddTaskModal
        visible={addTaskModalVisible}
        onClose={() => setAddTaskModalVisible(false)}
        onSubmit={loadTasks}
        backendUrl={BACKEND_URL}
        initialData={modalData}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  loading: { 
    flex: 1, 
    backgroundColor: '#f0f0f0', 
    alignItems: 'center', 
    justifyContent: 'center' 
  },
  screen: {
    flex: 1,
        justifyContent: 'flex-start',
        flexDirection: 'column',
        alignItems: 'center',
        padding: 20,
        backgroundColor: Colors.light.background,
        
  },
  loadingScreen: {
      flex: 1,
      justifyContent: 'flex-start',
      paddingHorizontal: 12,
      paddingTop: 100,
      backgroundColor: Colors.light.background,
    },
  title_container: {
      display:'flex',
      justifyContent: 'flex-start',
      alignItems: 'flex-start',
      width: '100%',
      gap:'16px',
      
      paddingBottom: 20,
      
    },
  title: {
        //textAlign: 'center',
        fontSize: 24,
        padding:0,
        lineHeight: 25,
    },
  scroll: {
    flex: 1,
    width: '100%',
    backgroundColor: '#561532',
  },
  scrollContent: {
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 140,
  },
  container: {
    width: '100%', 
    maxWidth: 420, 
    alignSelf: 'center', 
    backgroundColor: '#E8CFDA',
    alignItems: 'center', 
    paddingVertical: 12,
    shadowColor: '#000000', 
    shadowOffset: { width: 0, height: 2 }, 
    shadowOpacity: 0.4, 
    shadowRadius: 4,
    borderRadius: 8,
    borderColor: '#2e091a',
    borderWidth: 1,
  },
  actionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  addButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#E8CFDA',
    borderRadius: 10,
    width: 44,
    height: 44,
    marginTop: 16,
  },
  header: { 
  width: '100%', 
  textAlign: 'center', 
  fontSize: 24, 
  fontWeight: 'normal', 
  marginBottom: 15, 
  color:'#561532',
},
  tasksSection: { 
  width: '100%', 
  maxWidth: 420, 
  marginTop: 24,
  backgroundColor: "#ede4e2",
  paddingHorizontal:20,
  borderRadius: 8,
},
  tasksHeading: { 
  fontSize: 22, 
  fontWeight: '700', 
  color: '#39124d', 
  marginBottom: 6 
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
  color: '#535353' 
},
  taskName: { 
  fontSize: 16, 
  fontWeight: '700', 
  color: '#1F092A',
  marginVertical: 2 
},
  taskDone: { 
    textDecorationLine: 'line-through', 
    color: '#535353', 
    fontWeight: '400' 
  },
  chip: {
    alignSelf: 'flex-start', 
    fontSize: 12, 
    color: '#FFFFFF', 
    backgroundColor: '#1f092ac9',
    paddingHorizontal: 10, 
    paddingVertical: 3, 
    borderRadius: 10,
    overflow: 'hidden',
  },
  divider:{
      height: 3,
      width:'50%',
      backgroundColor: Colors.light.divider,
      marginVertical: 10,
    },
    tasksHeader:{
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      
    },
    editButton: { padding: 6, alignSelf: 'center' },
});