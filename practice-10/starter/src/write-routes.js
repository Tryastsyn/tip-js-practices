import { ApiError } from './errors.js';
import { jsonBody } from './json-body.js';
import { requireTask } from './task-resource.js';
import { validateTaskInput } from './task-validation.js';

function taskNotFound(id) {
  return new ApiError(404, 'TASK_NOT_FOUND', 'Задача не найдена.', { id });
}

export function registerWriteRoutes(router, store) {
  const getCategoryIds = () => new Set(
    store.listCategories().map(category => category.id)
  );

  router.post('/tasks', ...jsonBody, (req, res) => {
    const value = validateTaskInput(req.body, {
      categoryIds: getCategoryIds(),
    });
    const task = store.createTask(value);

    res.location(`/api/tasks/${task.id}`)
      .status(201)
      .json({ data: task });
  });

  router.patch('/tasks/:id', requireTask(store), ...jsonBody, (req, res) => {
    const { id } = req.task;
    const changes = validateTaskInput(req.body, {
      partial: true,
      categoryIds: getCategoryIds(),
    });
    const task = store.updateTask(id, changes);

    if (task === null) {
      throw taskNotFound(id);
    }

    res.status(200).json({ data: task });
  });

  router.delete('/tasks/:id', requireTask(store), (req, res) => {
    const { id } = req.task;

    if (!store.deleteTask(id)) {
      throw taskNotFound(id);
    }

    res.status(204).end();
  });
}