import React, { useEffect, useState } from 'react';

interface ToneToastProps {
  show: boolean;
  corrections: { match: string; replacement: string; category: string }[];
  toxicityScore: number;
  onClose: () => void;
}

const categoryColors: Record<string, { bg: string; text: string; border: string }> = {
  severe_toxic: { bg: 'bg-red-100', text: 'text-red-700', border: 'border-red-300' },
  obscene:      { bg: 'bg-orange-100', text: 'text-orange-700', border: 'border-orange-300' },
  threat:       { bg: 'bg-red-100', text: 'text-red-800', border: 'border-red-400' },
  identity_hate:{ bg: 'bg-purple-100', text: 'text-purple-700', border: 'border-purple-300' },
  toxic:        { bg: 'bg-yellow-100', text: 'text-yellow-800', border: 'border-yellow-300' },
  insult:       { bg: 'bg-amber-100', text: 'text-amber-700', border: 'border-amber-300' },
  tamil:        { bg: 'bg-blue-100', text: 'text-blue-700', border: 'border-blue-300' },
  tanglish:     { bg: 'bg-teal-100', text: 'text-teal-700', border: 'border-teal-300' },
};

const ToneToast: React.FC<ToneToastProps> = ({ show, corrections, toxicityScore, onClose }) => {
  const [visible, setVisible] = useState(false);
  const [animOut, setAnimOut] = useState(false);

  useEffect(() => {
    if (show) {
      setVisible(true);
      setAnimOut(false);

      const timer = setTimeout(() => {
        setAnimOut(true);
        setTimeout(() => {
          setVisible(false);
          onClose();
        }, 400);
      }, 5000);

      return () => clearTimeout(timer);
    }
  }, [show, onClose]);

  if (!visible) return null;

  const scoreColor =
    toxicityScore >= 80 ? 'text-red-600' :
    toxicityScore >= 60 ? 'text-orange-500' :
    toxicityScore >= 40 ? 'text-yellow-600' :
    'text-green-600';

  const scoreBarColor =
    toxicityScore >= 80 ? 'bg-red-500' :
    toxicityScore >= 60 ? 'bg-orange-400' :
    toxicityScore >= 40 ? 'bg-yellow-400' :
    'bg-green-400';

  return (
    <div
      className={`fixed bottom-6 left-1/2 z-[9999] w-full max-w-sm px-4 transition-all duration-400 ${
        animOut ? 'opacity-0 translate-y-4' : 'opacity-100 translate-y-0'
      }`}
      style={{ transform: `translateX(-50%) ${animOut ? 'translateY(16px)' : 'translateY(0)'}` }}
      role="alert"
      aria-live="polite"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-amber-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-amber-500 to-orange-500">
          <div className="flex items-center gap-2">
            <span className="text-white text-lg">🤖</span>
            <div>
              <p className="text-white font-bold text-sm leading-none">Tone Agent Activated</p>
              <p className="text-amber-100 text-xs mt-0.5">Rude words converted to polite language</p>
            </div>
          </div>
          <button
            onClick={() => { setAnimOut(true); setTimeout(() => { setVisible(false); onClose(); }, 400); }}
            className="text-white/70 hover:text-white transition-colors"
            aria-label="Dismiss"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Toxicity Score Bar */}
        <div className="px-4 pt-3 pb-1">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-gray-500">Toxicity Level</span>
            <span className={`text-xs font-bold ${scoreColor}`}>{toxicityScore}/100</span>
          </div>
          <div className="w-full h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-700 ${scoreBarColor}`}
              style={{ width: `${toxicityScore}%` }}
            />
          </div>
        </div>

        {/* Corrections */}
        {corrections.length > 0 && (
          <div className="px-4 py-3 space-y-1.5 max-h-36 overflow-y-auto">
            {corrections.slice(0, 4).map((c, i) => {
              const colors = categoryColors[c.category] ?? categoryColors.toxic;
              return (
                <div key={i} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs ${colors.bg} ${colors.border}`}>
                  <span className={`font-bold line-through opacity-70 ${colors.text}`}>"{c.match}"</span>
                  <svg className={`w-3 h-3 flex-shrink-0 ${colors.text}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                  <span className={`font-medium ${colors.text}`}>"{c.replacement}"</span>
                  <span className={`ml-auto text-[10px] px-1.5 py-0.5 rounded-full bg-white/70 ${colors.text} capitalize`}>
                    {c.category.replace('_', ' ')}
                  </span>
                </div>
              );
            })}
            {corrections.length > 4 && (
              <p className="text-xs text-gray-400 text-center">
                +{corrections.length - 4} more correction{corrections.length - 4 > 1 ? 's' : ''}
              </p>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="px-4 py-2 bg-gray-50 border-t border-gray-100">
          <p className="text-xs text-gray-500 text-center">
            ✅ Your message has been made more respectful and constructive
          </p>
        </div>
      </div>
    </div>
  );
};

export default ToneToast;
