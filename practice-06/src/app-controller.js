import { ApiError } from "./api-client.js";
import { validateTaskDraft } from "./form-validation.js";

export function messageForError(error) {
  if (!(error instanceof ApiError)) return "Не удалось выполнить операцию.";
  if (error.kind === "timeout") return "Сервер не ответил вовремя. Попробуйте ещё раз.";
  if (error.kind === "network") return "Нет соединения с учебным API. Проверьте, запущен ли npm start.";
  if (error.kind === "invalid-response") return "Сервер вернул ответ неожиданного формата.";
  if (error.kind === "http" && error.status === 404) return "Запись уже отсутствует на сервере. Обновите список.";
  if (error.kind === "http") return error.message || `Сервер вернул ошибку ${error.status}.`;
  return "Не удалось выполнить операцию.";
}

const API_METHODS = [
  "loadInitialData", "getTasks", "createTask", "updateTask",
  "setTaskCompleted", "deleteTask", "resetDemoData",
];
const VIEW_METHODS = [
  "setListState", "setTasks", "setCategories", "setTotal",
  "setFormTask", "showFormErrors", "setMutationPending", "notify",
];

function requireMethods(target, names, label) {
  for (const name of names) {
    if (!target || typeof target[name] !== "function") {
      throw new TypeError(`${label} должен содержать метод ${name}.`);
    }
  }
}

function isAborted(error) {
  return (error instanceof ApiError && error.kind === "aborted")
    || error?.name === "AbortError";
}

// view — адаптер из dom-app.js. Контроллер не должен обращаться к document.
// Обязательные методы результата:
// start, applyFilters, refresh, submit, beginEdit, cancelEdit,
// toggleTask, deleteTask, resetData и destroy.
export function createAppController({ api, view, validateDraft = validateTaskDraft } = {}) {
  requireMethods(api, API_METHODS, "api");
  requireMethods(view, VIEW_METHODS, "view");
  if (typeof validateDraft !== "function") {
    throw new TypeError("validateDraft должен быть функцией.");
  }

  let tasks = [];
  let categories = [];
  let categoriesLoaded = false;
  let filters = {};
  let editingId = null;
  let activeLoad = null;
  let loadSequence = 0;
  let mutationPending = false;

  // Загружает список с текущими фильтрами. Первая загрузка (или повтор,
  // пока категорий нет) идёт через loadInitialData, остальные — через getTasks.
  async function loadCurrentTasks() {
    activeLoad?.abort();
    const controller = new AbortController();
    activeLoad = controller;
    const sequence = ++loadSequence;
    const initial = !categoriesLoaded;

    view.setListState("loading");
    try {
      const result = initial
        ? await api.loadInitialData(filters, { signal: controller.signal })
        : await api.getTasks(filters, { signal: controller.signal });

      // Устаревший ответ: уже запущена более новая загрузка.
      if (sequence !== loadSequence) return;

      if (initial) {
        categories = result.categories;
        categoriesLoaded = true;
        view.setCategories(categories);
      }
      tasks = result.tasks;
      view.setTasks(tasks, categories);
      view.setTotal(result.meta?.total ?? tasks.length);
      view.setListState(tasks.length > 0 ? "ready" : "empty");
    } catch (error) {
      // Отмена — это управление потоком, а не ошибка для пользователя.
      if (sequence !== loadSequence || isAborted(error)) return;
      view.setListState("error", messageForError(error));
    } finally {
      if (activeLoad === controller) activeLoad = null;
    }
  }

  function resetForm() {
    editingId = null;
    view.showFormErrors({});
    view.setFormTask(null);
  }

  // Общая схема мутации: блокировка → запрос → сообщение → повторный GET → разблокировка.
  async function runMutation(action, successMessage, { onSuccess, onError } = {}) {
    if (mutationPending) return;
    mutationPending = true;
    view.setMutationPending(true);
    try {
      await action();
      onSuccess?.();
      view.notify(successMessage, "success");
      await loadCurrentTasks();
    } catch (error) {
      onError?.(error);
      view.notify(messageForError(error), "error");
    } finally {
      mutationPending = false;
      view.setMutationPending(false);
    }
  }

  function findTask(id) {
    return tasks.find((task) => task.id === id);
  }

  async function start(initialFilters = {}) {
    filters = { ...initialFilters };
    await loadCurrentTasks();
  }

  async function applyFilters(nextFilters = {}) {
    filters = { ...nextFilters };
    await loadCurrentTasks();
  }

  async function refresh() {
    await loadCurrentTasks();
  }

  async function submit(draft) {
    const result = validateDraft(draft, categories);
    if (!result.valid) {
      view.showFormErrors(result.errors);
      return;
    }
    view.showFormErrors({});

    const id = editingId;
    await runMutation(
      () => (id === null ? api.createTask(result.value) : api.updateTask(id, result.value)),
      id === null ? "Задача создана." : "Задача изменена.",
      {
        onSuccess: resetForm,
        // Серверная валидация может отклонить данные, которые прошли клиентскую.
        onError: (error) => {
          if (error instanceof ApiError && error.code === "VALIDATION_ERROR"
            && error.details && typeof error.details === "object") {
            view.showFormErrors(error.details);
          }
        },
      },
    );
  }

  function beginEdit(id) {
    const task = findTask(id);
    if (!task) {
      view.notify("Задача не найдена в текущем списке. Обновите список.", "error");
      return;
    }
    editingId = id;
    view.showFormErrors({});
    view.setFormTask(task);
  }

  function cancelEdit() {
    resetForm();
  }

  async function toggleTask(id) {
    const task = findTask(id);
    if (!task) {
      view.notify("Задача не найдена в текущем списке. Обновите список.", "error");
      return;
    }
    await runMutation(
      () => api.setTaskCompleted(id, !task.completed),
      task.completed ? "Задача возвращена в работу." : "Задача выполнена.",
    );
  }

  async function deleteTask(id) {
    await runMutation(
      () => api.deleteTask(id),
      "Задача удалена.",
      { onSuccess: () => { if (editingId === id) resetForm(); } },
    );
  }

  async function resetData() {
    await runMutation(
      () => api.resetDemoData(),
      "Исходные данные восстановлены.",
      { onSuccess: resetForm },
    );
  }

  function destroy() {
    activeLoad?.abort();
    activeLoad = null;
    loadSequence += 1;
  }

  return {
    start,
    applyFilters,
    refresh,
    submit,
    beginEdit,
    cancelEdit,
    toggleTask,
    deleteTask,
    resetData,
    destroy,
  };
}