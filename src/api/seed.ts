import { categories } from './categories';
import type { Database } from '../types';
import { currentMonth } from '../utils/finance';
export function createDemoDatabase(): Database {
  const month = currentMonth();
  const [year, number] = month.split('-').map(Number);
  return {
    version: 1,
    categories: categories.map((category) => ({ ...category })),
    transactions: [
      {
        id: 'demo-1',
        description: 'Зарплата',
        amount: 8500000,
        type: 'income',
        categoryId: 'salary',
        date: month + '-01',
        time: '09:00',
        createdAt: null,
      },
      {
        id: 'demo-2',
        description: 'Продукты на неделю',
        amount: 285000,
        type: 'expense',
        categoryId: 'food',
        date: month + '-04',
        time: '18:30',
        createdAt: null,
      },
      {
        id: 'demo-3',
        description: 'Квартплата',
        amount: 1445000,
        type: 'expense',
        categoryId: 'home',
        date: month + '-05',
        time: '10:00',
        createdAt: null,
      },
      {
        id: 'demo-4',
        description: 'Проездной',
        amount: 320000,
        type: 'expense',
        categoryId: 'transport',
        date: month + '-06',
        time: '08:15',
        createdAt: null,
      },
      {
        id: 'demo-5',
        description: 'Кофе с собой',
        amount: 25000,
        type: 'expense',
        categoryId: 'other',
        date: month + '-08',
        time: '08:45',
        createdAt: null,
      },
      {
        id: 'demo-6',
        description: 'Вечер в кино',
        amount: 120000,
        type: 'expense',
        categoryId: 'leisure',
        date: month + '-09',
        time: '19:30',
        createdAt: null,
      },
      {
        id: 'demo-7',
        description: 'Дизайн презентации',
        amount: 1200000,
        type: 'income',
        categoryId: 'freelance',
        date: month + '-10',
        time: '14:00',
        createdAt: null,
      },
      {
        id: 'demo-8',
        description: 'Покупки к выходным',
        amount: 463050,
        type: 'expense',
        categoryId: 'food',
        date: month + '-11',
        time: '17:20',
        createdAt: null,
      },
    ],
    budgets: [
      { id: 'budget-food', categoryId: 'food', year, month: number, limit: 1800000 },
      { id: 'budget-home', categoryId: 'home', year, month: number, limit: 2000000 },
      { id: 'budget-transport', categoryId: 'transport', year, month: number, limit: 500000 },
      { id: 'budget-leisure', categoryId: 'leisure', year, month: number, limit: 600000 },
    ],
  };
}
