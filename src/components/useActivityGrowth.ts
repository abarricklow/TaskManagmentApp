import { useCallback, useRef, useState } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { awardActivityGrowth, type GrowthResult } from '../db/plant-growth';

export function useActivityGrowth() {
  const db = useSQLiteContext();
  const [successGrowth, setSuccessGrowth] = useState<GrowthResult | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const savingRef = useRef(false);

  const complete = useCallback(async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setIsSaving(true);
    setError(null);
    try {
      setSuccessGrowth(await awardActivityGrowth(db));
    } catch (saveError) {
      console.error('Unable to save activity growth:', saveError);
      setError('Your plant growth could not be saved. Please try again.');
      savingRef.current = false;
    } finally {
      setIsSaving(false);
    }
  }, [db]);

  function dismiss() {
    savingRef.current = false;
    setSuccessGrowth(null);
  }

  return { complete, dismiss, error, isSaving, successGrowth };
}
