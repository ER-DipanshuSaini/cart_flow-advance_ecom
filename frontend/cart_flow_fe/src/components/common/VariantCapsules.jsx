import React from 'react';
import './VariantCapsules.css';

const COLOR_HEX_MAP = {
  obsidian: '#111827',
  black: '#111827',
  'midnight black': '#0f172a',
  'ecru cream': '#f3ead8',
  ivory: '#f5f0e6',
  sandstone: '#c8b49a',
  charcoal: '#36454f',
  espresso: '#4b3621',
  'royal navy': '#1e3a8a',
  navy: '#1e3a8a',
  'sky blue': '#93c5fd',
  slate: '#475569',
  olive: '#556b2f',
  burgundy: '#6b1d2f',
  white: '#f8fafc',
};

const HEX_TO_NAME_MAP = {
  '#0f172a': 'Obsidian',
  '#111827': 'Obsidian',
  '#1e3a8a': 'Royal Navy',
  '#003f7f': 'Royal Navy',
  '#334155': 'Charcoal',
  '#36454f': 'Charcoal',
  '#93c5fd': 'Sky Blue',
  '#bfdbfe': 'Sky Blue',
  '#e2e8f0': 'Ecru Cream',
  '#f3ead8': 'Ecru Cream',
  '#c8b49a': 'Sandstone',
  '#4b3621': 'Espresso',
};

function resolveColorHex(colorName) {
  const clean = String(colorName || '').trim().toLowerCase();
  if (!clean) return '#1e3a8a';
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(clean)) return clean;
  return COLOR_HEX_MAP[clean] || '#1e3a8a';
}

function resolveColorLabel(colorVal) {
  const raw = String(colorVal || '').trim();
  if (!raw) return '';
  if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(raw)) {
    return HEX_TO_NAME_MAP[raw.toLowerCase()] || raw.toUpperCase();
  }
  return raw;
}

/**
 * Shared Size & Color Capsule Pills used across Cart, Checkout, Order Confirmation & Customer Orders.
 */
export default function VariantCapsules({
  variant = '',
  size = '',
  color = '',
  colorHex = '',
  qty = null,
  className = '',
}) {
  let resolvedSize = size;
  let resolvedColor = color;

  if (!resolvedSize && !resolvedColor && variant) {
    const parts = String(variant)
      .split('•')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length >= 2) {
      resolvedSize = parts[0].replace(/^Size:\s*/i, '');
      resolvedColor = parts[1];
    } else if (parts.length === 1) {
      resolvedSize = parts[0].replace(/^Size:\s*/i, '');
    }
  } else if (resolvedSize) {
    resolvedSize = String(resolvedSize).replace(/^Size:\s*/i, '');
  }

  const displayColor = resolveColorLabel(resolvedColor);
  const resolvedHex = colorHex || (resolvedColor ? resolveColorHex(resolvedColor) : '');

  if (!resolvedSize && !displayColor && qty == null) return null;

  return (
    <div className={`cf-variant-capsules-row ${className}`.trim()}>
      {resolvedSize && <span className="cf-variant-capsule">Size: {resolvedSize}</span>}
      {displayColor && (
        <span className="cf-variant-capsule">
          <span
            className="cf-variant-capsule-swatch"
            style={{ backgroundColor: resolvedHex }}
          />
          <span>{displayColor}</span>
        </span>
      )}
      {qty != null && <span className="cf-variant-capsule-qty">Qty: {qty}</span>}
    </div>
  );
}
