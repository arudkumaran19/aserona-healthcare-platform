import React, { useState } from 'react';
import { CheckCircle2, XCircle, Barcode, Copy, Check, Hash, Sparkles } from 'lucide-react';

export function calculateGs1CheckDigit(digitsWithoutCheck: string): number {
  const digits = digitsWithoutCheck.replace(/\D/g, '').split('').map(Number);
  if (digits.length === 0) return 0;

  let sum = 0;
  let multiplier = 3;
  for (let i = digits.length - 1; i >= 0; i--) {
    sum += digits[i] * multiplier;
    multiplier = multiplier === 3 ? 1 : 3;
  }
  const mod = sum % 10;
  return mod === 0 ? 0 : 10 - mod;
}

export function Gs1BarcodeValidator() {
  const [inputGtin, setInputGtin] = useState('00300012345671');
  const [copied, setCopied] = useState(false);

  const cleanDigits = inputGtin.replace(/\D/g, '');
  const isValidLength = cleanDigits.length === 14 || cleanDigits.length === 13 || cleanDigits.length === 12;

  let calculatedCheckDigit: number | null = null;
  let actualCheckDigit: number | null = null;
  let isValid = false;

  if (cleanDigits.length >= 8) {
    const withoutCheck = cleanDigits.slice(0, -1);
    actualCheckDigit = Number(cleanDigits.slice(-1));
    calculatedCheckDigit = calculateGs1CheckDigit(withoutCheck);
    isValid = calculatedCheckDigit === actualCheckDigit;
  }

  // Breakdown for standard GTIN-14 (indicator, prefix, item reference, check)
  const indicator = cleanDigits.length === 14 ? cleanDigits[0] : '0';
  const prefix = cleanDigits.length >= 7 ? cleanDigits.slice(cleanDigits.length === 14 ? 1 : 0, 4) : '---';
  const itemRef = cleanDigits.length >= 10 ? cleanDigits.slice(4, -1) : '---';

  function handleCopy() {
    navigator.clipboard.writeText(inputGtin);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-teal-50 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
            <Barcode size={20} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900 tracking-tight">
              GS1 GTIN & GLN Check-Digit Validator
            </h3>
            <p className="text-xs text-slate-500">
              Deterministic Modulo 10 check algorithm for healthcare trade serials
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setInputGtin('00300012345671')}
            className="text-[11px] px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-md font-mono font-medium transition shadow-sm"
          >
            Example GTIN-14
          </button>
          <button
            type="button"
            onClick={() => setInputGtin('0841234567897')}
            className="text-[11px] px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-md font-mono font-medium transition shadow-sm"
          >
            Example GLN-13
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Input Column */}
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Barcode Digits (GTIN-14, GTIN-13, or GLN-13)
            </label>
            <div className="relative">
              <input
                type="text"
                value={inputGtin}
                onChange={(e) => setInputGtin(e.target.value)}
                placeholder="e.g. 00300012345678"
                className="w-full font-mono text-sm px-3.5 py-2.5 pr-14 border border-slate-300 rounded-lg bg-slate-50/30 text-slate-900 tracking-wider focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-teal-500 transition"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition"
                title="Copy identifier"
                aria-label="Copy identifier"
              >
                {copied ? <Check size={14} className="text-teal-600" /> : <Copy size={14} />}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs px-1">
            <div className="flex items-center gap-1.5 text-slate-500">
              <Hash size={13} className="text-slate-400" />
              <span>Digit Count:</span>
              <span className="font-mono font-bold text-slate-800">{cleanDigits.length}</span>
            </div>
            {isValidLength && (
              <span className="text-slate-500 font-mono text-[11px] bg-slate-100 px-2 py-0.5 rounded">
                {cleanDigits.length === 14 ? 'GTIN-14 Packaging Level' : 'GLN Location/Product'}
              </span>
            )}
          </div>
        </div>

        {/* Real-time Math Output Card */}
        <div
          className={`p-4 rounded-xl border transition-all ${
            isValid
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
              : cleanDigits.length >= 8
              ? 'bg-rose-50/70 border-rose-200 text-rose-950'
              : 'bg-slate-50 border-slate-200 text-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Validation Status
            </span>
            {cleanDigits.length >= 8 ? (
              isValid ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-100/80 border border-emerald-300/60 px-2.5 py-0.5 rounded-full shadow-xs">
                  <CheckCircle2 size={13} /> Modulo 10 Match
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700 bg-rose-100/80 border border-rose-300/60 px-2.5 py-0.5 rounded-full shadow-xs">
                  <XCircle size={13} /> Check Digit Mismatch
                </span>
              )
            ) : (
              <span className="text-xs text-slate-400 font-medium">Waiting for 8+ digits</span>
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3 text-xs font-mono bg-white/70 rounded-lg p-2.5 border border-slate-200/50">
            <div>
              <span className="text-slate-500 block text-[10px] uppercase font-sans tracking-wide">Given Check</span>
              <span className="font-bold text-base text-slate-900">
                {actualCheckDigit !== null ? actualCheckDigit : '-'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px] uppercase font-sans tracking-wide">Computed Check</span>
              <span
                className={`font-bold text-base ${
                  isValid ? 'text-emerald-700' : 'text-rose-700'
                }`}
              >
                {calculatedCheckDigit !== null ? calculatedCheckDigit : '-'}
              </span>
            </div>
          </div>

          {/* GS1 AI Structure Breakdown: Color-coded chips per Task 1.3 */}
          {cleanDigits.length === 14 && (
            <div className="mt-3 pt-2.5 border-t border-slate-200/80 text-[11px] font-mono grid grid-cols-4 gap-1.5 text-center">
              <div className="bg-blue-50/90 p-1.5 rounded-md border border-blue-200 shadow-xs">
                <span className="text-[10px] text-blue-600 block font-sans font-medium">Indicator</span>
                <span className="font-bold text-blue-900">{indicator}</span>
              </div>
              <div className="bg-purple-50/90 p-1.5 rounded-md border border-purple-200 shadow-xs">
                <span className="text-[10px] text-purple-600 block font-sans font-medium">Company Prefix</span>
                <span className="font-bold text-purple-900">{prefix}</span>
              </div>
              <div className="bg-teal-50/90 p-1.5 rounded-md border border-teal-200 shadow-xs">
                <span className="text-[10px] text-teal-600 block font-sans font-medium">Item Ref</span>
                <span className="font-bold text-teal-900">{itemRef}</span>
              </div>
              <div className="bg-emerald-50/90 p-1.5 rounded-md border border-emerald-200 shadow-xs">
                <span className="text-[10px] text-emerald-600 block font-sans font-medium">Modulo 10</span>
                <span className="font-bold text-emerald-900">{actualCheckDigit !== null ? actualCheckDigit : '-'}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Gs1BarcodeValidator;
