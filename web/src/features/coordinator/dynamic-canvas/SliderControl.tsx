import React from 'react';

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  impactFormula?: string;
  onChange: (newValue: number) => void;
}

export const SliderControl: React.FC<SliderProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  impactFormula,
  onChange,
}) => {
  return (
    <div className="p-4 bg-slate-50/70 border border-slate-200 rounded-lg space-y-2">
      <div className="flex items-center justify-between text-xs">
        <label className="font-semibold text-slate-800">{label}</label>
        <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
          {value} {unit}
        </span>
      </div>

      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600 focus:outline-none"
      />

      <div className="flex justify-between text-[10px] text-slate-400 font-mono">
        <span>Min: {min}</span>
        <span>Max: {max}</span>
      </div>

      {impactFormula && (
        <div className="text-[11px] text-emerald-700 bg-emerald-50/70 p-2 rounded border border-emerald-100 flex items-center gap-1.5 font-medium">
          <span>Impact:</span> {impactFormula}
        </div>
      )}
    </div>
  );
};

