import React from 'react';
import { ListChecks, PlusCircle, Activity, History } from 'lucide-react';

const TABS = [
  { id: 'routine', label: 'Rotina', Icon: ListChecks },
  { id: 'train', label: 'Avulso', Icon: PlusCircle },
  { id: 'progress', label: 'Evolução', Icon: Activity },
  { id: 'history', label: 'Histórico', Icon: History },
];

function MobileNav({ activeTab, onChangeTab }) {
  return (
    <nav className="mobile-nav" aria-label="Navegação principal">
      {TABS.map(({ id, label, Icon }) => {
        const isActive = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            className={`mobile-nav-btn ${isActive ? 'is-active' : ''}`}
            onClick={() => onChangeTab(id)}
            aria-current={isActive ? 'page' : undefined}
          >
            <Icon size={19} aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}

export default MobileNav;
