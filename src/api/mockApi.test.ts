import { describe, expect, it, vi } from 'vitest';
import { createMockApi, STORAGE_KEY } from './mockApi';
import { currentMonth, filterTransactions, emptyFilters } from '../utils/finance';
import { createDemoDatabase } from './seed';
describe('Хранение mock API', () => {
  it('создаёт демоданные текущего месяца только при первом запуске', async () => {
    const api = createMockApi(() => localStorage, 0);
    const transactions = await api.getTransactions();
    expect(transactions.length).toBeGreaterThan(0);
    expect(transactions.every((t) => t.date.startsWith(currentMonth()))).toBe(true);
    for (const t of transactions) await api.deleteTransaction(t.id);
    expect(await createMockApi(() => localStorage, 0).getTransactions()).toEqual([]);
  });
  it('сохраняет операции и месячные бюджеты при повторном создании API', async () => {
    const api = createMockApi(() => localStorage, 0);
    const item = await api.addTransaction({
      description: 'Тест',
      amount: 29,
      type: 'expense',
      categoryId: 'food',
      date: '2026-11-26',
      time: '12:34',
    });
    await api.updateTransaction({ ...item, amount: 39 });
    const budget = { categoryId: 'food', month: 2, year: 2027, limit: 100 };
    const saved = await api.saveBudget(budget);
    const updated = await api.saveBudget({ ...budget, limit: 200 });
    expect(updated.id).toBe(saved.id);
    const reloaded = createMockApi(() => localStorage, 0);
    expect((await reloaded.getTransactions()).find((t) => t.id === item.id)?.amount).toBe(39);
    expect((await reloaded.getBudgets()).filter((b) => b.year === 2027)).toHaveLength(1);
    await api.deleteBudget(saved.id);
    expect((await reloaded.getBudgets()).some((b) => b.id === saved.id)).toBe(false);
  });
  it('не перезаписывает повреждённые данные демонстрационными', async () => {
    localStorage.setItem(STORAGE_KEY, '{broken');
    await expect(createMockApi(() => localStorage, 0).getTransactions()).rejects.toThrow(
      'повреждены',
    );
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{broken');
    localStorage.setItem(STORAGE_KEY, '{"version":1,"transactions":[]}');
    await expect(createMockApi(() => localStorage, 0).getTransactions()).rejects.toThrow(
      'неверный формат',
    );
  });
  it('показывает ошибку чтения, включая запрет доступа к самому localStorage', async () => {
    const api = createMockApi(() => {
      throw new DOMException('Denied', 'SecurityError');
    }, 0);
    await expect(api.getTransactions()).rejects.toThrow('прочитать');
  });
  it('не сообщает об успехе и не меняет базу при ошибке записи', async () => {
    const api = createMockApi(() => localStorage, 0);
    const transactions = await api.getTransactions();
    const before = localStorage.getItem(STORAGE_KEY);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Full', 'QuotaExceededError');
    });
    await expect(api.deleteTransaction(transactions[0].id)).rejects.toThrow('сохранить');
    expect(localStorage.getItem(STORAGE_KEY)).toBe(before);
  });
  it('воспроизводит ровно одну ошибку по запросу', async () => {
    const api = createMockApi(() => localStorage, 0);
    api.failNextRequest();
    await expect(api.getTransactions()).rejects.toThrow('Демонстрационная ошибка');
    await expect(api.getTransactions()).resolves.toHaveLength(8);
  });
  it('проверяет тип категории и положительный лимит на границе API', async () => {
    const api = createMockApi(() => localStorage, 0);
    await expect(
      api.addTransaction({
        description: 'Тест',
        amount: 100,
        type: 'income',
        categoryId: 'food',
        date: '2026-11-01',
        time: '12:34',
      }),
    ).rejects.toThrow('категорию');
    await expect(
      api.saveBudget({ categoryId: 'food', month: 11, year: 2026, limit: -1 }),
    ).rejects.toThrow('положительный лимит');
  });
  it('сохраняет порядок создания в одну миллисекунду после перезапуска и не меняет его при редактировании', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(1795683600000);
    const api = createMockApi(() => localStorage, 0);
    const draft = {
      description: 'В одну минуту',
      amount: 100,
      type: 'expense' as const,
      categoryId: 'food',
      date: '2026-11-26',
      time: '12:34',
    };
    const first = await api.addTransaction(draft);
    const second = await api.addTransaction(draft);
    const reloaded = createMockApi(() => localStorage, 0);
    const third = await reloaded.addTransaction(draft);
    expect(first.createdAt).toBe(1795683600000);
    expect(second.createdAt).toBe(1795683600001);
    expect(third.createdAt).toBe(1795683600002);
    const update = { ...first, description: 'Исправленное описание', createdAt: 9999999999999 };
    const edited = await api.updateTransaction(update);
    expect(edited.time).toBe('12:34');
    expect(edited.createdAt).toBe(first.createdAt);
    const items = (await reloaded.getTransactions()).filter((t) =>
      [first.id, second.id, third.id].includes(t.id),
    );
    expect(filterTransactions(items, emptyFilters).map((t) => t.id)).toEqual([
      third.id,
      second.id,
      first.id,
    ]);
    const changedTime = await api.updateTransaction({ ...edited, time: '18:45' });
    expect(changedTime.time).toBe('18:45');
    expect(changedTime.createdAt).toBe(first.createdAt);
  });
  it('читает старую базу без записи в localStorage, выдуманного времени и изменения порядка', async () => {
    const database = createDemoDatabase();
    const old = {
      id: 'z-old',
      description: 'Старая операция',
      amount: 12345,
      type: 'expense',
      categoryId: 'food',
      date: '2026-11-26',
    };
    const raw = JSON.stringify({ ...database, transactions: [old, { ...old, id: 'a-old' }] });
    localStorage.setItem(STORAGE_KEY, raw);
    const write = vi.spyOn(Storage.prototype, 'setItem');
    const api = createMockApi(() => localStorage, 0);
    const items = await api.getTransactions();
    expect(items.map((t) => t.id)).toEqual(['z-old', 'a-old']);
    expect(items[0]).toEqual({ ...old, time: null, createdAt: null });
    expect(write).not.toHaveBeenCalled();
    expect(localStorage.getItem(STORAGE_KEY)).toBe(raw);
    const edited = await api.updateTransaction({ ...items[0], amount: 20000 });
    expect(edited.time).toBeNull();
    expect(edited.createdAt).toBeNull();
    const reloaded = createMockApi(() => localStorage, 0);
    expect((await reloaded.getTransactions()).map((t) => t.id)).toEqual(['z-old', 'a-old']);
    expect(await reloaded.getBudgets()).toEqual(database.budgets);
    expect(await reloaded.getCategories()).toEqual(database.categories);
    const timed = await api.updateTransaction({ ...edited, time: '09:15' });
    expect(timed.time).toBe('09:15');
    expect(timed.createdAt).toBeNull();
  });
  it('не допускает пустого времени для новой или уже датированной по времени операции', async () => {
    const api = createMockApi(() => localStorage, 0);
    const draft = {
      description: 'Тест времени',
      amount: 100,
      type: 'expense' as const,
      categoryId: 'food',
      date: '2026-11-26',
      time: null,
    };
    await expect(api.addTransaction(draft)).rejects.toThrow('ЧЧ:ММ');
    const saved = await api.addTransaction({ ...draft, time: '10:00' });
    await expect(api.updateTransaction({ ...saved, time: null })).rejects.toThrow('ЧЧ:ММ');
    expect((await api.getTransactions()).find((t) => t.id === saved.id)?.time).toBe('10:00');
  });
  it.each([{ time: '25:00' }, { createdAt: -1 }, { createdAt: 'вчера' }])(
    'отклоняет повреждённые метаданные %j, сохраняя исходный JSON',
    async (metadata) => {
      const database = createDemoDatabase();
      const raw = JSON.stringify({
        ...database,
        transactions: [{ ...database.transactions[0], ...metadata }],
      });
      localStorage.setItem(STORAGE_KEY, raw);
      await expect(createMockApi(() => localStorage, 0).getTransactions()).rejects.toThrow(
        'неверный формат',
      );
      expect(localStorage.getItem(STORAGE_KEY)).toBe(raw);
    },
  );
});
