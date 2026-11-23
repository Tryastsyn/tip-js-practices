export default function TaskStats({ stats }) {
  return (
    <section aria-labelledby="stats-title">
      <h2 id="stats-title">Статистика</h2>
      <p className="stats">
        <span>Всего: <strong>{stats.total}</strong></span>
        <span>Выполнено: <strong>{stats.completed}</strong></span>
        <span>В работе: <strong>{stats.active}</strong></span>
      </p>
    </section>
  );
}