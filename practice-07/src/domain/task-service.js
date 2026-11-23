// Чистые функции: без React, DOM, сети, случайных значений и изменения аргументов.
// Точные контракты и допустимые входы приведены в методичке.

const PRIORITIES = ['low', 'medium', 'high'];
const TITLE_MAX_LENGTH = 100;

// Строка из select ('2') или число → целое число; всё остальное ('', '2x', 1.5) → NaN.
function toCategoryId(raw) {
  if (typeof raw === 'number') return Number.isInteger(raw) ? raw : NaN;
  if (typeof raw === 'string' && /^\d+$/.test(raw)) return Number(raw);
  return NaN;
}

export function validateTaskDraft(draft, categories) {
  const errors = {};

  const title = typeof draft.title === 'string' ? draft.title.trim() : '';
  if (title.length === 0) {
    errors.title = 'Введите название задачи.';
  } else if (title.length > TITLE_MAX_LENGTH) {
    errors.title = `Название должно быть не длиннее ${TITLE_MAX_LENGTH} символов.`;
  }

  const priority = draft.priority;
  if (!PRIORITIES.includes(priority)) {
    errors.priority = 'Выберите приоритет: низкий, средний или высокий.';
  }

  const categoryId = toCategoryId(draft.categoryId);
  if (!categories.some(category => category.id === categoryId)) {
    errors.categoryId = 'Выберите существующую категорию.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    value: { title, priority, categoryId },
    errors,
  };
}

export function selectTasks(tasks, filters) {
  const query = filters.q.trim().toLowerCase();

  return tasks.filter(task => {
    if (query !== '' && !task.title.toLowerCase().includes(query)) return false;
    // Явное сравнение со строкой: Boolean('false') было бы true.
    if (filters.completed === 'true' && task.completed !== true) return false;
    if (filters.completed === 'false' && task.completed !== false) return false;
    if (filters.priority !== '' && task.priority !== filters.priority) return false;
    if (filters.categoryId !== '' && task.categoryId !== Number(filters.categoryId)) return false;
    return true;
  });
}

export function getTaskStats(tasks) {
  const completed = tasks.filter(task => task.completed).length;
  return { total: tasks.length, completed, active: tasks.length - completed };
}

export function addTask(tasks, value, id) {
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error(`Некорректный id задачи: ${id}`);
  }
  if (tasks.some(task => task.id === id)) {
    throw new Error(`Задача с id ${id} уже существует`);
  }
  const task = {
    id,
    title: value.title,
    priority: value.priority,
    categoryId: value.categoryId,
    completed: false,
  };
  return [...tasks, task];
}

export function updateTask(tasks, id, value) {
  return tasks.map(task =>
    task.id === id
      ? { ...task, title: value.title, priority: value.priority, categoryId: value.categoryId }
      : task
  );
}

export function toggleTask(tasks, id) {
  return tasks.map(task => (task.id === id ? { ...task, completed: !task.completed } : task));
}

export function removeTask(tasks, id) {
  return tasks.filter(task => task.id !== id);
}