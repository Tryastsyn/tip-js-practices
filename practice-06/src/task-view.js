const PRIORITY_LABELS = Object.freeze({
  low: "Низкий",
  medium: "Средний",
  high: "Высокий",
});

function createActionButton(action, label) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.action = action;

  const span = document.createElement("span");
  span.className = "action-label";
  span.textContent = label;

  button.append(span);
  return button;
}

// Строит карточку задачи. Данные сервера выводятся только через textContent.
export function createTaskElement(task, category) {
  const card = document.createElement("li");
  card.className = "task-card";
  card.dataset.taskId = String(task.id);
  card.classList.toggle("is-completed", task.completed);

  const title = document.createElement("h3");
  title.className = "task-title";
  title.textContent = task.title;

  const status = document.createElement("p");
  status.className = "task-status";
  status.textContent = task.completed ? "Выполнена" : "В работе";

  const priority = document.createElement("p");
  priority.className = "task-priority";
  priority.textContent = PRIORITY_LABELS[task.priority] ?? task.priority;

  const categoryName = document.createElement("p");
  categoryName.className = "task-category";
  categoryName.textContent = category ? category.name : "Без категории";

  const toggleButton = createActionButton(
    "toggle",
    task.completed ? "Вернуть в работу" : "Выполнить",
  );
  toggleButton.setAttribute("aria-pressed", String(task.completed));
  const editButton = createActionButton("edit", "Изменить");
  const deleteButton = createActionButton("delete", "Удалить");

  const actions = document.createElement("div");
  actions.className = "task-actions";
  actions.append(toggleButton, editButton, deleteButton);

  card.append(title, status, priority, categoryName, actions);
  return card;
}

// Сопоставляет categoryId с категорией и полностью заменяет содержимое списка.
export function renderTaskList(list, tasks, categories) {
  const categoriesById = new Map(
    (Array.isArray(categories) ? categories : []).map((category) => [category.id, category]),
  );
  const cards = tasks.map((task) => createTaskElement(task, categoriesById.get(task.categoryId)));
  list.replaceChildren(...cards);
}