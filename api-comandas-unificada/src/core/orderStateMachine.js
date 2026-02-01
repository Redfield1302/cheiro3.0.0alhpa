// src/core/orderStateMachine.js
// Regra única para transições de estado + efeitos colaterais (estoque/financeiro/eventos)

const { OrderStatus, InventoryMovementType, PaymentStatus } = require("@prisma/client");

/**
 * Mapa de transições permitidas.
 * (simples e explícito para não virar if caótico)
 */
const ALLOWED = {
  [OrderStatus.OPEN]: new Set([OrderStatus.CONFIRMED, OrderStatus.CANCELED]),
  [OrderStatus.CONFIRMED]: new Set([OrderStatus.PREPARING, OrderStatus.CANCELED]),
  [OrderStatus.PREPARING]: new Set([OrderStatus.READY]),
  [OrderStatus.READY]: new Set([OrderStatus.DISPATCHED, OrderStatus.DELIVERED]),
  [OrderStatus.DISPATCHED]: new Set([OrderStatus.DELIVERED]),
  [OrderStatus.DELIVERED]: new Set([]),
  [OrderStatus.CANCELED]: new Set([]),
};

function assertTransition(from, to) {
  const allowed = ALLOWED[from];
  if (!allowed || !allowed.has(to)) {
    const msg = `Transição inválida: ${from} -> ${to}`;
    const err = new Error(msg);
    err.code = "INVALID_TRANSITION";
    throw err;
  }
}

/**
 * Aplica (ou reverte) estoque usando a ficha técnica (RecipeItem).
 * IMPORTANTE: aqui assume que a receita é por 1 unidade de produto.
 */
async function applyStockForOrder(tx, order, direction /* 'DEDUCT' | 'RESTOCK' */) {
  // Carrega itens com produto e receita
  const full = await tx.order.findUnique({
    where: { id: order.id },
    include: {
      items: {
        include: {
          product: { include: { recipeItems: true } },
        },
      },
    },
  });

  if (!full) return;

  for (const item of full.items) {
    const recipe = item.product?.recipeItems || [];
    if (recipe.length === 0) continue;

    for (const r of recipe) {
      const qty = r.quantity * item.quantity;
      const movementType =
        direction === "DEDUCT" ? InventoryMovementType.OUT : InventoryMovementType.IN;

      // movimento
      await tx.inventoryMovement.create({
        data: {
          itemId: r.inventoryItemId,
          type: movementType,
          quantity: qty,
          reason: direction === "DEDUCT" ? "ORDER_CONFIRMED" : "ORDER_CANCELED",
          meta: {
            orderId: order.id,
            productId: item.productId,
            orderItemId: item.id,
          },
        },
      });

      // atualiza saldo
      await tx.inventoryItem.update({
        where: { id: r.inventoryItemId },
        data: {
          quantity:
            direction === "DEDUCT"
              ? { decrement: qty }
              : { increment: qty },
        },
      });
    }
  }
}

/**
 * Cria um evento padronizado no pedido.
 */
async function addEvent(tx, orderId, type, payload) {
  await tx.orderEvent.create({
    data: {
      orderId,
      type,
      payload: payload ?? null,
    },
  });
}

/**
 * Transiciona o pedido com validação e efeitos colaterais.
 * Use SEMPRE isso nas rotas (PDV, cozinha, bot, delivery).
 */
async function transitionOrderState(tx, { orderId, toStatus, actorUserId, reason, extraPayload }) {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: { payments: true },
  });

  if (!order) {
    const err = new Error("Pedido não encontrado");
    err.code = "ORDER_NOT_FOUND";
    throw err;
  }

  const fromStatus = order.status;
  assertTransition(fromStatus, toStatus);

  // efeitos antes
  if (toStatus === OrderStatus.CANCELED) {
    // se já havia pagamento, marca como cancelado/refund (dependendo do seu fluxo)
    if (order.payments?.length) {
      await tx.payment.updateMany({
        where: { orderId },
        data: { status: PaymentStatus.CANCELED },
      });
    }

    // se estava confirmado ou além, repõe estoque
    if ([OrderStatus.CONFIRMED, OrderStatus.PREPARING, OrderStatus.READY, OrderStatus.DISPATCHED].includes(fromStatus)) {
      await applyStockForOrder(tx, order, "RESTOCK");
      await addEvent(tx, orderId, "STOCK_RESTOCKED", { fromStatus, reason });
    }
  }

  // atualiza status
  const updated = await tx.order.update({
    where: { id: orderId },
    data: { status: toStatus },
  });

  // eventos
  await addEvent(tx, orderId, "STATUS_CHANGED", {
    from: fromStatus,
    to: toStatus,
    actorUserId: actorUserId ?? null,
    reason: reason ?? null,
    ...extraPayload,
  });

  // efeitos depois
  if (toStatus === OrderStatus.CONFIRMED) {
    await applyStockForOrder(tx, updated, "DEDUCT");
    await addEvent(tx, orderId, "STOCK_DEDUCTED", {});
  }

  return updated;
}

module.exports = {
  transitionOrderState,
  assertTransition,
  ALLOWED,
};
