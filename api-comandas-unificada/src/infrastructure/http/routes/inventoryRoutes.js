const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

/**
 * GET /api/inventory/items
 * Retorna todos os insumos do tenant
 */
router.get('/items', async (req, res) => {
  try {
    const { tenantId } = req.query;

    if (!tenantId) {
      return res.status(400).json({ error: 'tenantId é obrigatório' });
    }

    const items = await prisma.inventoryItem.findMany({
      where: { tenantId: tenantId },
      orderBy: { name: 'asc' }
    });

    res.json(items);
  } catch (error) {
    console.error('Erro ao buscar insumos:', error);
    res.status(500).json({ error: 'Erro ao buscar insumos' });
  }
});

/**
 * GET /api/inventory/items/:id
 * Retorna detalhes de um insumo específico
 */
router.get('/items/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const item = await prisma.inventoryItem.findUnique({
      where: { id: id },
      include: {
        movements: {
          orderBy: { createdAt: 'desc' },
          take: 20
        }
      }
    });

    if (!item) {
      return res.status(404).json({ error: 'Insumo não encontrado' });
    }

    res.json(item);
  } catch (error) {
    console.error('Erro ao buscar insumo:', error);
    res.status(500).json({ error: 'Erro ao buscar insumo' });
  }
});

/**
 * POST /api/inventory/items
 * Cria um novo insumo
 */
router.post('/items', async (req, res) => {
  try {
    const { tenantId, name, unit, cost, quantity, minimum } = req.body;

    if (!tenantId || !name || !unit) {
      return res.status(400).json({
        error: 'tenantId, name e unit são obrigatórios'
      });
    }

    const item = await prisma.inventoryItem.create({
      data: {
        tenantId,
        name,
        unit,
        cost: cost || 0,
        quantity: quantity || 0,
        minimum: minimum || 0
      }
    });

    res.status(201).json(item);
  } catch (error) {
    console.error('Erro ao criar insumo:', error);
    res.status(500).json({ error: 'Erro ao criar insumo' });
  }
});

/**
 * PUT /api/inventory/items/:id
 * Atualiza um insumo
 */
router.put('/items/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, unit, cost, minimum } = req.body;

    const item = await prisma.inventoryItem.update({
      where: { id: id },
      data: {
        ...(name && { name }),
        ...(unit && { unit }),
        ...(cost !== undefined && { cost }),
        ...(minimum !== undefined && { minimum })
      }
    });

    res.json(item);
  } catch (error) {
    console.error('Erro ao atualizar insumo:', error);
    res.status(500).json({ error: 'Erro ao atualizar insumo' });
  }
});

/**
 * POST /api/inventory/movements
 * Registra um movimento de estoque (entrada, saída, ajuste)
 */
router.post('/movements', async (req, res) => {
  try {
    const { itemId, type, quantity, reason } = req.body;

    if (!itemId || !type || !quantity) {
      return res.status(400).json({
        error: 'itemId, type e quantity são obrigatórios'
      });
    }

    // Validar tipo de movimento
    if (!['IN', 'OUT', 'ADJUSTMENT'].includes(type)) {
      return res.status(400).json({
        error: 'type deve ser IN, OUT ou ADJUSTMENT'
      });
    }

    // Buscar item
    const item = await prisma.inventoryItem.findUnique({
      where: { id: itemId }
    });

    if (!item) {
      return res.status(404).json({ error: 'Insumo não encontrado' });
    }

    // Calcular nova quantidade
    let newQuantity = item.quantity;
    if (type === 'IN') {
      newQuantity += quantity;
    } else if (type === 'OUT') {
      newQuantity -= quantity;
      if (newQuantity < 0) {
        return res.status(400).json({
          error: 'Quantidade insuficiente em estoque'
        });
      }
    } else if (type === 'ADJUSTMENT') {
      newQuantity = quantity;
    }

    // Registrar movimento
    const movement = await prisma.inventoryMovement.create({
      data: {
        itemId: itemId,
        type: type,
        quantity: quantity,
        reason: reason || null
      }
    });

    // Atualizar quantidade do item
    await prisma.inventoryItem.update({
      where: { id: itemId },
      data: { quantity: newQuantity }
    });

    res.status(201).json({
      movement,
      newQuantity,
      message: `Movimento de ${type} registrado com sucesso`
    });
  } catch (error) {
    console.error('Erro ao registrar movimento:', error);
    res.status(500).json({ error: 'Erro ao registrar movimento' });
  }
});

/**
 * POST /api/inventory/auto-deduct/:orderId
 * Baixa automaticamente os insumos de um pedido finalizado
 */
router.post('/auto-deduct/:orderId', async (req, res) => {
  try {
    const { orderId } = req.params;

    // Buscar pedido com seus itens
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          include: {
            product: {
              include: {
                recipeItems: {
                  include: {
                    inventoryItem: true
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!order) {
      return res.status(404).json({ error: 'Pedido não encontrado' });
    }

    // Processar cada item do pedido
    const deductions = [];
    for (const orderItem of order.items) {
      if (!orderItem.product) continue;

      // Para cada insumo necessário para este produto
      for (const recipeItem of orderItem.product.recipeItems) {
        const quantityToDeduct = recipeItem.quantity * orderItem.quantity;

        // Verificar se há estoque suficiente
        if (recipeItem.inventoryItem.quantity < quantityToDeduct) {
          return res.status(400).json({
            error: `Estoque insuficiente de ${recipeItem.inventoryItem.name}`,
            available: recipeItem.inventoryItem.quantity,
            needed: quantityToDeduct
          });
        }

        // Registrar movimento
        const movement = await prisma.inventoryMovement.create({
          data: {
            itemId: recipeItem.inventoryItemId,
            type: 'OUT',
            quantity: quantityToDeduct,
            reason: `Pedido ${orderId} - ${orderItem.product.name}`
          }
        });

        // Atualizar quantidade
        const newQuantity = recipeItem.inventoryItem.quantity - quantityToDeduct;
        await prisma.inventoryItem.update({
          where: { id: recipeItem.inventoryItemId },
          data: { quantity: newQuantity }
        });

        deductions.push({
          itemName: recipeItem.inventoryItem.name,
          quantityDeducted: quantityToDeduct,
          newQuantity: newQuantity,
          movement
        });
      }
    }

    // Registrar evento no pedido
    await prisma.orderEvent.create({
      data: {
        orderId: orderId,
        type: 'INVENTORY_DEDUCTED',
        payload: JSON.stringify({
          deductions: deductions.length,
          timestamp: new Date().toISOString()
        })
      }
    });

    res.json({
      orderId,
      deductionsCount: deductions.length,
      deductions,
      message: 'Estoque baixado com sucesso'
    });
  } catch (error) {
    console.error('Erro ao baixar estoque:', error);
    res.status(500).json({ error: 'Erro ao baixar estoque' });
  }
});

/**
 * GET /api/inventory/alerts
 * Retorna alertas de estoque baixo
 */
router.get('/alerts', async (req, res) => {
  try {
    const { tenantId } = req.query;

    if (!tenantId) {
      return res.status(400).json({ error: 'tenantId é obrigatório' });
    }

    const alerts = await prisma.inventoryItem.findMany({
      where: {
        tenantId: tenantId,
        quantity: {
          lte: prisma.raw('minimum')
        }
      },
      orderBy: { quantity: 'asc' }
    });

    res.json(alerts);
  } catch (error) {
    console.error('Erro ao buscar alertas:', error);
    res.status(500).json({ error: 'Erro ao buscar alertas' });
  }
});

/**
 * GET /api/inventory/movements
 * Retorna histórico de movimentos de estoque
 */
router.get('/movements', async (req, res) => {
  try {
    const { tenantId, itemId, limit = 100 } = req.query;

    if (!tenantId) {
      return res.status(400).json({ error: 'tenantId é obrigatório' });
    }

    const movements = await prisma.inventoryMovement.findMany({
      where: {
        ...(itemId && { itemId: itemId }),
        item: {
          tenantId: tenantId
        }
      },
      include: {
        item: {
          select: {
            name: true,
            unit: true
          }
        }
      },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit)
    });

    res.json(movements);
  } catch (error) {
    console.error('Erro ao buscar movimentos:', error);
    res.status(500).json({ error: 'Erro ao buscar movimentos' });
  }
});

module.exports = router;
