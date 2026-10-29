export class ApiError extends Error {
  constructor(message, {
    kind,
    status = null,
    code = null,
    details = null,
    url = null,
    cause,
  } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
    this.code = code;
    this.details = details;
    this.url = url;
  }
}

// Проверяет baseUrl: абсолютный http/https-адрес без query и hash.
// Используется и в buildUrl, и при создании клиента.
function parseBaseUrl(baseUrl) {
  if (typeof baseUrl !== "string") {
    throw new TypeError("baseUrl должен быть строкой.");
  }
  let url;
  try {
    url = new URL(baseUrl);
  } catch (error) {
    throw new TypeError("baseUrl должен быть абсолютным адресом.", { cause: error });
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new TypeError("baseUrl должен использовать http или https.");
  }
  if (url.search !== "" || url.hash !== "") {
    throw new TypeError("baseUrl не должен содержать query и hash.");
  }
  return url;
}

// Создаёт URL относительно baseUrl и добавляет непустые параметры query.
// Значения кодируются средствами URL и URLSearchParams, а не вручную.
export function buildUrl(baseUrl, path, query = {}) {
  const url = parseBaseUrl(baseUrl);

  if (typeof path !== "string") {
    throw new TypeError("path должен быть строкой.");
  }
  const cleanPath = path.replace(/^\/+|\/+$/g, "");
  if (cleanPath === "") {
    throw new TypeError("path не должен быть пустым.");
  }
  if (query === null || typeof query !== "object" || Array.isArray(query)) {
    throw new TypeError("query должен быть обычным объектом.");
  }

  url.pathname = `${url.pathname.replace(/\/+$/, "")}/${cleanPath}`;

  for (const [name, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    url.searchParams.set(name, String(value));
  }
  return url.toString();
}

function assertTimeout(timeoutMs) {
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs <= 0) {
    throw new TypeError("timeoutMs должен быть положительным целым числом.");
  }
}

function isJson(response) {
  const contentType = response.headers.get("content-type") ?? "";
  return contentType.toLowerCase().includes("application/json");
}

// HTTP-ошибка: поля берутся из payload.error, если тело — корректный JSON.
// Если тело не разобрать, вид http и числовой статус всё равно сохраняются.
async function createHttpError(response, url) {
  let payload = null;
  let parseError;
  if (isJson(response)) {
    try {
      payload = await response.json();
    } catch (error) {
      parseError = error;
    }
  }
  const body = payload?.error;
  const message = typeof body?.message === "string" && body.message !== ""
    ? body.message
    : `Сервер вернул HTTP ${response.status}.`;
  return new ApiError(message, {
    kind: "http",
    status: response.status,
    code: typeof body?.code === "string" ? body.code : null,
    details: body?.details ?? null,
    url,
    cause: parseError,
  });
}

// fetchFn передаётся явно, чтобы модуль можно было проверить без реальной сети.
// Возвращаемый объект: { requestJson(path, { query, signal, timeoutMs } = {}) }.
export function createApiClient({
  baseUrl,
  fetchFn = globalThis.fetch,
  timeoutMs = 2000,
} = {}) {
  parseBaseUrl(baseUrl);
  if (typeof fetchFn !== "function") {
    throw new TypeError("fetchFn должен быть функцией.");
  }
  assertTimeout(timeoutMs);

  async function requestJson(path, {
    query,
    signal,
    timeoutMs: requestTimeoutMs = timeoutMs,
  } = {}) {
    const url = buildUrl(baseUrl, path, query);
    assertTimeout(requestTimeoutMs);
    if (signal !== undefined && !(signal instanceof AbortSignal)) {
      throw new TypeError("signal должен быть AbortSignal.");
    }

    const timeoutSignal = AbortSignal.timeout(requestTimeoutMs);
    const requestSignal = signal
      ? AbortSignal.any([signal, timeoutSignal])
      : timeoutSignal;

    // Если операция прервана сигналом, различаем внешнюю отмену и тайм-аут.
    const abortError = (cause) => {
      if (signal?.aborted) {
        return new ApiError("Запрос отменён.", { kind: "aborted", url, cause });
      }
      if (timeoutSignal.aborted) {
        return new ApiError(
          `Превышено время ожидания ответа: ${requestTimeoutMs} мс.`,
          { kind: "timeout", url, cause },
        );
      }
      return null;
    };

    // Отдельный try только для fetch: ошибки обработки Response ниже
    // не должны превращаться в network.
    let response;
    try {
      response = await fetchFn(url, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: requestSignal,
      });
    } catch (error) {
      throw abortError(error) ?? new ApiError(
        "Не удалось получить ответ от сервера.",
        { kind: "network", url, cause: error },
      );
    }

    if (!(response instanceof Response)) {
      throw new ApiError("fetchFn вернул не объект Response.", {
        kind: "invalid-response",
        url,
      });
    }

    if (!response.ok) {
      throw await createHttpError(response, url);
    }

    if (response.status === 204) {
      return null;
    }

    if (!isJson(response)) {
      const contentType = response.headers.get("content-type") || "не указан";
      throw new ApiError(`Ожидался JSON, получен Content-Type: ${contentType}.`, {
        kind: "invalid-response",
        url,
      });
    }

    try {
      return await response.json();
    } catch (error) {
      throw abortError(error) ?? new ApiError("Сервер вернул некорректный JSON.", {
        kind: "invalid-response",
        url,
        cause: error,
      });
    }
  }

  return { requestJson };
}