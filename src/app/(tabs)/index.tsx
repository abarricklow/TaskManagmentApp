
import { useCallback, useRef, useState } from 'react';
import type { ComponentRef } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Colors, FontSizes, IconSizes, Spacing } from '../../styles/theme';
import { currentPlantProgress } from '../../db/plant-growth';
import { getRecentCompletedTasks, type CompletedTask } from '../../db/task-completion';
import { useTaskFilter } from '../../components/TaskFilterContext';
import { CompletedTaskCard, type DragScrollMetrics } from '../../components/CompletedTaskCard';
import {
  SubtaskList,
  useSubtasks,
  setTaskCompletedWithGrowth,
} from '../../components/SubtaskList';

// Plant images
import plantpot from '../../../assets/art/plantpot.png';
import babyplant from '../../../assets/art/babyplant.png';
import growingplant from '../../../assets/art/growingplant.png';
import plant1 from '../../../assets/art/plant1.png';
import plant2 from '../../../assets/art/plant2.png';
import plant3 from '../../../assets/art/plant3.png';
import plant4 from '../../../assets/art/plant4.png';
import plant5 from '../../../assets/art/plant5.png';
import plant6 from '../../../assets/art/plant6.png';
import plant7 from '../../../assets/art/plant7.png';
import plant8 from '../../../assets/art/plant8.png';
import plant9 from '../../../assets/art/plant9.png';
import plant10 from '../../../assets/art/plant10.png';
import plant11 from '../../../assets/art/plant11.png';
import plant12 from '../../../assets/art/plant12.png';
import plant13 from '../../../assets/art/plant13.png';
import plant14 from '../../../assets/art/plant14.png';
import plant15 from '../../../assets/art/plant15.png';
import plant16 from '../../../assets/art/plant16.png';
import plant17 from '../../../assets/art/plant17.png';

const plantImages = [
  plant1, plant2, plant3, plant4, plant5,
  plant6, plant7, plant8, plant9, plant10,
  plant11, plant12, plant13, plant14, plant15,
  plant16, plant17,
];

type Task = {
  id: number;
  name: string;
  categoryId: number | null;
  categoryName: string | null;
  dueDate: string | null;
  priority: number;
};

export default function Index() {
  const db = useSQLiteContext();

  const [tasks, setTasks] = useState<Task[]>([]);
  const [completedTasks, setCompletedTasks] = useState<CompletedTask[]>([]);
  const [isCompletedExpanded, setIsCompletedExpanded] = useState(false);
  const [isLoadingCompleted, setIsLoadingCompleted] = useState(true);
  const [completedError, setCompletedError] = useState<string | null>(null);
  const completedRequestRef = useRef(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [completingTaskIds, setCompletingTaskIds] = useState<number[]>([]);
  const [restoringTaskIds, setRestoringTaskIds] = useState<number[]>([]);
  const restoringTaskRef = useRef(new Set<number>());
  const [draggingTaskId, setDraggingTaskId] = useState<number | null>(null);
  const [isTouchingCompletedTask, setIsTouchingCompletedTask] = useState(false);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const openTasksRef = useRef<ComponentRef<typeof View>>(null);
  const scrollMetrics = useRef<DragScrollMetrics>({
    offset: 0, viewportTop: 0, viewportHeight: 0, contentHeight: 0,
  });
  const [updatingPriorityIds, setUpdatingPriorityIds] = useState<number[]>([]);
  const updatingPriorityRef = useRef(new Set<number>());
  const { taskFilter, setTaskFilter, collapsedCategoryIds, toggleCategory, expandCategory } = useTaskFilter();
  const [totalGrowthPoints, setTotalGrowthPoints] = useState(0);

  const {
    subtasksByTask,
    loadSubtasks,
    toggleSubtask,
    subtaskError,
  } = useSubtasks();

  // Load saved plant growth from SQLite
  const loadPlantProgress = useCallback(async () => {
    try {
      const progress = await db.getFirstAsync<{
        total_points: number;
      }>(
        'SELECT total_points FROM PlantProgress WHERE id = 1'
      );

      setTotalGrowthPoints(progress?.total_points ?? 0);
    } catch (progressError) {
      console.error('Unable to load plant progress:', progressError);
    }
  }, [db]);

  const loadCompletedTasks = useCallback(async () => {
    const request = ++completedRequestRef.current;
    setIsLoadingCompleted(true);
    setCompletedError(null);
    try {
      const saved = await getRecentCompletedTasks(db);
      if (request === completedRequestRef.current) setCompletedTasks(saved);
    } catch (loadError) {
      console.error('Unable to load completed tasks:', loadError);
      if (request === completedRequestRef.current) {
        setCompletedError('Completed tasks could not be loaded. Pull down to try again.');
      }
    } finally {
      if (request === completedRequestRef.current) setIsLoadingCompleted(false);
    }
  }, [db]);

  // Load open tasks for both views.
  const loadTasks = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const savedTasks = await db.getAllAsync<Task>(
        `SELECT Tasks.id, Tasks.name,
          Tasks.category_id AS categoryId,
          Category.name AS categoryName,
          Tasks.due_date AS dueDate,
          Tasks.priority
        FROM Tasks
        LEFT JOIN Category ON Category.id = Tasks.category_id
        WHERE Tasks.completed = 0
        ORDER BY Category.id IS NULL, Category.id,
          Tasks.due_date IS NULL, Tasks.due_date, Tasks.id DESC`
      );

      await loadSubtasks(savedTasks.map((task) => task.id));
      setTasks(savedTasks);

      await loadPlantProgress();
    } catch (loadError) {
      console.error('Unable to load tasks:', loadError);
      setError('Your tasks could not be loaded. Pull down to try again.');
    } finally {
      setIsLoading(false);
    }
  }, [db, loadSubtasks, loadPlantProgress]);

  // Complete a parent task and award plant growth
  async function completeTask(taskId: number) {
    setCompletingTaskIds((current) => [...current, taskId]);
    setError(null);

    try {
      await setTaskCompletedWithGrowth(db, taskId, true);

      await loadPlantProgress();

      setTasks((current) =>
        current.filter((task) => task.id !== taskId)
      );
      void loadCompletedTasks();
    } catch (completionError) {
      console.error('Unable to complete task:', completionError);
      setError('The task could not be marked complete. Please try again.');
    } finally {
      setCompletingTaskIds((current) =>
        current.filter((id) => id !== taskId)
      );
    }
  }

  async function restoreTask(task: CompletedTask) {
    if (restoringTaskRef.current.has(task.id)) return;
    restoringTaskRef.current.add(task.id);
    setRestoringTaskIds((current) => [...current, task.id]);
    setCompletedError(null);
    try {
      await setTaskCompletedWithGrowth(db, task.id, false);
      expandCategory(task.categoryId);
      if (!task.priority) setTaskFilter('all');
      await Promise.all([loadTasks(), loadCompletedTasks()]);
    } catch (restoreError) {
      console.error('Unable to restore task:', restoreError);
      setCompletedError('The task could not be restored. Please try again.');
    } finally {
      restoringTaskRef.current.delete(task.id);
      setRestoringTaskIds((current) => current.filter((id) => id !== task.id));
    }
  }

  function dropCompletedTask(task: CompletedTask, x: number, y: number) {
    const target = openTasksRef.current;
    if (!target) {
      setDraggingTaskId(null);
      return;
    }
    target.measureInWindow((left, top, width, height) => {
      setDraggingTaskId(null);
      const { viewportTop, viewportHeight } = scrollMetrics.current;
      if (
        x >= left && x <= left + width &&
        y >= top && y <= top + height &&
        y >= viewportTop && y <= viewportTop + viewportHeight
      ) {
        void restoreTask(task);
      }
    });
  }

  function setTaskGestureActive(active: boolean) {
    if (Platform.OS !== 'web') {
      scrollRef.current?.setNativeProps({ scrollEnabled: !active });
    }
    setIsTouchingCompletedTask(active);
  }

  async function togglePriority(task: Task) {
    if (updatingPriorityRef.current.has(task.id)) return;
    updatingPriorityRef.current.add(task.id);
    setUpdatingPriorityIds((current) => [...current, task.id]);
    setError(null);

    try {
      const priority = task.priority ? 0 : 1;
      await db.runAsync(
        'UPDATE Tasks SET priority = ? WHERE id = ?',
        priority,
        task.id
      );

      setTasks((current) =>
        current.map((item) => item.id === task.id ? { ...item, priority } : item)
      );
    } catch (priorityError) {
      console.error('Unable to update task priority:', priorityError);
      setError('The priority could not be changed. Please try again.');
    } finally {
      updatingPriorityRef.current.delete(task.id);
      setUpdatingPriorityIds((current) => current.filter((id) => id !== task.id));
    }
  }

  // Refresh when returning to Home
  useFocusEffect(
    useCallback(() => {
      void loadTasks();
      void loadCompletedTasks();
    }, [loadTasks, loadCompletedTasks])
  );

  // Plant growth calculations
  const { number: currentPlantNumber, points: currentPlantPoints } =
    currentPlantProgress(totalGrowthPoints);

  const plantImage =
    currentPlantPoints < 4
      ? plantpot
      : currentPlantPoints < 8
        ? babyplant
        : growingplant;

  const growthPercentage = (currentPlantPoints / 12) * 100;
  const visibleTasks = taskFilter === 'priority'
    ? tasks.filter((task) => task.priority === 1)
    : tasks;
  const isPriorityView = taskFilter === 'priority';

  return (
    <ScrollView
      ref={scrollRef}
      scrollEnabled={!isTouchingCompletedTask}
      canCancelContentTouches={!isTouchingCompletedTask}
      disableScrollViewPanResponder={isTouchingCompletedTask}
      contentContainerStyle={styles.content}
      onContentSizeChange={(_width, height) => { scrollMetrics.current.contentHeight = height; }}
      onScroll={(event) => {
        scrollMetrics.current.offset = event.nativeEvent.contentOffset.y;
        scrollMetrics.current.viewportHeight = event.nativeEvent.layoutMeasurement.height;
      }}
      scrollEventThrottle={16}
      refreshControl={
        <RefreshControl
          refreshing={isLoading}
          onRefresh={() => {
            void loadTasks();
            void loadCompletedTasks();
          }}
        />
      }
    >
      {/* Plant display */}
      <View style={styles.petArea}>
        <Text style={styles.petAreaTitle}>
          Your plant
        </Text>

        <View style={styles.plantDisplay}>
          <Image
            source={plantImage}
            style={styles.plantImage}
            resizeMode="contain"
            accessibilityLabel="Your growing plant"
          />
        </View>

        {/* Growth progress bar */}
        <View style={styles.progressContainer}>
          <View style={styles.progressBackground}>
            <View
              style={[
                styles.progressFill,
                { width: `${growthPercentage}%` },
              ]}
            />
          </View>

          <Text style={styles.progressText}>
            {currentPlantPoints.toFixed(1)} / 12 growth points
          </Text>
        </View>

        <Text style={styles.petAreaDescription}>
          Plant {currentPlantNumber} · Keep completing tasks to grow!
        </Text>
      </View>

      <View accessibilityRole="radiogroup" accessibilityLabel="Task view" style={styles.filterGroup}>
        {([
          { value: 'priority', label: 'Priority tasks' },
          { value: 'all', label: 'All tasks' },
        ] as const).map((filter) => (
          <Pressable
            key={filter.value}
            accessibilityLabel={`Show ${filter.label.toLowerCase()}`}
            accessibilityRole="radio"
            accessibilityState={{ checked: taskFilter === filter.value }}
            onPress={() => setTaskFilter(filter.value)}
            style={({ pressed }) => [
              styles.filterButton,
              taskFilter === filter.value && styles.filterButtonSelected,
              pressed && styles.taskPressed,
            ]}
          >
            <Text style={[styles.filterText, taskFilter === filter.value && styles.filterTextSelected]}>
              {filter.label}
            </Text>
          </Pressable>
        ))}
      </View>

      <View ref={openTasksRef} collapsable={false} style={[styles.openTasks, draggingTaskId !== null && styles.dropTarget]}>
        <Text accessibilityRole="header" style={styles.heading}>
          {isPriorityView ? 'Priority tasks' : 'All tasks'}
        </Text>

        <Text style={styles.description}>
          {visibleTasks.length} {isPriorityView ? 'priority ' : ''}
          {visibleTasks.length === 1 ? 'task' : 'tasks'}
        </Text>

        {subtaskError && (
          <Text accessibilityRole="alert" style={styles.error}>
            {subtaskError}
          </Text>
        )}

        {isLoading && tasks.length === 0 ? (
          <ActivityIndicator color={Colors.primary} />
        ) : error ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        ) : visibleTasks.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>
              {isPriorityView ? 'No priority tasks' : 'No open tasks'}
            </Text>

            <Text style={styles.description}>
              {isPriorityView
                ? 'Open a category and tap the ☆ next to a task to show it here.'
                : 'Add a task to see it here.'}
            </Text>
          </View>
        ) : (
          <View style={styles.groupList}>
            {groupByCategory(visibleTasks).map((group) => (
              <View
                key={group.categoryId ?? 'none'}
                style={styles.group}
              >
                <Pressable
                  accessibilityLabel={group.name}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: !collapsedCategoryIds.includes(group.categoryId) }}
                  aria-expanded={!collapsedCategoryIds.includes(group.categoryId)}
                  onPress={() => toggleCategory(group.categoryId)}
                  style={({ pressed }) => [styles.groupHeader, pressed && styles.taskPressed]}
                >
                  <Text accessibilityRole="header" style={styles.groupTitle}>{group.name}</Text>
                  <MaterialCommunityIcons
                    name={collapsedCategoryIds.includes(group.categoryId) ? 'chevron-down' : 'chevron-up'}
                    size={IconSizes.medium}
                    color={Colors.primary}
                  />
                </Pressable>

                {!collapsedCategoryIds.includes(group.categoryId) && (
                  <View style={styles.taskList}>
                    {group.tasks.map((task) => (
                      <View key={task.id} style={styles.taskCard}>
                        <View style={styles.taskRow}>
                          <Pressable
                            accessibilityLabel={`Mark ${task.name} as complete`}
                            accessibilityRole="checkbox"
                            accessibilityState={{
                              checked: false,
                              disabled: completingTaskIds.includes(task.id),
                            }}
                            disabled={completingTaskIds.includes(task.id)}
                            onPress={() => void completeTask(task.id)}
                            style={({ pressed }) => [
                              styles.checkbox,
                              pressed && styles.checkboxPressed,
                              completingTaskIds.includes(task.id) &&
                                styles.checkboxDisabled,
                            ]}
                          />

                          <Pressable
                            accessibilityHint="Opens the task so you can edit it"
                            accessibilityLabel={`Edit ${task.name}`}
                            accessibilityRole="button"
                            onPress={() =>
                              router.push({
                                pathname: '/new-task',
                                params: {
                                  taskId: String(task.id),
                                  backTitle: 'Home',
                                },
                              })
                            }
                            style={({ pressed }) => [
                              styles.taskDetails,
                              pressed && styles.taskPressed,
                            ]}
                          >
                            <Text style={styles.taskName}>
                              {task.name}
                            </Text>

                            {task.dueDate && (
                              <Text style={styles.taskMetadata}>
                                Due {formatDate(task.dueDate)}
                              </Text>
                            )}
                          </Pressable>

                          <Pressable
                            accessibilityLabel={task.priority
                              ? `Remove ${task.name} from priority tasks`
                              : `Mark ${task.name} as a priority task`}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: updatingPriorityIds.includes(task.id) }}
                            disabled={updatingPriorityIds.includes(task.id)}
                            hitSlop={Spacing.sm}
                            onPress={() => void togglePriority(task)}
                            style={({ pressed }) =>
                              (pressed || updatingPriorityIds.includes(task.id)) && styles.checkboxDisabled
                            }
                          >
                            <MaterialCommunityIcons
                              name={task.priority ? 'star' : 'star-outline'}
                              size={IconSizes.medium}
                              color={Colors.primary}
                            />
                          </Pressable>
                        </View>

                        <SubtaskList
                          onToggle={async (subtask) => {
                            await toggleSubtask(subtask);
                            await loadPlantProgress();
                          }}
                          subtasks={subtasksByTask[task.id] ?? []}
                        />
                      </View>
                    ))}
                  </View>
                )}
              </View>
            ))}
          </View>
        )}
      </View>

      <View style={[styles.completedSection, draggingTaskId !== null && styles.draggingSection]}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: isCompletedExpanded }}
          onPress={() => setIsCompletedExpanded((expanded) => !expanded)}
          style={({ pressed }) => [styles.completedHeader, pressed && styles.taskPressed]}
        >
          <Text style={styles.completedHeading}>Completed tasks</Text>
          <MaterialCommunityIcons
            name={isCompletedExpanded ? 'chevron-up' : 'chevron-down'}
            size={IconSizes.medium}
            color={Colors.onPrimary}
          />
        </Pressable>
        {isCompletedExpanded && (
          isLoadingCompleted ? (
            <ActivityIndicator color={Colors.primary} />
          ) : (
            <>
              {completedError && <Text accessibilityRole="alert" style={styles.error}>{completedError}</Text>}
              {completedTasks.length === 0 ? (
                !completedError && <Text style={styles.description}>No completed tasks yet.</Text>
              ) : (
                <>
                  <Text style={styles.description}>
                    Drag a task to the open list, or use the restore button. Hold near the screen edge to scroll while dragging.
                  </Text>
                  <View style={styles.taskList}>
                    {completedTasks.map((task) => (
                      <CompletedTaskCard
                        key={task.id}
                        task={task}
                        disabled={restoringTaskIds.includes(task.id)}
                        scrollRef={scrollRef}
                        scrollMetrics={scrollMetrics}
                        onGestureStart={() => setTaskGestureActive(true)}
                        onGestureEnd={() => setTaskGestureActive(false)}
                        onDragStart={() => setDraggingTaskId(task.id)}
                        onDragEnd={(x, y) => dropCompletedTask(task, x, y)}
                        onDragCancel={() => setDraggingTaskId(null)}
                        onRestore={() => void restoreTask(task)}
                      />
                    ))}
                  </View>
                </>
              )}
            </>
          )
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    backgroundColor: Colors.background,
    gap: Spacing.md,
    padding: Spacing.md,
  },

  // Plant area
  petArea: {
    alignItems: 'center',
    backgroundColor: '#E8F3E5',
    borderColor: Colors.border,
    borderRadius: 16,
    borderWidth: 1,
    height: 250,
    justifyContent: 'center',
    gap: Spacing.xs,
    padding: Spacing.md,
  },

  petAreaTitle: {
    color: Colors.primary,
    fontSize: FontSizes.subtitle,
    fontWeight: 'bold',
  },

  plantDisplay: {
    alignItems: 'center',
    height: 125,
    justifyContent: 'flex-end',
    position: 'relative',
    width: '100%',
  },

  shelfImage: {
    position: 'absolute',
    bottom: 0,
    width: 230,
    height: 65,
    zIndex: 1,
  },

  plantImage: {
    width: 125,
    height: 105,
    zIndex: 2,
  },

  // Progress bar
  progressContainer: {
    gap: Spacing.xs,
    width: '85%',
  },

  progressBackground: {
    backgroundColor: '#C9DCC4',
    borderRadius: 10,
    height: 12,
    overflow: 'hidden',
    width: '100%',
  },

  progressFill: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    height: '100%',
  },

  progressText: {
    color: Colors.textSecondary,
    fontSize: FontSizes.small,
    textAlign: 'center',
  },

  petAreaDescription: {
    color: Colors.textSecondary,
    fontSize: FontSizes.body,
  },

  // Task headings
  openTasks: {
    borderColor: 'transparent',
    borderRadius: 12,
    borderWidth: 2,
    gap: Spacing.md,
    padding: Spacing.xs,
  },
  dropTarget: {
    backgroundColor: Colors.surfaceTint,
    borderColor: Colors.primary,
  },
  completedSection: {
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  draggingSection: {
    zIndex: 10,
  },
  completedHeader: {
    alignItems: 'center',
    backgroundColor: Colors.primary,
    borderRadius: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: Spacing.md,
  },
  completedHeading: {
    color: Colors.onPrimary,
    fontSize: FontSizes.subtitle,
    fontWeight: 'bold',
  },
  filterGroup: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    padding: Spacing.xs,
  },
  filterButton: {
    alignItems: 'center',
    borderRadius: 5,
    flex: 1,
    padding: Spacing.sm,
  },
  filterButtonSelected: {
    backgroundColor: Colors.primary,
  },
  filterText: {
    color: Colors.text,
    fontSize: FontSizes.body,
    fontWeight: '600',
  },
  filterTextSelected: {
    color: Colors.onPrimary,
  },
  heading: {
    color: Colors.text,
    fontSize: FontSizes.heading,
    fontWeight: 'bold',
  },

  description: {
    color: Colors.textSecondary,
    fontSize: FontSizes.body,
  },

  groupList: {
    gap: Spacing.lg,
  },

  group: {
    gap: Spacing.sm,
  },

  groupHeader: {
    alignItems: 'center',
    backgroundColor: Colors.surfaceTint,
    borderColor: Colors.border,
    borderRadius: 8,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    minHeight: 44,
    paddingHorizontal: Spacing.md,
  },

  groupTitle: {
    color: Colors.primary,
    fontSize: FontSizes.subtitle,
    fontWeight: 'bold',
  },

  taskList: {
    gap: Spacing.sm,
  },

  taskCard: {
    backgroundColor: '#FFFFFF',
    borderColor: Colors.border,
    borderRadius: 12,
    borderWidth: 1,
    gap: Spacing.sm,
    padding: Spacing.md,
  },

  taskRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: Spacing.sm,
  },

  checkbox: {
    alignItems: 'center',
    borderColor: Colors.primary,
    borderRadius: 5,
    borderWidth: 2,
    height: 24,
    justifyContent: 'center',
    width: 24,
  },

  taskPressed: {
    opacity: 0.6,
  },

  checkboxPressed: {
    backgroundColor: '#E8F3E5',
  },

  checkboxDisabled: {
    opacity: 0.5,
  },

  taskName: {
    color: Colors.text,
    fontSize: FontSizes.body,
  },

  taskDetails: {
    flex: 1,
    gap: Spacing.xs,
  },

  taskMetadata: {
    color: Colors.textSecondary,
    fontSize: FontSizes.small,
  },

  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderColor: Colors.border,
    borderRadius: 12,
    borderWidth: 1,
    gap: Spacing.sm,
    padding: Spacing.md,
  },

  emptyTitle: {
    color: Colors.text,
    fontSize: FontSizes.subtitle,
    fontWeight: '600',
  },

  error: {
    color: Colors.error,
    fontSize: FontSizes.body,
  },
});

type TaskGroup = {
  categoryId: number | null;
  name: string;
  tasks: Task[];
};

// Group tasks by category
function groupByCategory(tasks: Task[]) {
  const groups: TaskGroup[] = [];

  for (const task of tasks) {
    const last = groups[groups.length - 1];

    if (last && last.categoryId === task.categoryId) {
      last.tasks.push(task);
    } else {
      groups.push({
        categoryId: task.categoryId,
        name: task.categoryName ?? 'No category',
        tasks: [task],
      });
    }
  }

  return groups;
}

// Format task due dates
function formatDate(value: string) {
  const [year, month, day] = value.split('-').map(Number);

  return new Date(year, month - 1, day).toLocaleDateString();
}
