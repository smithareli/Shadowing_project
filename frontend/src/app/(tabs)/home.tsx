import { useEffect, useState } from 'react';
import { ThemedView } from '@/components/themed-view';
import { ThemedText } from '@/components/themed-text';
import { ActivityIndicator, Button, Pressable, StyleSheet, Text, View, ScrollView } from 'react-native';
import DailyPhase from '@/components/Daily-phase';
import TaskUI from '@/components/task_ui';
import AddTaskModal from '@/components/add_tasks';
import { useColorScheme } from 'react-native';
import { Colors } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { MaterialCommunityIcons} from '@expo/vector-icons';
import {useAuth} from '@/lib/auth-context';
import { Color } from 'expo-router';


type Task = {
  taskId: string;
  title: string;
  description: string;
  startTime: string;
  endTime: string;
  done: boolean
};

type CalendarEvent = {
  id: string;
  summary?: string;
  description?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
}

export default function HomeScreen() {
  (console.log('HOME rendered'));
  const scheme = useColorScheme() ?? 'light';
  const theme = Colors[scheme];
  const [loading, setLoading] = useState(true);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [phase, setPhase] = useState<string | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [addTaskModalVisible, setAddTaskModalVisible] = useState(false);
  const { userId } = useAuth();
  (console.log(userId));

  // home screen
  const handleDoneChange = (taskId: string, done: boolean) =>
    setTasks((ts) => ts.map((t) => (t.taskId === taskId ? { ...t, done } : t)));

  const loadGoogleCalendarEvents = async () => {
    setCalendarLoading(true);
    try {
      const response = await fetch('https://shadowing-project.onrender.com/google-calendar-events', {headers:{ 'X-User-Id': userId!},});
      if (!response.ok) {
        throw new Error(`Backend request failed with HTTP ${response.status}`);
      }

      const json: { tasks?: any[] } = await response.json();
      if (!Array.isArray(json.tasks)) {
        throw new Error('Backend response must contain a tasks array.');
      }
      setTasks(
        json.tasks.map((task: any) => ({
          taskId: String(task.id),
          title: task.name,
          description: task.description ?? '',
          startTime: task.start_time ?? '',
          endTime: task.end_time ?? '',
          done: !!task.done,
        }))
      );
    } catch (error: unknown) {
      console.error('Error fetching Google Calendar events:', error);
    } finally {
      setCalendarLoading(false);
    }
  };

  useEffect(() => {
    const backendUrl = 'https://shadowing-project.onrender.com';
    if(!userId){
      return;
    }

    fetch(backendUrl, {headers:{ 'X-User-Id': userId!},})
      .then((response: Response) => {
        if (!response.ok) {
          throw new Error(`Backend request failed with HTTP ${response.status}`);
        }
        return response.json();
      })
      .then((json: { phase?: unknown , tasks?: Task[] }) => {
        if (typeof json.phase !== 'string' || json.phase.trim().length === 0) {
          throw new Error('Backend response must contain a non-empty phase string.');
        }
        setPhase(json.phase);
        if (Array.isArray(json.tasks)) {
          setTasks(
            json.tasks.map((task: any) => ({
              taskId: String(task.id),
              title: task.name,
              description: task.description ?? '',
              startTime: task.start_time ?? '',
              endTime: task.end_time ?? '',
              done: !!task.done,
            }))
          );
        }
        setLoading(false);
      })
      .catch((error: unknown) => {
        console.error('Error fetching data:', error);
        setLoading(false);
      });
  }, [userId]);

  if (loading) {
    return (
      <View style={styles.screen}>
        <ActivityIndicator size="large" color='#edc1bf' />
      </View>
    );
  }
  return (
    <ThemedView style={[styles.container, { backgroundColor: theme.background }]}>
          <ThemedView style={styles.title_container}>
            <ThemedText type="title" style={[styles.title, { color: theme.headerText }]}>
              {"Hello\nAreli Smith!"}
            
            </ThemedText>
            <ThemedView style={styles.divider} />
            <Text style={styles.code}>
              Here's today's schedule.
            </Text>
          </ThemedView>
          <ScrollView 
              style={styles.scroll}
              contentContainerStyle={styles.content}
              showsVerticalScrollIndicator={false}>
          {phase && <DailyPhase phase={phase} />}
          <ThemedView style={styles.tasks_container}>
            <ThemedView  style={styles.task_header}>
              <ThemedText type="title" style={styles.taskTitle}>
                Tasks
              </ThemedText>

                <Pressable
                  disabled={calendarLoading}
                  onPress={loadGoogleCalendarEvents}
                  style={({ pressed }) => [
                    styles.button_container,
                    {
                      backgroundColor: pressed
                        ? theme.GooglecalendarButtonSelected
                        : theme.GooglecalendarButtonDefault,
                      opacity: calendarLoading ? 0.6 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.calendarButtonText,
                      { color: theme.GooglecalendarButtonTextDefault },
                    ]}
                  >
                    {calendarLoading ? 'Loading...' : 'Google Calendar'}
                  </Text>
                </Pressable>
              <Pressable style={styles.addbuttoncontainer} onPress={() => setAddTaskModalVisible(true)}>
                <MaterialCommunityIcons
                  name="plus-thick"
                  size={24}
                  color='#ffffff'
                />
              </Pressable>
            </ThemedView>
            
          <ThemedView style={styles.taskListContainer}>
          <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.content}
              showsVerticalScrollIndicator={false}
            >
          {tasks.map((task) => (
            <TaskUI
              key={task.taskId}
              taskId={task.taskId}
              title={task.title}
              description={task.description}
              startTime={task.startTime}
              endTime={task.endTime}
              done={task.done}
              backendUrl="https://shadowing-project.onrender.com"
              onDoneChange={handleDoneChange}
            />
          ))}
          </ScrollView>
          </ThemedView>
          </ThemedView>
          </ScrollView>
          <AddTaskModal
            visible={addTaskModalVisible}
            onClose={() => setAddTaskModalVisible(false)}
            onSubmit={(data) =>
              setTasks(
                data.tasks.map((task: any) => ({
                  taskId: String(task.id),
                  title: task.name,
                  description: task.description ?? '',
                  startTime: task.start_time ?? '',
                  endTime: task.end_time ?? '',
                  done: !!task.done,
                }))
              )
            }
            backendUrl="https://shadowing-project.onrender.com"
          />
    </ThemedView>
  );
}
const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'flex-start',
        flexDirection: 'column',
        alignItems: 'center',
        padding: 20,
        
    },
    screen: {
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
      paddingTop: 60,
      paddingBottom: 20,
      
    },
    title: {
        //textAlign: 'center',
        fontSize: 24,
        padding:0,
        lineHeight: 25,
    },
    code: {
        color: Colors.light.headerText,
        fontSize: 16,
    },
    tasks_container: {
        padding: 10,
        width: '100%',
        backgroundColor: '#edd4d1',
        borderRadius: 10,
        marginTop: 20,
        gap: 0,
    },
    task_header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 0,
        paddingBottom:0,
        backgroundColor: '#edd4d1',
        gap: 10,
    },
    button_container: {
        borderRadius: 10,
        width: 130,
        height: 42,
        padding: 5,
        justifyContent: 'center',
        alignItems: 'center',
    },
    divider:{
      height: 3,
      width:'50%',
      backgroundColor: Colors.light.divider,
      marginVertical: 10,
    },
    taskTitle: {
      fontSize: 20,
      color: Colors.light.taskListText,
      paddingRight:80,

    },
    calendarButtonText: {
      textAlign: 'center',
      fontSize: 14,
    }, 
    addbuttoncontainer: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: Colors.light.GooglecalendarButtonSelected,
      borderRadius: 10,
      width: 44,
      height: 44,

    },
    taskListContainer:{
      width: '100%',       
      height: 400,       
      padding: 12,         
      borderRadius: 8,
      backgroundColor: '#edc1bf',
      alignContent:"flex-start",
      justifyContent:"flex-start"
      

    },
    scroll:{
      flex:1,
    },
    content:{
      paddingHorizontal:0,
      paddingVertical:0,
      alignItems:'stretch',
      paddingBottom:0,
      
    },
});