import { apiRequest } from './api';

function formatTicketDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function mapAttachment(att) {
  if (!att) return null;
  const url = att.file || att.url || '';
  const name = att.file_name || att.name || 'Attachment';
  const isVideo = /\.(mp4|webm|mov|ogg)$/i.test(name) || /\.(mp4|webm|mov|ogg)$/i.test(url);
  return {
    id: att.id,
    url,
    name,
    type: isVideo ? 'video' : 'image',
  };
}

export function mapCustomerTicket(t) {
  if (!t) return null;
  const messages = Array.isArray(t.messages) ? t.messages : [];
  const firstMsg = messages[0] || null;
  const timelogs = messages.map((msg) => ({
    id: msg.id,
    actor:
      msg.sender_type === 'admin'
        ? `${msg.sender_name || 'Support'} (Support)`
        : 'You',
    status: t.status,
    timestamp: formatTicketDate(msg.created_at),
    message: msg.body,
    attachments: (msg.attachments || []).map(mapAttachment).filter(Boolean),
  }));

  return {
    dbId: t.id,
    id: t.ticket_number || `TKT-${t.id}`,
    customerId: t.customer_id ?? null,
    customerName: t.customer_name || 'Customer',
    customerEmail: t.customer_email || '',
    orderDbId: t.order ?? null,
    orderId: t.order_number || 'General',
    subject: t.subject || t.category || 'Support Ticket',
    category: t.category || 'Other',
    status: t.status || 'Open',
    description: t.description || firstMsg?.body || t.subject || '',
    messageCount: Number(t.message_count ?? messages.length ?? 0),
    createdAt: formatTicketDate(t.created_at),
    updatedAt: formatTicketDate(t.updated_at),
    attachments: firstMsg ? (firstMsg.attachments || []).map(mapAttachment).filter(Boolean) : [],
    timelogs,
  };
}

export function listCustomerTicketsApi(params = {}) {
  const qs = new URLSearchParams(params).toString();
  return apiRequest(`/tickets/${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    authScope: 'customer',
  });
}

export function getCustomerTicketApi(id) {
  return apiRequest(`/tickets/${id}/`, {
    method: 'GET',
    authScope: 'customer',
  });
}

export function createCustomerTicketApi({ orderId, subject, category, message, attachments = [] }) {
  const files = (attachments || []).map((a) => a?.file).filter((f) => f instanceof File);
  if (files.length > 0) {
    const fd = new FormData();
    if (orderId) fd.append('order_id', String(orderId));
    fd.append('subject', subject);
    fd.append('category', category);
    fd.append('message', message);
    files.forEach((f) => fd.append('attachments', f));
    return apiRequest('/tickets/', {
      method: 'POST',
      body: fd,
      authScope: 'customer',
      isMultipart: true,
    });
  }

  return apiRequest('/tickets/', {
    method: 'POST',
    body: {
      ...(orderId ? { order_id: orderId } : {}),
      subject,
      category,
      message,
    },
    authScope: 'customer',
  });
}

export function replyCustomerTicketApi(id, { body, attachments = [] }) {
  const files = (attachments || []).map((a) => a?.file).filter((f) => f instanceof File);
  if (files.length > 0) {
    const fd = new FormData();
    fd.append('body', body);
    files.forEach((f) => fd.append('attachments', f));
    return apiRequest(`/tickets/${id}/reply/`, {
      method: 'POST',
      body: fd,
      authScope: 'customer',
      isMultipart: true,
    });
  }

  return apiRequest(`/tickets/${id}/reply/`, {
    method: 'POST',
    body: { body },
    authScope: 'customer',
  });
}

export function getAdminTicketCountsApi() {
  return apiRequest('/admin/tickets/counts/', {
    method: 'GET',
    authScope: 'admin',
  });
}

export function listAdminTicketsApi(params = {}) {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null && v !== 'all')
  );
  const qs = new URLSearchParams(clean).toString();
  return apiRequest(`/admin/tickets/${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    authScope: 'admin',
  });
}

export function getAdminTicketApi(id) {
  return apiRequest(`/admin/tickets/${id}/`, {
    method: 'GET',
    authScope: 'admin',
  });
}

export function updateAdminTicketStatusApi(id, status) {
  return apiRequest(`/admin/tickets/${id}/`, {
    method: 'PATCH',
    body: { status },
    authScope: 'admin',
  });
}

export function replyAdminTicketApi(id, { body, attachments = [] }) {
  const files = (attachments || []).map((a) => a?.file).filter((f) => f instanceof File);
  if (files.length > 0) {
    const fd = new FormData();
    fd.append('body', body);
    files.forEach((f) => fd.append('attachments', f));
    return apiRequest(`/admin/tickets/${id}/reply/`, {
      method: 'POST',
      body: fd,
      authScope: 'admin',
      isMultipart: true,
    });
  }

  return apiRequest(`/admin/tickets/${id}/reply/`, {
    method: 'POST',
    body: { body },
    authScope: 'admin',
  });
}
