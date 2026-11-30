const rawBase = import.meta.env.BASE_URL || './';
export const BASE_URL = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

export const DEFAULT_IMAGE = `${BASE_URL}default.jpg`;
export const DEFAULT_VIDEO = `${BASE_URL}default.mp4`;
