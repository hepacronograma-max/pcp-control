import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { selectInChunks } from "../src/lib/supabase/select-in-chunks";

describe("selectInChunks", () => {
  it("lista vazia não consulta nada", async () => {
    let calls = 0;
    const r = await selectInChunks([], async () => {
      calls++;
      return { data: [], error: null };
    });
    assert.equal(calls, 0);
    assert.deepEqual(r, { data: [], error: null });
  });

  it("divide os ids em pedaços e junta tudo", async () => {
    const ids = Array.from({ length: 7 }, (_, i) => `id${i}`);
    const seen: string[][] = [];
    const r = await selectInChunks(
      ids,
      async (chunk) => {
        seen.push(chunk);
        return { data: chunk.map((id) => ({ id })), error: null };
      },
      { chunkSize: 3 }
    );
    assert.deepEqual(seen.map((c) => c.length), [3, 3, 1]);
    assert.equal(r.data.length, 7);
  });

  it("pagina quando um pedaço tem mais linhas que o limite", async () => {
    const all = Array.from({ length: 25 }, (_, i) => ({ n: i }));
    const ranges: [number, number][] = [];
    const r = await selectInChunks(
      ["a"],
      async (_chunk, from, to) => {
        ranges.push([from, to]);
        return { data: all.slice(from, to + 1), error: null };
      },
      { pageSize: 10 }
    );
    assert.deepEqual(ranges, [[0, 9], [10, 19], [20, 29]]);
    assert.equal(r.data.length, 25);
  });

  it("devolve o erro e para", async () => {
    const r = await selectInChunks(
      ["a", "b"],
      async () => ({ data: null, error: { message: "URI too long" } }),
      { chunkSize: 1 }
    );
    assert.equal(r.error?.message, "URI too long");
  });

  it("remove ids repetidos", async () => {
    const seen: string[] = [];
    await selectInChunks(["x", "x", "y"], async (chunk) => {
      seen.push(...chunk);
      return { data: [], error: null };
    });
    assert.deepEqual(seen, ["x", "y"]);
  });
});

import { selectAllPages } from "../src/lib/supabase/select-in-chunks";

describe("selectAllPages", () => {
  it("junta todas as páginas", async () => {
    const all = Array.from({ length: 2501 }, (_, i) => i);
    const r = await selectAllPages(async (from, to) => ({
      data: all.slice(from, to + 1),
      error: null,
    }));
    assert.equal(r.data.length, 2501);
  });
});
