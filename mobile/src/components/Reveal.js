import { useEffect, useRef } from 'react';
import { Animated } from 'react-native';
import { reducedMotionKnown, useReducedMotion } from './ui';

// Muncul dari bawah dengan pantulan kecil. delay dalam milidetik, dipakai untuk efek bertahap di daftar.
export default function Reveal({ children, delay = 0, distance = 18, style }) {
  const reduced = useReducedMotion(false);
  const progress = useRef(new Animated.Value(reducedMotionKnown() ? 1 : 0)).current;
  const played = useRef(false);
  const entranceDelay = useRef(delay).current;

  useEffect(() => {
    if (reduced) {
      progress.setValue(1);
      return undefined;
    }
    if (played.current) return undefined;

    played.current = true;
    const animation = Animated.spring(progress, {
      toValue: 1,
      delay: entranceDelay,
      friction: 8,
      tension: 70,
      useNativeDriver: true,
    });
    animation.start();
    return () => {
      animation.stop();
      progress.setValue(1);
    };
  }, [entranceDelay, progress, reduced]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' }),
          transform: [
            { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) },
            { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
