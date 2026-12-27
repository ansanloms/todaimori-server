// timer は start を呼ぶより先に張る。start が同期に走る分も上限に数えるためである。
export async function raceTimeout<T>(
  ms: number,
  start: () => Promise<T>,
): Promise<T | "timeout"> {
  let timer!: ReturnType<typeof setTimeout>;
  const timedOut = new Promise<"timeout">((resolve) => {
    timer = setTimeout(() => resolve("timeout"), ms);
  });
  try {
    return await Promise.race([start(), timedOut]);
  } finally {
    clearTimeout(timer);
  }
}
