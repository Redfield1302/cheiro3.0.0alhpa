const express = require("express");
const { PrismaClient } = require("@prisma/client");

const router = express.Router();
const prisma = new PrismaClient();

// --- MÓDULO PDV / CAIXA ---

/**
 * POST /api/erp/cash-register/open
 * Abre o caixa para o dia
 */
router.post("/cash-register/open", async (req, res) => {
    try {
        const { userId, openingAmount } = req.body;
        const tenantId = req.headers['x-tenant-id'];

        const cashRegister = await prisma.cashRegister.create({
            data: {
                tenantId,
                userId,
                openedAt: new Date(),
                openingAmount
            }
        });

        res.status(201).json(cashRegister);
    } catch (error) {
        res.status(500).json({ error: "Erro ao abrir caixa" });
    }
});

// --- MÓDULO ESTOQUE ---

/**
 * GET /api/erp/inventory
 * Lista itens do estoque
 */
router.get("/inventory", async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        const items = await prisma.inventoryItem.findMany({
            where: { tenantId },
            include: { movements: { take: 5, orderBy: { createdAt: 'desc' } } }
        });
        res.json(items);
    } catch (error) {
        res.status(500).json({ error: "Erro ao buscar estoque" });
    }
});

/**
 * POST /api/erp/inventory/movement
 * Registra entrada/saída de estoque
 */
router.post("/inventory/movement", async (req, res) => {
    try {
        const { itemId, type, quantity, reason } = req.body;
        
        const [movement, updatedItem] = await prisma.$transaction([
            prisma.inventoryMovement.create({
                data: { itemId, type, quantity, reason }
            }),
            prisma.inventoryItem.update({
                where: { id: itemId },
                data: {
                    quantity: {
                        increment: type === 'IN' ? quantity : -quantity
                    }
                }
            })
        ]);

        res.json({ movement, updatedItem });
    } catch (error) {
        res.status(500).json({ error: "Erro ao registrar movimento de estoque" });
    }
});

// --- MÓDULO FINANCEIRO ---

/**
 * POST /api/erp/payments
 * Registra um pagamento para um pedido
 */
router.post("/payments", async (req, res) => {
    try {
        const { orderId, method, amount } = req.body;

        const payment = await prisma.payment.create({
            data: {
                orderId,
                method,
                amount,
                status: "PAID"
            }
        });

        // Registrar evento no pedido
        await prisma.orderEvent.create({
            data: {
                orderId,
                type: "PAYMENT_RECEIVED",
                payload: JSON.stringify({ method, amount })
            }
        });

        res.status(201).json(payment);
    } catch (error) {
        res.status(500).json({ error: "Erro ao registrar pagamento" });
    }
});

module.exports = router;
