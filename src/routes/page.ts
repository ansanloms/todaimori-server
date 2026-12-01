// 全件の一覧から、offset から最大 limit 件を切り出す。count は切り出す前の総件数。
export function paginate<T>(
  all: T[],
  { limit, offset }: { limit: number; offset: number },
) {
  return {
    items: all.slice(offset, offset + limit),
    limit,
    offset,
    count: all.length,
  };
}
