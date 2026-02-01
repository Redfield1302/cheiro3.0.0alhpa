const express = require("express");
const { PrismaClient } = require("@prisma/client");
const handlebars = require("handlebars");
const fs = require("fs");
const path = require("path");

const router = express.Router();
const prisma = new PrismaClient();

// Carregar o template de impressão
const printTemplatePath = path.join(__dirname, "../templates/print_order.html");
let compiledPrintTemplate;
try {
    const printTemplateSource = fs.readFileSync(printTemplatePath, "utf8");
    compiledPrintTemplate = handlebars.compile(printTemplateSource);
} catch (err) {
    console.warn("Template de impressão não encontrado em:", printTemplatePath);
}

/**
 * Função auxiliar para formatar datas
 */
function formatDateTime(dateString) {
    const date = new Date(dateString);
    return date.toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });
}

/**
 * GET /api/orders
 * Retorna todos os pedidos com seus itens, modificadores, cliente e endereço
 */
router.get("/", async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        if (!tenantId) return res.status(400).json({ error: "Tenant ID obrigatório" });
        
        const orders = await prisma.order.findMany({
            where: { tenantId },
            include: {
                items: {
                    include: {
                        modifiers: true
                    }
                },
                customer: true,
                address: true,
                delivery: true,
                payments: true,
                events: true
            },
            orderBy: {
                createdAt: 'desc'
            }
        });

        res.json(orders);
    } catch (error) {
        console.error("Erro ao buscar pedidos:", error);
        res.status(500).json({ 
            error: "Erro ao buscar pedidos",
            message: error.message 
        });
    }
});

/**
 * GET /api/orders/:id
 * Retorna um pedido específico com todos os detalhes
 */
router.get("/:id", async (req, res) => {
    try {
        const { id } = req.params;
        const tenantId = req.headers['x-tenant-id'];

        const order = await prisma.order.findFirst({
            where: { id, tenantId },
            include: {
                items: {
                    include: {
                        modifiers: true
                    }
                },
                customer: true,
                address: true,
                payments: true,
                events: {
                    orderBy: { createdAt: 'desc' }
                }
            }
        });

        if (!order) {
            return res.status(404).json({ error: "Pedido não encontrado" });
        }

        res.json(order);
    } catch (error) {
        console.error("Erro ao buscar pedido:", error);
        res.status(500).json({ 
            error: "Erro ao buscar pedido",
            message: error.message 
        });
    }
});

/**
 * PUT /api/orders/:id/status
 * Atualiza o status de um pedido e registra o evento
 */
router.put("/:id/status", async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;
        const tenantId = req.headers['x-tenant-id'];

        // Validar status (conforme ENUMs planejados)
        const validStatuses = ["OPEN", "CONFIRMED", "PREPARING", "READY", "DISPATCHED", "DELIVERED", "CANCELED"];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ 
                error: "Status inválido",
                validStatuses 
            });
        }

        const existingOrder = await prisma.order.findFirst({
            where: { id, tenantId }
        });

        if (!existingOrder) {
            return res.status(404).json({ error: "Pedido não encontrado" });
        }

        // Atualizar o pedido e criar evento em uma transação
        const [updatedOrder, event] = await prisma.$transaction([
            prisma.order.update({
                where: { id },
                data: { status },
                include: {
                    items: true,
                    customer: true,
                    address: true
                }
            }),
            prisma.orderEvent.create({
                data: {
                    orderId: id,
                    type: "STATUS_CHANGE",
                    payload: JSON.stringify({ from: existingOrder.status, to: status })
                }
            })
        ]);

        console.log(`Pedido ${id} atualizado para status: ${status}`);
        res.json(updatedOrder);

    } catch (error) {
        console.error("Erro ao atualizar status do pedido:", error);
        res.status(500).json({ 
            error: "Erro ao atualizar status",
            message: error.message 
        });
    }
});

/**
 * POST /api/orders
 * Cria um novo pedido (PDV ou Integração)
 */
router.post("/", async (req, res) => {
    try {
        const orderData = req.body;
        const tenantId = req.headers['x-tenant-id'];

        if (!tenantId) return res.status(400).json({ error: "Tenant ID obrigatório" });

        // Criação do pedido com transação implícita do Prisma
        const newOrder = await prisma.order.create({
            data: {
                tenantId,
                source: orderData.source || "PDV",
                status: orderData.status || "OPEN",
                total: orderData.total,
                customer: orderData.customer ? {
                    connectOrCreate: {
                        where: { 
                            tenantId_phone: {
                                tenantId,
                                phone: orderData.customer.phone
                            }
                        },
                        create: {
                            tenantId,
                            name: orderData.customer.name || "Cliente",
                            phone: orderData.customer.phone,
                            document: orderData.customer.document
                        }
                    }
                } : undefined,
                address: orderData.address ? {
                    create: {
                        tenantId,
                        street: orderData.address.street,
                        number: orderData.address.number,
                        complement: orderData.address.complement,
                        neighborhood: orderData.address.neighborhood,
                        city: orderData.address.city,
                        state: orderData.address.state,
                        postalCode: orderData.address.postalCode,
                        reference: orderData.address.reference,
                    }
                } : undefined,
                items: {
                    create: orderData.items.map(item => ({
                        name: item.name,
                        quantity: item.quantity,
                        unitPrice: item.unitPrice,
                        totalPrice: item.totalPrice,
                        notes: item.notes,
                        modifiers: item.modifiers ? {
                            create: item.modifiers.map(mod => ({
                                groupName: mod.groupName,
                                name: mod.name,
                                quantity: mod.quantity,
                                price: mod.price
                            }))
                        } : undefined
                    }))
                },
                events: {
                    create: {
                        type: "ORDER_CREATED",
                        payload: JSON.stringify({ source: orderData.source || "PDV" })
                    }
                }
            },
            include: {
                items: true,
                customer: true,
                address: true,
                events: true
            }
        });

        res.status(201).json(newOrder);
    } catch (error) {
        console.error("Erro ao criar pedido:", error);
        res.status(500).json({ 
            error: "Erro ao criar pedido",
            message: error.message 
        });
    }
});

/**
 * GET /api/orders/:id/print
 */
router.get("/:id/print", async (req, res) => {
    try {
        const { id } = req.params;
        const tenantId = req.headers['x-tenant-id'];

        const order = await prisma.order.findFirst({
            where: { id, tenantId },
            include: {
                items: { include: { modifiers: true } },
                customer: true,
                address: true,
                tenant: true,
            }
        });

        if (!order || !compiledPrintTemplate) {
            return res.status(404).send("Comanda não encontrada ou template indisponível");
        }

        const data = {
            id: order.id,
            source: order.source,
            createdAt: formatDateTime(order.createdAt),
            status: order.status,
            total: order.total.toFixed(2),
            customerName: order.customer?.name || "N/A",
            customerPhone: order.customer?.phone || "N/A",
            addressStreet: order.address?.street || "N/A",
            addressNumber: order.address?.number || "S/N",
            addressComplement: order.address?.complement || "",
            addressNeighborhood: order.address?.neighborhood || "N/A",
            addressCity: order.address?.city || "N/A",
            items: order.items.map(item => ({
                ...item,
                totalPrice: item.totalPrice.toFixed(2),
                unitPrice: item.unitPrice.toFixed(2),
                modifiers: item.modifiers.map(mod => ({
                    ...mod,
                    price: mod.price.toFixed(2)
                }))
            })),
            restaurantName: order.tenant?.name || "Estabelecimento",
        };

        const html = compiledPrintTemplate(data);
        res.send(html);
    } catch (error) {
        console.error("Erro ao gerar impressão:", error);
        res.status(500).send("Erro ao gerar impressão.");
    }
});

module.exports = router;
