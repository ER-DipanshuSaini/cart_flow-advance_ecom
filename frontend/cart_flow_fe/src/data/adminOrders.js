export const ORDER_STATUSES = [
  { value: 'Confirmed', label: 'Confirmed', variant: 'info' },
  { value: 'Package', label: 'Package', variant: 'warning' },
  { value: 'Dispatch', label: 'Dispatch', variant: 'info' },
  { value: 'Delivered', label: 'Delivered', variant: 'completed' },
  { value: 'Return Initiated', label: 'Return Initiated', variant: 'warning' },
  { value: 'Return Pickup', label: 'Return Pickup', variant: 'info' },
  { value: 'Return Complete', label: 'Return Complete', variant: 'completed' },
  { value: 'Cancelled', label: 'Cancelled', variant: 'danger' },
];

export function getOrderStatusMeta(status) {
  if (status === 'Packed' || status === 'Processing') {
    return { value: 'Package', label: 'Package', variant: 'warning' };
  }
  if (status === 'Picked Up' || status === 'In Transit' || status === 'Out for Delivery') {
    return { value: 'Dispatch', label: 'Dispatch', variant: 'info' };
  }
  return (
    ORDER_STATUSES.find((s) => s.value === status) || {
      value: status,
      label: status || 'Confirmed',
      variant: 'neutral',
    }
  );
}

export function generateWaybill(orderId) {
  const num = String(orderId || '').replace(/\D/g, '') || '1000';
  return `CFW-${num}-IN`;
}
