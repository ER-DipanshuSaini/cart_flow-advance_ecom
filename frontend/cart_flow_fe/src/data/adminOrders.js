const ADMIN_ORDERS_STORAGE_KEY = 'cf_admin_orders_v5';

export const ORDER_STATUSES = [
  { value: 'Confirmed', label: 'Order Confirmed', variant: 'neutral' },
  { value: 'Package', label: 'Package', variant: 'warning' },
  { value: 'Dispatch', label: 'Dispatch', variant: 'processing' },
  { value: 'Delivered', label: 'Delivered', variant: 'completed' },
  { value: 'Return Initiated', label: 'Return Initiated', variant: 'warning' },
  { value: 'Return Pickup', label: 'Return Pickup', variant: 'processing' },
  { value: 'Return Complete', label: 'Return Complete', variant: 'neutral' },
  { value: 'Cancelled', label: 'Cancelled', variant: 'failed' },
];

export const COURIER_PARTNERS = [
  { value: 'CartFlow Express', label: 'CartFlow Express', prefix: 'CFE', service: 'In-House Express' },
  { value: 'CartFlow Standard', label: 'CartFlow Standard', prefix: 'CFS', service: 'In-House Surface' },
  { value: 'CartFlow Same-Day', label: 'CartFlow Same-Day', prefix: 'CFD', service: 'Local Fleet' },
];

export function getOrderStatusMeta(status) {
  if (status === 'Processing' || status === 'Packed') return ORDER_STATUSES[1];
  if (status === 'In Transit' || status === 'Picked Up' || status === 'Out for Delivery') {
    return ORDER_STATUSES[2];
  }
  if (status === 'Return Requested') return ORDER_STATUSES[4];
  return ORDER_STATUSES.find((s) => s.value === status) || ORDER_STATUSES[0];
}

export function generateWaybill(courierName = 'CartFlow Express') {
  const matched = COURIER_PARTNERS.find((c) => c.value === courierName);
  const prefix = matched ? matched.prefix : 'CFX';
  const rand = Math.floor(1000000000 + Math.random() * 9000000000);
  return `CF-${prefix}-${rand}`;
}

const SEED_ADMIN_ORDERS = [
  {
    id: 'ORD-99418',
    customer: 'Vikramaditya Roy',
    email: 'vikram.roy@atelier.in',
    phone: '+91 98201 44120',
    addressDetails: {
      label: 'Home',
      name: 'Vikramaditya Roy',
      address: '402 Sea Breeze, Worli Sea Face',
      landmark: 'Near Sea Face Promenade',
      city: 'Mumbai',
      state: 'MH',
      postalCode: '400018',
      phone: '+91 98201 44120',
    },
    shippingAddress: '402 Sea Breeze, Worli Sea Face, Mumbai, MH - 400018',
    itemsSummary: 'Structured Blazer (1), Riviera Knit (1)',
    itemsList: [
      {
        productId: 6,
        title: 'Italian Double-Breasted Structured Blazer',
        variant: 'M • Obsidian',
        qty: 1,
        price: 5499,
      },
      {
        productId: 5,
        title: 'The Riviera Textured Knit Polo',
        variant: 'L • Ecru Cream',
        qty: 1,
        price: 2699,
      },
    ],
    subtotal: 8198,
    discount: 0,
    shippingFee: 0,
    total: 8198,
    payment: 'Razorpay (UPI)',
    paymentStatus: 'Paid',
    status: 'Dispatch',
    courier: 'CartFlow Express',
    service: 'In-House Express',
    waybill: 'CF-CFE-8847291039',
    weight: '1.8 kg',
    notes: '',
    date: '24 Nov 2026, 04:15 PM',
    logisticsStages: [
      {
        key: 'package',
        label: 'Package',
        statusValue: 'Package',
        completed: true,
        addedAt: '24 Nov 2026, 05:00 PM',
        completedAt: '24 Nov 2026, 05:25 PM',
      },
      {
        key: 'dispatch',
        label: 'Dispatch',
        statusValue: 'Dispatch',
        completed: true,
        addedAt: '24 Nov 2026, 05:45 PM',
        completedAt: '24 Nov 2026, 06:10 PM',
      },
    ],
    timeline: [
      {
        id: 't-1',
        title: 'Out for Delivery via CartFlow Express',
        description: 'CF-CFE-8847291039 assigned to Mumbai Hub Rider',
        timestamp: '24 Nov 2026, 06:10 PM',
        tone: 'order',
      },
      {
        id: 't-2',
        title: 'Order Confirmed',
        description: 'Prepaid via Razorpay (UPI) verified',
        timestamp: '24 Nov 2026, 04:15 PM',
        tone: 'account',
      },
    ],
  },
  {
    id: 'ORD-99417',
    customer: 'Aarav Singhania',
    email: 'aarav.singhania@gmail.com',
    phone: '+91 98490 77310',
    addressDetails: {
      label: 'Work',
      name: 'Aarav Singhania',
      address: 'Plot 18, Road No. 12, Banjara Hills',
      landmark: 'Opposite Lotus Park',
      city: 'Hyderabad',
      state: 'TS',
      postalCode: '500034',
      phone: '+91 98490 77310',
    },
    shippingAddress: 'Plot 18, Road No. 12, Banjara Hills, Hyderabad, TS - 500034',
    itemsSummary: 'French Linen Overshirt (2)',
    itemsList: [
      {
        productId: 8,
        title: 'Pure French Linen Relaxed Overshirt',
        variant: 'L • Sandstone',
        qty: 2,
        price: 2299,
      },
    ],
    subtotal: 4598,
    discount: 0,
    shippingFee: 0,
    total: 4598,
    payment: 'Prepaid (Cards)',
    paymentStatus: 'Paid',
    status: 'Package',
    courier: 'CartFlow Standard',
    service: 'In-House Surface',
    waybill: 'CF-CFS-4019283711',
    weight: '0.9 kg',
    notes: 'Call before delivery if gate is locked.',
    date: '24 Nov 2026, 02:30 PM',
    logisticsStages: [
      {
        key: 'package',
        label: 'Package',
        statusValue: 'Package',
        completed: false,
        addedAt: '24 Nov 2026, 03:05 PM',
        completedAt: null,
      },
    ],
    timeline: [
      {
        id: 't-1',
        title: 'Package Ready & Label Generated',
        description: 'Assigned CartFlow Standard • CF-CFS-4019283711',
        timestamp: '24 Nov 2026, 03:05 PM',
        tone: 'address',
      },
      {
        id: 't-2',
        title: 'Order Confirmed',
        description: 'Prepaid card authorization complete',
        timestamp: '24 Nov 2026, 02:30 PM',
        tone: 'account',
      },
    ],
  },
  {
    id: 'ORD-99416',
    customer: 'Kabir Malhotra',
    email: 'kabir.malhotra@outlook.com',
    phone: '+91 98111 22940',
    addressDetails: {
      label: 'Home',
      name: 'Kabir Malhotra',
      address: 'Tower 4, DLF Phase 5, Golf Course Road',
      landmark: 'Near Horizon Center',
      city: 'Gurugram',
      state: 'HR',
      postalCode: '122002',
      phone: '+91 98111 22940',
    },
    shippingAddress: 'Tower 4, DLF Phase 5, Golf Course Road, Gurugram, HR - 122002',
    itemsSummary: 'Suede Tassel Loafers (1)',
    itemsList: [
      {
        productId: 9,
        title: 'Minimalist Suede Tassel Loafers',
        variant: '42 • Espresso',
        qty: 1,
        price: 4499,
      },
    ],
    subtotal: 4499,
    discount: 0,
    shippingFee: 0,
    total: 4499,
    payment: 'Cash On Delivery',
    paymentStatus: 'COD Pending',
    status: 'Confirmed',
    courier: 'CartFlow Standard',
    service: 'In-House Surface',
    waybill: '',
    weight: '1.4 kg',
    notes: '',
    date: '24 Nov 2026, 11:20 AM',
    timeline: [
      {
        id: 't-1',
        title: 'Order Confirmed (COD)',
        description: 'Awaiting warehouse packing and label',
        timestamp: '24 Nov 2026, 11:20 AM',
        tone: 'account',
      },
    ],
  },
  {
    id: 'ORD-99415',
    customer: 'Rohan Mehra',
    email: 'rohan.mehra@gmail.com',
    phone: '+91 99001 88450',
    addressDetails: {
      label: 'Home',
      name: 'Rohan Mehra',
      address: '742 100ft Road, Indiranagar',
      landmark: 'Above Third Wave Coffee',
      city: 'Bengaluru',
      state: 'KA',
      postalCode: '560038',
      phone: '+91 99001 88450',
    },
    shippingAddress: '742 100ft Road, Indiranagar, Bengaluru, KA - 560038',
    itemsSummary: 'Gurkha Trousers (1), Crochet Shirt (1)',
    itemsList: [
      {
        productId: 7,
        title: 'Pleated Gurkha Trousers - Straight Cut',
        variant: '32 • Charcoal',
        qty: 1,
        price: 2699,
      },
      {
        productId: 10,
        title: 'Cuban Collar Resort Crochet Shirt',
        variant: 'M • Ecru Cream',
        qty: 1,
        price: 1999,
      },
    ],
    subtotal: 4698,
    discount: 0,
    shippingFee: 0,
    total: 4698,
    payment: 'Razorpay (UPI)',
    paymentStatus: 'Paid',
    status: 'Delivered',
    courier: 'CartFlow Express',
    service: 'In-House Express',
    waybill: 'CF-CFE-5510294811',
    weight: '1.2 kg',
    notes: '',
    date: '21 Nov 2026, 06:00 PM',
    logisticsStages: [
      {
        key: 'package',
        label: 'Package',
        statusValue: 'Package',
        completed: true,
        addedAt: '21 Nov 2026, 07:10 PM',
        completedAt: '21 Nov 2026, 07:40 PM',
      },
      {
        key: 'dispatch',
        label: 'Dispatch',
        statusValue: 'Dispatch',
        completed: true,
        addedAt: '22 Nov 2026, 08:30 AM',
        completedAt: '22 Nov 2026, 09:15 AM',
      },
      {
        key: 'delivered',
        label: 'Delivered',
        statusValue: 'Delivered',
        completed: true,
        addedAt: '23 Nov 2026, 12:15 PM',
        completedAt: '23 Nov 2026, 01:40 PM',
      },
    ],
    timeline: [
      {
        id: 't-1',
        title: 'Delivered to Customer',
        description: 'Signed by Rohan Mehra at Indiranagar',
        timestamp: '23 Nov 2026, 01:40 PM',
        tone: 'order',
      },
      {
        id: 't-2',
        title: 'Picked Up by CartFlow Express',
        description: 'CF-CFE-5510294811 in transit',
        timestamp: '22 Nov 2026, 09:15 AM',
        tone: 'address',
      },
    ],
  },
  {
    id: 'ORD-99414',
    customer: 'Devansh Kapur',
    email: 'devansh.kapur@studio.co',
    phone: '+91 98104 61209',
    addressDetails: {
      label: 'Home',
      name: 'Devansh Kapur',
      address: 'B-24 Vasant Vihar',
      landmark: 'Near Priya Market',
      city: 'New Delhi',
      state: 'DL',
      postalCode: '110057',
      phone: '+91 98104 61209',
    },
    shippingAddress: 'B-24 Vasant Vihar, New Delhi, DL - 110057',
    itemsSummary: 'Wool Minimalist Overcoat (1)',
    itemsList: [
      {
        productId: 11,
        title: 'Structured Wool-Blend Minimalist Overcoat',
        variant: 'L • Charcoal',
        qty: 1,
        price: 6499,
      },
    ],
    subtotal: 6499,
    discount: 0,
    shippingFee: 0,
    total: 6499,
    payment: 'Prepaid (Cards)',
    paymentStatus: 'Paid',
    status: 'Delivered',
    courier: 'CartFlow Same-Day',
    service: 'Local Fleet',
    waybill: 'CF-CFD-1192847291',
    weight: '2.6 kg',
    notes: '',
    date: '20 Nov 2026, 01:10 PM',
    timeline: [
      {
        id: 't-1',
        title: 'Delivered to Customer',
        description: 'Same-day Delhi NCR delivery completed',
        timestamp: '21 Nov 2026, 05:20 PM',
        tone: 'order',
      },
    ],
  },
  {
    id: 'ORD-99413',
    customer: 'Tarun Khurana',
    email: 'tarun.k@gmail.com',
    phone: '+91 98220 55110',
    addressDetails: {
      label: 'Work',
      name: 'Tarun Khurana',
      address: 'Lane 6, Koregaon Park',
      landmark: 'Near Osho Garden',
      city: 'Pune',
      state: 'MH',
      postalCode: '411001',
      phone: '+91 98220 55110',
    },
    shippingAddress: 'Lane 6, Koregaon Park, Pune, MH - 411001',
    itemsSummary: 'Riviera Knit Polo (2)',
    itemsList: [
      {
        productId: 5,
        title: 'The Riviera Textured Knit Polo',
        variant: 'M • Royal Navy',
        qty: 2,
        price: 2199,
      },
    ],
    subtotal: 4398,
    discount: 0,
    shippingFee: 0,
    total: 4398,
    payment: 'Razorpay (UPI)',
    paymentStatus: 'Paid',
    status: 'Confirmed',
    courier: 'CartFlow Express',
    service: 'In-House Express',
    waybill: '',
    weight: '0.8 kg',
    notes: '',
    date: '19 Nov 2026, 03:45 PM',
    timeline: [
      {
        id: 't-1',
        title: 'Order Confirmed',
        description: 'Ready for warehouse packing',
        timestamp: '19 Nov 2026, 03:45 PM',
        tone: 'account',
      },
    ],
  },
];

export function loadAdminOrders() {
  try {
    const saved = localStorage.getItem(ADMIN_ORDERS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return SEED_ADMIN_ORDERS.map((o) => ({
    ...o,
    addressDetails: o.addressDetails ? { ...o.addressDetails } : null,
    itemsList: [...(o.itemsList || [])],
    timeline: [...(o.timeline || [])],
  }));
}

export function saveAdminOrders(list) {
  try {
    localStorage.setItem(ADMIN_ORDERS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}
