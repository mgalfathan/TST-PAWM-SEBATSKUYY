import { useLayoutEffect, useRef } from 'react';
import { View } from 'react-native';
import { gsap } from 'gsap';

// Versi web memakai GSAP: muncul dari bawah dengan pantulan kecil, bertahap lewat delay (milidetik).
export default function Reveal({ children, delay = 0, distance = 18, style }) {
  const element = useRef(null);
  const entranceDelay = useRef(delay).current;

  useLayoutEffect(() => {
    if (!element.current) return undefined;

    const motion = gsap.matchMedia();
    motion.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.fromTo(
        element.current,
        { opacity: 0, y: distance, scale: 0.97 },
        { opacity: 1, y: 0, scale: 1, delay: entranceDelay / 1000, duration: 0.55, ease: 'back.out(1.6)' },
      );
    });
    return () => motion.revert();
  }, [entranceDelay, distance]);

  return <View ref={element} style={style}>{children}</View>;
}
