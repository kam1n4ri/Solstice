import { useState, useRef, useCallback, useEffect } from 'react';

/**
 * Forces all PDF pages to finish rendering before invoking the print dialog.
 */
export function usePdfPrint(numPages: number) {
  const [isPreparingPrint, setIsPreparingPrint] = useState(false);
  const fallbackTimerRef = useRef<number | null>(null);

  const clearFallbackTimer = () => {
    if (fallbackTimerRef.current !== null) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  };

  const triggerNativePrint = useCallback(() => {
    clearFallbackTimer();
    requestAnimationFrame(() => {
      window.solsticeAPI?.pdfPrint?.();
      setIsPreparingPrint(false);
    });
  }, []);

  const handlePrint = useCallback(() => {
    if (numPages <= 0) {
      window.solsticeAPI?.pdfPrint?.();
      return;
    }
    setIsPreparingPrint(true);
    clearFallbackTimer();
    fallbackTimerRef.current = window.setTimeout(() => {
      fallbackTimerRef.current = null;
      window.solsticeAPI?.pdfPrint?.();
      setIsPreparingPrint(false);
    }, 2000);
  }, [numPages]);

  useEffect(() => clearFallbackTimer, []);

  return { isPreparingPrint, handlePrint, triggerNativePrint };
}
