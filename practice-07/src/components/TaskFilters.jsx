const EMPTY_FILTERS = { q: '', completed: '', priority: '', categoryId: '' };

const STATUS_OPTIONS = [
  { value: '', label: 'Все' },
  { value: 'false', label: 'В работе' },
  { value: 'true', label: 'Завершённые' },
];

const PRIORITY_OPTIONS = [
  { value: '', label: 'Любой' },
  { value: 'low', label: 'Низкий' },
  { value: 'medium', label: 'Средний' },
  { value: 'high', label: 'Высокий' },
];

export default function TaskFilters({ filters, categories, onChange }) {
  // Одно поле изменилось — передаём наверх новый объект фильтров целиком.
  function handleChange(event) {
    const { name, value } = event.target;
    onChange({ ...filters, [name]: value });
  }

  return (
    <section aria-labelledby="filters-title">
      <h2 id="filters-title">Фильтры</h2>

      <label htmlFor="filter-q">Поиск по названию</label>
      <input id="filter-q" name="q" type="search" value={filters.q} onChange={handleChange} />

      <fieldset className="filter-status">
        <legend>Статус</legend>
        <div className="filter-options">
          {STATUS_OPTIONS.map(option => {
            const isActive = filters.completed === option.value;
            return (
              <label key={option.label} className={isActive ? 'filter-option active' : 'filter-option'}>
                <input
                  type="radio"
                  name="completed"
                  value={option.value}
                  checked={isActive}
                  onChange={handleChange}
                />
                {option.label}
              </label>
            );
          })}
        </div>
      </fieldset>

      <label htmlFor="filter-priority">Приоритет</label>
      <select id="filter-priority" name="priority" value={filters.priority} onChange={handleChange}>
        {PRIORITY_OPTIONS.map(option => (
          <option key={option.label} value={option.value}>{option.label}</option>
        ))}
      </select>

      <label htmlFor="filter-category">Категория</label>
      <select id="filter-category" name="categoryId" value={filters.categoryId} onChange={handleChange}>
        <option value="">Все категории</option>
        {categories.map(category => (
          <option key={category.id} value={String(category.id)}>{category.name}</option>
        ))}
      </select>

      <div className="actions">
        <button type="button" onClick={() => onChange(EMPTY_FILTERS)}>Сбросить фильтры</button>
      </div>
    </section>
  );
}