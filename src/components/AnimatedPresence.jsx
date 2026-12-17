import React, { useState, useEffect, useRef } from 'react';

export function AnimatedPresence({
 show,
 duration = 240,
 variant = 'modal',
 className = '',
 children
}) {
 const [shouldRender, setShouldRender] = useState(Boolean(show));
 const [stage, setStage] = useState(show ? 'enter' : 'exit');
 const lastChildrenRef = useRef(null);

 if (show && children) {
 lastChildrenRef.current = children;
 }

 const isReducedMotion = typeof document !== 'undefined' && document.documentElement?.dataset?.reduceAnimations === 'true';

 useEffect(() => {
 if (show) {
 setShouldRender(true);
 setStage('enter');
 return;
 }
 if (!shouldRender) return;
 if (isReducedMotion) {
 setShouldRender(false);
 return;
 }
 setStage('exit');
 const timer = setTimeout(() => {
 setShouldRender(false);
 }, duration);
 return () => clearTimeout(timer);
 }, [show, duration, shouldRender, isReducedMotion]);

 const content = show ? children : lastChildrenRef.current;
 if (!shouldRender || !content) return null;

 const isContentsVariant = variant === 'modal' || variant === 'backdrop' || variant === 'toast' || variant === 'dropdown';
 const stateClass = `bge-presence-${variant}-${stage}`;

 return (
 <div
 className={`${isContentsVariant ? 'contents ' : ''}${stateClass} ${className}`.trim()}
 aria-hidden={stage === 'exit' ? 'true' : undefined}
 >
 {content}
 </div>
 );
}
