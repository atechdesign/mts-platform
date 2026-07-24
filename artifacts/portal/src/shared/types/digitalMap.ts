export interface DigitalMap {
  id: number | string;
  name: string;
  description: string;
  coordinates: number[][];
  is_own_company: boolean;
}
