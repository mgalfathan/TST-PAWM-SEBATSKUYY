import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import { useReducedMotion } from './ui';

export default function Reveal({ children, delay = 0, style }) {
  const reduced = useReducedMotion(true);
  const progress = useRef(new Animated.Value(1)).current;
  const played = useRef(false);
  const entranceDelay = useRef(delay).current;

  useEffect(() => {
    if (reduced) {
      progress.setValue(1);
      return undefined;
    }
    if (played.current) return undefined;

    played.current = true;
    progress.setValue(0);
    const animation = Animated.timing(progress, {
      toValue: 1,
      delay: entranceDelay,
      duration: 280,
      easing: Easing.out(Easing.cubic),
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
          opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }),
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
