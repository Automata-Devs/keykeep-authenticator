// Native (Capacitor) plugins and platform flags.

// Native plugins (only present inside the Android app).
export const Cap = window.Capacitor;
export const isNative = !!Cap?.isNativePlatform?.();
export const P = isNative ? Cap.Plugins : {};
export const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
