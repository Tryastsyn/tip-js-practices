export const taskColumns = `
  id,
  title,
  completed,
  priority,
  category_id AS "categoryId"`;

export function escapeLikePattern(value) {
  return value.replace(/[\\%_]/g, '\\$&');
}

export function buildListTasksQuery({
  completed = null,
  priority = null,
  categoryId = null,
  q = '',
} = {}) {
  const conditions = [];
  const values = [];

  for (const [column, value] of [
    ['completed', completed],
    ['priority', priority],
    ['category_id', categoryId],
  ]) {
    if (value !== null) {
      values.push(value);
      conditions.push(`${column} = $${values.length}`);
    }
  }

  if (q) {
    values.push(`%${escapeLikePattern(q)}%`);
    conditions.push(`title ILIKE $${values.length} ESCAPE '\\'`);
  }

  const where = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  return { text: `SELECT ${taskColumns} FROM public.tasks${where} ORDER BY id`, values };
}

const updateColumns = {
  title: 'title',
  completed: 'completed',
  priority: 'priority',
  categoryId: 'category_id',
};

export function buildUpdateTaskQuery(id, changes) {
  const fields = Object.keys(changes);
  if (fields.length === 0 || fields.some(field => !Object.hasOwn(updateColumns, field))) {
    throw new TypeError('Укажите разрешённые поля для обновления задачи.');
  }

  const assignments = [];
  const values = [];
  for (const [field, column] of Object.entries(updateColumns)) {
    if (Object.hasOwn(changes, field)) {
      values.push(changes[field]);
      assignments.push(`${column} = $${values.length}`);
    }
  }

  values.push(id);
  return {
    text: `UPDATE public.tasks SET ${assignments.join(', ')} WHERE id = $${values.length} RETURNING ${taskColumns}`,
    values,
  };
}
