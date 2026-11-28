import React from 'react';

const DEFAULT_RANGE_OPTIONS = ['All', '7D', '1M', '6M', '1Y'];

export default function RangePills({
  value,
  onChange,
  options = DEFAULT_RANGE_OPTIONS,
  className = '',
}) {
  return (
    <div className={`cf-admin-range-pills ${className}`.trim()}>
      {options.map((range) => (
        <button
          key={range}
          type="button"
          className={`cf-admin-range-pill ${value === range ? 'is-active' : ''}`}
          onClick={() => onChange(range)}
        >
          {range}
        </button>
      ))}
    </div>
  );
}
