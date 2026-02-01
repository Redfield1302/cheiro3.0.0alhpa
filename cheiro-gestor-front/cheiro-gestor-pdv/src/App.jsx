import { useEffect, useMemo, useState } from "react";
import {
  addItem,
  checkout,
  createCart,
  getCart,
  getProducts,
  removeItem,
} from "../lib/pdvApi";

function money(n) {
  const v = Number(n ?? 0);
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

const PAYMENT_METHODS = [
  { label: "Pix", value: "PIX" },
  { label: "Dinheiro", value: "CASH" },
  { label: "Crédito", value: "CREDIT" },
  { label: "Débito", value: "DEBIT" },
];

export default function App() {
  const [products, setProducts] = useState([]);
  const [cartId, setCartId] = useState("");
  const [cart, setCart] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  // checkout modal state
  const [payOpen, setPayOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("PIX");
  const [deliveryFee, setDeliveryFee] = useState(0);

  const total = useMemo(() => Number(cart?.total ?? 0), [cart]);

  async function refreshCart(id = cartId) {
    if (!id) return;
    const c = await getCart(id);
    setCart(c);
  }

  async function init() {
    setErr("");
    setLoading(true);
    try {
      const [p, c] = await Promise.all([getProducts(), createCart()]);
      setProducts(p);
      setCartId(c.cartId);
      setCart({ cartId: c.cartId, items: [], total: 0, status: "OPEN" });
    } catch (e) {
      setErr(String(e.message || e));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    init();
  }, []);

  async function onAddProduct(p) {
    setErr("");
    try {
      await addItem(cartId, {
        productId: p.id,
        quantity: 1,
        unitPrice: Number(p.price),
        notes: null,
      });
      await refreshCart();
    } catch (e) {
      setErr(String(e.message || e));
    }
  }

  async function onRemoveItem(itemId) {
    setErr("");
    try {
      await removeItem(cartId, itemId);
      await refreshCart();
    } catch (e) {
      setErr(String(e.message || e));
    }
  }

  async function onCheckout() {
    setErr("");
    setLoading(true);
    try {
      const resp = await checkout({
        cartId,
        paymentMethod,
        deliveryFee: Number(deliveryFee || 0),
        // customerId: opcional (fazer depois)
        // actorUserId: opcional (depois com login)
      });

      alert(`Venda finalizada! Pedido: ${resp.orderId} | Total: ${money(resp.totalAmount)}`);

      // novo carrinho
      const c = await createCart();
      setCartId(c.cartId);
      setCart({ cartId: c.cartId, items: [], total: 0, status: "OPEN" });
      setPayOpen(false);
      setDeliveryFee(0);
      setPaymentMethod("PIX");
    } catch (e) {
      setErr(String(e.message || e));
    } finally {
      setLoading(false);
    }
  }

  if (loading && !cart) return <div style={{ padding: 16 }}>Carregando...</div>;

  return (
    <div style={{ fontFamily: "system-ui", padding: 16 }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h2 style={{ margin: 0 }}>PDV – Frente de Caixa</h2>
        <button onClick={init}>Novo carrinho</button>
      </header>

      <div style={{ marginTop: 6, opacity: 0.8 }}>
        Cart: <b>{cartId || "-"}</b> | Status: <b>{cart?.status || "-"}</b>
      </div>

      {err && (
        <div style={{ marginTop: 12, padding: 12, border: "1px solid #f99", borderRadius: 8 }}>
          <b>Erro:</b> {err}
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: 16, marginTop: 16 }}>
        {/* Produtos */}
        <section style={{ border: "1px solid #ddd", padding: 12, borderRadius: 10 }}>
          <h3 style={{ marginTop: 0 }}>Produtos</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 }}>
            {products.map((p) => (
              <button
                key={p.id}
                onClick={() => onAddProduct(p)}
                style={{
                  textAlign: "left",
                  padding: 12,
                  border: "1px solid #ccc",
                  borderRadius: 12,
                  cursor: "pointer",
                }}
              >
                <div style={{ fontWeight: 700 }}>{p.name}</div>
                <div style={{ opacity: 0.8 }}>{p.category || ""}</div>
                <div style={{ marginTop: 6 }}>{money(p.price)}</div>
              </button>
            ))}
            {products.length === 0 && <div>Nenhum produto encontrado.</div>}
          </div>
        </section>

        {/* Carrinho */}
        <aside style={{ border: "1px solid #ddd", padding: 12, borderRadius: 10 }}>
          <h3 style={{ marginTop: 0 }}>Comanda</h3>

          {cart?.items?.length ? (
            <div style={{ display: "grid", gap: 10 }}>
              {cart.items.map((it) => (
                <div
                  key={it.id}
                  style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>
                      {it.name} <span style={{ opacity: 0.8 }}>x{it.quantity}</span>
                    </div>
                    <div style={{ opacity: 0.8 }}>
                      {money(it.unitPrice)} — {money(it.totalPrice ?? (it.unitPrice * it.quantity))}
                    </div>
                  </div>
                  <button onClick={() => onRemoveItem(it.id)} title="Remover">
                    🗑️
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ opacity: 0.7 }}>Adicione produtos para começar.</div>
          )}

          <hr style={{ margin: "12px 0" }} />
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <b>Total</b>
            <b>{money(total)}</b>
          </div>

          <button
            onClick={() => setPayOpen(true)}
            disabled={!cart?.items?.length}
            style={{
              marginTop: 12,
              width: "100%",
              padding: 12,
              borderRadius: 12,
              cursor: cart?.items?.length ? "pointer" : "not-allowed",
            }}
          >
            Finalizar / Pagamento
          </button>
        </aside>
      </div>

      {/* Modal simples de pagamento */}
      {payOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,.4)",
            display: "grid",
            placeItems: "center",
            padding: 16,
          }}
        >
          <div style={{ background: "white", width: "min(520px, 100%)", borderRadius: 14, padding: 16 }}>
            <h3 style={{ marginTop: 0 }}>Pagamento</h3>

            <div style={{ display: "grid", gap: 10 }}>
              <label>
                <div>Forma de pagamento</div>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  style={{ width: "100%", padding: 10, borderRadius: 10 }}
                >
                  {PAYMENT_METHODS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <div>Taxa de entrega (opcional)</div>
                <input
                  type="number"
                  value={deliveryFee}
                  onChange={(e) => setDeliveryFee(e.target.value)}
                  style={{ width: "100%", padding: 10, borderRadius: 10 }}
                />
              </label>

              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <b>Total atual</b>
                <b>{money(total + Number(deliveryFee || 0))}</b>
              </div>

              <div style={{ display: "flex", gap: 10, marginTop: 10 }}>
                <button
                  onClick={() => setPayOpen(false)}
                  style={{ flex: 1, padding: 12, borderRadius: 12 }}
                  disabled={loading}
                >
                  Voltar
                </button>
                <button
                  onClick={onCheckout}
                  style={{ flex: 1, padding: 12, borderRadius: 12 }}
                  disabled={loading}
                >
                  {loading ? "Processando..." : "Confirmar"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
