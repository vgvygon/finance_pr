import type { Category } from '../types.js';

export const categories: Category[] = [
  { id: 'food', name: 'Продукты', type: 'expense' },
  { id: 'home', name: 'Дом', type: 'expense' },
  { id: 'transport', name: 'Транспорт', type: 'expense' },
  { id: 'leisure', name: 'Досуг', type: 'expense' },
  { id: 'other', name: 'Другое', type: 'expense' },
  { id: 'salary', name: 'Зарплата', type: 'income' },
  { id: 'freelance', name: 'Подработка', type: 'income' },
];
