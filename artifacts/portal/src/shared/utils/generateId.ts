/**
 * Generate a unique ID using timestamp + random string
 * Compatible with all environments (Node.js, Edge, Browser)
 */
export const generateId = (): string => {
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  return array[0].toString();
};
