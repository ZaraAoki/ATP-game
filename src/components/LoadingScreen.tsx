import { useEffect, useState } from 'react';
import { HERO_IMAGE_PATH, RESPIRATION_STAGES } from '../data/respirationStages';

interface LoadingScreenProps {
  onReady: () => void;
}

export function LoadingScreen({ onReady }: LoadingScreenProps) {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const urls = [HERO_IMAGE_PATH, ...RESPIRATION_STAGES.map((s) => s.imagePath)];
    let loaded = 0;
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      setProgress(100);
      window.setTimeout(onReady, 180);
    };

    const timeoutId = window.setTimeout(finish, 1800);

    urls.forEach((url) => {
      const img = new Image();
      const done = () => {
        loaded += 1;
        setProgress(Math.round((loaded / urls.length) * 100));
        if (loaded >= urls.length) {
          window.clearTimeout(timeoutId);
          finish();
        }
      };
      img.onload = done;
      img.onerror = done;
      img.src = url;
    });

    return () => {
      window.clearTimeout(timeoutId);
    };
  }, [onReady]);

  return (
    <div className="min-h-screen bg-[#0A1120] text-slate-100 flex items-center justify-center p-6">
      <div className="w-full max-w-sm bg-[#111A2E] border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="space-y-1">
          <div className="text-xs font-medium text-sky-300">
            Loading Cellular Assets
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-50">
            ATP QUEST
          </h1>
        </div>

        <div className="space-y-1.5">
          <div className="h-2 bg-slate-900 rounded-full overflow-hidden border border-slate-800">
            <div
              className="h-full bg-amber-400 transition-all duration-150"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Preparing respiratory &amp; cell stages</span>
            <span className="font-mono tabular-nums text-slate-200">{progress}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}
