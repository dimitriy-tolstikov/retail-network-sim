import type { CSSProperties } from 'react'

export const cityMapRootStyle: CSSProperties = {
  border: '1px solid #d7e0e6',
  borderRadius: 10,
  padding: 12,
  background: '#f8fbfb',
}

export const displayOptionsStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '8px 20px',
  marginTop: 10,
  fontSize: 12,
}

export const legendStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '12px 16px',
  marginTop: 10,
  fontSize: 12,
  color: '#475569',
}

export const legendItemStyle: CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
}

export const swatchStyle: CSSProperties = {
  width: 14,
  height: 14,
  border: '1.5px solid #94a3b8',
  borderRadius: 4,
  flexShrink: 0,
}

export const hintStyle: CSSProperties = {
  marginTop: 8,
  fontSize: 12,
  color: '#334155',
  minHeight: 40,
}

export const intelHintStyle: CSSProperties = {
  marginTop: 4,
  marginBottom: 0,
  fontSize: 11,
  color: '#64748b',
}
