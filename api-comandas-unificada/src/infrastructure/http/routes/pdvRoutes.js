const express = require('express');
const router = express.Router();
const { PrismaClient, OrderStatus, PaymentStatus, PaymentMethod } = require('@prisma/client');
const { transitionOrderState } = require('../../../core/orderStateMachine');

const prisma = new PrismaClient();

/**
 * GET /api/pdv/products
 * Retorna todos os produtos disponíveis para venda no PDV
 */
router.get('/products', async (req, res) => {
  try {
    const { tenantId } = req.query;

    if (!tenantId) {
      return res.status(400).json({ error: 'tenantId é obrigatório' });
    }

    const products = await prisma.product.findMany({
      where: {
        tenantId: tenantId,
        active: true
      },
      select: {
        id: true,
        name: true,
        price: true,
        cost: true,
        category: true,
        unit: true,
        type: true,
        imageUrl: true
      },
      orderBy: {
        category: 'asc'
      }
    });

    res.json(products);
  } catch (error) {
    console.error('Erro ao buscar produtos:', error);
    res.status(500).json({ error: 'Erro ao buscar produtos' });
  }
});

/**
 * GET /api/pdv/products/:id
 * Retorna detalhes de um produto específico, incluindo a ficha técnica
 */
router.get('/products/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const product = await prisma.product.findUnique({
      where: { id: id },
      include: {
        recipeItems: {
          include: {
            inventoryItem: {
              select: {
                id: true,
                name: true,
                unit: true,
                cost: true,
                quantity: true
              }
            }
          }
        }
      }
    });

    if (!product) {
      return res.status(404).json({ error: 'Produto não encontrado' });
    }

    res.json(product);
  } catch (error) {
    console.error('Erro ao buscar produto:', error);
    res.status(500).json({ error: 'Erro ao buscar produto' });
  }
});

/**
 * POST /api/pdv/cart
 * Cria um novo carrinho (sessão de venda)
 */
router.post('/cart', async (req, res) => {
  try {
    const { tenantId } = req.body;

    if (!tenantId) {
      return res.status(400).json({ error: 'tenantId é obrigatório' });
    }

    // Criar um pedido vazio que será usado como carrinho
    const order = await prisma.order.create({
      data: {
        tenantId: tenantId,
        source: 'PDV',
        status: OrderStatus.OPEN,
        total: 0
      }
    });

    res.json({
      cartId: order.id,
      items: [],
      total: 0
    });
  } catch (error) {
    console.error('Erro ao criar carrinho:', error);
    res.status(500).json({ error: 'Erro ao criar carrinho' });
  }
});

/**
 * POST /api/pdv/cart/:cartId/items
 * Adiciona um item ao carrinho
 */
router.post('/cart/:cartId/items', async (req, res) => {
  try {
    const { cartId } = req.params;
    const { productId, quantity, unitPrice, notes } = req.body;

    if (!productId || !quantity || !unitPrice) {
      return res.status(400).json({ error: 'productId, quantity e unitPrice são obrigatórios' });
    }

    // Verificar se o carrinho existe
    const order = await prisma.order.findUnique({
      where: { id: cartId }
    });

    if (!order) {
      return res.status(404).json({ error: 'Carrinho não encontrado' });
    }

    // Adicionar item ao carrinho
    const orderItem = await prisma.orderItem.create({
      data: {
        orderId: cartId,
        productId: productId,
        name: (await prisma.product.findUnique({ where: { id: productId } })).name,
        quantity: quantity,
        unitPrice: unitPrice,
        totalPrice: unitPrice * quantity,
        notes: notes || null
      }
    });

    // Atualizar total do pedido
    const items = await prisma.orderItem.findMany({
      where: { orderId: cartId }
    });

    const newTotal = items.reduce((sum, item) => sum + item.totalPrice, 0);

    await prisma.order.update({
      where: { id: cartId },
      data: { total: newTotal }
    });

    res.json({
      itemId: orderItem.id,
      cartTotal: newTotal
    });
  } catch (error) {
    console.error('Erro ao adicionar item ao carrinho:', error);
    res.status(500).json({ error: 'Erro ao adicionar item ao carrinho' });
  }
});

/**
 * DELETE /api/pdv/cart/:cartId/items/:itemId
 * Remove um item do carrinho
 */
router.delete('/cart/:cartId/items/:itemId', async (req, res) => {
  try {
    const { cartId, itemId } = req.params;

    // Deletar item
    await prisma.orderItem.delete({
      where: { id: itemId }
    });

    // Atualizar total do pedido
    const items = await prisma.orderItem.findMany({
      where: { orderId: cartId }
    });

    const newTotal = items.reduce((sum, item) => sum + item.totalPrice, 0);

    await prisma.order.update({
      where: { id: cartId },
      data: { total: newTotal }
    });

    res.json({
      success: true,
      cartTotal: newTotal
    });
  } catch (error) {
    console.error('Erro ao remover item do carrinho:', error);
    res.status(500).json({ error: 'Erro ao remover item do carrinho' });
  }
});

/**
 * GET /api/pdv/cart/:cartId
 * Retorna o conteúdo do carrinho
 */
router.get('/cart/:cartId', async (req, res) => {
  try {
    const { cartId } = req.params;

    const order = await prisma.order.findUnique({
      where: { id: cartId },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                category: true
              }
            }
          }
        }
      }
    });

    if (!order) {
      return res.status(404).json({ error: 'Carrinho não encontrado' });
    }

    res.json({
      cartId: order.id,
      items: order.items,
      total: order.total,
      status: order.status
    });
  } catch (error) {
    console.error('Erro ao buscar carrinho:', error);
    res.status(500).json({ error: 'Erro ao buscar carrinho' });
  }
});

/**
 * POST /api/pdv/checkout
 * Finaliza a venda e processa o pagamento (com máquina de estados + estoque)
 *
 * Body:
 * - cartId
 * - paymentMethod: CASH | PIX | CREDIT | DEBIT | MEAL_VOUCHER
 * - customerId? (opcional)
 * - deliveryFee? (opcional)
 * - actorUserId? (opcional; para auditoria)
 */
router.post('/checkout', async (req, res) => {
  try {
    const { cartId, paymentMethod, customerId, deliveryFee, actorUserId } = req.body;

    if (!cartId || !paymentMethod) {
      return res.status(400).json({ error: 'cartId e paymentMethod são obrigatórios' });
    }

    // valida método (evita typo)
    if (!Object.values(PaymentMethod).includes(paymentMethod)) {
      return res.status(400).json({ error: `paymentMethod inválido: ${paymentMethod}` });
    }

    const result = await prisma.$transaction(async (tx) => {
      // Buscar o pedido completo
      const order = await tx.order.findUnique({
        where: { id: cartId },
        include: { items: true }
      });

      if (!order) {
        return { error: 'Pedido não encontrado', status: 404 };
      }

      if (order.status !== OrderStatus.OPEN) {
        return { error: `Pedido não está OPEN (status atual: ${order.status})`, status: 400 };
      }

      // Calcular total (inclui taxa de entrega)
      const baseTotal = order.total + (deliveryFee || 0);

      // Calcular taxa de cartão se aplicável (ex: 3.99%)
      const cardFeePercentage = 0.0399;
      const isCard = [PaymentMethod.CREDIT, PaymentMethod.DEBIT].includes(paymentMethod);
      const totalAmount = isCard ? baseTotal * (1 + cardFeePercentage) : baseTotal;

      // Atualizar cliente/total antes de confirmar
      await tx.order.update({
        where: { id: cartId },
        data: {
          customerId: customerId || null,
          total: totalAmount
        }
      });

      // Criar registro de pagamento
      await tx.payment.create({
        data: {
          orderId: cartId,
          method: paymentMethod,
          amount: totalAmount,
          status: PaymentStatus.PAID
        }
      });

      // Confirmar pedido (gera STATUS_CHANGED + baixa estoque + eventos)
      const updatedOrder = await transitionOrderState(tx, {
        orderId: cartId,
        toStatus: OrderStatus.CONFIRMED,
        actorUserId: actorUserId || null,
        extraPayload: {
          paymentMethod,
          baseTotal,
          totalAmount,
          deliveryFee: deliveryFee || 0,
          cardFee: isCard ? (totalAmount - baseTotal) : 0
        }
      });

      // Evento específico do pagamento (mantém compatibilidade com o que você já usava)
      await tx.orderEvent.create({
        data: {
          orderId: cartId,
          type: 'PAYMENT_RECEIVED',
          payload: {
            method: paymentMethod,
            baseTotal,
            totalAmount,
            deliveryFee: deliveryFee || 0,
            cardFee: isCard ? (totalAmount - baseTotal) : 0
          }
        }
      });

      return { updatedOrder, totalAmount };
    });

    if (result?.error) {
      return res.status(result.status || 400).json({ error: result.error });
    }

    res.json({
      orderId: result.updatedOrder.id,
      status: result.updatedOrder.status,
      totalAmount: result.totalAmount,
      paymentMethod,
      message: 'Venda finalizada com sucesso'
    });
  } catch (error) {
    console.error('Erro ao finalizar venda:', error);
    const status = error.code === 'INVALID_TRANSITION' ? 400 : 500;
    res.status(status).json({ error: error.message || 'Erro ao finalizar venda' });
  }
});


/**
 * POST /api/pdv/cancel-order/:orderId
 * Cancela um pedido respeitando a máquina de estados.
 *
 * Body:
 * - reason? (opcional)
 * - actorUserId? (opcional)
 */
router.post('/cancel-order/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;
    const { reason, actorUserId } = req.body;

    const updated = await prisma.$transaction(async (tx) => {
      // a transição OPEN -> CANCELED é direta
      // a transição CONFIRMED -> CANCELED faz: estorno (status payment) + repõe estoque
      return transitionOrderState(tx, {
        orderId,
        toStatus: OrderStatus.CANCELED,
        actorUserId: actorUserId || null,
        reason: reason || 'Sem motivo especificado'
      });
    });

    res.json({
      orderId: updated.id,
      status: updated.status,
      message: 'Pedido cancelado com sucesso'
    });
  } catch (error) {
    console.error('Erro ao cancelar pedido:', error);
    const status = error.code === 'INVALID_TRANSITION' ? 400 : 500;
    res.status(status).json({ error: error.message || 'Erro ao cancelar pedido' });
  }
});


module.exports = router;
