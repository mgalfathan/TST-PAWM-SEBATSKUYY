import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { gsap } from 'gsap';

export default function Reveal({ children, delay = 0, style }) {
  const element = useRef(null);
  const entranceDelay = useRef(delay).current;

  useEffect(() => {
    if (!element.current) return undefined;

    const motion = gsap.matchMedia();
    motion.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.fromTo(
        element.current,
        { opacity: 0.55, y: 8 },
        { opacity: 1, y: 0, delay: entranceDelay / 1000, duration: 0.28, ease: 'power2.out' },
      );
    });
    return () => motion.revert();
  }, [entranceDelay]);

  return <View ref={element} style={style}>{children}</View>;
}
