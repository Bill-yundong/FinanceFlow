import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  transactionService,
  initDefaultData
} from './services/database';
import { aggregationService } from './services/aggregationService';
import { Transaction, DashboardStats } from './types';
import MonthlyTrendChart from './components/charts/MonthlyTrendChart';
import CategoryPieChart from './components/charts/CategoryPieChart';
import StatsCard from './components/charts/StatsCard';
import AnimatedContainer, {
  AnimatedButton,
  AnimatedSpinner
} from './components/animations/AnimatedContainer';

const generateSampleData = (): Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>[] => {
  const categories = {
    income: ['工资', '奖金', '投资收益'],
    expense: ['餐饮', '交通', '购物', '娱乐', '住房', '医疗', '教育']
  };
  const accounts = ['现金', '招商银行', '支付宝', '信用卡'];
  const sampleData: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>[] = [];

  const startDate = new Date('2025-01-01');
  const endDate = new Date('2026-04-24');

  for (let i = 0; i < 500; i++) {
    const randomDate = new Date(
      startDate.getTime() + Math.random() * (endDate.getTime() - startDate.getTime())
    );
    const isIncome = Math.random() < 0.2;
    const categoryList = isIncome ? categories.income : categories.expense;
    const category = categoryList[Math.floor(Math.random() * categoryList.length)];
    const account = accounts[Math.floor(Math.random() * accounts.length)];
    
    let amount: number;
    if (isIncome) {
      amount = Math.floor(Math.random() * 30000) + 5000;
    } else {
      if (category === '住房') {
        amount = Math.floor(Math.random() * 5000) + 2000;
      } else if (category === '医疗' || category === '教育') {
        amount = Math.floor(Math.random() * 2000) + 200;
      } else {
        amount = Math.floor(Math.random() * 1000) + 20;
      }
    }

    sampleData.push({
      date: randomDate.toISOString().split('T')[0],
      amount,
      type: isIncome ? 'income' : 'expense',
      category,
      description: `${category}支出`,
      account,
      tags: []
    });
  }

  return sampleData;
};

const App: React.FC = () => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    const initializeApp = async () => {
      try {
        await initDefaultData();
        
        const transactionCount = await transactionService.getCount();
        
        if (transactionCount === 0) {
          const sampleData = generateSampleData();
          await transactionService.bulkCreate(sampleData);
        }

        const allTransactions = await transactionService.getAll();

        if (allTransactions.length > 0) {
          const dashboardStats = await aggregationService.getDashboardStats(allTransactions);
          setStats(dashboardStats);
        }

        setInitializing(false);
        setLoading(false);
      } catch (error) {
        console.error('Error initializing app:', error);
        setInitializing(false);
        setLoading(false);
      }
    };

    initializeApp();

    return () => {
      aggregationService.terminate();
    };
  }, []);

  const handleRefresh = async () => {
    setLoading(true);
    try {
      const allTransactions = await transactionService.getAll();

      if (allTransactions.length > 0) {
        const dashboardStats = await aggregationService.getDashboardStats(allTransactions);
        setStats(dashboardStats);
      }
    } catch (error) {
      console.error('Error refreshing data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddSampleData = async () => {
    setLoading(true);
    try {
      const sampleData = generateSampleData().slice(0, 100);
      await transactionService.bulkCreate(sampleData);
      await handleRefresh();
    } catch (error) {
      console.error('Error adding sample data:', error);
      setLoading(false);
    }
  };

  if (initializing) {
    return (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
      }}>
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5 }}
        >
          <h1 style={{
            color: 'white',
            fontSize: '32px',
            fontWeight: 700,
            marginBottom: '24px'
          }}>
            FinanceFlow
          </h1>
        </motion.div>
        <AnimatedSpinner size={50} color="white" />
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
          style={{
            color: 'rgba(255, 255, 255, 0.8)',
            marginTop: '20px',
            fontSize: '14px'
          }}
        >
          正在初始化...
        </motion.p>
      </div>
    );
  }

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f5f7fa' }}>
      <motion.header
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        style={{
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          padding: '20px 0',
          boxShadow: '0 4px 20px rgba(102, 126, 234, 0.3)'
        }}
      >
        <div className="container" style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <motion.h1
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            style={{
              color: 'white',
              fontSize: '28px',
              fontWeight: 700,
              margin: 0
            }}
          >
            FinanceFlow
            <span style={{
              fontSize: '14px',
              fontWeight: 400,
              opacity: 0.8,
              marginLeft: '12px'
            }}>
              现代化轻量级财务前端架构
            </span>
          </motion.h1>

          <div style={{ display: 'flex', gap: '12px' }}>
            <AnimatePresence>
              {loading && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '10px 20px',
                    background: 'rgba(255,255,255,0.2)',
                    borderRadius: '8px',
                    gap: '8px'
                  }}
                >
                  <AnimatedSpinner size={20} color="white" />
                  <span style={{ color: 'white', fontSize: '14px' }}>处理中...</span>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatedButton
              variant="primary"
              size="small"
              onClick={handleRefresh}
              disabled={loading}
              style={{ background: 'rgba(255,255,255,0.2)' }}
            >
              🔄 刷新数据
            </AnimatedButton>

            <AnimatedButton
              variant="success"
              size="small"
              onClick={handleAddSampleData}
              disabled={loading}
              style={{ background: 'rgba(76, 175, 80, 0.8)' }}
            >
              ➕ 添加样本数据
            </AnimatedButton>
          </div>
        </div>
      </motion.header>

      <main className="container" style={{ paddingTop: '24px' }}>
        <AnimatedContainer variant="slideUp" delay={0.1}>
          <h2 style={{
            fontSize: '20px',
            fontWeight: 600,
            marginBottom: '16px',
            color: '#333'
          }}>
            📊 财务概览
          </h2>
        </AnimatedContainer>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '20px',
          marginBottom: '24px'
        }}>
          <StatsCard
            title="总收入"
            value={stats?.totalIncome || 0}
            icon="💰"
            color="success"
            trend={{ value: 12.5, isPositive: true }}
            delay={0.1}
          />
          <StatsCard
            title="总支出"
            value={stats?.totalExpense || 0}
            icon="💸"
            color="danger"
            trend={{ value: 5.2, isPositive: false }}
            delay={0.2}
          />
          <StatsCard
            title="净余额"
            value={stats?.balance || 0}
            icon="📈"
            color="primary"
            delay={0.3}
          />
          <StatsCard
            title="交易笔数"
            value={stats?.transactionCount || 0}
            icon="📝"
            color="info"
            delay={0.4}
          />
        </div>

        <div style={{
          display: 'grid',
          gridTemplateColumns: '2fr 1fr',
          gap: '20px',
          marginBottom: '24px'
        }}>
          <AnimatedContainer variant="slideUp" delay={0.5}>
            <MonthlyTrendChart
              data={stats?.monthlyTrend || []}
              title="📈 月度收支趋势"
            />
          </AnimatedContainer>

          <AnimatedContainer variant="slideUp" delay={0.6}>
            <CategoryPieChart
              data={stats?.topCategories || []}
              title="🥧 支出分类占比"
            />
          </AnimatedContainer>
        </div>

        <AnimatedContainer variant="slideUp" delay={0.7}>
          <div className="card">
            <h3 style={{ marginBottom: '16px' }}>🏗️ 架构特性</h3>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, 1fr)',
              gap: '16px'
            }}>
              <div style={{
                padding: '16px',
                background: '#E3F2FD',
                borderRadius: '8px',
                borderLeft: '4px solid #1976D2'
              }}>
                <h4 style={{ marginBottom: '8px', color: '#1976D2' }}>
                  📦 IndexedDB 持久化存储
                </h4>
                <p style={{ fontSize: '14px', color: '#666', margin: 0 }}>
                  支持百万级交易流水本地存储，离线审计系统
                </p>
              </div>

              <div style={{
                padding: '16px',
                background: '#E8F5E9',
                borderRadius: '8px',
                borderLeft: '4px solid #388E3C'
              }}>
                <h4 style={{ marginBottom: '8px', color: '#388E3C' }}>
                  ⚡ Web Worker 计算引擎
                </h4>
                <p style={{ fontSize: '14px', color: '#666', margin: 0 }}>
                  多维账务聚合计算，不阻塞主线程
                </p>
              </div>

              <div style={{
                padding: '16px',
                background: '#FFF3E0',
                borderRadius: '8px',
                borderLeft: '4px solid #F57C00'
              }}>
                <h4 style={{ marginBottom: '8px', color: '#F57C00' }}>
                  📊 Recharts 可视化
                </h4>
                <p style={{ fontSize: '14px', color: '#666', margin: 0 }}>
                  高交互数据可视化大盘，支持多种图表类型
                </p>
              </div>

              <div style={{
                padding: '16px',
                background: '#FCE4EC',
                borderRadius: '8px',
                borderLeft: '4px solid #C2185B'
              }}>
                <h4 style={{ marginBottom: '8px', color: '#C2185B' }}>
                  ✨ Framer Motion 动效
                </h4>
                <p style={{ fontSize: '14px', color: '#666', margin: 0 }}>
                  参数化动效交互，流畅的用户体验
                </p>
              </div>
            </div>
          </div>
        </AnimatedContainer>
      </main>

      <motion.footer
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1 }}
        style={{
          padding: '24px 0',
          textAlign: 'center',
          color: '#999',
          fontSize: '14px'
        }}
      >
        <p>FinanceFlow - 基于 React + TypeScript 的现代化轻量级财务前端架构</p>
      </motion.footer>
    </div>
  );
};

export default App;
