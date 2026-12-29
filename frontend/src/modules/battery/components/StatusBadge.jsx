import React from 'react';

export default function StatusBadge({ status }) {
  const value = status || 'UNKNOWN';
  return <span className={`battery-status battery-status--${value.toLowerCase()}`}>{value.replaceAll('_', ' ')}</span>;
}
