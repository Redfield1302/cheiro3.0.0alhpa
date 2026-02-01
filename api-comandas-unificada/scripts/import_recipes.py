#!/usr/bin/env python3.11
"""
Script para importar dados de ficha técnica da Planeta Pizza para o ERP Cheio Gestor.
Lê a planilha Excel e popula os modelos: Product, InventoryItem, RecipeItem.
"""

import pandas as pd
import json
import sys
from pathlib import Path

class RecipeImporter:
    def __init__(self, excel_file, tenant_id="default-tenant"):
        self.excel_file = excel_file
        self.tenant_id = tenant_id
        self.xl = pd.ExcelFile(excel_file)
        self.products = {}
        self.inventory_items = {}
        self.recipes = []
        
    def import_inventory_items(self):
        """Importa os insumos (InventoryItem) da aba 'Base de Informações'."""
        print("📦 Importando insumos...")
        df = pd.read_excel(self.xl, sheet_name='Base de Informações', skiprows=5)
        
        for idx, row in df.iterrows():
            code = row.get('Código', None)
            if pd.isna(code):
                continue
            
            code = str(code).strip()
            name = row.get('Insumos', None)
            
            if pd.isna(name) or str(name).strip() == 'nan':
                continue
            
            name = str(name).strip()
            
            unit = row.get('Und\nUtilização', 'Kg')
            if pd.isna(unit):
                unit = 'Kg'
            unit = str(unit).strip()
            
            cost_col = 'Preço de Custo Unitário\nAtual R$'
            try:
                cost = float(row.get(cost_col, 0.0)) if pd.notna(row.get(cost_col)) else 0.0
            except (ValueError, TypeError):
                cost = 0.0
            
            if code.startswith('MP'):
                self.inventory_items[code] = {
                    "code": code,
                    "name": name,
                    "unit": unit,
                    "cost": cost,
                    "quantity": 0,
                    "minimum": 0
                }
                print(f"  ✓ {code}: {name} ({unit}) - R$ {cost:.2f}")
        
        print(f"✅ {len(self.inventory_items)} insumos importados.\n")
        return self.inventory_items
    
    def import_products(self):
        """Importa os produtos (Product) das abas 'Produtos', 'Produtos_Base' e 'Produtos Revenda'."""
        print("🍕 Importando produtos...")
        
        sheets_to_import = [
            ('Produtos', 'PRODUCED'),
            ('Produtos_Base', 'BASE'),
            ('Produtos Revenda', 'RESELL')
        ]
        
        for sheet_name, product_type in sheets_to_import:
            try:
                df = pd.read_excel(self.xl, sheet_name=sheet_name, skiprows=4)
                
                for idx, row in df.iterrows():
                    # Colunas: Unnamed: 0, Código Produto:, PRODUTOS, Categoria, Unidade de Venda, CMV, ...
                    code = row.get('Código Produto:', None)
                    if pd.isna(code):
                        continue
                    
                    code = str(code).strip()
                    name = row.get('PRODUTOS', None)
                    
                    if pd.isna(name) or str(name).strip() == 'nan':
                        continue
                    
                    name = str(name).strip()
                    category = row.get('Categoria', None)
                    category = str(category).strip() if pd.notna(category) else None
                    
                    unit = row.get('Unidade de Venda', 'Un')
                    unit = str(unit).strip() if pd.notna(unit) else 'Un'
                    
                    try:
                        cost = float(row.get('CMV', 0.0)) if pd.notna(row.get('CMV')) else 0.0
                    except (ValueError, TypeError):
                        cost = 0.0
                    
                    if str(code).isdigit():
                        self.products[code] = {
                            "code": code,
                            "name": name,
                            "category": category,
                            "unit": unit,
                            "cost": cost,
                            "type": product_type,
                            "price": 0.0,
                            "active": True
                        }
                        print(f"  ✓ {code}: {name} ({product_type}) - R$ {cost:.2f}")
            except Exception as e:
                print(f"  ⚠️  Erro ao importar {sheet_name}: {str(e)[:100]}")
        
        print(f"✅ {len(self.products)} produtos importados.\n")
        return self.products
    
    def import_recipes(self):
        """Importa as fichas técnicas (RecipeItem) das abas 'P (x)'."""
        print("📋 Importando fichas técnicas...")
        
        recipe_sheets = [s for s in self.xl.sheet_names if s.startswith('P (')]
        
        for sheet_name in recipe_sheets[:30]:
            try:
                product_code = sheet_name.replace('P (', '').replace(')', '').strip()
                
                if product_code not in self.products:
                    continue
                
                df = pd.read_excel(self.xl, sheet_name=sheet_name, nrows=20)
                
                recipe_items = []
                for row_idx in range(5, 15):
                    if row_idx >= len(df):
                        break
                    
                    ingredient_name = df.iloc[row_idx, 1] if len(df.columns) > 1 else None
                    if pd.isna(ingredient_name):
                        continue
                    
                    ingredient_name = str(ingredient_name).strip()
                    
                    try:
                        quantity = float(df.iloc[row_idx, 3]) if len(df.columns) > 3 and pd.notna(df.iloc[row_idx, 3]) else 0.0
                    except (ValueError, TypeError):
                        quantity = 0.0
                    
                    if not ingredient_name or ingredient_name == 'nan' or quantity == 0:
                        continue
                    
                    inventory_code = None
                    ingredient_lower = ingredient_name.lower()
                    for inv_code, inv_data in self.inventory_items.items():
                        if inv_data['name'].lower() == ingredient_lower:
                            inventory_code = inv_code
                            break
                    
                    if inventory_code:
                        recipe_items.append({
                            "inventoryCode": inventory_code,
                            "quantity": quantity
                        })
                
                if recipe_items:
                    self.recipes.append({
                        "productCode": product_code,
                        "items": recipe_items
                    })
                    print(f"  ✓ P({product_code}): {len(recipe_items)} ingredientes")
            except Exception as e:
                print(f"  ⚠️  Erro ao importar {sheet_name}: {str(e)[:100]}")
        
        print(f"✅ {len(self.recipes)} fichas técnicas importadas.\n")
        return self.recipes
    
    def export_json(self, output_file="recipes_data.json"):
        """Exporta os dados em formato JSON."""
        data = {
            "tenantId": self.tenant_id,
            "inventoryItems": list(self.inventory_items.values()),
            "products": list(self.products.values()),
            "recipes": self.recipes
        }
        
        with open(output_file, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
        
        print(f"📄 Dados exportados para {output_file}")
        return data
    
    def run(self):
        """Executa o processo completo de importação."""
        print("=" * 60)
        print("🚀 Iniciando importação de fichas técnicas...")
        print("=" * 60 + "\n")
        
        self.import_inventory_items()
        self.import_products()
        self.import_recipes()
        
        data = self.export_json()
        
        print("\n" + "=" * 60)
        print("✅ Importação concluída com sucesso!")
        print("=" * 60)
        print(f"\nResumo:")
        print(f"  - Insumos: {len(self.inventory_items)}")
        print(f"  - Produtos: {len(self.products)}")
        print(f"  - Fichas Técnicas: {len(self.recipes)}")
        print(f"\nPróximo passo: Executar o script Node.js para salvar no banco de dados.")


if __name__ == "__main__":
    excel_file = "/home/ubuntu/upload/PlanetaPizza-PFT-2024.12(version2).xlsb.xlsx"
    importer = RecipeImporter(excel_file, tenant_id="planeta-pizza")
    importer.run()
