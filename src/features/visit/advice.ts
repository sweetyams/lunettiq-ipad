/**
 * What to offer, from why they came in and how they live (owner notes, Dec 6: "hold the hand"). The Welcome step
 * shows what follows from their reasons for coming; the Lifestyle step adds what follows from their answers, as soon
 * as they are in. Each line says what to offer and why, in words a stylist can say out loud. Pure, tested.
 */
import type { VisitPurpose } from './steps';

export interface Lifestyle {
  workEnvironment?: string;
  screenTime?: string;
  outdoorHours?: string;
  driving?: string;
  glareSensitivity?: string;
  primaryConcern?: string;
  sports?: string[];
  hobbies?: string[];
  existingPairs?: string;
}

export interface Advice {
  key: 'twoPairs' | 'screens' | 'night' | 'sun' | 'sport' | 'near' | 'backup' | 'first';
  title: string;
  why: string;
  /** The add-on, as the lens flow names it, when there is one. */
  addOn?: string;
}

const SCREEN_HEAVY = ['heavy', 'extreme'];
const OUTDOOR_SPORTS = ['Running', 'Cycling', 'Skiing', 'Golf', 'Water sports'];

export function visitAdvice(purposes: VisitPurpose[], life: Lifestyle | null, fr: boolean): Advice[] {
  const out: Advice[] = [];
  const glasses = purposes.includes('glasses');
  const sun = purposes.includes('sunglasses');
  const screens = !!life?.screenTime && SCREEN_HEAVY.includes(life.screenTime);
  const outdoors = life?.outdoorHours === 'heavy' || (life?.sports ?? []).some((s) => OUTDOOR_SPORTS.includes(s));
  const glare = life?.glareSensitivity === 'moderate' || life?.glareSensitivity === 'severe';
  const drives = life?.driving === 'daily' || life?.driving === 'professional';

  if (glasses && sun) {
    out.push({
      key: 'twoPairs',
      title: fr ? 'Deux paires : une pour tous les jours, une solaire' : 'Two pairs: everyday and sun',
      why: screens
        ? (fr ? 'Lumière bleue sur la paire de tous les jours (écrans), polarisés sur la solaire. La mise à niveau des verres est offerte sur la deuxième paire.'
          : 'Blue light on the everyday pair for their screens, polarized on the sun pair. The lens upgrade on the second pair is free.')
        : (fr ? 'Une paire optique et une solaire à leur vue. La mise à niveau des verres est offerte sur la deuxième paire.'
          : 'An optical pair and a prescription sun pair. The lens upgrade on the second pair is free.'),
    });
  }
  if (screens) {
    out.push({
      key: 'screens',
      title: fr ? 'Écrans plusieurs heures par jour' : 'Hours on screens every day',
      why: fr ? 'Proposez la lumière bleue, ou l’anti-fatigue si la journée finit les yeux lourds.' : 'Offer Blue Light, or Anti-Fatigue if their eyes are tired by the end of the day.',
      addOn: fr ? 'Lumière bleue / Anti-fatigue' : 'Blue Light / Anti-Fatigue',
    });
  }
  if (drives || glare) {
    out.push({
      key: 'night',
      title: drives ? (fr ? 'Conduit souvent' : 'Drives a lot') : (fr ? 'Sensible à l’éblouissement' : 'Bothered by glare'),
      why: fr ? 'L’antireflet aide la nuit et sous les néons; en solaire, des verres polarisés coupent les reflets de la route.'
        : 'Anti-reflective helps at night and under bright lights; on sunglasses, polarized lenses cut glare off the road.',
      addOn: fr ? 'Antireflet / Polarisé' : 'Anti-reflective / Polarized',
    });
  }
  if (outdoors && !sun) {
    out.push({
      key: 'sun',
      title: fr ? 'Souvent dehors' : 'Outdoors a lot',
      why: fr ? 'Une solaire à leur vue, ou des verres photochromiques qui foncent au soleil.' : 'A prescription sun pair, or light-reactive lenses that darken outside.',
      addOn: fr ? 'Solaire / Photochromique' : 'Sunglasses / Light-reactive',
    });
  }
  if ((life?.sports ?? []).some((s) => OUTDOOR_SPORTS.includes(s))) {
    out.push({
      key: 'sport',
      title: fr ? 'Fait du sport' : 'Plays sport',
      why: fr ? 'Une monture qui tient en mouvement et des verres en polycarbonate, plus sûrs à l’impact.' : 'A frame that stays put when they move, and impact-safe lenses.',
    });
  }
  if ((life?.hobbies ?? []).some((h) => h === 'Reading' || h === 'Crafts')) {
    out.push({
      key: 'near',
      title: fr ? 'Lit ou travaille de près' : 'Reads or does close work',
      why: fr ? 'Vérifiez leur vision de près : des verres de lecture ou d’intérieur pour le soir.' : 'Check their near vision: reading or indoor lenses for the evening.',
    });
  }
  if (purposes.includes('contacts') && glasses) {
    out.push({
      key: 'backup',
      title: fr ? 'Porte des lentilles' : 'Wears contacts',
      why: fr ? 'Une paire de secours pour les jours sans lentilles.' : 'A backup pair for days without contacts.',
    });
  }
  if (life?.existingPairs === '0' && glasses) {
    out.push({
      key: 'first',
      title: fr ? 'Première paire' : 'First pair',
      why: fr ? 'Prenez le temps de l’ajustement et expliquez l’adaptation des premiers jours.' : 'Take time on the fit and explain the first days of getting used to them.',
    });
  }
  return out;
}
