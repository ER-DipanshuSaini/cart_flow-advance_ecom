export const INDIAN_STATES = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

export const COMPLAINT_CATEGORIES = [
  'Delivery Delay',
  'Damaged / Defective Item',
  'Wrong Item / Size',
  'Missing Item',
  'Quality Issue',
  'Return / Exchange Request',
  'Refund / Payment Issue',
  'Address / Contact Update',
  'Other',
];

export const CANCEL_ORDER_REASONS = [
  'Ordered by mistake',
  'Need to change size / variant',
  'Need to update delivery address',
  'Delivery taking too long',
  'Found a better price elsewhere',
  'Payment / Checkout issue',
  'Changed my mind',
  'Other',
];

export const EMPTY_ADDRESS_FORM = {
  id: null,
  label: 'Home',
  name: '',
  phone: '',
  address: '',
  landmark: '',
  city: '',
  state: 'Maharashtra',
  postalCode: '',
  country: 'India',
  isDefault: false,
};

export function formatDateTime(date = new Date()) {
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getOrderBadgeVariant(status) {
  if (status === 'Delivered' || status === 'Return Complete') return 'completed';
  if (status === 'Cancelled') return 'failed';
  if (status === 'Dispatch' || status === 'In Transit' || status === 'Return Pickup') {
    return 'processing';
  }
  return 'warning';
}

export function getTicketBadgeVariant(status) {
  if (status === 'Resolved' || status === 'Closed') return 'completed';
  if (status === 'In Progress') return 'processing';
  return 'warning';
}

export function getTicketTimelogs(ticket) {
  if (Array.isArray(ticket?.timelogs) && ticket.timelogs.length > 0) {
    return ticket.timelogs;
  }
  return [
    {
      id: 'log-default',
      status: ticket?.status || 'Open',
      actor: 'Customer',
      message: ticket?.description || 'Ticket created.',
      timestamp: ticket?.createdAt || '',
    },
  ];
}
