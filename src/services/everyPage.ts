/** Every page of a list, one after the other (100 rows at a time). */
export async function everyPage<T extends { items: unknown[]; total: number; pageSize: number }>(load: (page: number) => Promise<T>): Promise<T> {
  const first = await load(1)
  const items = [...first.items]
  for (let page = 2; page <= Math.ceil(first.total / first.pageSize); page++) items.push(...(await load(page)).items)
  return { ...first, items }
}
