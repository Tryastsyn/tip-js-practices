import { useEffect, useRef, useState } from 'react';

const EMPTY_SNAPSHOT = { tasks: [], categories: [], meta: { total: 0 } };

// Основное задание ПР8. api передаётся зависимостью, поэтому хук проверяется без настоящей сети.
export function useTaskData({ api, filters }) {
  const [snapshot, setSnapshot] = useState(EMPTY_SNAPSHOT); // последний успешный результат
  const [status, setStatus] = useState('loading');          // 'loading' | 'ready' | 'error'
  const [error, setError] = useState(null);                 // ошибка загрузки (GET)
  const [mutationError, setMutationError] = useState(null); // ошибка изменения (POST/PATCH/DELETE)
  const [pending, setPending] = useState(false);            // идёт ли изменение
  const [revision, setRevision] = useState(0);              // счётчик обновлений: +1 → новый GET

  const mountedRef = useRef(false);   // смонтирован ли компонент
  const mutationRef = useRef(null);   // AbortController текущей мутации или null (блокировка)

  // Примитивные значения фильтров — зависимости эффекта (объект filters новый на каждом рендере).
  const { q, completed, priority, categoryId } = filters;

  // Служебный эффект: признак монтирования; при размонтировании отменяем текущую мутацию.
  useEffect(() => {
    mountedRef.current = true; // восстанавливается в setup — важно для StrictMode
    return () => {
      mountedRef.current = false;
      mutationRef.current?.abort();
    };
  }, []);

  // Загрузка задач и категорий при смене фильтров или revision.
  useEffect(() => {
    let active = true;                       // актуален ли этот запуск эффекта
    const controller = new AbortController(); // свой контроллер у каждого запуска
    setStatus('loading');
    setError(null); // старый снимок не трогаем — он остаётся на экране

    async function load() {
      try {
        const result = await api.loadInitialData(
          { q, completed, priority, categoryId },
          { signal: controller.signal },
        );
        if (!active) return; // запоздавший успех игнорируется
        setSnapshot({ tasks: result.tasks, categories: result.categories, meta: result.meta });
        setStatus('ready');
      } catch (loadError) {
        if (!active || controller.signal.aborted) return; // запоздавшая ошибка и отмена игнорируются
        setError(loadError);
        setStatus('error');
      }
    }
    void load();

    return () => {
      active = false;     // сначала помечаем запуск неактуальным,
      controller.abort(); // затем отменяем запрос
    };
  }, [api, q, completed, priority, categoryId, revision]);

  function refresh() {
    setRevision(previous => previous + 1);
  }

  // Общая функция мутации: блокировка, отдельный контроллер, revision+1 при успехе.
  async function mutate(operation) {
    if (!mountedRef.current || mutationRef.current) return false; // размонтирован или уже идёт мутация
    const controller = new AbortController();
    mutationRef.current = controller; // блокировка ставится сразу, до первого await
    setPending(true);
    setMutationError(null);
    try {
      await operation(controller.signal);
      if (!mountedRef.current || controller.signal.aborted) return false;
      setRevision(previous => previous + 1); // новый GET с актуальными фильтрами
      return true;
    } catch (mutationFailure) {
      if (mountedRef.current && !controller.signal.aborted) setMutationError(mutationFailure);
      return false;
    } finally {
      if (mutationRef.current === controller) { // освобождаем только свою операцию
        mutationRef.current = null;
        if (mountedRef.current) setPending(false);
      }
    }
  }

  function saveTask(id, value) {
    return mutate(signal => (id === null
      ? api.createTask(value, { signal })
      : api.updateTask(id, value, { signal })));
  }

  function toggleTask(task) {
    return mutate(signal => api.setTaskCompleted(task.id, !task.completed, { signal }));
  }

  function deleteTask(id) {
    return mutate(signal => api.deleteTask(id, { signal }));
  }

  function resetData() {
    return mutate(signal => api.resetDemoData({ signal }));
  }

  return {
    snapshot, status, error, mutationError, pending,
    refresh, saveTask, toggleTask, deleteTask, resetData,
  };
}
