import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';

// Formata data para exibição
export const formatDate = (date, formatStr = 'dd/MM/yyyy HH:mm') => {
  if (!date) return '-';
  try {
    return format(new Date(date), formatStr, { locale: ptBR });
  } catch (error) {
    return '-';
  }
};

// Formata valor monetário
export const formatCurrency = (value) => {
  if (value === null || value === undefined) return 'R$ 0,00';
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
};

// Formata telefone
export const formatPhone = (phone) => {
  if (!phone) return '-';
  const cleaned = phone.replace(/\D/g, '');
  
  if (cleaned.length === 11) {
    return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 7)}-${cleaned.slice(7)}`;
  } else if (cleaned.length === 10) {
    return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 6)}-${cleaned.slice(6)}`;
  }
  
  return phone;
};

// Formata status do pedido
export const formatOrderStatus = (status) => {
  const statusMap = {
    OPEN: 'Aberto',
    RECEIVED: 'Recebido',
    CONFIRMED: 'Confirmado',
    PREPARING: 'Em Preparo',
    READY: 'Pronto',
    DISPATCHED: 'Despachado',
    DELIVERED: 'Entregue',
    CANCELED: 'Cancelado',
    CANCELLED: 'Cancelado',
  };
  
  return statusMap[status] || status;
};

// Retorna cor do badge de status
export const getStatusColor = (status) => {
  const colorMap = {
    OPEN: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300',
    RECEIVED: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300',
    CONFIRMED: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300',
    PREPARING: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300',
    READY: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300',
    DISPATCHED: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-300',
    DELIVERED: 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300',
    CANCELED: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
    CANCELLED: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300',
  };
  
  return colorMap[status] || 'bg-gray-100 text-gray-800';
};
