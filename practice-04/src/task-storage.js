export const STORAGE_VERSION = 1;

const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);

// Все функции принимают объект storage явно, чтобы их можно было проверить
// без обращения к глобальному window.localStorage.

function isValidTask(task) {
  return (
    task !== null &&
    typeof task === "object" &&
    Number.isSafeInteger(task.id) &&
    task.id > 0 &&
    typeof task.title === "string" &&
    task.title === task.title.trim() &&
    task.title.length >= 1 &&
    task.title.length <= 100 &&
    typeof task.completed === "boolean" &&
    ALLOWED_PRIORITIES.has(task.priority)
  );
}

function copyTasks(tasks) {
  return tasks.map((task) => ({ ...task }));
}

export function isValidTaskList(value) {
  if (!Array.isArray(value)) {
    return false;
  }
  const ids = new Set();
  for (const task of value) {
    if (!isValidTask(task) || ids.has(task.id)) {
      return false;
    }
    ids.add(task.id);
  }
  return true;
}

export function loadTasks(storage, key, fallbackTasks) {
  const fallback = copyTasks(fallbackTasks);
  const fail = (error) => ({ ok: false, source: "fallback", tasks: fallback, error });

  let raw;
  try {
    raw = storage.getItem(key);
  } catch {
    return fail("Не удалось прочитать localStorage. Используется исходный набор.");
  }

  if (raw === null) {
    return { ok: true, source: "initial", tasks: fallback };
  }

  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return fail("Сохранённые данные повреждены (некорректный JSON). Используется исходный набор.");
  }

  if (data === null || typeof data !== "object" || data.version !== STORAGE_VERSION) {
    return fail("Неизвестная версия сохранённых данных. Используется исходный набор.");
  }
  if (!isValidTaskList(data.tasks)) {
    return fail("Сохранённые задачи не соответствуют схеме. Используется исходный набор.");
  }

  return { ok: true, source: "storage", tasks: copyTasks(data.tasks) };
}

export function saveTasks(storage, key, tasks) {
  if (!isValidTaskList(tasks)) {
    return { ok: false, error: "Список задач некорректен и не сохранён." };
  }
  try {
    storage.setItem(key, JSON.stringify({ version: STORAGE_VERSION, tasks }));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Не удалось сохранить данные в localStorage: после перезагрузки изменения могут быть потеряны.",
    };
  }
}

export function removeSavedTasks(storage, key) {
  try {
    storage.removeItem(key);
    return { ok: true };
  } catch {
    return { ok: false, error: "Не удалось удалить сохранённые данные из localStorage." };
  }
}