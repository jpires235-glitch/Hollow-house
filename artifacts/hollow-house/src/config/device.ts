/** True on phones and tablets, where the main pointer is a finger. */
export const isTouch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
