// event loop を 1 周譲るだけで、socket やファイルの I/O の完了は保証しない。
// I/O の完了を待つ場合は testing/app.ts の until を使う。
export function tick(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}
