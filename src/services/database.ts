import { openDB, IDBPDatabase } from 'idb';
import { Transaction, Account, Category, AuditLog } from '../types';

const DB_NAME = 'FinanceFlowDB';
const DB_VERSION = 1;

export interface FinanceFlowDB extends IDBPDatabase {
  getAllFromStore: (storeName: string) => Promise<any[]>;
  getFromStore: (storeName: string, key: any) => Promise<any>;
  addToStore: (storeName: string, value: any) => Promise<any>;
  putToStore: (storeName: string, value: any) => Promise<any>;
  deleteFromStore: (storeName: string, key: any) => Promise<void>;
  clearStore: (storeName: string) => Promise<void>;
}

let dbInstance: FinanceFlowDB | null = null;

export const getDB = async (): Promise<FinanceFlowDB> => {
  if (dbInstance) return dbInstance;

  const db = await openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('transactions')) {
        const transactionStore = db.createObjectStore('transactions', { keyPath: 'id' });
        transactionStore.createIndex('date', 'date');
        transactionStore.createIndex('category', 'category');
        transactionStore.createIndex('account', 'account');
        transactionStore.createIndex('type', 'type');
        transactionStore.createIndex('createdAt', 'createdAt');
      }

      if (!db.objectStoreNames.contains('accounts')) {
        const accountStore = db.createObjectStore('accounts', { keyPath: 'id' });
        accountStore.createIndex('name', 'name');
        accountStore.createIndex('type', 'type');
      }

      if (!db.objectStoreNames.contains('categories')) {
        const categoryStore = db.createObjectStore('categories', { keyPath: 'id' });
        categoryStore.createIndex('name', 'name');
        categoryStore.createIndex('type', 'type');
      }

      if (!db.objectStoreNames.contains('auditLogs')) {
        const auditStore = db.createObjectStore('auditLogs', { keyPath: 'id' });
        auditStore.createIndex('timestamp', 'timestamp');
        auditStore.createIndex('action', 'action');
        auditStore.createIndex('entityType', 'entityType');
      }
    }
  });

  dbInstance = db as FinanceFlowDB;
  return dbInstance;
};

export const transactionService = {
  async getAll(): Promise<Transaction[]> {
    const db = await getDB();
    return db.getAll('transactions');
  },

  async getById(id: string): Promise<Transaction | undefined> {
    const db = await getDB();
    return db.get('transactions', id);
  },

  async create(transaction: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>): Promise<Transaction> {
    const db = await getDB();
    const now = Date.now();
    const newTransaction: Transaction = {
      ...transaction,
      id: `txn_${now}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: now,
      updatedAt: now
    };
    
    await db.add('transactions', newTransaction);
    await this.logAudit('create', 'transaction', newTransaction.id, `创建交易: ${transaction.description}`);
    
    return newTransaction;
  },

  async update(id: string, updates: Partial<Transaction>): Promise<Transaction | undefined> {
    const db = await getDB();
    const existing = await db.get('transactions', id);
    
    if (!existing) return undefined;
    
    const updatedTransaction: Transaction = {
      ...existing,
      ...updates,
      updatedAt: Date.now()
    };
    
    await db.put('transactions', updatedTransaction);
    await this.logAudit('update', 'transaction', id, `更新交易: ${existing.description}`);
    
    return updatedTransaction;
  },

  async delete(id: string): Promise<boolean> {
    const db = await getDB();
    const existing = await db.get('transactions', id);
    
    if (!existing) return false;
    
    await db.delete('transactions', id);
    await this.logAudit('delete', 'transaction', id, `删除交易: ${existing.description}`);
    
    return true;
  },

  async bulkCreate(transactions: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>[]): Promise<Transaction[]> {
    const db = await getDB();
    const now = Date.now();
    const newTransactions: Transaction[] = transactions.map((txn, index) => ({
      ...txn,
      id: `txn_${now}_${index}_${Math.random().toString(36).substr(2, 6)}`,
      createdAt: now,
      updatedAt: now
    }));

    const tx = db.transaction('transactions', 'readwrite');
    const store = tx.store;

    for (const transaction of newTransactions) {
      await store.add(transaction);
    }

    await tx.done;
    await this.logAudit('import', 'transaction', 'bulk', `批量导入 ${transactions.length} 条交易`);

    return newTransactions;
  },

  async getByDateRange(startDate: string, endDate: string): Promise<Transaction[]> {
    const db = await getDB();
    const tx = db.transaction('transactions', 'readonly');
    const index = tx.store.index('date');
    const range = IDBKeyRange.bound(startDate, endDate, false, false);
    
    const results: Transaction[] = [];
    let cursor = await index.openCursor(range);
    
    while (cursor) {
      results.push(cursor.value);
      cursor = await cursor.continue();
    }
    
    return results;
  },

  async getCount(): Promise<number> {
    const db = await getDB();
    return db.count('transactions');
  },

  async logAudit(action: AuditLog['action'], entityType: AuditLog['entityType'], entityId: string, details: string): Promise<void> {
    const db = await getDB();
    const auditLog: AuditLog = {
      id: `audit_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      action,
      entityType,
      entityId,
      timestamp: Date.now(),
      details,
      user: 'current_user'
    };
    
    await db.add('auditLogs', auditLog);
  }
};

export const accountService = {
  async getAll(): Promise<Account[]> {
    const db = await getDB();
    return db.getAll('accounts');
  },

  async getById(id: string): Promise<Account | undefined> {
    const db = await getDB();
    return db.get('accounts', id);
  },

  async create(account: Omit<Account, 'id' | 'createdAt'>): Promise<Account> {
    const db = await getDB();
    const newAccount: Account = {
      ...account,
      id: `acc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: Date.now()
    };
    
    await db.add('accounts', newAccount);
    await transactionService.logAudit('create', 'account', newAccount.id, `创建账户: ${account.name}`);
    
    return newAccount;
  },

  async update(id: string, updates: Partial<Account>): Promise<Account | undefined> {
    const db = await getDB();
    const existing = await db.get('accounts', id);
    
    if (!existing) return undefined;
    
    const updatedAccount: Account = {
      ...existing,
      ...updates
    };
    
    await db.put('accounts', updatedAccount);
    await transactionService.logAudit('update', 'account', id, `更新账户: ${existing.name}`);
    
    return updatedAccount;
  },

  async delete(id: string): Promise<boolean> {
    const db = await getDB();
    const existing = await db.get('accounts', id);
    
    if (!existing) return false;
    
    await db.delete('accounts', id);
    await transactionService.logAudit('delete', 'account', id, `删除账户: ${existing.name}`);
    
    return true;
  }
};

export const categoryService = {
  async getAll(): Promise<Category[]> {
    const db = await getDB();
    return db.getAll('categories');
  },

  async getById(id: string): Promise<Category | undefined> {
    const db = await getDB();
    return db.get('categories', id);
  },

  async create(category: Omit<Category, 'id' | 'createdAt'>): Promise<Category> {
    const db = await getDB();
    const newCategory: Category = {
      ...category,
      id: `cat_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      createdAt: Date.now()
    };
    
    await db.add('categories', newCategory);
    await transactionService.logAudit('create', 'category', newCategory.id, `创建分类: ${category.name}`);
    
    return newCategory;
  },

  async update(id: string, updates: Partial<Category>): Promise<Category | undefined> {
    const db = await getDB();
    const existing = await db.get('categories', id);
    
    if (!existing) return undefined;
    
    const updatedCategory: Category = {
      ...existing,
      ...updates
    };
    
    await db.put('categories', updatedCategory);
    await transactionService.logAudit('update', 'category', id, `更新分类: ${existing.name}`);
    
    return updatedCategory;
  },

  async delete(id: string): Promise<boolean> {
    const db = await getDB();
    const existing = await db.get('categories', id);
    
    if (!existing) return false;
    
    await db.delete('categories', id);
    await transactionService.logAudit('delete', 'category', id, `删除分类: ${existing.name}`);
    
    return true;
  }
};

export const auditLogService = {
  async getAll(limit?: number): Promise<AuditLog[]> {
    const db = await getDB();
    const tx = db.transaction('auditLogs', 'readonly');
    const index = tx.store.index('timestamp');
    
    const results: AuditLog[] = [];
    let cursor = await index.openCursor(null, 'prev');
    let count = 0;
    
    while (cursor && (!limit || count < limit)) {
      results.push(cursor.value);
      cursor = await cursor.continue();
      count++;
    }
    
    return results;
  },

  async getByEntityType(entityType: AuditLog['entityType']): Promise<AuditLog[]> {
    const db = await getDB();
    const tx = db.transaction('auditLogs', 'readonly');
    const index = tx.store.index('entityType');
    
    const results: AuditLog[] = [];
    let cursor = await index.openCursor(entityType);
    
    while (cursor) {
      results.push(cursor.value);
      cursor = await cursor.continue();
    }
    
    return results;
  }
};

export const initDefaultData = async (): Promise<void> => {
  const db = await getDB();
  
  const accountCount = await db.count('accounts');
  const categoryCount = await db.count('categories');
  
  if (accountCount === 0) {
    const defaultAccounts: Omit<Account, 'id' | 'createdAt'>[] = [
      { name: '现金', type: 'cash', balance: 0, currency: 'CNY', color: '#4CAF50' },
      { name: '招商银行', type: 'bank', balance: 0, currency: 'CNY', color: '#2196F3' },
      { name: '支付宝', type: 'bank', balance: 0, currency: 'CNY', color: '#FF9800' },
      { name: '信用卡', type: 'credit', balance: 0, currency: 'CNY', color: '#F44336' }
    ];
    
    for (const account of defaultAccounts) {
      await accountService.create(account);
    }
  }
  
  if (categoryCount === 0) {
    const defaultCategories: Omit<Category, 'id' | 'createdAt'>[] = [
      { name: '工资', type: 'income', icon: '💵', color: '#4CAF50' },
      { name: '奖金', type: 'income', icon: '🎁', color: '#8BC34A' },
      { name: '投资收益', type: 'income', icon: '📈', color: '#CDDC39' },
      { name: '餐饮', type: 'expense', icon: '🍽️', color: '#FF5722' },
      { name: '交通', type: 'expense', icon: '🚗', color: '#FF9800' },
      { name: '购物', type: 'expense', icon: '🛒', color: '#FFC107' },
      { name: '娱乐', type: 'expense', icon: '🎮', color: '#FFEB3B' },
      { name: '住房', type: 'expense', icon: '🏠', color: '#E91E63' },
      { name: '医疗', type: 'expense', icon: '💊', color: '#9C27B0' },
      { name: '教育', type: 'expense', icon: '📚', color: '#673AB7' }
    ];
    
    for (const category of defaultCategories) {
      await categoryService.create(category);
    }
  }
};
