import React, { useState, useEffect } from 'react';
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { DollarSign, TrendingUp, TrendingDown, CreditCard, Wallet } from 'lucide-react';

const FinancialDashboard = () => {
  const [dashboard, setDashboard] = useState(null);
  const [salesByCategory, setSalesByCategory] = useState([]);
  const [topProducts, setTopProducts] = useState([]);
  const [dailyReport, setDailyReport] = useState(null);
  const [cashRegister, setCashRegister] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);

  const tenantId = 'planeta-pizza';

  useEffect(() => {
    fetchFinancialData();
  }, [selectedDate]);

  const fetchFinancialData = async () => {
    try {
      setLoading(true);

      // Buscar dashboard
      const dashResponse = await fetch(`/api/financial/dashboard?tenantId=${tenantId}`);
      const dashData = await dashResponse.json();
      setDashboard(dashData);

      // Buscar vendas por categoria
      const catResponse = await fetch(`/api/financial/sales-by-category?tenantId=${tenantId}`);
      const catData = await catResponse.json();
      setSalesByCategory(catData);

      // Buscar produtos mais vendidos
      const prodResponse = await fetch(`/api/financial/top-products?tenantId=${tenantId}&limit=5`);
      const prodData = await prodResponse.json();
      setTopProducts(prodData);

      // Buscar relatório diário
      const dailyResponse = await fetch(`/api/financial/daily-report?tenantId=${tenantId}&date=${selectedDate}`);
      const dailyData = await dailyResponse.json();
      setDailyReport(dailyData);

      // Buscar caixa
      const cashResponse = await fetch(`/api/financial/cash-register?tenantId=${tenantId}`);
      const cashData = await cashResponse.json();
      setCashRegister(cashData);
    } catch (error) {
      console.error('Erro ao buscar dados financeiros:', error);
    } finally {
      setLoading(false);
    }
  };

  const COLORS = ['#f97316', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

  if (loading) {
    return <div className="p-8 text-center">Carregando dados financeiros...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-2 mb-4">
            <DollarSign className="w-8 h-8 text-green-600" />
            Dashboard Financeiro
          </h1>

          {/* Seletor de Data */}
          <div className="flex gap-4 mb-4">
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-4 py-2 border rounded-lg"
            />
            <button
              onClick={() => setSelectedDate(new Date().toISOString().split('T')[0])}
              className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
            >
              Hoje
            </button>
          </div>
        </div>

        {/* Cards de Resumo */}
        {dashboard && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm">Receita Total</p>
                  <p className="text-2xl font-bold text-gray-800">
                    R$ {parseFloat(dashboard.summary.totalRevenue).toFixed(2)}
                  </p>
                </div>
                <DollarSign className="w-8 h-8 text-green-600 opacity-20" />
              </div>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm">Lucro Bruto</p>
                  <p className="text-2xl font-bold text-gray-800">
                    R$ {parseFloat(dashboard.summary.grossProfit).toFixed(2)}
                  </p>
                  <p className="text-xs text-green-600 mt-1">
                    {dashboard.summary.profitMargin}% de margem
                  </p>
                </div>
                <TrendingUp className="w-8 h-8 text-green-600 opacity-20" />
              </div>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm">Custo Total</p>
                  <p className="text-2xl font-bold text-gray-800">
                    R$ {parseFloat(dashboard.summary.totalCost).toFixed(2)}
                  </p>
                </div>
                <TrendingDown className="w-8 h-8 text-red-600 opacity-20" />
              </div>
            </div>

            <div className="bg-white rounded-lg shadow p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm">Pedidos</p>
                  <p className="text-2xl font-bold text-gray-800">
                    {dashboard.summary.totalOrders}
                  </p>
                </div>
                <CreditCard className="w-8 h-8 text-blue-600 opacity-20" />
              </div>
            </div>
          </div>
        )}

        {/* Caixa */}
        {cashRegister && cashRegister.status === 'open' && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
            <h3 className="font-bold text-blue-800 mb-2 flex items-center gap-2">
              <Wallet className="w-5 h-5" />
              Caixa Aberto
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-sm text-gray-600">Abertura</p>
                <p className="font-bold">R$ {cashRegister.openingAmount.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Vendas</p>
                <p className="font-bold text-green-600">R$ {cashRegister.totalSales.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Esperado</p>
                <p className="font-bold">R$ {cashRegister.expectedAmount.toFixed(2)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Pedidos</p>
                <p className="font-bold">{cashRegister.ordersCount}</p>
              </div>
            </div>
          </div>
        )}

        {/* Gráficos */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Vendas por Hora */}
          {dailyReport && (
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="font-bold text-gray-800 mb-4">Vendas por Hora</h3>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={dailyReport.salesByHour}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="hour" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="revenue"
                    stroke="#f97316"
                    name="Receita (R$)"
                  />
                  <Line
                    type="monotone"
                    dataKey="orders"
                    stroke="#06b6d4"
                    name="Pedidos"
                    yAxisId="right"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Métodos de Pagamento */}
          {dailyReport && Object.keys(dailyReport.paymentMethods).length > 0 && (
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="font-bold text-gray-800 mb-4">Métodos de Pagamento</h3>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={Object.entries(dailyReport.paymentMethods).map(([method, amount]) => ({
                      name: method,
                      value: amount
                    }))}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, value }) => `${name}: R$ ${value.toFixed(2)}`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {Object.entries(dailyReport.paymentMethods).map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Vendas por Categoria */}
        {salesByCategory.length > 0 && (
          <div className="bg-white rounded-lg shadow p-6 mb-6">
            <h3 className="font-bold text-gray-800 mb-4">Vendas por Categoria</h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={salesByCategory}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="category" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="revenue" fill="#f97316" name="Receita (R$)" />
                <Bar dataKey="cost" fill="#ef4444" name="Custo (R$)" />
                <Bar dataKey="profit" fill="#10b981" name="Lucro (R$)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Produtos Mais Vendidos */}
        {topProducts.length > 0 && (
          <div className="bg-white rounded-lg shadow p-6">
            <h3 className="font-bold text-gray-800 mb-4">Produtos Mais Vendidos</h3>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-100 border-b">
                  <tr>
                    <th className="px-4 py-2 text-left text-sm font-semibold">Produto</th>
                    <th className="px-4 py-2 text-left text-sm font-semibold">Quantidade</th>
                    <th className="px-4 py-2 text-left text-sm font-semibold">Receita</th>
                    <th className="px-4 py-2 text-left text-sm font-semibold">Custo</th>
                    <th className="px-4 py-2 text-left text-sm font-semibold">Lucro</th>
                  </tr>
                </thead>
                <tbody>
                  {topProducts.map((product, index) => (
                    <tr key={index} className="border-b hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <p className="font-medium text-gray-800">{product.name}</p>
                        <p className="text-xs text-gray-600">{product.category}</p>
                      </td>
                      <td className="px-4 py-3 text-gray-700">{product.quantity}</td>
                      <td className="px-4 py-3 font-semibold text-green-600">
                        R$ {product.revenue.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-gray-700">
                        R$ {product.cost.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 font-semibold text-blue-600">
                        R$ {(product.revenue - product.cost).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FinancialDashboard;
