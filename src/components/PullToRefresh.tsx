import React, { useEffect, useRef, useState } from 'react';
import { Check, RefreshCw } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

interface PullToRefreshProps {
  onRefresh: () => Promise<void>;
  disabled?: boolean;
}

const MAX_PULL_PX = 96;
const TRIGGER_THRESHOLD_PX = 62;

function isInsideScrollableOrInteractiveElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;

  if (
    target.closest(
      'input, textarea, select, [contenteditable="true"], [role="dialog"], [data-no-pull-refresh="true"]'
    )
  ) {
    return true;
  }

  let el: HTMLElement | null = target;
  while (el && el !== document.body && el !== document.documentElement) {
    const style = window.getComputedStyle(el);
    const overflowY = style.overflowY;
    if (
      (overflowY === 'auto' || overflowY === 'scroll') &&
      el.scrollHeight > el.clientHeight + 2 &&
      el.scrollTop > 0
    ) {
      return true;
    }
    el = el.parentElement;
  }
  return false;
}

export const PullToRefresh: React.FC<PullToRefreshProps> = ({
  onRefresh,
  disabled = false,
}) => {
  const { t } = useLanguage();
  const [pullDistance, setPullDistance] = useState(0);
  const [status, setStatus] = useState<'idle' | 'pulling' | 'ready' | 'refreshing' | 'done'>('idle');

  const startYRef = useRef<number | null>(null);
  const startXRef = useRef<number | null>(null);
  const pullingRef = useRef(false);
  const refreshingRef = useRef(false);
  const currentPullRef = useRef(0);
  const onRefreshRef = useRef(onRefresh);

  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    if (disabled || typeof window === 'undefined') return;

    const handleTouchStart = (e: TouchEvent) => {
      if (refreshingRef.current || e.touches.length !== 1) return;
      if (window.scrollY > 2) return;
      if (isInsideScrollableOrInteractiveElement(e.target)) return;

      startYRef.current = e.touches[0].clientY;
      startXRef.current = e.touches[0].clientX;
      pullingRef.current = false;
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (refreshingRef.current || startYRef.current === null || startXRef.current === null) {
        return;
      }
      if (window.scrollY > 2 && !pullingRef.current) {
        startYRef.current = null;
        startXRef.current = null;
        return;
      }

      const touch = e.touches[0];
      const dy = touch.clientY - startYRef.current;
      const dx = Math.abs(touch.clientX - startXRef.current);

      if (!pullingRef.current) {
        // Only engage after a clear downward vertical drag
        if (dy < 8) return;
        if (dx > dy * 0.85) {
          startYRef.current = null;
          startXRef.current = null;
          return;
        }
        pullingRef.current = true;
      }

      if (dy <= 0) {
        currentPullRef.current = 0;
        setPullDistance(0);
        setStatus('idle');
        return;
      }

      if (e.cancelable) {
        e.preventDefault();
      }

      const damped = Math.min(MAX_PULL_PX, Math.pow(dy, 0.86) * 1.15);
      currentPullRef.current = damped;
      setPullDistance(damped);

      const nextStatus = damped >= TRIGGER_THRESHOLD_PX ? 'ready' : 'pulling';
      setStatus((prev) => {
        if (prev !== 'ready' && nextStatus === 'ready') {
          try {
            navigator.vibrate?.(12);
          } catch {
            // Ignore unsupported vibration
          }
        }
        return nextStatus;
      });
    };

    const finishPull = async () => {
      if (!pullingRef.current) {
        startYRef.current = null;
        startXRef.current = null;
        return;
      }

      const reached = currentPullRef.current >= TRIGGER_THRESHOLD_PX;
      pullingRef.current = false;
      startYRef.current = null;
      startXRef.current = null;

      if (!reached || refreshingRef.current) {
        currentPullRef.current = 0;
        setPullDistance(0);
        setStatus('idle');
        return;
      }

      refreshingRef.current = true;
      setStatus('refreshing');
      setPullDistance(58);
      currentPullRef.current = 58;

      try {
        await onRefreshRef.current();
        window.dispatchEvent(new CustomEvent('masarik-pull-refresh'));
        setStatus('done');
        window.setTimeout(() => {
          setPullDistance(0);
          currentPullRef.current = 0;
          setStatus('idle');
          refreshingRef.current = false;
        }, 750);
      } catch {
        setPullDistance(0);
        currentPullRef.current = 0;
        setStatus('idle');
        refreshingRef.current = false;
      }
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('touchend', finishPull, { passive: true });
    window.addEventListener('touchcancel', finishPull, { passive: true });

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', finishPull);
      window.removeEventListener('touchcancel', finishPull);
    };
  }, [disabled]);

  if (status === 'idle' && pullDistance <= 0) {
    return null;
  }

  const progress = Math.min(1, pullDistance / TRIGGER_THRESHOLD_PX);
  const rotationDeg = Math.round(progress * 260);
  const translateY = Math.max(-56, pullDistance - 48);

  return (
    <div
      aria-live="polite"
      data-testid="pull-to-refresh-indicator"
      className="fixed top-0 left-1/2 z-50 pointer-events-none transition-transform duration-150 ease-out safe-top-pull"
      style={{
        transform: `translate(-50%, ${translateY}px)`,
        opacity: status === 'idle' ? 0 : Math.min(1, 0.35 + progress * 0.65),
      }}
    >
      <div className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#0F2438]/95 text-[#E5C887] border border-[#C6A052]/80 shadow-xl backdrop-blur-md text-xs font-black whitespace-nowrap">
        {status === 'done' ? (
          <span className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
          </span>
        ) : (
          <RefreshCw
            className={`w-4 h-4 shrink-0 ${status === 'refreshing' ? 'animate-spin' : ''}`}
            style={
              status === 'refreshing'
                ? undefined
                : { transform: `rotate(${rotationDeg}deg)` }
            }
          />
        )}
        <span>
          {status === 'refreshing'
            ? t('جاري تحديث البيانات من السحابة...', 'Refreshing live data...')
            : status === 'done'
            ? t('تم تحديث البيانات بنجاح', 'Data refreshed')
            : status === 'ready'
            ? t('اترك للتحديث الآن', 'Release to refresh')
            : t('اسحب للأسفل للتحديث', 'Pull down to refresh')}
        </span>
      </div>
    </div>
  );
};
