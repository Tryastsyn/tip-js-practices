import TaskItem from './TaskItem.jsx';

function findCategoryName(categories, categoryId) {
  const category = categories.find(item => item.id === categoryId);
  return category ? category.name : 'Без категории';
}

export default function TaskList({ tasks, categories, totalCount = tasks.length, onToggle, onEdit, onDelete }) {
  return (
    <section aria-label="Список задач">
      <h2>Задачи</h2>
      <p>Найдено: {tasks.length}</p>

      {tasks.length === 0 ? (
        <p>{totalCount === 0 ? 'Список задач пуст' : 'Нет задач, подходящих под фильтры'}</p>
      ) : (
        <ul>
          {tasks.map(task => (
            <TaskItem
              key={task.id}
              task={task}
              categoryName={findCategoryName(categories, task.categoryId)}
              onToggle={onToggle}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </ul>
      )}
    </section>
  );
}