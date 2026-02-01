const express = require('express');
const router = express.Router();
const { PrismaClient, OrderStatus } = require('@prisma/client');

const prisma = new PrismaClient();

/**
 * GET /api/financial/dashboard
 * Retorna resumo financeiro do dia/período
 */
router.get('/dashboard', async (req, res) => {
  try {
    const { tenantId, startDate, endDate } = req.query;

    if (!tenantId) {
      return res.status(400).json({ error: 'tenantId é obrigatório' });
    }

    const start = startDate ? new Date(startDate) : new Date(new Date().setHours(0, 0, 0, 0));
    const end = endDate ? new Date(endDate) : new Date();

    // Buscar pedidos confirmados no período
    const orders = await prisma.order.findMany({
      where: {
        tenantId: tenantId,
        status: OrderStatus.CONFIRMED,
        createdAt: {
          gte: start,
          lte: end
        }
      },
      include: {
        payments: true,
        items: {
          include: {
            product: true
          }
        }
      }
    });

    // Calcular métricas
    const totalRevenue = orders.reduce((sum, order) => sum + order.total, 0);
    const totalCost = orders.reduce((sum, order) => {
      return sum + order.items.reduce((itemSum, item) => {
        return itemSum + ((item.product?.cost || 0) * item.quantity);
      }, 0);
    }, 0);
    const grossProfit = totalRevenue - totalCost;
    const profitMargin = totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0;

    // Agrupar por método de pagamento
    const paymentsByMethod = {};
    orders.forEach(order => {
      order.payments.forEach(payment => {
        if (!paymentsByMethod[payment.method]) {
          paymentsByMethod[payment.method] = 0;
        }
        paymentsByMethod[payment.method] += payment.amount;
      });
    });

    // Calcular taxas de cartão
    const creditCardFee = (paymentsByMethod['CREDIT'] || 0) * 0.0399;
    const debitCardFee = (paymentsByMethod['DEBIT'] || 0) * 0.0399;
    const totalCardFees = creditCardFee + debitCardFee;

    res.json({
      period: {
        start,
        end
      },
      summary: {
        totalOrders: orders.length,
        totalRevenue,
        totalCost,
        grossProfit,
        profitMargin: profitMargin.toFixed(2),
        cardFees: totalCardFees.toFixed(2),
        netProfit: (grossProfit - totalCardFees).toFixed(2)
      },
      paymentMethods: paymentsByMethod,
      orders: orders.length
    });
  } catch (error) {
    console.error('Erro ao buscar dashboard financeiro:', error);
    res.status(500).json({ error: 'Erro ao buscar dashboard financeiro' });
  }
});

/**
 * GET /api/financial/sales-by-category
 * Retorna vendas agrupadas por categoria de produto
 */
router.get('/sales-by-category', async (req, res) => {
  try {
    const { tenantId, startDate, endDate } = req.query;

    if (!tenantId) {
      return res.status(400).json({ error: 'tenantId é obrigatório' });
    }

    const start = startDate ? new Date(startDate) : new Date(new Date().setHours(0, 0, 0, 0));
    const end = endDate ? new Date(endDate) : new Date();

    const orders = await prisma.order.findMany({
      where: {
        tenantId: tenantId,
        status: OrderStatus.CONFIRMED,
        createdAt: {
          gte: start,
          lte: end
        }
      },
      include: {
        items: {
          include: {
            product: true
          }
        }
      }
    });

    // Agrupar por categoria
    const salesByCategory = {};
    orders.forEach(order => {
      order.items.forEach(item => {
        const category = item.product.category || 'Sem categoria';
        if (!salesByCategory[category]) {
          salesByCategory[category] = {
            category,
            quantity: 0,
            revenue: 0,
            cost: 0,
            profit: 0
          };
        }
        salesByCategory[category].quantity += item.quantity;
        salesByCategory[category].revenue += item.totalPrice;
        salesByCategory[category].cost += item.product.cost * item.quantity;
        salesByCategory[category].profit = salesByCategory[category].revenue - salesByCategory[category].cost;
      });
    });

    res.json(Object.values(salesByCategory));
  } catch (error) {
    console.error('Erro ao buscar vendas por categoria:', error);
    res.status(500).json({ error: 'Erro ao buscar vendas por categoria' });
  }
});

/**
 * GET /api/financial/top-products
 * Retorna produtos mais vendidos
 */
router.get('/top-products', async (req, res) => {
  try {
    const { tenantId, startDate, endDate, limit = 10 } = req.query;

    if (!tenantId) {
      return res.status(400).json({ error: 'tenantId é obrigatório' });
    }

    const start = startDate ? new Date(startDate) : new Date(new Date().setHours(0, 0, 0, 0));
    const end = endDate ? new Date(endDate) : new Date();

    const orders = await prisma.order.findMany({
      where: {
        tenantId: tenantId,
        status: OrderStatus.CONFIRMED,
        createdAt: {
          gte: start,
          lte: end
        }
      },
      include: {
        items: {
          include: {
            product: true
          }
        }
      }
    });

    // Agrupar por produto
    const productSales = {};
    orders.forEach(order => {
      order.items.forEach(item => {
        if (!productSales[item.productId]) {
          productSales[item.productId] = {
            productId: item.productId,
            name: item.product.name,
            category: item.product.category,
            quantity: 0,
            revenue: 0,
            cost: 0
          };
        }
        productSales[item.productId].quantity += item.quantity;
        productSales[item.productId].revenue += item.totalPrice;
        productSales[item.productId].cost += item.product.cost * item.quantity;
      });
    });

    // Ordenar por quantidade vendida e limitar
    const topProducts = Object.values(productSales)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, parseInt(limit));

    res.json(topProducts);
  } catch (error) {
    console.error('Erro ao buscar produtos mais vendidos:', error);
    res.status(500).json({ error: 'Erro ao buscar produtos mais vendidos' });
  }
});

/**
 * GET /api/financial/cash-register
 * Retorna informações do caixa
 */
router.get('/cash-register', async (req, res) => {
  try {
    const { tenantId } = req.query;

    if (!tenantId) {
      return res.status(400).json({ error: 'tenantId é obrigatório' });
    }

    // Buscar caixa aberto
    const openCashRegister = await prisma.cashRegister.findFirst({
      where: {
        tenantId: tenantId,
        closedAt: null
      },
      orderBy: {
        openedAt: 'desc'
      }
    });

    if (!openCashRegister) {
      return res.json({
        status: 'closed',
        message: 'Nenhum caixa aberto'
      });
    }

    // Buscar vendas desde abertura do caixa
    const orders = await prisma.order.findMany({
      where: {
        tenantId: tenantId,
        status: OrderStatus.CONFIRMED,
        createdAt: {
          gte: openCashRegister.openedAt
        }
      },
      include: {
        payments: true
      }
    });

    // Agrupar por método de pagamento
    const paymentsByMethod = {};
    orders.forEach(order => {
      order.payments.forEach(payment => {
        if (!paymentsByMethod[payment.method]) {
          paymentsByMethod[payment.method] = 0;
        }
        paymentsByMethod[payment.method] += payment.amount;
      });
    });

    const totalAmount = Object.values(paymentsByMethod).reduce((a, b) => a + b, 0);

    res.json({
      status: 'open',
      cashRegisterId: openCashRegister.id,
      openedAt: openCashRegister.openedAt,
      openingAmount: openCashRegister.openingAmount,
      totalSales: totalAmount,
      expectedAmount: openCashRegister.openingAmount + totalAmount,
      paymentsByMethod,
      ordersCount: orders.length
    });
  } catch (error) {
    console.error('Erro ao buscar caixa:', error);
    res.status(500).json({ error: 'Erro ao buscar caixa' });
  }
});

/**
 * POST /api/financial/cash-register/open
 * Abre um novo caixa
 */
router.post('/cash-register/open', async (req, res) => {
  try {
    const { tenantId, userId, openingAmount } = req.body;

    if (!tenantId || !userId) {
      return res.status(400).json({
        error: 'tenantId e userId são obrigatórios'
      });
    }

    const cashRegister = await prisma.cashRegister.create({
      data: {
        tenantId,
        userId,
        openedAt: new Date(),
        openingAmount: openingAmount || 0
      }
    });

    res.status(201).json({
      message: 'Caixa aberto com sucesso',
      cashRegister
    });
  } catch (error) {
    console.error('Erro ao abrir caixa:', error);
    res.status(500).json({ error: 'Erro ao abrir caixa' });
  }
});

/**
 * POST /api/financial/cash-register/:id/close
 * Fecha um caixa
 */
router.post('/cash-register/:id/close', async (req, res) => {
  try {
    const { id } = req.params;
    const { closingAmount } = req.body;

    if (!closingAmount) {
      return res.status(400).json({
        error: 'closingAmount é obrigatório'
      });
    }

    const cashRegister = await prisma.cashRegister.update({
      where: { id },
      data: {
        closedAt: new Date(),
        closingAmount
      }
    });

    // Buscar vendas do período
    const orders = await prisma.order.findMany({
      where: {
        createdAt: {
          gte: cashRegister.openedAt,
          lte: cashRegister.closedAt
        },
        status: OrderStatus.CONFIRMED
      },
      include: {
        payments: true
      }
    });

    const totalSales = orders.reduce((sum, order) => sum + order.total, 0);
    const expectedAmount = cashRegister.openingAmount + totalSales;
    const difference = closingAmount - expectedAmount;

    res.json({
      message: 'Caixa fechado com sucesso',
      cashRegister,
      summary: {
        openingAmount: cashRegister.openingAmount,
        totalSales,
        expectedAmount,
        closingAmount,
        difference,
        status: difference === 0 ? 'OK' : difference > 0 ? 'Sobra' : 'Falta'
      }
    });
  } catch (error) {
    console.error('Erro ao fechar caixa:', error);
    res.status(500).json({ error: 'Erro ao fechar caixa' });
  }
});

/**
 * GET /api/financial/daily-report
 * Retorna relatório diário completo
 */
router.get('/daily-report', async (req, res) => {
  try {
    const { tenantId, date } = req.query;

    if (!tenantId) {
      return res.status(400).json({ error: 'tenantId é obrigatório' });
    }

    const reportDate = date ? new Date(date) : new Date();
    const startOfDay = new Date(reportDate.setHours(0, 0, 0, 0));
    const endOfDay = new Date(reportDate.setHours(23, 59, 59, 999));

    // Buscar todos os pedidos do dia
    const orders = await prisma.order.findMany({
      where: {
        tenantId: tenantId,
        status: OrderStatus.CONFIRMED,
        createdAt: {
          gte: startOfDay,
          lte: endOfDay
        }
      },
      include: {
        items: {
          include: {
            product: true
          }
        },
        payments: true
      }
    });

    // Calcular métricas
    const totalRevenue = orders.reduce((sum, order) => sum + order.total, 0);
    const totalCost = orders.reduce((sum, order) => {
      return sum + order.items.reduce((itemSum, item) => {
        return itemSum + ((item.product?.cost || 0) * item.quantity);
      }, 0);
    }, 0);

    // Agrupar por hora
    const salesByHour = {};
    for (let i = 0; i < 24; i++) {
      salesByHour[i] = { hour: i, orders: 0, revenue: 0 };
    }

    orders.forEach(order => {
      const hour = order.createdAt.getHours();
      salesByHour[hour].orders += 1;
      salesByHour[hour].revenue += order.total;
    });

    res.json({
      date: reportDate.toISOString().split('T')[0],
      summary: {
        totalOrders: orders.length,
        totalRevenue: totalRevenue.toFixed(2),
        totalCost: totalCost.toFixed(2),
        grossProfit: (totalRevenue - totalCost).toFixed(2),
        profitMargin: totalRevenue > 0 ? ((totalRevenue - totalCost) / totalRevenue * 100).toFixed(2) : 0
      },
      salesByHour: Object.values(salesByHour),
      paymentMethods: orders.reduce((acc, order) => {
        order.payments.forEach(payment => {
          if (!acc[payment.method]) acc[payment.method] = 0;
          acc[payment.method] += payment.amount;
        });
        return acc;
      }, {})
    });
  } catch (error) {
    console.error('Erro ao gerar relatório diário:', error);
    res.status(500).json({ error: 'Erro ao gerar relatório diário' });
  }
});

module.exports = router;
