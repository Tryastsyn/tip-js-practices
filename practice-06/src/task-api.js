import { ApiError } from "./api-client.js";

const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);
const ALLOWED_FILTERS = new Set(["completed", "priority", "categoryId", "q"]);
const EDITABLE_FIELDS = new Set(["title", "priority", "categoryId"]);

function invalidResponse(message) {
  return new ApiError(message, { kind: "invalid-response" });
}

function isPositiveSafeInteger(value) {
  return Number.isSafeInteger(value) && value > 0;
}

export function isTask(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.title === "string"
    && value.title.trim().length >= 1
    && value.title.trim().length <= 100
    && typeof value.completed === "boolean"
    && ALLOWED_PRIORITIES.has(value.priority)
    && isPositiveSafeInteger(value.categoryId),
  );
}

export function isCategory(value) {
  return Boolean(
    value
    && typeof value === "object"
    && isPositiveSafeInteger(value.id)
    && typeof value.name === "string"
    && value.name.trim().length >= 1
    && value.name.trim().length <= 100,
  );
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function requireId(id) {
  if (!isPositiveSafeInteger(id)) {
    throw new TypeError("id задачи должен быть положительным целым числом.");
  }
}

// Проверяет фильтры до запроса и возвращает новый объект query.
// false остаётся логическим значением: строку из него сделает URLSearchParams.
function normalizeFilters(filters) {
  if (!isPlainObject(filters)) {
    throw new TypeError("filters должен быть обычным объектом.");
  }
  const query = {};
  for (const [name, value] of Object.entries(filters)) {
    if (!ALLOWED_FILTERS.has(name)) {
      throw new TypeError(`Неизвестный фильтр: ${name}.`);
    }
    if (value === undefined) continue;

    if (name === "completed" && typeof value !== "boolean") {
      throw new TypeError("completed должен быть true или false.");
    }
    if (name === "priority" && !ALLOWED_PRIORITIES.has(value)) {
      throw new TypeError("priority должен быть low, medium или high.");
    }
    if (name === "categoryId" && !isPositiveSafeInteger(value)) {
      throw new TypeError("categoryId должен быть положительным целым числом.");
    }
    if (name === "q") {
      if (typeof value !== "string" || value.trim().length > 100) {
        throw new TypeError("q должен быть строкой длиной до 100 символов.");
      }
      query.q = value.trim();
      continue;
    }
    query[name] = value;
  }
  return query;
}

// Проверяет ответ-коллекцию: data — массив элементов по схеме,
// id не повторяются, meta.total равен длине data.
function checkCollection(payload, isItem, label) {
  if (!payload || typeof payload !== "object" || !Array.isArray(payload.data)) {
    throw invalidResponse(`Ответ ${label}: data должен быть массивом.`);
  }
  const ids = new Set();
  for (const item of payload.data) {
    if (!isItem(item)) {
      throw invalidResponse(`Ответ ${label}: элемент не соответствует схеме.`);
    }
    if (ids.has(item.id)) {
      throw invalidResponse(`Ответ ${label}: повторяющийся id ${item.id}.`);
    }
    ids.add(item.id);
  }
  if (!payload.meta || typeof payload.meta !== "object"
    || payload.meta.total !== payload.data.length) {
    throw invalidResponse(`Ответ ${label}: meta.total не совпадает с количеством элементов.`);
  }
  return payload;
}

// Проверяет ответ с одной задачей; для существующей задачи id должен совпасть.
function checkTask(payload, label, expectedId) {
  if (!payload || typeof payload !== "object" || !isTask(payload.data)
    || (expectedId !== undefined && payload.data.id !== expectedId)) {
    throw invalidResponse(`Ответ ${label}: задача не соответствует схеме.`);
  }
  return payload.data;
}

// PATCH передаёт только изменяемые поля: title, priority, categoryId.
function pickChanges(changes) {
  if (!isPlainObject(changes)) {
    throw new TypeError("changes должен быть обычным объектом.");
  }
  const body = {};
  for (const [name, value] of Object.entries(changes)) {
    if (!EDITABLE_FIELDS.has(name)) {
      throw new TypeError(`Поле ${name} нельзя изменить через updateTask.`);
    }
    if (value !== undefined) body[name] = value;
  }
  if (Object.keys(body).length === 0) {
    throw new TypeError("Не передано ни одного изменяемого поля.");
  }
  return body;
}

// Методы результата:
// getTasks, getTaskById, getCategories, loadInitialData, createTask, updateTask,
// setTaskCompleted, deleteTask и resetDemoData.
// Последний аргумент каждого метода данных — { signal }.
export function createTaskApi(client) {
  if (!client || typeof client.requestJson !== "function") {
    throw new TypeError("Нужен клиент с методом requestJson.");
  }

  async function getTasks(filters = {}, { signal } = {}) {
    const query = normalizeFilters(filters);
    const payload = await client.requestJson("/tasks", { query, signal });
    checkCollection(payload, isTask, "/tasks");
    return { tasks: payload.data, meta: payload.meta };
  }

  async function getTaskById(id, { signal } = {}) {
    requireId(id);
    const payload = await client.requestJson(`/tasks/${id}`, { signal });
    return checkTask(payload, `/tasks/${id}`, id);
  }

  async function getCategories({ signal } = {}) {
    const payload = await client.requestJson("/categories", { signal });
    checkCollection(payload, isCategory, "/categories");
    return payload.data;
  }

  // Оба запроса начинаются до общего await, поэтому выполняются параллельно.
  async function loadInitialData(filters = {}, options = {}) {
    const [taskResult, categories] = await Promise.all([
      getTasks(filters, options),
      getCategories(options),
    ]);
    return { tasks: taskResult.tasks, categories, meta: taskResult.meta };
  }

  // id и completed не отправляются: их назначает сервер.
  async function createTask(draft, { signal } = {}) {
    if (!isPlainObject(draft)) {
      throw new TypeError("draft должен быть обычным объектом.");
    }
    const body = {
      title: draft.title,
      priority: draft.priority,
      categoryId: draft.categoryId,
    };
    const payload = await client.requestJson("/tasks", { method: "POST", body, signal });
    return checkTask(payload, "POST /tasks");
  }

  async function updateTask(id, changes, { signal } = {}) {
    requireId(id);
    const body = pickChanges(changes);
    const payload = await client.requestJson(`/tasks/${id}`, { method: "PATCH", body, signal });
    return checkTask(payload, `PATCH /tasks/${id}`, id);
  }

  async function setTaskCompleted(id, completed, { signal } = {}) {
    requireId(id);
    if (typeof completed !== "boolean") {
      throw new TypeError("completed должен быть true или false.");
    }
    const payload = await client.requestJson(`/tasks/${id}`, {
      method: "PATCH",
      body: { completed },
      signal,
    });
    return checkTask(payload, `PATCH /tasks/${id}`, id);
  }

  // Успешное удаление — ответ 204, клиент превращает его в null.
  async function deleteTask(id, { signal } = {}) {
    requireId(id);
    const payload = await client.requestJson(`/tasks/${id}`, { method: "DELETE", signal });
    if (payload !== null) {
      throw invalidResponse(`Ответ DELETE /tasks/${id}: ожидался пустой ответ 204.`);
    }
    return null;
  }

  async function resetDemoData({ signal } = {}) {
    const payload = await client.requestJson("/debug/reset", { method: "POST", signal });
    const data = payload?.data;
    if (!data || data.reset !== true || !Number.isSafeInteger(data.total) || data.total < 0) {
      throw invalidResponse("Ответ /debug/reset: нет подтверждения восстановления данных.");
    }
    return data;
  }

  return {
    getTasks,
    getTaskById,
    getCategories,
    loadInitialData,
    createTask,
    updateTask,
    setTaskCompleted,
    deleteTask,
    resetDemoData,
  };
}