import React from 'react';

// Centralized small icon fallbacks to avoid external dependency on `lucide-react`.
const __iconMap = {
  Search: '🔍',
  ShoppingCart: '🛒',
  Trash2: '🗑',
  X: '✕',
  CreditCard: '💳',
  DollarSign: '💵',
  Smartphone: '📱',
  FileText: '📄',
  Plus: '➕',
  Minus: '➖',
  User: '👤',
  Edit: '✏️'
};

const Icon = ({ name, size = 16, style = {}, ...rest }) => (
  <span {...rest} style={{ fontSize: size, lineHeight: 1, display: 'inline-block', ...style }}>{__iconMap[name] || '◻️'}</span>
);

export const Search = (p) => <Icon name="Search" {...p} />;
export const ShoppingCart = (p) => <Icon name="ShoppingCart" {...p} />;
export const Trash2 = (p) => <Icon name="Trash2" {...p} />;
export const X = (p) => <Icon name="X" {...p} />;
export const CreditCard = (p) => <Icon name="CreditCard" {...p} />;
export const DollarSign = (p) => <Icon name="DollarSign" {...p} />;
export const Smartphone = (p) => <Icon name="Smartphone" {...p} />;
export const FileText = (p) => <Icon name="FileText" {...p} />;
export const Plus = (p) => <Icon name="Plus" {...p} />;
export const Minus = (p) => <Icon name="Minus" {...p} />;
export const User = (p) => <Icon name="User" {...p} />;
export const Edit = (p) => <Icon name="Edit" {...p} />;

export default Icon;
