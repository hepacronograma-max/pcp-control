import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calcularTemposEtapas, diasEntre, type ItemTempos } from "../src/lib/kpi/tempos-etapas";

function item(p: Partial<ItemTempos>): ItemTempos {
  return {
    item_id: p.item_id ?? "i1",
    order_id: p.order_id ?? "o1",
    line_id: p.line_id ?? "L1",
    line_name: p.line_name ?? "MULTIBOLSA",
    created_at: p.created_at ?? null,
    almox_supplied_at: p.almox_supplied_at ?? null,
    almox_supplied_auto: p.almox_supplied_auto ?? false,
    production_started_at: p.production_started_at ?? null,
    completed_at: p.completed_at ?? null,
    order_finished_at: p.order_finished_at ?? null,
    invoiced_at: p.invoiced_at ?? null,
  };
}

describe("diasEntre", () => {
  it("conta dias corridos", () => {
    assert.equal(diasEntre("2026-12-01T00:00:00Z", "2026-12-03T12:00:00Z"), 2.5);
  });
  it("ignora data faltando ou fora de ordem", () => {
    assert.equal(diasEntre(null, "2026-12-03"), null);
    assert.equal(diasEntre("2026-12-05", "2026-12-03"), null);
  });
});

describe("calcularTemposEtapas", () => {
  const completo = item({
    created_at: "2026-12-01T08:00:00Z",
    almox_supplied_at: "2026-12-03T08:00:00Z",
    production_started_at: "2026-12-04T08:00:00Z",
    completed_at: "2026-12-05T08:00:00Z",
    order_finished_at: "2026-12-06T08:00:00Z",
    invoiced_at: "2026-12-08T08:00:00Z",
  });

  it("calcula cada etapa de um item completo", () => {
    const r = calcularTemposEtapas([completo], { hoje: new Date("2026-12-10") });
    const e = r.geral.etapas;
    assert.equal(e.ate_abastecer.media, 2);
    assert.equal(e.abastecido_inicio.media, 1);
    assert.equal(e.producao.media, 1);
    assert.equal(e.fim_pedido.media, 1);
    assert.equal(e.pedido_faturado.media, 2);
    assert.equal(e.total_item.media, 4);
  });

  it("abastecimento automático (fim de produção) não conta como abastecido", () => {
    const r = calcularTemposEtapas([{ ...completo, almox_supplied_auto: true }]);
    assert.equal(r.geral.etapas.ate_abastecer.n, 0);
    assert.equal(r.geral.etapas.abastecido_inicio.n, 0);
    assert.equal(r.geral.etapas.total_item.n, 1);
  });

  it("faturamento conta uma vez por pedido", () => {
    const r = calcularTemposEtapas([completo, { ...completo, item_id: "i2" }]);
    assert.equal(r.geral.etapas.pedido_faturado.n, 1);
    assert.equal(r.geral.etapas.total_item.n, 2);
  });

  it("agrupa por linha e calcula mediana", () => {
    const a = item({ line_id: "A", line_name: "ABSOLUTO", created_at: "2026-12-01", completed_at: "2026-12-02" });
    const b = item({ item_id: "i2", line_id: "A", line_name: "ABSOLUTO", created_at: "2026-12-01", completed_at: "2026-12-04" });
    const c = item({ item_id: "i3", line_id: "A", line_name: "ABSOLUTO", created_at: "2026-12-01", completed_at: "2026-12-11" });
    const r = calcularTemposEtapas([a, b, c]);
    assert.equal(r.porLinha.length, 1);
    assert.equal(r.porLinha[0]!.line_name, "ABSOLUTO");
    assert.equal(r.porLinha[0]!.etapas.total_item.mediana, 3);
    assert.equal(r.porLinha[0]!.etapas.total_item.media, 4.7);
  });

  it("adesão ao botão ▶ só conta itens finalizados depois da data de lançamento", () => {
    const antigo = item({ completed_at: "2026-11-20T10:00:00Z" });
    const semInicio = item({ item_id: "i2", completed_at: "2026-12-11T10:00:00Z" });
    const comInicio = item({
      item_id: "i3",
      production_started_at: "2026-12-11T08:00:00Z",
      completed_at: "2026-12-11T10:00:00Z",
    });
    const r = calcularTemposEtapas([antigo, semInicio, comInicio], { inicioDesde: "2026-12-10T00:00:00Z" });
    assert.deepEqual(r.adesaoInicio, { finalizados: 2, comInicio: 1, percentual: 50 });
  });

  it("evolução mensal cobre os últimos meses, inclusive vazios", () => {
    const r = calcularTemposEtapas(
      [item({ created_at: "2026-11-01T12:00:00Z", completed_at: "2026-11-11T12:00:00Z" })],
      { meses: 3, hoje: new Date(2026, 11, 10) }
    );
    assert.deepEqual(r.porMes.map((m) => m.mes), ["2026-10", "2026-11", "2026-12"]);
    assert.equal(r.porMes[1]!.media, 10);
    assert.equal(r.porMes[2]!.n, 0);
  });
});
