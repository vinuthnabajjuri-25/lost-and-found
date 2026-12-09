import React from 'react';
import { Bot, Cpu } from 'lucide-react';

interface ConfidenceRingProps {
  score: number;
  size?: number;
  tier?: string;
}

export const ConfidenceRing: React.FC<ConfidenceRingProps> = ({ score, size = 82, tier }) => {
  const stroke = 7;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;

  const color =
    clamped >= 72 ? '#10b981' : clamped >= 48 ? '#7c3aed' : '#64748b';

  return (
    <div className="flex flex-col items-center">
      <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            strokeWidth={stroke}
            stroke="currentColor"
            className="text-slate-200 dark:text-slate-800"
            fill="transparent"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            strokeWidth={stroke}
            stroke={color}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            fill="transparent"
            className="transition-all duration-700"
          />
        </svg>
        <div className="absolute flex flex-col items-center justify-center text-center">
          <span className="text-lg font-extrabold text-slate-900 dark:text-white">{clamped}%</span>
        </div>
      </div>
      {tier && (
        <span
          className={`mt-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
            clamped >= 72
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
              : clamped >= 48
                ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300'
                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
          }`}
        >
          {tier}
        </span>
      )}
    </div>
  );
};

export const EngineModeBadge: React.FC<{ engineMode: 'ai_model' | 'fallback_engine'; modelName?: string }> = ({
  engineMode,
  modelName,
}) => {
  const isAi = engineMode === 'ai_model';
  return (
    <span
      title={modelName}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
        isAi
          ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
          : 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300'
      }`}
    >
      {isAi ? <Bot className="h-3 w-3" /> : <Cpu className="h-3 w-3" />}
      {isAi ? 'Live AI Model' : 'Fallback CV/NLP Engine'}
    </span>
  );
};
