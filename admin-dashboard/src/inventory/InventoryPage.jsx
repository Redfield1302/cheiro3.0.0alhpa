import React, { useState, useEffect } from 'react';
import { Package, AlertTriangle, Plus, Minus, TrendingDown, TrendingUp } from 'lucide-react';

const InventoryPage = () => {
  const [items, setItems] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState(null);
  const [showMovement, setShowMovement] = useState(false);
  const [movementType, setMovementType] = useState('IN');
  const [movementQuantity, setMovementQuantity] = useState('');
  const [movementReason, setMovementReason] = useState('');
  const [searchTerm, setSearchTerm] = useState('');

  const tenantId = 'planeta-pizza';

  useEffect(() => {
    fetchInventory();
    fetchAlerts();
  }, []);

  const fetchInventory = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/inventory/items?tenantId=${tenantId}`);
      const data = await response.json();
      setItems(data);
    } catch (error) {
      console.error('Erro ao buscar estoque:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAlerts = async () => {
    try {
      const response = await fetch(`/api/inventory/alerts?tenantId=${tenantId}`);
      const data = await response.json();
      setAlerts(data);
    } catch (error) {
      console.error('Erro ao buscar alertas:', error);
    }
  };

  const handleMovement = async () => {
    if (!selectedItem || !movementQuantity) {
      alert('Preencha todos os campos');
      return;
    }

    try {
      const response = await fetch('/api/inventory/movements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemId: selectedItem.id,
          type: movementType,
          quantity: parseFloat(movementQuantity),
          reason: movementReason || null
        })
      });

      if (response.ok) {
        alert('Movimento registrado com sucesso');
        setShowMovement(false);
        setMovementQuantity('');
        setMovementReason('');
        fetchInventory();
        fetchAlerts();
      } else {
        const error = await response.json();
        alert(`Erro: ${error.error}`);
      }
    } catch (error) {
      console.error('Erro ao registrar movimento:', error);
      alert('Erro ao registrar movimento');
    }
  };

  const filteredItems = items.filter(item =>
    item.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const lowStockItems = items.filter(item => item.quantity <= item.minimum);
  const totalValue = items.reduce((sum, item) => sum + (item.quantity * (item.cost || 0)), 0);

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-2 mb-4">
            <Package className="w-8 h-8 text-blue-500" />
            Gestão de Estoque
          </h1>

          {/* Cards de Resumo */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-lg shadow p-4">
              <p className="text-gray-600 text-sm">Total de Itens</p>
              <p className="text-2xl font-bold text-gray-800">{items.length}</p>
            </div>
            <div className="bg-white rounded-lg shadow p-4">
              <p className="text-gray-600 text-sm">Estoque Baixo</p>
              <p className="text-2xl font-bold text-orange-500">{lowStockItems.length}</p>
            </div>
            <div className="bg-white rounded-lg shadow p-4">
              <p className="text-gray-600 text-sm">Valor Total</p>
              <p className="text-2xl font-bold text-green-600">
                R$ {totalValue.toFixed(2)}
              </p>
            </div>
            <div className="bg-white rounded-lg shadow p-4">
              <p className="text-gray-600 text-sm">Alertas Ativos</p>
              <p className="text-2xl font-bold text-red-500">{alerts.length}</p>
            </div>
          </div>
        </div>

        {/* Alertas */}
        {alerts.length > 0 && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
            <h2 className="font-bold text-red-800 flex items-center gap-2 mb-3">
              <AlertTriangle className="w-5 h-5" />
              Alertas de Estoque Baixo
            </h2>
            <div className="space-y-2">
              {alerts.map(alert => (
                <div key={alert.id} className="flex justify-between items-center bg-white p-3 rounded">
                  <div>
                    <p className="font-medium text-gray-800">{alert.name}</p>
                    <p className="text-sm text-gray-600">
                      Atual: {alert.quantity} {alert.unit} | Mínimo: {alert.minimum} {alert.unit}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedItem(alert);
                      setShowMovement(true);
                      setMovementType('IN');
                    }}
                    className="px-3 py-1 bg-blue-500 text-white rounded text-sm hover:bg-blue-600"
                  >
                    Reabastecer
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Busca */}
        <div className="mb-6">
          <input
            type="text"
            placeholder="Buscar insumo..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Tabela de Itens */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-100 border-b">
              <tr>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">
                  Insumo
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">
                  Quantidade
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">
                  Mínimo
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">
                  Custo Unit.
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">
                  Valor Total
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-sm font-semibold text-gray-700">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="px-6 py-4 text-center text-gray-500">
                    Carregando...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan="7" className="px-6 py-4 text-center text-gray-500">
                    Nenhum insumo encontrado
                  </td>
                </tr>
              ) : (
                filteredItems.map(item => {
                  const isLow = item.quantity <= item.minimum;
                  const itemValue = item.quantity * (item.cost || 0);

                  return (
                    <tr key={item.id} className="border-b hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <p className="font-medium text-gray-800">{item.name}</p>
                        <p className="text-sm text-gray-600">{item.unit}</p>
                      </td>
                      <td className="px-6 py-4">
                        <p className={`font-semibold ${isLow ? 'text-red-600' : 'text-gray-800'}`}>
                          {item.quantity.toFixed(2)}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-gray-700">
                        {item.minimum.toFixed(2)}
                      </td>
                      <td className="px-6 py-4 text-gray-700">
                        R$ {(item.cost || 0).toFixed(2)}
                      </td>
                      <td className="px-6 py-4 font-semibold text-gray-800">
                        R$ {itemValue.toFixed(2)}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                          isLow
                            ? 'bg-red-100 text-red-800'
                            : 'bg-green-100 text-green-800'
                        }`}>
                          {isLow ? 'Baixo' : 'OK'}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <button
                          onClick={() => {
                            setSelectedItem(item);
                            setShowMovement(true);
                          }}
                          className="text-blue-600 hover:text-blue-800 font-medium text-sm"
                        >
                          Movimentar
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Movimento */}
      {showMovement && selectedItem && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <h3 className="text-xl font-bold mb-4">
              Movimentação de Estoque
            </h3>

            <div className="mb-4 p-3 bg-blue-50 rounded">
              <p className="font-medium text-gray-800">{selectedItem.name}</p>
              <p className="text-sm text-gray-600">
                Quantidade atual: {selectedItem.quantity} {selectedItem.unit}
              </p>
            </div>

            <div className="space-y-4">
              {/* Tipo de Movimento */}
              <div>
                <label className="block text-sm font-medium mb-2">
                  Tipo de Movimento
                </label>
                <select
                  value={movementType}
                  onChange={(e) => setMovementType(e.target.value)}
                  className="w-full border rounded p-2"
                >
                  <option value="IN">📥 Entrada</option>
                  <option value="OUT">📤 Saída</option>
                  <option value="ADJUSTMENT">⚙️ Ajuste</option>
                </select>
              </div>

              {/* Quantidade */}
              <div>
                <label className="block text-sm font-medium mb-2">
                  Quantidade ({selectedItem.unit})
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={movementQuantity}
                  onChange={(e) => setMovementQuantity(e.target.value)}
                  className="w-full border rounded p-2"
                  placeholder="0.00"
                />
              </div>

              {/* Motivo */}
              <div>
                <label className="block text-sm font-medium mb-2">
                  Motivo (opcional)
                </label>
                <input
                  type="text"
                  value={movementReason}
                  onChange={(e) => setMovementReason(e.target.value)}
                  className="w-full border rounded p-2"
                  placeholder="Ex: Compra, Uso em produção..."
                />
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => {
                  setShowMovement(false);
                  setSelectedItem(null);
                  setMovementQuantity('');
                  setMovementReason('');
                }}
                className="flex-1 bg-gray-300 text-gray-800 py-2 rounded font-medium hover:bg-gray-400"
              >
                Cancelar
              </button>
              <button
                onClick={handleMovement}
                className="flex-1 bg-blue-500 text-white py-2 rounded font-medium hover:bg-blue-600"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InventoryPage;
