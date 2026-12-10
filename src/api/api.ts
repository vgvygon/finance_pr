import { mockApi } from './mockApi';
import { httpApi } from './httpApi';
export const isMockMode =
  import.meta.env.MODE === 'demo' ||
  import.meta.env.MODE === 'test' ||
  import.meta.env.VITE_DATA_SOURCE === 'mock';
export const api = isMockMode ? mockApi : httpApi;
