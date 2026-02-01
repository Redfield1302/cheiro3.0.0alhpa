import { useEffect, useState } from 'react';
import apiClient from '../api/apiClient';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatDate, formatCurrency, formatOrderStatus, getStatusColor } from '../utils/formatters';
import { Printer, Truck, CreditCard, History, ChevronDown, ChevronUp } from 'lucide-react';

export const OrdersPage = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedOrder, setExpandedOrder] = useState(null);

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    try {
      const response = await apiClient.get('/orders');
      setOrders(response.data);
    } catch (error) {
      console.error('Erro ao buscar pedidos:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = (orderId) => {
    window.open(`${import.meta.env.VITE_API_URL || 'http://localhost:3000/api'}/orders/${orderId}/print`, '_blank');
  };

  const handleUpdateStatus = async (orderId, newStatus) => {
    try {
      await apiClient.put(`/orders/${orderId}/status`, { status: newStatus });
      fetchOrders();
    } catch (error) {
      alert('Erro ao atualizar status');
    }
  };

  const handleCreateDelivery = async (orderId) => {
    try {
      await apiClient.post('/deliveries', { orderId });
      alert('Entrega criada com sucesso!');
      fetchOrders();
    } catch (error) {
      alert(error.response?.data?.error || 'Erro ao criar entrega');
    }
  };

  if (loading) return <div className="p-8 text-center">Carregando pedidos...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Monitor de Pedidos</h1>
          <p className="text-muted-foreground">Gestão em tempo real do ERP Cheio Gestor</p>
        </div>
        <Button onClick={fetchOrders} variant="outline">Atualizar</Button>
      </div>

      <div className="grid gap-4">
        {orders.length === 0 ? (
          <p className="text-center py-10 text-muted-foreground">Nenhum pedido encontrado.</p>
        ) : (
          orders.map((order) => (
            <Card key={order.id} className="overflow-hidden">
              <CardHeader className="bg-muted/30 pb-4">
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-4">
                    <div>
                      <CardTitle className="text-lg">Pedido #{order.id.slice(-6).toUpperCase()}</CardTitle>
                      <p className="text-xs text-muted-foreground">{formatDate(order.createdAt)} • {order.source}</p>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-bold ${getStatusColor(order.status)}`}>
                      {formatOrderStatus(order.status)}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setExpandedOrder(expandedOrder === order.id ? null : order.id)}>
                      {expandedOrder === order.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="grid md:grid-cols-3 gap-6">
                  {/* Coluna 1: Cliente e Endereço */}
                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold flex items-center gap-2">
                      <CreditCard className="w-4 h-4" /> Cliente
                    </h4>
                    {order.customer ? (
                      <div className="text-sm">
                        <p className="font-medium">{order.customer.name}</p>
                        <p className="text-muted-foreground">{order.customer.phone}</p>
                      </div>
                    ) : <p className="text-sm text-muted-foreground">Consumidor Final</p>}
                    
                    {order.address && (
                      <div className="mt-2 text-sm">
                        <p className="text-muted-foreground flex items-start gap-1">
                          <span className="font-medium">Entrega:</span> {order.address.street}, {order.address.number}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Coluna 2: Itens e Total */}
                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold">Itens</h4>
                    <div className="text-sm space-y-1">
                      {order.items?.map((item, idx) => (
                        <div key={idx} className="flex justify-between">
                          <span>{item.quantity}x {item.name}</span>
                          <span>{formatCurrency(item.totalPrice)}</span>
                        </div>
                      ))}
                      <div className="border-t pt-1 mt-2 flex justify-between font-bold text-lg">
                        <span>Total</span>
                        <span>{formatCurrency(order.total)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Coluna 3: Ações e Status de Entrega */}
                  <div className="space-y-3">
                    <h4 className="text-sm font-semibold">Ações</h4>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => handlePrint(order.id)}>
                        <Printer className="w-4 h-4 mr-2" /> Imprimir
                      </Button>
                      
                      {order.status === 'OPEN' && (
                        <Button size="sm" className="bg-green-600 hover:bg-green-700" onClick={() => handleUpdateStatus(order.id, 'CONFIRMED')}>
                          Confirmar
                        </Button>
                      )}

                      {!order.delivery && order.status !== 'CANCELED' && (
                        <Button size="sm" variant="secondary" onClick={() => handleCreateDelivery(order.id)}>
                          <Truck className="w-4 h-4 mr-2" /> Chamar Entregador
                        </Button>
                      )}
                    </div>

                    {order.delivery && (
                      <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-md border border-blue-100 dark:border-blue-800">
                        <p className="text-xs font-semibold text-blue-700 dark:text-blue-400 flex items-center gap-1">
                          <Truck className="w-3 h-3" /> STATUS DA ENTREGA
                        </p>
                        <p className="text-sm font-medium">{order.delivery.status}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Seção Expandida: Histórico e Pagamentos */}
                {expandedOrder === order.id && (
                  <div className="mt-6 pt-6 border-t grid md:grid-cols-2 gap-6 animate-in fade-in slide-in-from-top-2">
                    <div>
                      <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                        <History className="w-4 h-4" /> Histórico de Eventos
                      </h4>
                      <div className="space-y-3">
                        {order.events?.map((event, idx) => (
                          <div key={idx} className="flex gap-3 text-xs">
                            <div className="w-2 h-2 mt-1 rounded-full bg-primary shrink-0" />
                            <div>
                              <p className="font-medium">{event.type}</p>
                              <p className="text-muted-foreground">{formatDate(event.createdAt)}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                        <CreditCard className="w-4 h-4" /> Pagamentos
                      </h4>
                      {order.payments?.length > 0 ? (
                        <div className="space-y-2">
                          {order.payments.map((p, idx) => (
                            <div key={idx} className="flex justify-between text-sm p-2 bg-muted/50 rounded">
                              <span>{p.method}</span>
                              <span className="font-medium">{formatCurrency(p.amount)}</span>
                              <span className="text-xs uppercase">{p.status}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground italic">Nenhum pagamento registrado.</p>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
};
