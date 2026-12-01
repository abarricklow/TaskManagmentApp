import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { Dispatch, ReactNode, SetStateAction } from 'react';

type TaskFilter = 'priority' | 'all';

const TaskFilterContext = createContext<{
  taskFilter: TaskFilter;
  setTaskFilter: Dispatch<SetStateAction<TaskFilter>>;
  collapsedCategoryIds: (number | null)[];
  toggleCategory: (id: number | null) => void;
  expandCategory: (id: number | null) => void;
} | null>(null);

export function TaskFilterProvider({ children }: { children: ReactNode }) {
  const [taskFilter, setTaskFilter] = useState<TaskFilter>('priority');
  const [collapsedCategoryIds, setCollapsedCategoryIds] = useState<(number | null)[]>([]);
  const toggleCategory = useCallback((id: number | null) => {
    setCollapsedCategoryIds((current) => current.includes(id)
      ? current.filter((categoryId) => categoryId !== id)
      : [...current, id]);
  }, []);
  const expandCategory = useCallback((id: number | null) => {
    setCollapsedCategoryIds((current) => current.includes(id)
      ? current.filter((categoryId) => categoryId !== id)
      : current);
  }, []);
  const value = useMemo(
    () => ({ taskFilter, setTaskFilter, collapsedCategoryIds, toggleCategory, expandCategory }),
    [taskFilter, collapsedCategoryIds, toggleCategory, expandCategory]
  );

  return <TaskFilterContext.Provider value={value}>{children}</TaskFilterContext.Provider>;
}

export function useTaskFilter() {
  const context = useContext(TaskFilterContext);
  if (!context) throw new Error('TaskFilterProvider is missing.');
  return context;
}
