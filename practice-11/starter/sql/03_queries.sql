-- Q1. Все задачи с названием категории.
SELECT t.id, t.title, t.completed, t.priority, t.category_id,
       c.name AS category_name
FROM public.tasks AS t
JOIN public.categories AS c ON c.id = t.category_id
ORDER BY t.id;

-- Q2. Невыполненные задачи высокого приоритета в категории 2.
SELECT id, title, completed, priority, category_id
FROM public.tasks
WHERE completed = false AND priority = 'high' AND category_id = 2
ORDER BY id;

-- Q3. Поиск по названию без учёта регистра.
SELECT id, title, completed, priority, category_id
FROM public.tasks
WHERE title ILIKE '%ПРОВЕР%'
ORDER BY id;

-- Q4. Число задач по категориям, включая пустые.
SELECT c.id AS category_id, c.name AS category_name,
       COUNT(t.id) AS task_count
FROM public.categories AS c
LEFT JOIN public.tasks AS t ON t.category_id = c.id
GROUP BY c.id, c.name
ORDER BY c.id;

-- Q5. Выполненные и невыполненные задачи по категориям.
SELECT c.id AS category_id, c.name AS category_name,
       COUNT(t.id) FILTER (WHERE t.completed = true) AS completed_count,
       COUNT(t.id) FILTER (WHERE t.completed = false) AS pending_count
FROM public.categories AS c
LEFT JOIN public.tasks AS t ON t.category_id = c.id
GROUP BY c.id, c.name
ORDER BY c.id;

-- Q6. Категории с четырьмя задачами или больше.
SELECT c.id AS category_id, c.name AS category_name,
       COUNT(t.id) AS task_count
FROM public.categories AS c
JOIN public.tasks AS t ON t.category_id = c.id
GROUP BY c.id, c.name
HAVING COUNT(t.id) >= 4
ORDER BY c.id;

-- Q7. Задача 4 с именами полей API.
SELECT id, title, completed, priority, category_id AS "categoryId"
FROM public.tasks
WHERE id = 4
ORDER BY id;