import React, { useEffect, useState } from 'react';
import { Calculator, Lock, Unlock, X, Timer, CheckCircle2 } from 'lucide-react';
import { useUiStore } from '../stores/uiStore.js';

function factorial(n: number): number {
  if (n < 0 || !Number.isInteger(n) || n > 170) return NaN;
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

const DRILLS = [
  { prompt: 'Compute sin(30°) in Deg mode', target: 0.5, tol: 0.001 },
  { prompt: 'Compute ln(e^2) (enter 2 -> e^x -> ln)', target: 2, tol: 0.001 },
  { prompt: 'Compute 1 / sqrt(16)', target: 0.25, tol: 0.001 },
  { prompt: 'Compute 5! + 2^3', target: 128, tol: 0.001 },
];

export const VirtualCalculator: React.FC = () => {
  const { calcOpen, setCalcOpen } = useUiStore();
  const [display, setDisplay] = useState('0');
  const [expression, setExpression] = useState('');
  const [pendingOp, setPendingOp] = useState<string | null>(null);
  const [storedVal, setStoredVal] = useState<number | null>(null);
  const [memory, setMemory] = useState<number>(0);
  const [degMode, setDegMode] = useState<boolean>(true);
  const [resetOnNextDigit, setResetOnNextDigit] = useState<boolean>(false);
  const [keyboardLocked, setKeyboardLocked] = useState<boolean>(true);

  // Drill mode
  const [drillIdx, setDrillIdx] = useState<number | null>(null);
  const [drillStartMs, setDrillStartMs] = useState<number>(0);
  const [drillElapsedSec, setDrillElapsedSec] = useState<number>(0);
  const [drillPassed, setDrillPassed] = useState<boolean>(false);

  useEffect(() => {
    if (drillIdx === null || drillPassed) return;
    const id = window.setInterval(() => {
      setDrillElapsedSec(Number(((Date.now() - drillStartMs) / 1000).toFixed(1)));
    }, 100);
    return () => clearInterval(id);
  }, [drillIdx, drillStartMs, drillPassed]);

  useEffect(() => {
    if (!calcOpen || !keyboardLocked) return;
    const blockKeys = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (/^[0-9+\-*/.=()]$/.test(e.key)) {
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', blockKeys);
    return () => window.removeEventListener('keydown', blockKeys);
  }, [calcOpen, keyboardLocked]);

  if (!calcOpen) return null;

  const formatNum = (val: number): string => {
    if (!Number.isFinite(val)) return 'Error';
    const rounded = Number(val.toPrecision(12));
    return String(rounded);
  };

  const checkDrill = (val: number) => {
    if (drillIdx === null || drillPassed) return;
    const d = DRILLS[drillIdx];
    if (Math.abs(val - d.target) <= d.tol) {
      setDrillPassed(true);
    }
  };

  const inputDigit = (d: string) => {
    if (display === 'Error' || resetOnNextDigit) {
      setDisplay(d === '.' ? '0.' : d);
      setResetOnNextDigit(false);
    } else {
      if (d === '.' && display.includes('.')) return;
      setDisplay(display === '0' && d !== '.' ? d : display + d);
    }
  };

  const applyBinary = (a: number, b: number, op: string): number => {
    switch (op) {
      case '+':
        return a + b;
      case '-':
        return a - b;
      case '*':
        return a * b;
      case '/':
        return b === 0 ? NaN : a / b;
      case 'x^y':
        return Math.pow(a, b);
      case 'mod':
        return a % b;
      default:
        return b;
    }
  };

  const pressBinary = (op: string) => {
    const cur = parseFloat(display);
    if (storedVal !== null && pendingOp && !resetOnNextDigit) {
      const res = applyBinary(storedVal, cur, pendingOp);
      setStoredVal(res);
      setDisplay(formatNum(res));
      setExpression(`${formatNum(res)} ${op}`);
    } else {
      setStoredVal(cur);
      setExpression(`${formatNum(cur)} ${op}`);
    }
    setPendingOp(op);
    setResetOnNextDigit(true);
  };

  const pressEquals = () => {
    if (storedVal === null || !pendingOp) return;
    const cur = parseFloat(display);
    const res = applyBinary(storedVal, cur, pendingOp);
    setExpression(`${formatNum(storedVal)} ${pendingOp} ${formatNum(cur)} =`);
    setDisplay(formatNum(res));
    setStoredVal(null);
    setPendingOp(null);
    setResetOnNextDigit(true);
    checkDrill(res);
  };

  // Authentic TCS iON postfix unary evaluation (number first, then function key!)
  const pressUnary = (fn: string) => {
    const x = parseFloat(display);
    const toRad = (v: number) => (degMode ? (v * Math.PI) / 180 : v);
    let res = x;
    let label = fn;
    switch (fn) {
      case 'sin':
        res = Math.sin(toRad(x));
        break;
      case 'cos':
        res = Math.cos(toRad(x));
        break;
      case 'tan':
        res = Math.tan(toRad(x));
        break;
      case 'asin':
        res = degMode ? (Math.asin(x) * 180) / Math.PI : Math.asin(x);
        break;
      case 'acos':
        res = degMode ? (Math.acos(x) * 180) / Math.PI : Math.acos(x);
        break;
      case 'atan':
        res = degMode ? (Math.atan(x) * 180) / Math.PI : Math.atan(x);
        break;
      case 'log':
        res = Math.log10(x);
        break;
      case 'ln':
        res = Math.log(x);
        break;
      case 'e^x':
        res = Math.exp(x);
        break;
      case '10^x':
        res = Math.pow(10, x);
        break;
      case 'x^2':
        res = x * x;
        label = 'sqr';
        break;
      case 'sqrt':
        res = Math.sqrt(x);
        break;
      case '1/x':
        res = x === 0 ? NaN : 1 / x;
        label = 'reciproc';
        break;
      case 'n!':
        res = factorial(x);
        label = 'fact';
        break;
      case '+/-':
        res = -x;
        setDisplay(formatNum(res));
        return;
    }
    setExpression(`${label}(${formatNum(x)})`);
    setDisplay(formatNum(res));
    setResetOnNextDigit(true);
    checkDrill(res);
  };

  const clearAll = () => {
    setDisplay('0');
    setExpression('');
    setStoredVal(null);
    setPendingOp(null);
    setResetOnNextDigit(false);
  };

  const startDrill = () => {
    clearAll();
    const nextIdx = drillIdx === null ? 0 : (drillIdx + 1) % DRILLS.length;
    setDrillIdx(nextIdx);
    setDrillStartMs(Date.now());
    setDrillElapsedSec(0);
    setDrillPassed(false);
  };

  return (
    <div className="fixed bottom-20 right-4 z-50 w-[340px] max-w-[calc(100vw-2rem)] rounded-xl border border-slate-300 bg-slate-100 shadow-2xl dark:border-slate-700 dark:bg-slate-900 md:bottom-6">
      {/* Header */}
      <div className="flex items-center justify-between rounded-t-xl bg-sky-700 px-3 py-2 text-white">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <Calculator className="h-4 w-4" />
          <span>TCS iON GATE Calculator (Postfix)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setKeyboardLocked((k) => !k)}
            title={keyboardLocked ? 'Mouse-Only Lock ON' : 'Keyboard Lock OFF'}
            className="rounded px-1.5 py-0.5 text-[10px] font-medium bg-sky-800 hover:bg-sky-900 flex items-center gap-1"
          >
            {keyboardLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
            {keyboardLocked ? 'Mouse-Only' : 'Unlocked'}
          </button>
          <button
            type="button"
            onClick={() => setCalcOpen(false)}
            className="rounded p-1 hover:bg-sky-800"
            aria-label="Close calculator"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Drill Bar */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-200/70 px-3 py-1.5 text-[11px] dark:border-slate-800 dark:bg-slate-800/70">
        {drillIdx === null ? (
          <span className="text-slate-600 dark:text-slate-300">
            Enter number first, then function (e.g. 30 → sin)
          </span>
        ) : (
          <div className="flex items-center gap-1.5 font-medium">
            {drillPassed ? (
              <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" /> Solved in {drillElapsedSec}s!
              </span>
            ) : (
              <span className="text-amber-700 dark:text-amber-300">
                {DRILLS[drillIdx].prompt} ({drillElapsedSec}s)
              </span>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={startDrill}
          className="ml-2 flex shrink-0 items-center gap-1 rounded bg-indigo-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-indigo-500"
        >
          <Timer className="h-3 w-3" />
          {drillIdx === null ? 'Speed Drill' : 'Next'}
        </button>
      </div>

      {/* Two-Line Display */}
      <div className="m-2.5 rounded-lg border border-slate-300 bg-white p-2.5 text-right font-mono dark:border-slate-700 dark:bg-slate-950">
        <div className="min-h-[16px] truncate text-[11px] text-slate-500 dark:text-slate-400">
          {expression || '\u00A0'}
        </div>
        <div
          data-testid="vcalc-display"
          className="truncate text-xl font-bold text-slate-900 dark:text-slate-50"
        >
          {display}
        </div>
        <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500">
          <span>MEM: {memory !== 0 ? formatNum(memory) : '0'}</span>
          <button
            type="button"
            onClick={() => setDegMode((d) => !d)}
            className="rounded bg-slate-200 px-2 py-0.5 font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200"
          >
            {degMode ? 'DEG' : 'RAD'}
          </button>
        </div>
      </div>

      {/* Keypad */}
      <div className="grid grid-cols-5 gap-1.5 p-2.5 pt-0 font-mono text-xs">
        {/* Memory Row */}
        {[
          { label: 'MC', fn: () => setMemory(0) },
          {
            label: 'MR',
            fn: () => {
              setDisplay(formatNum(memory));
              setResetOnNextDigit(true);
            },
          },
          { label: 'MS', fn: () => setMemory(parseFloat(display) || 0) },
          { label: 'M+', fn: () => setMemory((m) => m + (parseFloat(display) || 0)) },
          { label: 'M-', fn: () => setMemory((m) => m - (parseFloat(display) || 0)) },
        ].map((b) => (
          <button
            key={b.label}
            type="button"
            onClick={b.fn}
            className="min-h-[36px] rounded bg-amber-100 font-semibold text-amber-900 hover:bg-amber-200 dark:bg-amber-950/60 dark:text-amber-300"
          >
            {b.label}
          </button>
        ))}

        {/* Scientific Row 1 */}
        {['sin', 'cos', 'tan', 'log', 'ln'].map((fn) => (
          <button
            key={fn}
            type="button"
            onClick={() => pressUnary(fn)}
            className="min-h-[36px] rounded bg-slate-200 text-slate-800 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200"
          >
            {fn}
          </button>
        ))}

        {/* Scientific Row 2 */}
        {['asin', 'acos', 'atan', 'e^x', '10^x'].map((fn) => (
          <button
            key={fn}
            type="button"
            onClick={() => pressUnary(fn)}
            className="min-h-[36px] rounded bg-slate-200 text-[11px] text-slate-800 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200"
          >
            {fn}
          </button>
        ))}

        {/* Scientific Row 3 */}
        <button
          type="button"
          onClick={() => pressUnary('x^2')}
          className="min-h-[36px] rounded bg-slate-200 text-slate-800 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200"
        >
          x²
        </button>
        <button
          type="button"
          onClick={() => pressBinary('x^y')}
          className="min-h-[36px] rounded bg-slate-200 text-slate-800 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200"
        >
          xʸ
        </button>
        <button
          type="button"
          onClick={() => pressUnary('sqrt')}
          className="min-h-[36px] rounded bg-slate-200 text-slate-800 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200"
        >
          √x
        </button>
        <button
          type="button"
          onClick={() => pressUnary('1/x')}
          className="min-h-[36px] rounded bg-slate-200 text-slate-800 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200"
        >
          1/x
        </button>
        <button
          type="button"
          onClick={() => pressUnary('n!')}
          className="min-h-[36px] rounded bg-slate-200 text-slate-800 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200"
        >
          n!
        </button>

        {/* Digits & Basic Ops */}
        {['7', '8', '9'].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => inputDigit(d)}
            className="min-h-[40px] rounded bg-white font-bold text-slate-900 shadow-sm hover:bg-slate-50 dark:bg-slate-700 dark:text-white"
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => pressBinary('/')}
          className="min-h-[40px] rounded bg-sky-100 font-bold text-sky-900 dark:bg-sky-950 dark:text-sky-300"
        >
          ÷
        </button>
        <button
          type="button"
          onClick={() => setDisplay((d) => (d.length > 1 ? d.slice(0, -1) : '0'))}
          className="min-h-[40px] rounded bg-rose-100 font-semibold text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
        >
          ←
        </button>

        {['4', '5', '6'].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => inputDigit(d)}
            className="min-h-[40px] rounded bg-white font-bold text-slate-900 shadow-sm hover:bg-slate-50 dark:bg-slate-700 dark:text-white"
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => pressBinary('*')}
          className="min-h-[40px] rounded bg-sky-100 font-bold text-sky-900 dark:bg-sky-950 dark:text-sky-300"
        >
          ×
        </button>
        <button
          type="button"
          onClick={clearAll}
          className="min-h-[40px] rounded bg-rose-600 font-bold text-white hover:bg-rose-500"
        >
          C
        </button>

        {['1', '2', '3'].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => inputDigit(d)}
            className="min-h-[40px] rounded bg-white font-bold text-slate-900 shadow-sm hover:bg-slate-50 dark:bg-slate-700 dark:text-white"
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => pressBinary('-')}
          className="min-h-[40px] rounded bg-sky-100 font-bold text-sky-900 dark:bg-sky-950 dark:text-sky-300"
        >
          −
        </button>
        <button
          type="button"
          onClick={() => {
            setDisplay(formatNum(Math.PI));
            setResetOnNextDigit(true);
          }}
          className="min-h-[40px] rounded bg-slate-200 font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-200"
        >
          π
        </button>

        <button
          type="button"
          onClick={() => inputDigit('0')}
          className="min-h-[40px] rounded bg-white font-bold text-slate-900 shadow-sm hover:bg-slate-50 dark:bg-slate-700 dark:text-white"
        >
          0
        </button>
        <button
          type="button"
          onClick={() => inputDigit('.')}
          className="min-h-[40px] rounded bg-white font-bold text-slate-900 shadow-sm hover:bg-slate-50 dark:bg-slate-700 dark:text-white"
        >
          .
        </button>
        <button
          type="button"
          onClick={() => pressUnary('+/-')}
          className="min-h-[40px] rounded bg-white font-bold text-slate-900 shadow-sm hover:bg-slate-50 dark:bg-slate-700 dark:text-white"
        >
          ±
        </button>
        <button
          type="button"
          onClick={() => pressBinary('+')}
          className="min-h-[40px] rounded bg-sky-100 font-bold text-sky-900 dark:bg-sky-950 dark:text-sky-300"
        >
          +
        </button>
        <button
          type="button"
          onClick={pressEquals}
          className="min-h-[40px] rounded bg-emerald-600 font-bold text-white hover:bg-emerald-500"
        >
          =
        </button>
      </div>
    </div>
  );
};
