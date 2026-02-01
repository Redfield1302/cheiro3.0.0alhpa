const TENANT_ID = import.meta.env.VITE_TENANT_ID;

async function req(path, options) {
  const res = await fetch(path, options);
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`${res.status} ${text || res.statusText}`);
  }
  const ct = res.headers.get("content-type") || "";
  return ct.includes("application/json") ? res.json() : res.text();
}

export async function getProducts() {
  return req(`/api/pdv/products?tenantId=${encodeURIComponent(TENANT_ID)}`);
}

export async function createCart() {
  return req(`/api/pdv/cart`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tenantId: TENANT_ID }),
  });
}

export async function getCart(cartId) {
  return req(`/api/pdv/cart/${cartId}`);
}

export async function addItem(cartId, { productId, quantity, unitPrice, notes }) {
  return req(`/api/pdv/cart/${cartId}/items`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId, quantity, unitPrice, notes }),
  });
}

export async function removeItem(cartId, itemId) {
  return req(`/api/pdv/cart/${cartId}/items/${itemId}`, { method: "DELETE" });
}

export async function checkout({ cartId, paymentMethod, customerId, deliveryFee, actorUserId }) {
  return req(`/api/pdv/checkout`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ cartId, paymentMethod, customerId, deliveryFee, actorUserId }),
  });
}

export async function cancelOrder(orderId, { reason, actorUserId } = {}) {
  return req(`/api/pdv/cancel-order/${orderId}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reason, actorUserId }),
  });
}
