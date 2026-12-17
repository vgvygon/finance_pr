import { mockApi } from './mockApi';
import { httpApi } from './httpApi';
export const isMockMode = import.meta.env.MODE !== 'server';
export const api = isMockMode ? mockApi : httpApi;
