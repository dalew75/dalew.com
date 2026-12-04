'use client';

import { useEffect } from 'react';

// Old one-page links (/#making and so on) go to the page that section became.
const MOVED: Record<string, string> = { making: '/projects', work: '/work-with-me', life: '/about' };

export default function OldAnchors() {
  useEffect(() => {
    const to = MOVED[location.hash.slice(1)];
    if (location.pathname === '/' && to) location.replace(to);
  }, []);
  return null;
}
