// React 18 writes a boolean `false` on a web component as the attribute
// disabled="false", and the browser treats any present attribute as true. That
// made buttons look disabled or loading and switches look on when they were not.
//
// flag() returns `true` or `undefined` so a false value leaves the attribute off.
export const flag = (value) => (value ? true : undefined);
