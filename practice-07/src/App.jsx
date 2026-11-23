import { useState } from 'react';
import { tasks as initialTasks, categories } from './data.js';
import { createInitialFilters } from './variant.js';
import { selectTasks, getTaskStats, addTask, updateTask, toggleTask, removeTask } from './domain/task-service.js';
import TaskForm from './components/TaskForm.jsx';
import TaskFilters from './components/TaskFilters.jsx';
import TaskList from './components/TaskList.jsx';
import TaskStats from './components/TaskStats.jsx';

// Следующий id — максимум ПОЛНОГО массива + 1; для пустого массива — 1.
function getNextId(list) {
  return list.length === 0 ? 1 : Math.max(...list.map(task => task.id)) + 1;
}

export default function App() {
  const [tasks, setTasks] = useState(() => initialTasks.map(task => ({ ...task })));
  const [filters, setFilters] = useState(createInitialFilters);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState('');

  // Производные данные вычисляются на каждом рендере, отдельные состояния не нужны.
  const visibleTasks = selectTasks(tasks, filters);
  const stats = getTaskStats(tasks);
  const editingTask = editingId === null ? null : tasks.find(task => task.id === editingId) ?? null;

  function handleToggle(id) {
    const task = tasks.find(item => item.id === id);
    if (!task) return;
    setTasks(previous => toggleTask(previous, id));
    setMessage(task.completed
      ? `Задача «${task.title}» возвращена в работу.`
      : `Задача «${task.title}» выполнена.`);
  }

  function handleDelete(id) {
    const task = tasks.find(item => item.id === id);
    if (!task) return;
    // Подтверждение — до обновления состояния, а не внутри функции обновления.
    if (!window.confirm(`Удалить задачу «${task.title}»?`)) {
      setMessage('Удаление отменено.');
      return;
    }
    setTasks(previous => removeTask(previous, id));
    if (editingId === id) setEditingId(null);
    setMessage(`Задача «${task.title}» удалена.`);
  }

  function handleEdit(id) {
    const task = tasks.find(item => item.id === id);
    if (!task) return;
    setEditingId(id);
    setMessage(`Редактирование задачи «${task.title}».`);
  }

  function handleSave(value) {
    if (editingId === null) {
      setTasks(previous => addTask(previous, value, getNextId(previous)));
      setMessage(`Задача «${value.title}» создана.`);
      return true;
    }
    if (!editingTask) {
      return false; // редактируемая задача уже удалена
    }
    const id = editingId;
    setTasks(previous => updateTask(previous, id, value));
    setEditingId(null);
    setMessage(`Задача «${value.title}» сохранена.`);
    return true;
  }

  function handleCancel() {
    setEditingId(null);
    setMessage('Редактирование отменено.');
  }

  return (
    <main>
      <h1>Задачи на React</h1>
      <p>ПР7: данные в памяти. Обновление страницы восстанавливает исходный набор.</p>
      <p role="status">{message}</p>
      <TaskStats stats={stats} />
      <TaskFilters filters={filters} categories={categories} onChange={setFilters} />
      <TaskForm
        key={editingId ?? 'new'}
        categories={categories}
        initialTask={editingTask}
        onSave={handleSave}
        onCancel={handleCancel}
      />
      <TaskList
        tasks={visibleTasks}
        categories={categories}
        totalCount={tasks.length}
        onToggle={handleToggle}
        onEdit={handleEdit}
        onDelete={handleDelete}
      />
    </main>
  );
}