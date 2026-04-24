export interface Transaction {
  id: string;
  date: string;
  amount: number;
  type: 'income' | 'expense';
  category: string;
  description: string;
  account: string;
  tags: string[];
  createdAt: number;
  updatedAt: number;
}

export interface Account {
  id: string;
  name: string;
  type: 'cash' | 'bank' | 'credit' | 'investment';
  balance: number;
  currency: string;
  color: string;
  createdAt: number;
}

export interface Category {
  id: string;
  name: string;
  type: 'income' | 'expense';
  icon: string;
  color: string;
  budget?: number;
  createdAt: number;
}

export interface DashboardStats {
  totalIncome: number;
  totalExpense: number;
  balance: number;
  transactionCount: number;
  accountCount: number;
  topCategories: { category: string; amount: number; percentage: number }[];
  monthlyTrend: { month: string; income: number; expense: number }[];
}

export interface AggregationConfig {
  groupBy: 'date' | 'category' | 'account' | 'type';
  timeRange?: {
    start: string;
    end: string;
  };
  filter?: {
    categories?: string[];
    accounts?: string[];
    types?: ('income' | 'expense')[];
  };
}

export interface AggregationResult {
  groups: {
    key: string;
    totalAmount: number;
    count: number;
    details: {
      income: number;
      expense: number;
      categories: Record<string, number>;
    };
  }[];
  summary: {
    totalAmount: number;
    totalCount: number;
    incomeTotal: number;
    expenseTotal: number;
  };
}

export interface AuditLog {
  id: string;
  action: 'create' | 'update' | 'delete' | 'import' | 'export';
  entityType: 'transaction' | 'account' | 'category';
  entityId: string;
  timestamp: number;
  details: string;
  user: string;
}
