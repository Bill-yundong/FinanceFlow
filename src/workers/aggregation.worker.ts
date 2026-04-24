import { Transaction, AggregationConfig, AggregationResult, DashboardStats } from '../types';

interface WorkerMessage {
  type: 'aggregate' | 'dashboardStats';
  transactions?: Transaction[];
  config?: AggregationConfig;
}

interface WorkerResponse {
  type: 'aggregateResult' | 'dashboardStatsResult' | 'error';
  result?: AggregationResult | DashboardStats;
  error?: string;
}

const aggregateByGroup = (
  transactions: Transaction[],
  groupBy: AggregationConfig['groupBy']
): Record<string, Transaction[]> => {
  const groups: Record<string, Transaction[]> = {};

  for (const txn of transactions) {
    let key: string;

    switch (groupBy) {
      case 'date':
        key = txn.date;
        break;
      case 'category':
        key = txn.category;
        break;
      case 'account':
        key = txn.account;
        break;
      case 'type':
        key = txn.type;
        break;
      default:
        key = 'default';
    }

    if (!groups[key]) {
      groups[key] = [];
    }
    groups[key].push(txn);
  }

  return groups;
};

const calculateGroupStats = (transactions: Transaction[], key: string): AggregationResult['groups'][0] => {
  let totalAmount = 0;
  let income = 0;
  let expense = 0;
  const categories: Record<string, number> = {};

  for (const txn of transactions) {
    totalAmount += txn.amount;
    
    if (txn.type === 'income') {
      income += txn.amount;
    } else {
      expense += txn.amount;
    }

    if (!categories[txn.category]) {
      categories[txn.category] = 0;
    }
    categories[txn.category] += txn.amount;
  }

  return {
    key,
    totalAmount,
    count: transactions.length,
    details: {
      income,
      expense,
      categories
    }
  };
};

const applyFilters = (
  transactions: Transaction[],
  config?: AggregationConfig
): Transaction[] => {
  if (!config?.filter) return transactions;

  const { categories, accounts, types } = config.filter;

  return transactions.filter(txn => {
    if (categories && !categories.includes(txn.category)) return false;
    if (accounts && !accounts.includes(txn.account)) return false;
    if (types && !types.includes(txn.type)) return false;
    return true;
  });
};

const applyTimeRange = (
  transactions: Transaction[],
  config?: AggregationConfig
): Transaction[] => {
  if (!config?.timeRange) return transactions;

  const { start, end } = config.timeRange;

  return transactions.filter(txn => {
    return txn.date >= start && txn.date <= end;
  });
};

const performAggregation = (
  transactions: Transaction[],
  config?: AggregationConfig
): AggregationResult => {
  let filteredTxns = applyTimeRange(transactions, config);
  filteredTxns = applyFilters(filteredTxns, config);

  const groupBy = config?.groupBy || 'date';
  const groups = aggregateByGroup(filteredTxns, groupBy);

  const groupStats: AggregationResult['groups'] = [];
  let totalAmount = 0;
  let totalCount = 0;
  let incomeTotal = 0;
  let expenseTotal = 0;

  for (const [key, txns] of Object.entries(groups)) {
    const stats = calculateGroupStats(txns, key);
    groupStats.push(stats);
    
    totalAmount += stats.totalAmount;
    totalCount += stats.count;
    incomeTotal += stats.details.income;
    expenseTotal += stats.details.expense;
  }

  groupStats.sort((a, b) => b.totalAmount - a.totalAmount);

  return {
    groups: groupStats,
    summary: {
      totalAmount,
      totalCount,
      incomeTotal,
      expenseTotal
    }
  };
};

const calculateDashboardStats = (transactions: Transaction[]): DashboardStats => {
  let totalIncome = 0;
  let totalExpense = 0;
  const categoryTotals: Record<string, number> = {};
  const monthlyData: Record<string, { income: number; expense: number }> = {};

  for (const txn of transactions) {
    const month = txn.date.substring(0, 7);
    
    if (!monthlyData[month]) {
      monthlyData[month] = { income: 0, expense: 0 };
    }

    if (txn.type === 'income') {
      totalIncome += txn.amount;
      monthlyData[month].income += txn.amount;
    } else {
      totalExpense += txn.amount;
      monthlyData[month].expense += txn.amount;
      
      if (!categoryTotals[txn.category]) {
        categoryTotals[txn.category] = 0;
      }
      categoryTotals[txn.category] += txn.amount;
    }
  }

  const topCategories: DashboardStats['topCategories'] = Object.entries(categoryTotals)
    .map(([category, amount]) => ({
      category,
      amount,
      percentage: totalExpense > 0 ? (amount / totalExpense) * 100 : 0
    }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  const monthlyTrend: DashboardStats['monthlyTrend'] = Object.entries(monthlyData)
    .map(([month, data]) => ({
      month,
      income: data.income,
      expense: data.expense
    }))
    .sort((a, b) => a.month.localeCompare(b.month));

  return {
    totalIncome,
    totalExpense,
    balance: totalIncome - totalExpense,
    transactionCount: transactions.length,
    accountCount: 0,
    topCategories,
    monthlyTrend
  };
};

self.onmessage = (e: MessageEvent<WorkerMessage>) => {
  const { type, transactions, config } = e.data;

  try {
    switch (type) {
      case 'aggregate':
        if (!transactions) {
          throw new Error('Transactions are required for aggregation');
        }
        const aggregationResult = performAggregation(transactions, config);
        self.postMessage({
          type: 'aggregateResult',
          result: aggregationResult
        } as WorkerResponse);
        break;

      case 'dashboardStats':
        if (!transactions) {
          throw new Error('Transactions are required for dashboard stats');
        }
        const dashboardResult = calculateDashboardStats(transactions);
        self.postMessage({
          type: 'dashboardStatsResult',
          result: dashboardResult
        } as WorkerResponse);
        break;

      default:
        throw new Error(`Unknown message type: ${type}`);
    }
  } catch (error) {
    self.postMessage({
      type: 'error',
      error: error instanceof Error ? error.message : 'Unknown error'
    } as WorkerResponse);
  }
};

export {};
