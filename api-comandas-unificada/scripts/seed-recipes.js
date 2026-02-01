#!/usr/bin/env node

/**
 * Script para popular o banco de dados com dados de fichas técnicas importadas
 * Uso: node scripts/seed-recipes.js
 */

const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');

const prisma = new PrismaClient();

async function seedRecipes() {
  try {
    console.log('🚀 Iniciando seed de fichas técnicas...\n');

    // Ler arquivo JSON com dados importados
    const dataPath = path.join(__dirname, '..', 'recipes_data.json');
    const rawData = fs.readFileSync(dataPath, 'utf-8');
    const data = JSON.parse(rawData);

    const tenantId = data.tenantId || 'planeta-pizza';

    // 1. Verificar se o tenant existe, senão criar
    let tenant = await prisma.tenant.findUnique({
      where: { id: tenantId }
    });

    if (!tenant) {
      console.log(`📝 Criando tenant: ${tenantId}`);
      tenant = await prisma.tenant.create({
        data: {
          id: tenantId,
          name: 'Planeta Pizza',
          segment: 'pizzaria',
          logoUrl: null,
          rulesJson: JSON.stringify({
            deliveryFee: 5.0,
            creditCardFee: 0.0399,
            maxFlavorsPerSize: {
              media: 2,
              grande: 3,
              familia: 4
            }
          })
        }
      });
      console.log(`✅ Tenant criado: ${tenant.id}\n`);
    } else {
      console.log(`✅ Tenant encontrado: ${tenant.id}\n`);
    }

    // 2. Importar insumos (InventoryItem)
    console.log('📦 Importando insumos...');
    const inventoryMap = {};

    for (const item of data.inventoryItems) {
      try {
        const existingItem = await prisma.inventoryItem.findFirst({
          where: {
            tenantId: tenantId,
            name: item.name
          }
        });

        if (existingItem) {
          inventoryMap[item.code] = existingItem.id;
          console.log(`  ⏭️  ${item.code}: ${item.name} (já existe)`);
        } else {
          const created = await prisma.inventoryItem.create({
            data: {
              tenantId: tenantId,
              name: item.name,
              unit: item.unit,
              cost: item.cost,
              quantity: item.quantity,
              minimum: item.minimum
            }
          });
          inventoryMap[item.code] = created.id;
          console.log(`  ✓ ${item.code}: ${item.name}`);
        }
      } catch (error) {
        console.error(`  ❌ Erro ao importar ${item.code}: ${error.message}`);
      }
    }
    console.log(`✅ ${Object.keys(inventoryMap).length} insumos processados.\n`);

    // 3. Importar produtos (Product)
    console.log('🍕 Importando produtos...');
    const productMap = {};

    for (const product of data.products) {
      try {
        const existingProduct = await prisma.product.findFirst({
          where: {
            tenantId: tenantId,
            name: product.name
          }
        });

        if (existingProduct) {
          productMap[product.code] = existingProduct.id;
          console.log(`  ⏭️  ${product.code}: ${product.name} (já existe)`);
        } else {
          const created = await prisma.product.create({
            data: {
              tenantId: tenantId,
              name: product.name,
              description: null,
              price: product.price,
              category: product.category,
              unit: product.unit,
              cost: product.cost,
              type: product.type,
              imageUrl: null,
              active: product.active
            }
          });
          productMap[product.code] = created.id;
          console.log(`  ✓ ${product.code}: ${product.name} (${product.type})`);
        }
      } catch (error) {
        console.error(`  ❌ Erro ao importar ${product.code}: ${error.message}`);
      }
    }
    console.log(`✅ ${Object.keys(productMap).length} produtos processados.\n`);

    // 4. Importar fichas técnicas (RecipeItem)
    console.log('📋 Importando fichas técnicas...');
    let recipeCount = 0;

    for (const recipe of data.recipes) {
      try {
        const productId = productMap[recipe.productCode];
        if (!productId) {
          console.log(`  ⚠️  Produto ${recipe.productCode} não encontrado, pulando ficha técnica`);
          continue;
        }

        // Deletar receitas existentes para este produto
        await prisma.recipeItem.deleteMany({
          where: { productId: productId }
        });

        // Criar novos itens de receita
        for (const recipeItem of recipe.items) {
          const inventoryId = inventoryMap[recipeItem.inventoryCode];
          if (!inventoryId) {
            console.log(`    ⚠️  Insumo ${recipeItem.inventoryCode} não encontrado`);
            continue;
          }

          await prisma.recipeItem.create({
            data: {
              productId: productId,
              inventoryItemId: inventoryId,
              quantity: recipeItem.quantity
            }
          });
        }

        recipeCount++;
        console.log(`  ✓ P(${recipe.productCode}): ${recipe.items.length} ingredientes`);
      } catch (error) {
        console.error(`  ❌ Erro ao importar receita ${recipe.productCode}: ${error.message}`);
      }
    }
    console.log(`✅ ${recipeCount} fichas técnicas processadas.\n`);

    console.log('=' * 60);
    console.log('✅ Seed concluído com sucesso!');
    console.log('=' * 60);
    console.log(`\nResumo:`);
    console.log(`  - Tenant: ${tenantId}`);
    console.log(`  - Insumos: ${Object.keys(inventoryMap).length}`);
    console.log(`  - Produtos: ${Object.keys(productMap).length}`);
    console.log(`  - Fichas Técnicas: ${recipeCount}`);

  } catch (error) {
    console.error('❌ Erro durante seed:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

seedRecipes();
