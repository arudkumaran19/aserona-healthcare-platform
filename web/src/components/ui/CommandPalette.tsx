import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  LayoutDashboard,
  Pill,
  PackagePlus,
  CalendarCheck,
  AlertTriangle,
  TrendingUp,
  LineChart,
  ArrowRightLeft,
  Clock,
  Building2,
  ClipboardList,
  Sparkles,
  BadgeCheck,
  BrainCircuit,
  Users,
  ShieldCheck,
  Network,
  X,
  CornerDownLeft,
} from 'lucide-react';

interface CommandItem {
  id: string;
  title: string;
  subtitle: string;
  path: string;
  category: string;
  icon: React.ReactNode;
}

const COMMAND_ITEMS: CommandItem[] = [
  {
    id: 'dashboard',
    title: 'Dashboard Overview',
    subtitle: 'System status, node telemetry, and real-time alerts',
    path: '/dashboard',
    category: 'Overview',
    icon: <LayoutDashboard size={16} />,
  },
  {
    id: 'inventory',
    title: 'Inventory Catalog',
    subtitle: 'Track active hospital pharmacy medicines and stock on hand',
    path: '/inventory',
    category: 'Inventory',
    icon: <Pill size={16} />,
  },
  {
    id: 'inventory-receive',
    title: 'Receive Stock',
    subtitle: 'Intake batch deliveries with GS1 barcode verification',
    path: '/inventory/receive',
    category: 'Inventory',
    icon: <PackagePlus size={16} />,
  },
  {
    id: 'inventory-expiry',
    title: 'Expiry Monitor',
    subtitle: 'Monitor shelf-life risks and prevent medicine wastage',
    path: '/inventory/expiry',
    category: 'Inventory',
    icon: <CalendarCheck size={16} />,
  },
  {
    id: 'demand-shortages',
    title: 'Critical Shortages',
    subtitle: 'Anticipate emerging deficit exposure across facilities',
    path: '/demand/shortages',
    category: 'Demand & Shortage',
    icon: <AlertTriangle size={16} />,
  },
  {
    id: 'demand-forecasts',
    title: 'Demand Forecasts',
    subtitle: 'Predict consumption patterns with Holt-Winters models',
    path: '/demand/forecasts',
    category: 'Demand & Shortage',
    icon: <TrendingUp size={16} />,
  },
  {
    id: 'demand-consumption',
    title: 'Consumption Analytics',
    subtitle: 'Inspect historical ward burn velocity across clinical nodes',
    path: '/demand/consumption',
    category: 'Demand & Shortage',
    icon: <LineChart size={16} />,
  },
  {
    id: 'transfers',
    title: 'Redistribution Transfers',
    subtitle: 'Inter-facility transfer orchestration and live GPS tracking',
    path: '/transfers',
    category: 'Redistribution',
    icon: <ArrowRightLeft size={16} />,
  },
  {
    id: 'history',
    title: 'Transfer History',
    subtitle: 'Completed multi-node reallocations with cold-chain seals',
    path: '/history',
    category: 'Redistribution',
    icon: <Clock size={16} />,
  },
  {
    id: 'procurement-suppliers',
    title: 'Supplier Directory',
    subtitle: 'Audited pharmaceutical distributors and lead-time scores',
    path: '/procurement/suppliers',
    category: 'Procurement',
    icon: <Building2 size={16} />,
  },
  {
    id: 'procurement-orders',
    title: 'Purchase Orders',
    subtitle: 'Emergency replenishment orders and EDI 850 generation',
    path: '/procurement/orders',
    category: 'Procurement',
    icon: <ClipboardList size={16} />,
  },
  {
    id: 'coordinator',
    title: 'Coordinator AI Console',
    subtitle: 'Autonomous multi-agent orchestration for supply continuity',
    path: '/coordinator',
    category: 'AI Coordination',
    icon: <BrainCircuit size={16} />,
  },
  {
    id: 'admin-interop',
    title: 'Interoperability & Compliance',
    subtitle: 'GS1, EPCIS 2.0 ledger, EDI gateways, and 21 CFR Part 11',
    path: '/admin/interoperability',
    category: 'Administration',
    icon: <Network size={16} />,
  },
  {
    id: 'admin-audit',
    title: 'Cryptographic Audit Trail',
    subtitle: 'SHA-256 hash-chained event logs and dual-signoff verification',
    path: '/admin/audit-logs',
    category: 'Administration',
    icon: <ShieldCheck size={16} />,
  },
];

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CommandPalette({ isOpen, onClose }: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const filteredItems = COMMAND_ITEMS.filter((item) => {
    const q = query.toLowerCase().trim();
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.subtitle.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (!isOpen) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1 < filteredItems.length ? prev + 1 : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 >= 0 ? prev - 1 : filteredItems.length - 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredItems[selectedIndex]) {
          navigate(filteredItems[selectedIndex].path);
          onClose();
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredItems, selectedIndex, navigate, onClose]);

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: '15vh',
        background: 'rgba(15, 23, 42, 0.65)',
        backdropFilter: 'blur(6px)',
      }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Command Navigation Palette"
    >
      <div
        style={{
          width: '100%',
          maxWidth: 620,
          background: '#0f172a',
          border: '1px solid #334155',
          borderRadius: 12,
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          margin: '0 16px',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            padding: '14px 16px',
            borderBottom: '1px solid #1e293b',
            gap: 12,
          }}
        >
          <Search size={18} style={{ color: '#0d9488', flexShrink: 0 }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type a command or jump to workspace..."
            style={{
              flex: 1,
              background: 'transparent',
              border: 'none',
              color: '#f8fafc',
              fontSize: '0.875rem',
              outline: 'none',
              padding: 0,
            }}
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              style={{
                background: 'none',
                border: 'none',
                color: '#64748b',
                cursor: 'pointer',
                padding: 2,
              }}
            >
              <X size={15} />
            </button>
          ) : (
            <kbd
              style={{
                fontSize: '0.6875rem',
                fontFamily: 'monospace',
                background: '#1e293b',
                color: '#94a3b8',
                padding: '2px 6px',
                borderRadius: 4,
                border: '1px solid #334155',
              }}
            >
              ESC
            </kbd>
          )}
        </div>

        {/* Results List */}
        <div
          style={{
            maxHeight: 380,
            overflowY: 'auto',
            padding: '8px',
          }}
        >
          {filteredItems.length === 0 ? (
            <div
              style={{
                padding: '32px 16px',
                textAlign: 'center',
                color: '#64748b',
                fontSize: '0.8125rem',
              }}
            >
              No matching workspace or action found for "{query}".
            </div>
          ) : (
            filteredItems.map((item, index) => {
              const isSelected = index === selectedIndex;
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    navigate(item.path);
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(index)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: 8,
                    background: isSelected ? 'rgba(13, 148, 136, 0.15)' : 'transparent',
                    cursor: 'pointer',
                    transition: 'background 100ms ease',
                    marginBottom: 2,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                    <div
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 6,
                        background: isSelected ? '#0d9488' : '#1e293b',
                        color: isSelected ? '#ffffff' : '#94a3b8',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                        transition: 'all 120ms ease',
                      }}
                    >
                      {item.icon}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: '0.8125rem',
                          fontWeight: 600,
                          color: isSelected ? '#ffffff' : '#e2e8f0',
                        }}
                      >
                        {item.title}
                      </div>
                      <div
                        style={{
                          fontSize: '0.71875rem',
                          color: '#64748b',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {item.subtitle}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    <span
                      style={{
                        fontSize: '0.65625rem',
                        fontWeight: 600,
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        color: isSelected ? '#5eead4' : '#475569',
                        padding: '1px 6px',
                        borderRadius: 4,
                        background: isSelected ? 'rgba(94, 234, 212, 0.1)' : '#1e293b',
                      }}
                    >
                      {item.category}
                    </span>
                    {isSelected && (
                      <CornerDownLeft size={13} style={{ color: '#2dd4bf' }} />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer info */}
        <div
          style={{
            padding: '8px 16px',
            background: '#090d16',
            borderTop: '1px solid #1e293b',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '0.6875rem',
            color: '#64748b',
          }}
        >
          <div style={{ display: 'flex', gap: 12 }}>
            <span>Navigate: <kbd style={{ color: '#94a3b8' }}>↑</kbd> <kbd style={{ color: '#94a3b8' }}>↓</kbd></span>
            <span>Select: <kbd style={{ color: '#94a3b8' }}>↵</kbd></span>
          </div>
          <span>Aserona Institutional Workspace Navigator</span>
        </div>
      </div>
    </div>
  );
}

export default CommandPalette;

