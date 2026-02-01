const express = require("express");
const { PrismaClient } = require("@prisma/client");
const jwt = require("jsonwebtoken");

const router = express.Router();
const prisma = new PrismaClient();

const JWT_SECRET = process.env.JWT_SECRET || "your-secret-key-change-in-production";

/**
 * Middleware para autenticar entregadores
 */
const authenticateDeliveryPerson = (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
        return res.status(401).json({ error: "Token não fornecido" });
    }

    const token = authHeader.replace("Bearer ", "");

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        
        if (decoded.type !== "delivery_person") {
            return res.status(403).json({ error: "Acesso negado" });
        }

        req.deliveryPersonId = decoded.id;
        next();
    } catch (error) {
        return res.status(401).json({ error: "Token inválido" });
    }
};

/**
 * GET /api/deliveries/pending
 */
router.get("/pending", authenticateDeliveryPerson, async (req, res) => {
    try {
        const deliveries = await prisma.delivery.findMany({
            where: { status: "PENDING" },
            include: {
                order: {
                    include: {
                        customer: true,
                        address: true,
                        tenant: true,
                    }
                }
            },
            orderBy: { createdAt: "asc" }
        });

        res.json(deliveries);
    } catch (error) {
        console.error("Erro ao buscar entregas pendentes:", error);
        res.status(500).json({ error: "Erro ao buscar entregas pendentes" });
    }
});

/**
 * GET /api/deliveries/my
 */
router.get("/my", authenticateDeliveryPerson, async (req, res) => {
    try {
        const deliveries = await prisma.delivery.findMany({
            where: { deliveryPersonId: req.deliveryPersonId },
            include: {
                order: {
                    include: {
                        customer: true,
                        address: true,
                        tenant: true,
                    }
                }
            },
            orderBy: { createdAt: "desc" }
        });

        res.json(deliveries);
    } catch (error) {
        console.error("Erro ao buscar entregas do entregador:", error);
        res.status(500).json({ error: "Erro ao buscar entregas" });
    }
});

/**
 * POST /api/deliveries/:id/accept
 */
router.post("/:id/accept", authenticateDeliveryPerson, async (req, res) => {
    try {
        const { id } = req.params;

        const delivery = await prisma.delivery.findUnique({
            where: { id },
            include: { order: true }
        });

        if (!delivery || delivery.status !== "PENDING") {
            return res.status(400).json({ error: "Entrega indisponível" });
        }

        const [updatedDelivery] = await prisma.$transaction([
            prisma.delivery.update({
                where: { id },
                data: {
                    deliveryPersonId: req.deliveryPersonId,
                    status: "ASSIGNED"
                },
                include: {
                    order: { include: { customer: true, address: true, tenant: true } },
                    deliveryPerson: true
                }
            }),
            prisma.orderEvent.create({
                data: {
                    orderId: delivery.orderId,
                    type: "DELIVERY_ASSIGNED",
                    payload: JSON.stringify({ deliveryPersonId: req.deliveryPersonId })
                }
            })
        ]);

        res.json(updatedDelivery);
    } catch (error) {
        console.error("Erro ao aceitar entrega:", error);
        res.status(500).json({ error: "Erro ao aceitar entrega" });
    }
});

/**
 * PATCH /api/deliveries/:id/status
 */
router.patch("/:id/status", authenticateDeliveryPerson, async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        const validStatuses = ["ASSIGNED", "PICKED_UP", "DELIVERED", "CANCELED"];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ error: "Status inválido" });
        }

        const delivery = await prisma.delivery.findUnique({ where: { id } });

        if (!delivery || delivery.deliveryPersonId !== req.deliveryPersonId) {
            return res.status(403).json({ error: "Acesso negado" });
        }

        const [updatedDelivery] = await prisma.$transaction([
            prisma.delivery.update({
                where: { id },
                data: { status },
                include: {
                    order: { include: { customer: true, address: true, tenant: true } },
                    deliveryPerson: true
                }
            }),
            prisma.orderEvent.create({
                data: {
                    orderId: delivery.orderId,
                    type: "DELIVERY_STATUS_CHANGE",
                    payload: JSON.stringify({ status })
                }
            }),
            // Se entregue, atualiza o pedido também
            ...(status === "DELIVERED" ? [
                prisma.order.update({
                    where: { id: delivery.orderId },
                    data: { status: "DELIVERED" }
                })
            ] : [])
        ]);

        res.json(updatedDelivery);
    } catch (error) {
        console.error("Erro ao atualizar status da entrega:", error);
        res.status(500).json({ error: "Erro ao atualizar status" });
    }
});

/**
 * POST /api/deliveries
 */
router.post("/", async (req, res) => {
    try {
        const { orderId } = req.body;

        const delivery = await prisma.delivery.create({
            data: {
                orderId,
                status: "PENDING"
            },
            include: {
                order: { include: { customer: true, address: true, tenant: true } }
            }
        });

        res.status(201).json(delivery);
    } catch (error) {
        console.error("Erro ao criar entrega:", error);
        res.status(500).json({ error: "Erro ao criar entrega" });
    }
});

module.exports = router;
