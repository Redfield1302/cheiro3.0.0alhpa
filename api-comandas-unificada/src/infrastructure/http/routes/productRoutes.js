const express = require("express");
const { PrismaClient } = require("@prisma/client");

const router = express.Router();
const prisma = new PrismaClient();

/**
 * GET /api/products
 */
router.get("/", async (req, res) => {
    try {
        const tenantId = req.headers['x-tenant-id'];
        if (!tenantId) return res.status(400).json({ error: "Tenant ID obrigatório" });

        const products = await prisma.product.findMany({
            where: { tenantId, active: true },
            include: {
                recipeItems: {
                    include: { inventoryItem: true }
                }
            }
        });

        res.json(products);
    } catch (error) {
        console.error("Erro ao buscar produtos:", error);
        res.status(500).json({ error: "Erro ao buscar produtos" });
    }
});

/**
 * POST /api/products
 */
router.post("/", async (req, res) => {
    try {
        const { name, description, price, category, imageUrl } = req.body;
        const tenantId = req.headers['x-tenant-id'];

        if (!tenantId) return res.status(400).json({ error: "Tenant ID obrigatório" });

        const product = await prisma.product.create({
            data: {
                tenantId,
                name,
                description,
                price,
                category,
                imageUrl
            }
        });

        res.status(201).json(product);
    } catch (error) {
        console.error("Erro ao criar produto:", error);
        res.status(500).json({ error: "Erro ao criar produto" });
    }
});

module.exports = router;
