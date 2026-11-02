import React from 'react';

export function DialButton({ label, onClick, disabled = false, icon: Icon, sublabel, color = "primary" }) {
  const btnClass = 
    color === 'secondary' ? 'btn-secondary' :
    color === 'periwinkle' ? 'btn-periwinkle' :
    color === 'ghost' ? 'btn-ghost' : 'btn-primary';

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${btnClass} text-xs font-semibold px-4 py-2.5 shadow-sm`}
      title={label}
    >
      {Icon && <Icon className="w-4 h-4" />}
      <span>{label}</span>
      {sublabel && (
        <span className="text-[10px] opacity-75 font-normal ml-1">
          ({sublabel})
        </span>
      )}
    </button>
  );
}

export function StatDisplay({ label, value, unit, icon: Icon, color, status }) {
  // Accent color mapping for the icon badge
  const iconBg = 
    color === 'pink' || status === 'accent' ? 'bg-[#ffdad6] text-[#ba1a1a]' :
    color === 'mint' || status === 'green' ? 'bg-[#c2d1fe] text-[#081a3e]' :
    color === 'lavender' ? 'bg-[#dae2ff] text-[#283663]' :
    color === 'yellow' || status === 'warning' ? 'bg-[#fef08a] text-[#854d0e]' :
    'bg-[#eceef4] text-[#2c365c]';

  return (
    <div className="bg-surface-container-lowest rounded-3xl p-5 shadow-card border border-surface-container-high/60 flex flex-col justify-between transition-transform hover:-translate-y-0.5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-xs font-semibold text-on-surface-variant flex items-center gap-2">
          {Icon && (
            <div className={`w-8 h-8 rounded-xl ${iconBg} flex items-center justify-center shrink-0`}>
              <Icon className="w-4 h-4" />
            </div>
          )}
          {label}
        </span>
        <span className="w-2 h-2 rounded-full bg-secondary-container"></span>
      </div>
      
      <div className="flex items-baseline gap-1.5 mt-1">
        <span className="text-2xl sm:text-3xl font-bold tracking-tight text-primary">
          {value}
        </span>
        {unit && (
          <span className="text-xs font-medium text-on-surface-variant">
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}
