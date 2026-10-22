const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);

// Чистая проверка данных формы. DOM и показ сообщений выполняются в main.js.
// draft: { id, title, priority }; editingId: null либо id редактируемой задачи.
export function validateTaskDraft(draft, tasks, editingId = null) {
  const errors = {};

  let id;
  if (editingId === null) {
    const rawId = draft.id;
    id = Number(rawId);
    if (typeof rawId !== "string" && typeof rawId !== "number") {
      errors.id = "Укажите id задачи.";
    } else if (String(rawId).trim() === "") {
      // Number("") даёт 0, поэтому пустое поле проверяется отдельно.
      errors.id = "Укажите id задачи.";
    } else if (!Number.isSafeInteger(id) || id <= 0) {
      errors.id = "id должен быть положительным целым числом.";
    } else if (tasks.some((task) => task.id === id)) {
      errors.id = "Задача с таким id уже существует.";
    }
  } else {
    // Поле id заблокировано при редактировании и не попадает в FormData.
    id = editingId;
    if (!Number.isSafeInteger(id) || id <= 0 || !tasks.some((task) => task.id === id)) {
      errors.id = "Редактируемая задача не найдена.";
    }
  }

  let title = "";
  if (typeof draft.title !== "string") {
    errors.title = "Название должно быть строкой.";
  } else {
    title = draft.title.trim();
    if (title.length === 0) {
      errors.title = "Введите название задачи.";
    } else if (title.length > 100) {
      errors.title = "Название должно быть не длиннее 100 символов.";
    }
  }

  const priority = draft.priority;
  if (!ALLOWED_PRIORITIES.has(priority)) {
    errors.priority = "Выберите приоритет: низкий, средний или высокий.";
  }

  if (Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }
  return { ok: true, value: { id, title, priority } };
}