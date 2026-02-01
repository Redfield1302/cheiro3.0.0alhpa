import React, { useState, useEffect } from 'react';
import { ShoppingCart, Plus, Minus, Trash2, CreditCard, DollarSign, Smartphone } from 'lucide-react';

const PDVPage = () => {
  const [products, setProducts] = useState([]);
  const [cart, setCart] = useState([]);
  const [cartId, setCartId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('Pizza');
  const [paymentMethod, setPaymentMethod] = useState('CASH');
  const [showCheckout, setShowCheckout] = useState(false);
  const [deliveryFee, setDeliveryFee] = useState(5.0);

  const tenantId = 'planeta-pizza'; // Usar do contexto em produção

  // Buscar produtos ao montar o componente
  useEffect(() => {
    fetchProducts();
    createNewCart();
  }, []);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/pdv/products?tenantId=${tenantId}`);
      const data = await response.json();
      setProducts(data);
    } catch (error) {
      console.error('Erro ao buscar produtos:', error);
    } finally {
      setLoading(false);
    }
  };

  const createNewCart = async () => {
    try {
      const response = await fetch('/api/pdv/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId })
      });
      const data = await response.json();
      setCartId(data.cartId);
      setCart([]);
    } catch (error) {
      console.error('Erro ao criar carrinho:', error);
    }
  };

  const addToCart = async (product) => {
    if (!cartId) return;

    try {
      const response = await fetch(`/api/pdv/cart/${cartId}/items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          quantity: 1,
          unitPrice: product.price
        })
      });

      if (response.ok) {
        // Atualizar carrinho local
        const existingItem = cart.find(item => item.productId === product.id);
        if (existingItem) {
          setCart(cart.map(item =>
            item.productId === product.id
              ? { ...item, quantity: item.quantity + 1, totalPrice: item.unitPrice * (item.quantity + 1) }
              : item
          ));
        } else {
          setCart([...cart, {
            productId: product.id,
            name: product.name,
            unitPrice: product.price,
            quantity: 1,
            totalPrice: product.price,
            product
          }]);
        }
      }
    } catch (error) {
      console.error('Erro ao adicionar ao carrinho:', error);
    }
  };

  const removeFromCart = async (itemIndex) => {
    const item = cart[itemIndex];
    if (!cartId) return;

    try {
      // Encontrar o ID do item no servidor
      const cartResponse = await fetch(`/api/pdv/cart/${cartId}`);
      const cartData = await cartResponse.json();
      const serverItem = cartData.items.find(i => i.productId === item.productId);

      if (serverItem) {
        await fetch(`/api/pdv/cart/${cartId}/items/${serverItem.id}`, {
          method: 'DELETE'
        });
      }

      setCart(cart.filter((_, i) => i !== itemIndex));
    } catch (error) {
      console.error('Erro ao remover do carrinho:', error);
    }
  };

  const updateQuantity = (itemIndex, newQuantity) => {
    if (newQuantity <= 0) {
      removeFromCart(itemIndex);
    } else {
      const updatedCart = [...cart];
      updatedCart[itemIndex].quantity = newQuantity;
      updatedCart[itemIndex].totalPrice = updatedCart[itemIndex].unitPrice * newQuantity;
      setCart(updatedCart);
    }
  };

  const calculateTotal = () => {
    const subtotal = cart.reduce((sum, item) => sum + item.totalPrice, 0);
    const total = subtotal + deliveryFee;
    const cardFee = ['CREDIT', 'DEBIT'].includes(paymentMethod) ? total * 0.0399 : 0;
    return {
      subtotal,
      deliveryFee,
      cardFee,
      total: total + cardFee
    };
  };

  const handleCheckout = async () => {
    if (cart.length === 0) {
      alert('Carrinho vazio!');
      return;
    }

    try {
      const response = await fetch('/api/pdv/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cartId,
          paymentMethod,
          deliveryFee
        })
      });

      if (response.ok) {
        const data = await response.json();
        alert(`Venda finalizada! Pedido: ${data.orderId}`);
        setShowCheckout(false);
        createNewCart();
      }
    } catch (error) {
      console.error('Erro ao finalizar venda:', error);
      alert('Erro ao finalizar venda');
    }
  };

  const categories = [...new Set(products.map(p => p.category))];
  const filteredProducts = products.filter(p => p.category === selectedCategory);

  const totals = calculateTotal();

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-2">
            <ShoppingCart className="w-8 h-8 text-orange-500" />
            PDV - Frente de Caixa
          </h1>
          <div className="text-right">
            <p className="text-sm text-gray-600">Itens no carrinho</p>
            <p className="text-2xl font-bold text-orange-500">{cart.length}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Produtos */}
          <div className="lg:col-span-2">
            {/* Categorias */}
            <div className="mb-4 flex gap-2 overflow-x-auto pb-2">
              {categories.map(category => (
                <button
                  key={category}
                  onClick={() => setSelectedCategory(category)}
                  className={`px-4 py-2 rounded-lg whitespace-nowrap font-medium transition ${
                    selectedCategory === category
                      ? 'bg-orange-500 text-white'
                      : 'bg-white text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>

            {/* Grid de Produtos */}
            {loading ? (
              <div className="text-center py-8">Carregando produtos...</div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {filteredProducts.map(product => (
                  <div
                    key={product.id}
                    className="bg-white rounded-lg shadow hover:shadow-lg transition p-4 cursor-pointer"
                    onClick={() => addToCart(product)}
                  >
                    {product.imageUrl && (
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        className="w-full h-32 object-cover rounded mb-2"
                      />
                    )}
                    <h3 className="font-semibold text-sm text-gray-800 line-clamp-2">
                      {product.name}
                    </h3>
                    <p className="text-orange-500 font-bold mt-2">
                      R$ {product.price.toFixed(2)}
                    </p>
                    <button className="w-full mt-2 bg-orange-500 text-white py-2 rounded text-sm font-medium hover:bg-orange-600 transition flex items-center justify-center gap-1">
                      <Plus className="w-4 h-4" />
                      Adicionar
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Carrinho e Checkout */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-lg p-6 sticky top-4">
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                <ShoppingCart className="w-5 h-5" />
                Carrinho
              </h2>

              {/* Items do Carrinho */}
              <div className="space-y-3 mb-4 max-h-96 overflow-y-auto">
                {cart.length === 0 ? (
                  <p className="text-gray-500 text-center py-4">Carrinho vazio</p>
                ) : (
                  cart.map((item, index) => (
                    <div
                      key={index}
                      className="bg-gray-50 p-3 rounded border border-gray-200"
                    >
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex-1">
                          <p className="font-medium text-sm text-gray-800">
                            {item.name}
                          </p>
                          <p className="text-orange-500 font-bold text-sm">
                            R$ {item.unitPrice.toFixed(2)}
                          </p>
                        </div>
                        <button
                          onClick={() => removeFromCart(index)}
                          className="text-red-500 hover:text-red-700"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Quantidade */}
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => updateQuantity(index, item.quantity - 1)}
                          className="p-1 bg-gray-200 rounded hover:bg-gray-300"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="flex-1 text-center font-medium">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(index, item.quantity + 1)}
                          className="p-1 bg-gray-200 rounded hover:bg-gray-300"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>

                      <p className="text-right text-gray-600 text-sm mt-2">
                        Total: R$ {item.totalPrice.toFixed(2)}
                      </p>
                    </div>
                  ))
                )}
              </div>

              {/* Resumo */}
              <div className="border-t pt-4 space-y-2 mb-4">
                <div className="flex justify-between text-sm">
                  <span>Subtotal:</span>
                  <span>R$ {totals.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span>Entrega:</span>
                  <span>R$ {totals.deliveryFee.toFixed(2)}</span>
                </div>
                {totals.cardFee > 0 && (
                  <div className="flex justify-between text-sm text-red-600">
                    <span>Taxa Cartão (3.99%):</span>
                    <span>R$ {totals.cardFee.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-lg font-bold border-t pt-2">
                  <span>Total:</span>
                  <span className="text-orange-500">
                    R$ {totals.total.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Método de Pagamento */}
              <div className="mb-4">
                <label className="block text-sm font-medium mb-2">
                  Método de Pagamento
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full border rounded p-2 text-sm"
                >
                  <option value="CASH">💵 Dinheiro</option>
                  <option value="PIX">📱 PIX</option>
                  <option value="CREDIT">💳 Crédito</option>
                  <option value="DEBIT">💳 Débito</option>
                </select>
              </div>

              {/* Botão Checkout */}
              <button
                onClick={() => setShowCheckout(true)}
                disabled={cart.length === 0}
                className="w-full bg-orange-500 text-white py-3 rounded-lg font-bold hover:bg-orange-600 transition disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                Finalizar Venda
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de Confirmação */}
      {showCheckout && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-6 max-w-md w-full">
            <h3 className="text-xl font-bold mb-4">Confirmar Venda</h3>

            <div className="space-y-3 mb-6">
              <div className="flex justify-between">
                <span>Subtotal:</span>
                <span>R$ {totals.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Entrega:</span>
                <span>R$ {totals.deliveryFee.toFixed(2)}</span>
              </div>
              {totals.cardFee > 0 && (
                <div className="flex justify-between text-red-600">
                  <span>Taxa Cartão:</span>
                  <span>R$ {totals.cardFee.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold border-t pt-2">
                <span>Total:</span>
                <span className="text-orange-500">
                  R$ {totals.total.toFixed(2)}
                </span>
              </div>
            </div>

            <div className="mb-6 p-3 bg-blue-50 rounded">
              <p className="text-sm font-medium">
                Método: {paymentMethod === 'CASH' ? '💵 Dinheiro' : paymentMethod === 'PIX' ? '📱 PIX' : '💳 Cartão'}
              </p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowCheckout(false)}
                className="flex-1 bg-gray-300 text-gray-800 py-2 rounded font-medium hover:bg-gray-400 transition"
              >
                Cancelar
              </button>
              <button
                onClick={handleCheckout}
                className="flex-1 bg-orange-500 text-white py-2 rounded font-medium hover:bg-orange-600 transition"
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

export default PDVPage;
