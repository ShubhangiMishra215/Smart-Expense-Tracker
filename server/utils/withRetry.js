const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const MAX_RETRIES = 3;
const MAX_RETRY_AFTER_SECONDS = 10; // longer than this = daily quota, don't retry

const getStatus = (err) => err.status ?? err.statusCode;

const getRetryAfterSeconds = (err) => {
  const value = err.headers?.get?.('retry-after');
  return value ? Number(value) : null;
};

const isRetryable = (err) => {
  const status = getStatus(err);
  if (status === 503) return true;
  if (status === 429) {
    const retryAfter = getRetryAfterSeconds(err);
    return retryAfter !== null && retryAfter <= MAX_RETRY_AFTER_SECONDS;
  }
  return false;
};

export const isDailyQuotaError = (err) => {
  if (getStatus(err) !== 429) return false;
  const retryAfter = getRetryAfterSeconds(err);
  return retryAfter === null || retryAfter > MAX_RETRY_AFTER_SECONDS;
};

export const withRetry = async (fn) => {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (err) {
      if (attempt >= MAX_RETRIES || !isRetryable(err)) throw err;

      const retryAfter = getRetryAfterSeconds(err);
      const backoff = 1000 * 2 ** attempt;           // 1s, 2s, 4s
      const jitter = Math.random() * 300;            // avoids retries in lockstep
      const delay = retryAfter ? retryAfter * 1000 : backoff + jitter;
      await sleep(delay);
    }
  }
};