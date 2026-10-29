const ALLOWED_PRIORITIES = new Set(["low", "medium", "high"]);

// Возвращает { valid, value, errors }.
// value содержит нормализованные title, priority и числовой categoryId.
// Функция не читает DOM и не изменяет draft и categories.
export function validateTaskDraft(draft, categories) {
  const errors = {};
  const source = draft !== null && typeof draft === "object" ? draft : {};

  let title = "";
  if (typeof source.title !== "string") {
    errors.title = "Введите название задачи.";
  } else {
    title = source.title.trim();
    if (title.length === 0) {
      errors.title = "Введите название задачи.";
    } else if (title.length > 100) {
      errors.title = "Название должно быть не длиннее 100 символов.";
    }
  }

  const priority = source.priority;
  if (!ALLOWED_PRIORITIES.has(priority)) {
    errors.priority = "Выберите приоритет: низкий, средний или высокий.";
  }

  // Значение select приходит строкой; пустая строка не превращается в 0.
  const rawCategoryId = source.categoryId;
  const categoryId = (typeof rawCategoryId === "string" && rawCategoryId.trim() !== "")
    || typeof rawCategoryId === "number"
    ? Number(rawCategoryId)
    : NaN;
  const isKnownCategory = Array.isArray(categories)
    && categories.some((category) => category.id === categoryId);
  if (!Number.isSafeInteger(categoryId) || categoryId <= 0 || !isKnownCategory) {
    errors.categoryId = "Выберите существующую категорию.";
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, value: null, errors };
  }
  return { valid: true, value: { title, priority, categoryId }, errors: {} };
}