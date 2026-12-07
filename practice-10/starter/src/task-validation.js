import { ApiError } from './errors.js';

const CREATE_FIELDS = ['title', 'priority', 'categoryId'];
const PATCH_FIELDS = [...CREATE_FIELDS, 'completed'];
const PRIORITIES = ['low', 'medium', 'high'];
const MAX_TITLE_LENGTH = 100;

function validationError(details) {
  return new ApiError(400, 'VALIDATION_ERROR', 'Данные не прошли проверку.', details);
}

export function validateTaskInput(value, { partial = false, categoryIds } = {}) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw validationError({ body: 'Тело запроса должно быть JSON-объектом.' });
  }

  const fields = Object.keys(value);
  if (partial && fields.length === 0) {
    throw validationError({ body: 'Укажите хотя бы одно поле для изменения.' });
  }

  const allowedFields = partial ? PATCH_FIELDS : CREATE_FIELDS;
  const details = Object.create(null);
  const result = {};

  for (const field of fields) {
    if (!allowedFields.includes(field)) {
      details[field] = 'Поле нельзя передавать в этом запросе.';
    }
  }

  if (!partial) {
    for (const field of CREATE_FIELDS) {
      if (!Object.hasOwn(value, field)) {
        details[field] = 'Обязательное поле.';
      }
    }
  }

  if (Object.hasOwn(value, 'title')) {
    const title = typeof value.title === 'string' ? value.title.trim() : '';

    if (title.length === 0 || title.length > MAX_TITLE_LENGTH) {
      details.title = 'Название должно содержать от 1 до 100 символов.';
    } else {
      result.title = title;
    }
  }

  if (Object.hasOwn(value, 'priority')) {
    if (!PRIORITIES.includes(value.priority)) {
      details.priority = 'Допустимые приоритеты — low, medium и high.';
    } else {
      result.priority = value.priority;
    }
  }

  if (Object.hasOwn(value, 'categoryId')) {
    const { categoryId } = value;

    if (!Number.isSafeInteger(categoryId) || categoryId <= 0 || !categoryIds?.has(categoryId)) {
      details.categoryId = 'Укажите числовой id существующей категории.';
    } else {
      result.categoryId = categoryId;
    }
  }

  if (partial && Object.hasOwn(value, 'completed')) {
    if (typeof value.completed !== 'boolean') {
      details.completed = 'Статус должен быть логическим значением true или false.';
    } else {
      result.completed = value.completed;
    }
  }

  if (Object.keys(details).length > 0) {
    throw validationError(details);
  }

  return result;
}