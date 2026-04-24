import { Transaction } from '../types';

interface GeneratorConfig {
  count: number;
  startDate?: string;
  endDate?: string;
  incomeRatio?: number;
}

interface GeneratorProgress {
  generated: number;
  total: number;
  batch: number;
  totalBatches: number;
}

interface WorkerMessage {
  type: 'generate' | 'cancel';
  config?: GeneratorConfig;
}

interface WorkerResponse {
  type: 'progress' | 'data' | 'complete' | 'error';
  progress?: GeneratorProgress;
  data?: Array<Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>>;
  totalGenerated?: number;
  error?: string;
}

const categories = {
  income: ['工资', '奖金', '投资收益', '兼职收入', '租金收入', '利息收入'],
  expense: ['餐饮', '交通', '购物', '娱乐', '住房', '医疗', '教育', '通讯', '服装', '美容', '运动', '旅行']
};

const accounts = ['现金', '招商银行', '支付宝', '微信支付', '信用卡', '股票账户'];

const categoryDescriptions: Record<string, string[]> = {
  '工资': ['月薪发放', '绩效工资', '年终奖金', '季度奖金'],
  '奖金': ['项目奖金', '优秀员工奖', '年终分红', '特别奖金'],
  '投资收益': ['股票收益', '基金分红', '理财收益', '利息收入'],
  '兼职收入': ['兼职工作', '咨询服务', '设计外包', '翻译收入'],
  '租金收入': ['房屋出租', '商铺出租', '设备出租'],
  '利息收入': ['存款利息', '债券利息', '理财收益'],
  '餐饮': ['早餐', '午餐', '晚餐', '外卖', '聚餐', '咖啡厅'],
  '交通': ['公交', '地铁', '打车', '加油', '停车费', '过路费'],
  '购物': ['超市', '网购', '商场', '便利店', '批发市场'],
  '娱乐': ['电影', '游戏', 'KTV', '演唱会', '旅游'],
  '住房': ['房租', '物业费', '水电费', '燃气费', '维修费'],
  '医疗': ['药品', '挂号费', '体检', '医疗器械', '保健品'],
  '教育': ['学费', '培训费', '书籍', '文具', '在线课程'],
  '通讯': ['手机话费', '宽带费', '流量包'],
  '服装': ['衣服', '鞋子', '配饰', '包包'],
  '美容': ['护肤', '化妆品', '美发', '美甲'],
  '运动': ['健身', '运动装备', '比赛门票', '课程'],
  '旅行': ['机票', '酒店', '景点门票', '餐饮', '交通']
};

const seededRandom = (seed: number) => {
  let currentSeed = seed;
  return () => {
    currentSeed = (currentSeed * 9301 + 49297) % 233280;
    return currentSeed / 233280;
  };
};

const formatDate = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const randomDate = (start: Date, end: Date, random: () => number): Date => {
  const startTime = start.getTime();
  const endTime = end.getTime();
  const randomTime = startTime + random() * (endTime - startTime);
  return new Date(randomTime);
};

const randomAmount = (type: 'income' | 'expense', category: string, random: () => number): number => {
  if (type === 'income') {
    switch (category) {
      case '工资': return Math.floor(random() * 20000) + 5000;
      case '奖金': return Math.floor(random() * 50000) + 1000;
      case '投资收益': return Math.floor(random() * 100000) + 100;
      case '兼职收入': return Math.floor(random() * 5000) + 200;
      case '租金收入': return Math.floor(random() * 10000) + 1000;
      default: return Math.floor(random() * 10000) + 500;
    }
  } else {
    switch (category) {
      case '住房': return Math.floor(random() * 8000) + 1000;
      case '教育': return Math.floor(random() * 5000) + 100;
      case '医疗': return Math.floor(random() * 3000) + 50;
      case '旅行': return Math.floor(random() * 10000) + 500;
      case '娱乐': return Math.floor(random() * 500) + 20;
      case '餐饮': return Math.floor(random() * 300) + 10;
      case '交通': return Math.floor(random() * 200) + 5;
      case '购物': return Math.floor(random() * 1000) + 20;
      default: return Math.floor(random() * 500) + 10;
    }
  }
};

const generateTransaction = (
  index: number,
  startDate: Date,
  endDate: Date,
  incomeRatio: number,
  baseSeed: number
): Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'> => {
  const random = seededRandom(baseSeed + index);
  
  const isIncome = random() < incomeRatio;
  const type: 'income' | 'expense' = isIncome ? 'income' : 'expense';
  const categoryList = categories[type];
  const category = categoryList[Math.floor(random() * categoryList.length)];
  const account = accounts[Math.floor(random() * accounts.length)];
  const date = randomDate(startDate, endDate, random);
  const amount = randomAmount(type, category, random);
  
  const descriptions = categoryDescriptions[category] || [category];
  const description = descriptions[Math.floor(random() * descriptions.length)];

  return {
    date: formatDate(date),
    amount,
    type,
    category,
    description,
    account,
    tags: []
  };
};

const BATCH_SIZE = 10000;

let isCancelled = false;

self.onmessage = async (e: MessageEvent<WorkerMessage>) => {
  const { type, config } = e.data;

  if (type === 'cancel') {
    isCancelled = true;
    return;
  }

  if (type === 'generate' && config) {
    isCancelled = false;

    try {
      const {
        count,
        startDate = '2024-01-01',
        endDate = '2026-12-31',
        incomeRatio = 0.15
      } = config;

      const start = new Date(startDate);
      const end = new Date(endDate);
      const totalBatches = Math.ceil(count / BATCH_SIZE);
      const baseSeed = Date.now();

      let totalGenerated = 0;

      for (let batchIndex = 0; batchIndex < totalBatches; batchIndex++) {
        if (isCancelled) {
          self.postMessage({
            type: 'error',
            error: 'Generation cancelled'
          } as WorkerResponse);
          return;
        }

        const batchStart = batchIndex * BATCH_SIZE;
        const batchEnd = Math.min(batchStart + BATCH_SIZE, count);
        const batchCount = batchEnd - batchStart;

        const batch: Array<Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>> = [];
        
        for (let i = 0; i < batchCount; i++) {
          batch.push(generateTransaction(
            batchStart + i,
            start,
            end,
            incomeRatio,
            baseSeed
          ));
        }

        totalGenerated += batch.length;

        self.postMessage({
          type: 'progress',
          progress: {
            generated: totalGenerated,
            total: count,
            batch: batchIndex + 1,
            totalBatches
          }
        } as WorkerResponse);

        self.postMessage({
          type: 'data',
          data: batch
        } as WorkerResponse);

        if (batchIndex < totalBatches - 1) {
          await new Promise(resolve => setTimeout(resolve, 0));
        }
      }

      self.postMessage({
        type: 'complete',
        totalGenerated
      } as WorkerResponse);

    } catch (error) {
      self.postMessage({
        type: 'error',
        error: error instanceof Error ? error.message : 'Unknown error'
      } as WorkerResponse);
    }
  }
};

export {};
