import { useEffect, useState } from "react";
import { createInventoryItem, listInventoryItems, createProduct } from "../lib/pdvApi";

export default function InventorySetup() {
  const [tenantId, setTenantId] = useState(localStorage.getItem("tenantId") || "as");

  const [items, setItems] = useState([]);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  // insumo form
  const [iname, setIname] = useState("Mussarela");
  const [unit, setUnit] = useState("g");
  const [cost, setCost] = useState("0.06");
  const [qty, setQty] = useState("5000");
  const [min, setMin] = useState("1000");

  // product form
  const [pname, setPname] = useState("Pizza Calabresa");
  const [cat, setCat] = useState("Pizzas");
  const [price, setPrice] = useState("49.90");

  async function refresh() {
    setErr(""); setMsg("");
    try {
      const data = await listInventoryItems(tenantId);
      setItems(Array.isArray(data) ? data : []);
    } catch (e) {
      setErr(e.message);
    }
  }

  useEffect(() => { refresh(); }, [tenantId]);

  async function addInsumo(e) {
    e.preventDefault();
    setErr(""); setMsg("");
    try {
      await createInventoryItem({
        tenantId,
        name: iname,
        unit,
        cost: Number(cost),
        quantity: Number(qty),
        minimum: Number(min),
      });
      setMsg("Insumo criado!");
      await refresh();
    } catch (e2) {
      setErr(e2.message);
    }
  }

  async function addProduct(e) {
    e.preventDefault();
    setErr(""); setMsg("");
    try {
      const resp = await createProduct({
        tenantId,
        name: pname,
        category: cat,
        price: Number(price),
        active: true,
      });
      setMsg(`Produto criado: ${resp?.product?.id || "ok"}`);
    } catch (e2) {
      setErr(e2.message);
    }
  }

  return (
    <div style={{ padding: 16, fontFamily: "system-ui" }}>
      <h2>2) Cadastro de Insumos e Produtos</h2>

      <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 12 }}>
        <label>tenantId:</label>
        <input value={tenantId} onChange={(e) => setTenantId(e.target.value)} style={{ padding: 8, minWidth: 260 }} />
        <button onClick={() => { localStorage.setItem("tenantId", tenantId); refresh(); }}>Salvar tenantId</button>
      </div>

      {msg && <div style={{ marginBottom: 10, padding: 10, border: "1px solid #9f9" }}>{msg}</div>}
      {err && <div style={{ marginBottom: 10, padding: 10, border: "1px solid #f99" }}>Erro: {err}</div>}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <section style={{ border: "1px solid #ddd", padding: 12 }}>
          <h3>Insumos (InventoryItem)</h3>
          <form onSubmit={addInsumo} style={{ display: "grid", gap: 8 }}>
            <input placeholder="Nome" value={iname} onChange={(e) => setIname(e.target.value)} style={{ padding: 10 }} />
            <select value={unit} onChange={(e) => setUnit(e.target.value)} style={{ padding: 10 }}>
              <option value="g">g</option>
              <option value="kg">kg</option>
              <option value="un">un</option>
              <option value="ml">ml</option>
              <option value="l">l</option>
            </select>
            <input placeholder="Custo por unidade" value={cost} onChange={(e) => setCost(e.target.value)} style={{ padding: 10 }} />
            <input placeholder="Quantidade inicial" value={qty} onChange={(e) => setQty(e.target.value)} style={{ padding: 10 }} />
            <input placeholder="Mínimo" value={min} onChange={(e) => setMin(e.target.value)} style={{ padding: 10 }} />
            <button style={{ padding: 12 }}>Salvar insumo</button>
          </form>

          <hr style={{ margin: "12px 0" }} />
          <button onClick={refresh}>Recarregar lista</button>

          <div style={{ marginTop: 10, display: "grid", gap: 6 }}>
            {items.map((it) => (
              <div key={it.id} style={{ border: "1px solid #eee", padding: 8 }}>
                <b>{it.name}</b> — {it.quantity} {it.unit} — custo: {it.cost}
                <div style={{ opacity: 0.7, fontSize: 12 }}>{it.id}</div>
              </div>
            ))}
            {items.length === 0 && <div style={{ opacity: 0.7 }}>Nenhum insumo ainda.</div>}
          </div>
        </section>

        <section style={{ border: "1px solid #ddd", padding: 12 }}>
          <h3>Produtos (Product)</h3>
          <form onSubmit={addProduct} style={{ display: "grid", gap: 8 }}>
            <input placeholder="Nome" value={pname} onChange={(e) => setPname(e.target.value)} style={{ padding: 10 }} />
            <input placeholder="Categoria" value={cat} onChange={(e) => setCat(e.target.value)} style={{ padding: 10 }} />
            <input placeholder="Preço de venda" value={price} onChange={(e) => setPrice(e.target.value)} style={{ padding: 10 }} />
            <button style={{ padding: 12 }}>Salvar produto</button>
          </form>

          <p style={{ opacity: 0.75, marginTop: 12 }}>
            Próximo upgrade: montar a ficha técnica (RecipeItem) escolhendo insumos e quantidades.
          </p>
        </section>
      </div>
    </div>
  );
}
