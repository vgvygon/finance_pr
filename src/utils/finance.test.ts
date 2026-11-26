import { describe, expect, it } from 'vitest';
import {
  budgetUsage,
  compareTransactionDates,
  emptyFilters,
  filterTransactions,
  localDateTime,
  transactionDateTime,
  toKopecks,
  totals,
  validDate,
  validTime,
  validateTransaction,
} from './finance';
import { transactions } from '../test/fixtures';
import { createDemoDatabase } from '../api/seed';

describe('Денежные расчёты', () => {
  it('считает доход, расход и баланс в копейках', () => {
    expect(totals(transactions)).toEqual({ income: 10000000, expense: 182345, balance: 9817655 });
    expect(totals([])).toEqual({ income: 0, expense: 0, balance: 0 });
  });
  it.each([
    ['0,29', 29],
    ['123.45', 12345],
    ['001.01', 101],
    ['10', 1000],
    ['0', 0],
    ['1,2', 120],
  ])('точно преобразует %s в %i копеек', (input, expected) => {
    expect(toKopecks(input)).toBe(expected);
  });
  it.each(['', '-10', '1.234', 'abc', '1e3', 'Infinity', '9007199254740992'])(
    'отклоняет неверную сумму %s',
    (input) => {
      expect(toKopecks(input)).toBeNull();
    },
  );
  it('учитывает категорию, месяц и только расходы при расчёте бюджета', () => {
    const budget = { id: 'b', categoryId: 'food', month: 11, year: 2026, limit: 50000 };
    expect(budgetUsage(budget, transactions)).toEqual({
      spent: 62345,
      remaining: -12345,
      percent: 125,
    });
  });
  it('отклоняет невозможные даты и категорию другого типа', () => {
    expect(validDate('2026-02-30')).toBe(false);
    expect(validDate('2028-02-29')).toBe(true);
    const draft = {
      description: 'Доход',
      amount: 100,
      type: 'income' as const,
      categoryId: 'food',
      date: '2026-11-01',
      time: '12:00',
    };
    expect(validateTransaction(draft, createDemoDatabase().categories)).toHaveProperty(
      'categoryId',
    );
  });
});

describe('Дата, время и хронологический порядок', () => {
  const base = { ...transactions[1], date: '2026-11-26' };
  const sameDay = [
    { ...base, id: 'morning', time: '08:30', createdAt: 6000 },
    { ...base, id: 'minute-first', time: '12:10', createdAt: 1000 },
    { ...base, id: 'minute-second', time: '12:10', createdAt: 1001 },
    { ...base, id: 'evening', time: '20:00', createdAt: 500 },
    { ...base, id: 'z-legacy', time: null, createdAt: null },
    { ...base, id: 'a-legacy', time: null, createdAt: null },
  ];
  it('сортирует один день по времени, затем по моменту создания, сохраняя порядок старых записей', () => {
    const before = structuredClone(sameDay);
    expect(filterTransactions(sameDay, emptyFilters).map((t) => t.id)).toEqual([
      'evening',
      'minute-second',
      'minute-first',
      'morning',
      'z-legacy',
      'a-legacy',
    ]);
    expect(sameDay).toEqual(before);
    expect(
      filterTransactions(sameDay, { ...emptyFilters, sort: 'date-asc' }).map((t) => t.id),
    ).toEqual(['z-legacy', 'a-legacy', 'morning', 'minute-first', 'minute-second', 'evening']);
  });
  it('приоритет даты выше времени и момента создания; одинаковые метаданные не переставляют записи', () => {
    const older = { ...sameDay[3], id: 'older', date: '2026-11-25', createdAt: 10000 };
    expect(filterTransactions([older, sameDay[0]], emptyFilters)[0].id).toBe('morning');
    const tied = [
      { ...sameDay[0], id: 'z' },
      { ...sameDay[0], id: 'a' },
    ];
    expect(compareTransactionDates(tied[0], tied[1])).toBe(0);
    expect(filterTransactions(tied, emptyFilters).map((t) => t.id)).toEqual(['z', 'a']);
  });
  it.each(['amount-asc', 'amount-desc'] as const)(
    'сохраняет сортировку %s с хронологическим порядком равных сумм',
    (sort) => {
      const result = filterTransactions(sameDay, { ...emptyFilters, sort });
      expect(result.slice(0, 3).map((t) => t.id)).toEqual([
        'evening',
        'minute-second',
        'minute-first',
      ]);
      const unequal = [
        { ...sameDay[0], amount: 10 },
        { ...sameDay[3], amount: 20 },
      ];
      expect(filterTransactions(unequal, { ...emptyFilters, sort }).map((t) => t.amount)).toEqual(
        sort === 'amount-asc' ? [10, 20] : [20, 10],
      );
    },
  );
  it('фильтрует весь день, включая полночь и последнюю минуту, независимо от времени', () => {
    const items = [
      { ...base, time: '00:00' },
      { ...base, time: '23:59' },
      { ...base, time: null },
    ];
    expect(
      filterTransactions(items, { ...emptyFilters, dateFrom: '2026-11-26', dateTo: '2026-11-26' }),
    ).toHaveLength(3);
  });
  it('берёт локальные дату и время из одного момента, включая полночь', () => {
    expect(localDateTime(new Date(2026, 0, 1, 0, 5))).toEqual({
      date: '2026-01-01',
      time: '00:05',
    });
  });
  it('показывает время в формате ЧЧ:ММ и не подставляет его для старой записи', () => {
    expect(transactionDateTime(sameDay[0])).toBe('26.11.2026, 08:30');
    expect(transactionDateTime(sameDay[4])).toBe('26.11.2026, время не указано');
  });
  it.each(['00:00', '09:05', '23:59'])('принимает время %s', (time) => {
    expect(validTime(time)).toBe(true);
  });
  it.each(['24:00', '12:60', '9:05', '12:10:01', '', null, undefined])(
    'отклоняет неверное время %s',
    (time) => {
      expect(validTime(time)).toBe(false);
    },
  );
});
describe('Комбинированные фильтры', () => {
  it('одновременно применяет описание, тип, категорию, даты и диапазон суммы', () => {
    expect(
      filterTransactions(transactions, {
        ...emptyFilters,
        search: 'ПРОДУКТЫ',
        type: 'expense',
        categoryId: 'food',
        dateFrom: '2026-11-01',
        dateTo: '2026-11-10',
        minAmount: '100',
        maxAmount: '200',
      }).map((t) => t.id),
    ).toEqual(['2']);
  });
  it('включает граничные суммы и даты', () => {
    expect(
      filterTransactions(transactions, {
        ...emptyFilters,
        dateFrom: '2026-11-02',
        dateTo: '2026-11-02',
        minAmount: '123,45',
        maxAmount: '123,45',
      }),
    ).toHaveLength(1);
  });
  it('сортирует без изменения исходного массива', () => {
    const before = [...transactions];
    expect(filterTransactions(transactions, { ...emptyFilters, sort: 'amount-asc' })[0].id).toBe(
      '2',
    );
    expect(filterTransactions(transactions, { ...emptyFilters, sort: 'amount-desc' })[0].id).toBe(
      '1',
    );
    expect(filterTransactions(transactions, { ...emptyFilters, sort: 'date-asc' })[0].id).toBe('5');
    expect(transactions).toEqual(before);
  });
});
