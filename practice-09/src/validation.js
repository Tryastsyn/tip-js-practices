import { ApiError } from './errors.js';

const ALLOWED_PARAMS = ['completed', 'priority', 'categoryId', 'q'];
const PRIORITIES = ['low', 'medium', 'high'];
const MAX_QUERY_LENGTH = 100;
const POSITIVE_INTEGER = /^[1-9]\d*$/; // только цифры, без ведущего нуля, знака, точки и пробелов

// raw: строка; результат: безопасное положительное целое либо null.
export function parsePositiveId(raw) {
  if (typeof raw !== 'string' || !POSITIVE_INTEGER.test(raw)) return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) ? value : null;
}

function invalidQuery(message) {
  return new ApiError(400, 'INVALID_QUERY', message);
}

// URLSearchParams -> { completed: boolean|null, priority: string|null,
// categoryId: number|null, q: string }. Ошибка: ApiError(400, 'INVALID_QUERY', ...).
export function parseFilters(searchParams) {
  // 1. Имена: разрешены только четыре параметра (с учётом регистра).
  for (const name of searchParams.keys()) {
    if (!ALLOWED_PARAMS.includes(name)) throw invalidQuery(`Неизвестный параметр: ${name}.`);
  }
  // 2. Повторы: каждое имя не более одного раза, даже с одинаковыми значениями.
  for (const name of ALLOWED_PARAMS) {
    if (searchParams.getAll(name).length > 1) throw invalidQuery(`Параметр ${name} указан несколько раз.`);
  }

  // 3. Значения. Отсутствие параметра → значение по умолчанию.
  const filters = { completed: null, priority: null, categoryId: null, q: '' };

  if (searchParams.has('completed')) {
    const raw = searchParams.get('completed');
    // Boolean('false') === true, поэтому сравниваем со строками явно.
    if (raw !== 'true' && raw !== 'false') throw invalidQuery('completed должен быть true или false.');
    filters.completed = raw === 'true';
  }

  if (searchParams.has('priority')) {
    const raw = searchParams.get('priority');
    if (!PRIORITIES.includes(raw)) throw invalidQuery('priority должен быть low, medium или high.');
    filters.priority = raw;
  }

  if (searchParams.has('categoryId')) {
    const categoryId = parsePositiveId(searchParams.get('categoryId'));
    if (categoryId === null) throw invalidQuery('categoryId должен быть положительным целым числом.');
    filters.categoryId = categoryId;
  }

  if (searchParams.has('q')) {
    const q = searchParams.get('q').trim();
    if (q.length > MAX_QUERY_LENGTH) throw invalidQuery(`q не длиннее ${MAX_QUERY_LENGTH} символов.`);
    filters.q = q;
  }

  // 4. Новый объект со всеми четырьмя полями.
  return filters;
}

// ---- КР3, задание 4: проверка тела POST /api/tasks (черновик задачи) ----
const MAX_TITLE_LENGTH = 100;

// body — то, что прислал клиент (req.body). При ошибках — ApiError 400 VALIDATION_ERROR
// с описанием каждого неверного поля в details. При успехе — нормализованные поля задачи.
export function validateTaskDraft(body, categories) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Тело запроса должно быть JSON-объектом.');
  }
  const errors = {};

  // title: строка, непустая после trim(), не длиннее 100 символов.
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  if (title.length === 0) {
    errors.title = 'Название обязательно: непустая строка.';
  } else if (title.length > MAX_TITLE_LENGTH) {
    errors.title = `Название не длиннее ${MAX_TITLE_LENGTH} символов.`;
  }

  if (!PRIORITIES.includes(body.priority)) {
    errors.priority = 'Приоритет: low, medium или high.';
  }

  if (!Number.isSafeInteger(body.categoryId) || !categories.some(category => category.id === body.categoryId)) {
    errors.categoryId = 'Категория должна существовать.';
  }

  if (Object.keys(errors).length > 0) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Некорректные поля задачи.', errors);
  }
  return { title, priority: body.priority, categoryId: body.categoryId };
}