import { useEffect, useMemo, useState } from "react";
import {
  pdvListProducts,
  pdvCreateCart,
  pdvGetCart,
  pdvAddItem,
  pdvRemoveItem,
  pdvCheckout,
} from "./lib/pdvApi";

function money(n) {
  const v = Number(n ?? 0);
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export default function Pdv() {
  const [tenantId, setTenantId] = useState(localStorage.getItem("tenantId") || "as");
  const [products, setProducts] = useState([]);
  const [cartId, setCartId] = useState("");
  const [cart, setCart] = useState(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState("PIX");

  const total = useMemo(() => Number(cart?.total ?? 0), [cart]);

  async function refreshCart(id = cartId) {
    const c = await pdvGetCart(id);
    setCart(c);
  }

  async function init() {
    setErr("");
    setLoading(true);
    try {
      const ps = await pdvListProducts(tenantId);
      setProducts(ps);

      const c = await pdvCreateCart(tenantId);
      setCartId(c.cartId);
      setCart({ cartId: c.cartId, items: [], total: 0, status: "OPEN" });
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { init(); }, []);

  async function addProduct(p) {
    setErr("");
    try {
      await pdvAddItem(cartId, {
        productId: p.id,
        quantity: 1,
        unitPrice: Number(p.price),
        notes: null,
      });
      await refreshCart();
    } catch (e) {
      setErr(e.message);
    }
  }

  async function removeItem(itemId) {
    setErr("");
    try {
      await pdvRemoveItem(cartId, itemId);
      await refreshCart();
    } catch (e) {
      setErr(e.message);
    }
  }

  async function checkout() {
    setErr("");
    setLoading(true);
    try {
      const resp = await pdvCheckout({
        cartId,
        paymentMethod,
        deliveryFee: 0,
        customerId: null,
        actorUserId: null,
      });
      alert(`Finalizado: ${resp.orderId} | ${money(resp.totalAmount)}`);

      // novo carrinho
      const c = await pdvCreateCart(tenantId);
      setCartId(c.cartId);
      setCart({ cartId: c.cartId, items: [], total: 0, status: "OPEN" });
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  // venda rápida de balcão: usa o primeiro produto (ou você escolhe)
  async function quickSale(p) {
    setErr("");
    setLoading(true);
    try {
      const c = await pdvCreateCart(tenantId);
      await pdvAddItem(c.cartId, {
        productId: p.id,
        quantity: 1,
        unitPrice: Number(p.price),
        notes: "Balcão (rápido)",
      });
      const resp = await pdvCheckout({
        cartId: c.cartId,
        paymentMethod: "CASH",
        deliveryFee: 0,
        customerId: null,
        actorUserId: null,
      });
      alert(`Venda rápida OK: ${resp.orderId} | ${money(resp.totalAmount)}`);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ padding: 16, fontFamily: "system-ui" }}>
      <h2>3) PDV</h2>

      <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 12 }}>
        <label>tenantId:</label>
        <input value={tenantId} onChange={(e) => setTenantId(e.target.value)} style={{ padding: 8, minWidth: 260 }} />
        <button onClick={() => { localStorage.setItem("tenantId", tenantId); init(); }}>Aplicar</button>

        <div style={{ marginLeft: "auto" }}>
          <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} style={{ padding: 8 }}>
            <option value="PIX">PIX</option>
            <option value="CASH">Dinheiro</option>
            <option value="CREDIT">Crédito</option>
            <option value="DEBIT">Débito</option>
          </select>
        </div>
      </div>

      {err && <div style={{ marginBottom: 10, padding: 10, border: "1px solid #f99" }}>Erro: {err}</div>}

      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16 }}>
        <section style={{ border: "1px solid #ddd", padding: 12 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3 style={{ margin: 0 }}>Produtos</h3>
            <button onClick={init} disabled={loading}>Recarregar</button>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginTop: 10 }}>
            {products.map((p) => (
              <div key={p.id} style={{ border: "1px solid #eee", padding: 10 }}>
                <b>{p.name}</b>
                <div style={{ opacity: 0.75 }}>{p.category || ""}</div>
                <div style={{ marginTop: 6 }}>{money(p.price)}</div>

                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  <button onClick={() => addProduct(p)} style={{ flex: 1 }}>Adicionar</button>
                  <button onClick={() => quickSale(p)} title="Venda rápida de balcão" style={{ flex: 1 }}>
                    ⚡ Balcão
                  </button>
                </div>
              </div>
            ))}
            {products.length === 0 && <div style={{ opacity: 0.7 }}>Sem produtos ativos para esse tenant.</div>}
          </div>
        </section>

        <aside style={{ border: "1px solid #ddd", padding: 12 }}>
          <h3>Comanda</h3>
          <div style={{ opacity: 0.7, fontSize: 12 }}>cartId: {cartId || "-"}</div>

          <div style={{ marginTop: 10, display: "grid", gap: 8 }}>
            {cart?.items?.map((it) => (
              <div key={it.id} style={{ border: "1px solid #eee", padding: 8 }}>
                <b>{it.name}</b> x{it.quantity}
                <div style={{ opacity: 0.75 }}>{money(it.totalPrice ?? (it.unitPrice * it.quantity))}</div>
                <button onClick={() => removeItem(it.id)} style={{ marginTop: 6 }}>Remover</button>
              </div>
            ))}
            {!cart?.items?.length && <div style={{ opacity: 0.7 }}>Carrinho vazio.</div>}
          </div>

          <hr style={{ margin: "12px 0" }} />
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <b>Total</b>
            <b>{money(total)}</b>
          </div>

          <button
            onClick={checkout}
            disabled={loading || !cart?.items?.length}
            style={{ width: "100%", padding: 12, marginTop: 12 }}
          >
            {loading ? "Processando..." : "Finalizar venda"}
          </button>
        </aside>
      </div>
    </div>
  );
}
