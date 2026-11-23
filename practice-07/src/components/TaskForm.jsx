import { useState } from 'react';
import { validateTaskDraft } from '../domain/task-service.js';

const PRIORITY_OPTIONS = [
  { value: 'low', label: 'Низкий' },
  { value: 'medium', label: 'Средний' },
  { value: 'high', label: 'Высокий' },
];

// Черновик хранит строки — так удобно управляемым полям. categoryId из select тоже строка.
function createDraft(initialTask, categories) {
  if (initialTask) {
    return {
      title: initialTask.title,
      priority: initialTask.priority,
      categoryId: String(initialTask.categoryId),
    };
  }
  return {
    title: '',
    priority: 'medium',
    categoryId: categories.length > 0 ? String(categories[0].id) : '',
  };
}

export default function TaskForm({ categories, initialTask = null, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => createDraft(initialTask, categories));
  const [errors, setErrors] = useState({});
  const [saveError, setSaveError] = useState('');
  const isEditing = initialTask !== null;

  function handleChange(event) {
    const { name, value } = event.target;
    setDraft(previous => ({ ...previous, [name]: value }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    setSaveError('');

    const result = validateTaskDraft(draft, categories);
    setErrors(result.errors);
    if (!result.valid) return; // ввод остаётся в полях, onSave не вызывается

    const saved = onSave(result.value);
    if (!saved) {
      setSaveError('Не удалось сохранить: задача больше не существует.');
      return;
    }
    if (!isEditing) {
      setDraft(createDraft(null, categories)); // очистка только после успешного создания
    }
  }

  return (
    <section aria-labelledby="task-form-title">
      <h2 id="task-form-title">{isEditing ? 'Редактирование задачи' : 'Новая задача'}</h2>

      <form onSubmit={handleSubmit} noValidate>
        <label htmlFor="task-title">Название</label>
        <input
          id="task-title"
          name="title"
          type="text"
          size={50}
          value={draft.title}
          onChange={handleChange}
          autoFocus={isEditing}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? 'task-title-error' : undefined}
        />
        {errors.title && <p id="task-title-error" className="error">{errors.title}</p>}

        <label htmlFor="task-priority">Приоритет</label>
        <select
          id="task-priority"
          name="priority"
          value={draft.priority}
          onChange={handleChange}
          aria-invalid={Boolean(errors.priority)}
          aria-describedby={errors.priority ? 'task-priority-error' : undefined}
        >
          {PRIORITY_OPTIONS.map(option => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        {errors.priority && <p id="task-priority-error" className="error">{errors.priority}</p>}

        <label htmlFor="task-category">Категория</label>
        <select
          id="task-category"
          name="categoryId"
          value={draft.categoryId}
          onChange={handleChange}
          aria-invalid={Boolean(errors.categoryId)}
          aria-describedby={errors.categoryId ? 'task-category-error' : undefined}
        >
          {categories.map(category => (
            <option key={category.id} value={String(category.id)}>{category.name}</option>
          ))}
        </select>
        {errors.categoryId && <p id="task-category-error" className="error">{errors.categoryId}</p>}

        {saveError && <p role="alert">{saveError}</p>}

        <div className="actions">
          <button type="submit">{isEditing ? 'Сохранить изменения' : 'Создать задачу'}</button>
          {isEditing && <button type="button" onClick={onCancel}>Отменить</button>}
        </div>
      </form>
    </section>
  );
}