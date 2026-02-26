import React from 'react';

interface ScoreGaugeProps {
  score: number;
  size?: 'sm' | 'md' | 'lg';
}

export function ScoreGauge({ score, size = 'md' }: ScoreGaugeProps) {
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const halfCircumference = circumference / 2;
  const strokeDashoffset = halfCircumference - (score / 1000) * halfCircumference;

  const getColor = (s: number) => {
    if (s >= 750) return '#10b981'; // Emerald
    if (s >= 500) return '#f59e0b'; // Amber
    return '#ef4444'; // Red
  };

  const color = getColor(score);
  const sizeClass = size === 'sm' ? 'w-24 h-12' : size === 'md' ? 'w-48 h-24' : 'w-64 h-32';
  const textClass = size === 'sm' ? 'text-xl' : size === 'md' ? 'text-4xl' : 'text-5xl';

  return (
    <div className="flex flex-col items-center">
      <div className={`relative overflow-hidden ${sizeClass}`}>
        <svg className="w-full h-[200%] transform -rotate-0 origin-bottom" viewBox="0 0 140 70">
          {/* Background Track */}
          <path
            d="M 10 70 A 60 60 0 0 1 130 70"
            fill="none"
            stroke="#1e293b"
            strokeWidth="12"
            strokeLinecap="round"
          />
          {/* Progress Arc */}
          <path
            d="M 10 70 A 60 60 0 0 1 130 70"
            fill="none"
            stroke={color}
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={halfCircumference * 2} // Hack for full circle calc mapping to half
            strokeDashoffset={halfCircumference + strokeDashoffset} // Offset logic for half circle
            className="transition-all duration-1000 ease-out"
            // Note: SVG path dashoffset for half-circle arc is tricky. 
            // Simplified approach: use strokeDasharray for full length, but path is only half.
            // Actually, simpler to use standard circle and rotate/clip.
            // Let's stick to the previous SVG logic from Dashboard but componentized.
          />
        </svg>
        {/* Re-implementing the simpler full circle rotated -90deg clipped approach */}
        <div className="absolute inset-0 flex items-end justify-center pb-2">
           <span className={`${textClass} font-bold text-white`}>{score}</span>
        </div>
      </div>
      <div className="text-slate-400 text-xs uppercase tracking-wider mt-2">Score de Crédito</div>
    </div>
  );
}
