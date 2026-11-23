import { categories as seedCategories, tasks as seedTasks } from './data.js';
import { selectTasks, findTask } from './task-service.js';

// Для каждого приложения собственные копии данных, без открытия порта.
export function createStore() {
  const tasks = seedTasks.map(task => ({ ...task }));
  const categories = seedCategories.map(category => ({ ...category }));
  return {
    listTasks: filters => selectTasks(tasks, filters),
    getTask: id => findTask(tasks, id),
    listCategories: () => categories.map(category => ({ ...category })),
    // КР3, задание 4: id назначает сервер (максимум + 1), новая задача не выполнена.
    createTask(value) {
      const id = tasks.length === 0 ? 1 : Math.max(...tasks.map(task => task.id)) + 1;
      const task = { id, title: value.title, completed: false, priority: value.priority, categoryId: value.categoryId };
      tasks.push(task);
      return { ...task };
    },
  };
}