/**
 * Consulta com `.in(coluna, ids)` quebrada em pedaços.
 *
 * Por quê: o Supabase (PostgREST) manda a lista de ids dentro do endereço da
 * consulta. Com centenas de pedidos o endereço passa do limite, a consulta é
 * recusada e o resultado vem vazio sem aviso (foi o que zerou os gráficos de
 * itens do Dashboard). Além disso, cada consulta devolve no máximo 1000 linhas.
 *
 * Esta função divide os ids em pedaços pequenos e, dentro de cada pedaço, pagina
 * de 1000 em 1000 até acabar. O `run` recebe os ids do pedaço e o intervalo
 * (from/to) e deve montar a consulta com `.in(...)`, `.order("id")` e `.range(from, to)`.
 */
export type ChunkQueryResult<T> = {
  data: T[] | null;
  error: { message: string } | null;
};

export async function selectInChunks<T>(
  ids: readonly string[],
  run: (idsChunk: string[], from: number, to: number) => PromiseLike<ChunkQueryResult<T>>,
  opts: { chunkSize?: number; pageSize?: number } = {}
): Promise<{ data: T[]; error: { message: string } | null }> {
  const chunkSize = opts.chunkSize ?? 150;
  const pageSize = opts.pageSize ?? 1000;
  const unique = [...new Set(ids)];
  const out: T[] = [];

  for (let i = 0; i < unique.length; i += chunkSize) {
    const chunk = unique.slice(i, i + chunkSize);
    for (let from = 0; ; from += pageSize) {
      const { data, error } = await run(chunk, from, from + pageSize - 1);
      if (error) return { data: out, error };
      const rows = data ?? [];
      out.push(...rows);
      if (rows.length < pageSize) break;
    }
  }
  return { data: out, error: null };
}

/**
 * Busca todas as páginas de uma consulta (o Supabase devolve no máximo 1000
 * linhas por vez). O `run` deve terminar com `.order(...)` e `.range(from, to)`.
 */
export async function selectAllPages<T>(
  run: (from: number, to: number) => PromiseLike<ChunkQueryResult<T>>,
  opts: { pageSize?: number } = {}
): Promise<{ data: T[]; error: { message: string } | null }> {
  return selectInChunks(["_"], (_ids, from, to) => run(from, to), {
    chunkSize: 1,
    pageSize: opts.pageSize,
  });
}
