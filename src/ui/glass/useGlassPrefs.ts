/**
 * iOS accessibility preferences the glass look honours: Reduce Motion stops the backdrop
 * drift and the gliding tile; Reduce Transparency turns glass into solid white + hairline.
 */
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export function useGlassPrefs() {
  const [reduceMotion, setReduceMotion] = useState(false);
  const [reduceTransparency, setReduceTransparency] = useState(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => alive && setReduceMotion(v)).catch(() => undefined);
    AccessibilityInfo.isReduceTransparencyEnabled?.().then((v) => alive && setReduceTransparency(v)).catch(() => undefined);
    const a = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    const b = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setReduceTransparency);
    return () => { alive = false; a.remove(); b.remove(); };
  }, []);
  return { reduceMotion, reduceTransparency };
}
