import { LazyMotion, MotionConfig, domAnimation, m, type Transition } from 'framer-motion';
import { createContext, useContext, type ReactNode } from 'react';
import type { Animations } from '../data/models';

const PRESETS: Record<Animations, Transition> = {
  calm: { duration: 0.22, ease: 'easeOut' },
  lively: { type: 'spring', stiffness: 380, damping: 26 },
};

const Ctx = createContext<Animations>('calm');

/** Le animazioni rispettano anche «riduci movimento» del sistema (reducedMotion="user"). */
export function MotionProvider({ mode, children }: { mode: Animations; children: ReactNode }) {
  return (
    <Ctx.Provider value={mode}>
      <LazyMotion features={domAnimation} strict>
        <MotionConfig reducedMotion="user" transition={PRESETS[mode]}>
          {children}
        </MotionConfig>
      </LazyMotion>
    </Ctx.Provider>
  );
}

export const useAnimationMode = () => useContext(Ctx);

export function PageTransition({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <m.div className={className} aria-label={label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
      {children}
    </m.div>
  );
}

export { m };
