const express = require('express');
const path = require('path');
const cors = require('cors');
const orderRoutes = require('./infrastructure/http/routes/orderRoutes');
const productRoutes = require('./infrastructure/http/routes/productRoutes');
const deliveryRoutes = require('./infrastructure/http/routes/deliveryRoutes');
const erpRoutes = require('./infrastructure/http/routes/erpModulesRoutes');
const pdvRoutes = require('./infrastructure/http/routes/pdvRoutes');
const inventoryRoutes = require('./infrastructure/http/routes/inventoryRoutes');
const financialRoutes = require('./infrastructure/http/routes/financialRoutes');

const app = express();
const PORT = 3000;

// Middlewares
app.use(cors()); // Permitir CORS para o frontend
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Servir arquivos estáticos (frontend)
app.use(express.static(path.join(__dirname, '../public')));

// Rota principal - redireciona para o index.html
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Rotas da API
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/deliveries', deliveryRoutes);
app.use('/api/erp', erpRoutes);
app.use('/api/pdv', pdvRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/financial', financialRoutes);

// Rota de health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    message: 'API de Comandas Unificada está funcionando!',
    timestamp: new Date().toISOString()
  });
});

// Tratamento de erro 404
app.use((req, res) => {
  res.status(404).json({ error: 'Rota não encontrada' });
});

// Tratamento de erros global
app.use((err, req, res, next) => {
  console.error('Erro não tratado:', err);
  res.status(500).json({ 
    error: 'Erro interno do servidor',
    message: err.message 
  });
});

// Iniciar o servidor
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════════╗
║                                                            ║
║   🍕 API de Comandas Unificada (Multi-Tenant)             ║
║                                                            ║
║   Servidor rodando em: http://localhost:${PORT}              ║
║   Frontend disponível em: http://localhost:${PORT}          ║
║   API disponível em: http://localhost:${PORT}/api           ║
║                                                            ║
║   Credenciais de teste:                                   ║
║   Email: admin@test.com                                   ║
║   Senha: admin123                                         ║
║                                                            ║
╚════════════════════════════════════════════════════════════╝
  `);});

module.exports = app;
