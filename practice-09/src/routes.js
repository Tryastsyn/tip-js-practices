import { Router } from 'express';
import { ApiError } from './errors.js';
import { parseFilters, parsePositiveId, validateTaskDraft } from './validation.js';

// Для известного пути, но неподдерживаемого метода: 405 и заголовок Allow.
function methodNotAllowed(allow) {
  return (req, res, next) => {
    res.set('Allow', allow);
    next(new ApiError(405, 'METHOD_NOT_ALLOWED', `Метод ${req.method} не поддерживается для этого пути.`));
  };
}

export function createRouter(store) {
  const router = Router({ caseSensitive: true });

  router.get('/health', (req, res) => res.json({ data: { status: 'ok' } }));

  router.get('/categories', (req, res) => {
    const data = store.listCategories();
    res.json({ data, meta: { total: data.length } });
  });

  router.get('/tasks', (req, res) => {
    // searchParams сохраняет повторы параметров — их проверяет parseFilters.
    const { searchParams } = new URL(req.originalUrl, 'http://localhost');
    const filters = parseFilters(searchParams); // при ошибке — ApiError 400 INVALID_QUERY
    const data = store.listTasks(filters);
    res.json({ data, meta: { total: data.length, filters } });
  });

  // КР3, задание 4: создание задачи с серверной проверкой тела запроса.
  router.post('/tasks', (req, res) => {
    // При неверных полях validateTaskDraft выбрасывает ApiError 400 VALIDATION_ERROR,
    // обработчик ошибок отвечает JSON — сервер продолжает работать.
    const value = validateTaskDraft(req.body, store.listCategories());
    const task = store.createTask(value);
    res.status(201).json({ data: task });
  });

  router.get('/tasks/:id', (req, res) => {
    const id = parsePositiveId(req.params.id);
    if (id === null) throw new ApiError(400, 'INVALID_ID', 'Некорректный id задачи.');
    const task = store.getTask(id);
    if (task === null) throw new ApiError(404, 'TASK_NOT_FOUND', 'Задача не найдена.', { id });
    res.json({ data: task });
  });

  // После обработчиков: остальные методы на известных путях → 405.
  router.all('/health', methodNotAllowed('GET, HEAD, OPTIONS'));
  router.all('/categories', methodNotAllowed('GET, HEAD, OPTIONS'));
  router.all('/tasks', methodNotAllowed('GET, HEAD, POST, OPTIONS'));
  router.all('/tasks/:id', methodNotAllowed('GET, HEAD, OPTIONS'));

  return router;
}