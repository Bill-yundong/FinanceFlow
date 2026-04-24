import React, { useState, useEffect, useCallback } from 'react';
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
import TransactionForm from './components/forms/TransactionForm';
import PerformanceMonitor from './components/performance/PerformanceMonitor';

type TabType = 'dashboard' | 'transactions' | 'performance';

interface TabConfig {
  id: TabType;
  label: string;
  icon: string;
}

const tabs: TabConfig[] = [
  { id: 'dashboard', label: '财务概览', icon: '📊' },
  { id: 'transactions', label: '交易录入', icon: '📝' },
  { id: 'performance', label: '性能监控', icon: '⚡' }
];

const App: React.FC = () => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [initializing, setInitializing] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');
  const [showTransactionForm, setShowTransactionForm] = useState(false);
  const [transactionCount, setTransactionCount] = useState(0);

  const refreshStats = useCallback(async () => {
    setLoading(true);
    try {
      const allTransactions = await transactionService.getAll();
      const count = await transactionService.getCount();
      setTransactionCount(count);

      if (allTransactions.length > 0) {
        const dashboardStats = await aggregationService.getDashboardStats(allTransactions);
        setStats(dashboardStats);
      }
    } catch (error) {
      console.error('Error refreshing data:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initializeApp = async () => {
      try {
        await initDefaultData();
        
        const transactionCountVal = await transactionService.getCount();
        setTransactionCount(transactionCountVal);

        if (transactionCountVal === 0) {
          const initialSampleData = generateInitialSampleData();
          await transactionService.bulkCreate(initialSampleData);
        }

        await refreshStats();

        setInitializing(false);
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
  }, [refreshStats]);

  const generateInitialSampleData = (): Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>[] => {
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

  const handleTransactionSuccess = (_transaction: Transaction) => {
    setShowTransactionForm(false);
    refreshStats();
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
            fontSize: '42px',
            fontWeight: 700,
            marginBottom: '12px'
          }}>
            FinanceFlow
          </h1>
          <p style={{
            color: 'rgba(255, 255, 255, 0.8)',
            fontSize: '16px',
            textAlign: 'center',
            margin: 0
          }}>
            现代化轻量级财务前端架构
          </p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          style={{ marginTop: '40px' }}
        >
          <AnimatedSpinner size={60} color="white" />
        </motion.div>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          style={{
            color: 'rgba(255, 255, 255, 0.8)',
            marginTop: '24px',
            fontSize: '16px'
          }}
        >
          正在初始化系统...
        </motion.p>
      </div>
    );
  }

  const renderDashboard = () => (
    <>
      <AnimatedContainer variant="slideUp" delay={0.1}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px'
        }}>
          <h2 style={{
            fontSize: '24px',
            fontWeight: 600,
            margin: 0,
            color: '#333'
          }}>
            📊 财务概览
          </h2>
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
                    background: '#E3F2FD',
                    borderRadius: '8px',
                    gap: '8px'
                  }}
                >
                  <AnimatedSpinner size={20} color="#1976D2" />
                  <span style={{ color: '#1976D2', fontSize: '14px' }}>加载中...</span>
                </motion.div>
              )}
            </AnimatePresence>

            <AnimatedButton
              variant="primary"
              size="small"
              onClick={refreshStats}
              disabled={loading}
            >
              🔄 刷新
            </AnimatedButton>

            <AnimatedButton
              variant="success"
              size="small"
              onClick={() => {
                setShowTransactionForm(true);
                setActiveTab('transactions');
              }}
            >
              ➕ 新增交易
            </AnimatedButton>
          </div>
        </div>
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
          <h3 style={{ marginBottom: '16px', fontSize: '18px' }}>🏗️ 架构特性</h3>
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
              <h4 style={{ marginBottom: '8px', color: '#1976D2', fontSize: '15px' }}>
                📦 IndexedDB 持久化存储
              </h4>
              <p style={{ fontSize: '13px', color: '#666', margin: 0 }}>
                支持百万级交易流水本地存储，离线审计系统，事务锁保证原子性
              </p>
            </div>

            <div style={{
              padding: '16px',
              background: '#E8F5E9',
              borderRadius: '8px',
              borderLeft: '4px solid #388E3C'
            }}>
              <h4 style={{ marginBottom: '8px', color: '#388E3C', fontSize: '15px' }}>
                ⚡ Web Worker 计算引擎
              </h4>
              <p style={{ fontSize: '13px', color: '#666', margin: 0 }}>
                多维账务聚合计算，不阻塞主线程，支持百万级数据实时计算
              </p>
            </div>

            <div style={{
              padding: '16px',
              background: '#FFF3E0',
              borderRadius: '8px',
              borderLeft: '4px solid #F57C00'
            }}>
              <h4 style={{ marginBottom: '8px', color: '#F57C00', fontSize: '15px' }}>
                📊 Recharts 可视化
              </h4>
              <p style={{ fontSize: '13px', color: '#666', margin: 0 }}>
                高交互数据可视化大盘，支持多种图表类型，实时数据更新
              </p>
            </div>

            <div style={{
              padding: '16px',
              background: '#FCE4EC',
              borderRadius: '8px',
              borderLeft: '4px solid #C2185B'
            }}>
              <h4 style={{ marginBottom: '8px', color: '#C2185B', fontSize: '15px' }}>
                ✨ Framer Motion 动效
              </h4>
              <p style={{ fontSize: '13px', color: '#666', margin: 0 }}>
                参数化动效交互，流畅的用户体验，零延迟表单交互
              </p>
            </div>
          </div>
        </div>
      </AnimatedContainer>
    </>
  );

  const renderTransactions = () => (
    <div style={{ maxWidth: '800px', margin: '0 auto' }}>
      <AnimatedContainer variant="slideUp" delay={0.1}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '20px'
        }}>
          <h2 style={{
            fontSize: '24px',
            fontWeight: 600,
            margin: 0,
            color: '#333'
          }}>
            📝 交易录入
          </h2>
          <p style={{
            fontSize: '14px',
            color: '#666',
            margin: 0
          }}>
            当前交易总数: {transactionCount.toLocaleString()} 条
          </p>
        </div>
      </AnimatedContainer>

      {showTransactionForm ? (
        <AnimatedContainer variant="slideUp" delay={0.2}>
          <TransactionForm
            onSuccess={handleTransactionSuccess}
            onCancel={() => setShowTransactionForm(false)}
          />
        </AnimatedContainer>
      ) : (
        <AnimatedContainer variant="slideUp" delay={0.2}>
          <div className="card" style={{ textAlign: 'center', padding: '60px 20px' }}>
            <div style={{ fontSize: '64px', marginBottom: '20px' }}>💳</div>
            <h3 style={{ marginBottom: '12px', fontSize: '20px' }}>高性能数据注入流</h3>
            <p style={{
              fontSize: '14px',
              color: '#666',
              marginBottom: '24px',
              maxWidth: '500px',
              marginLeft: 'auto',
              marginRight: 'auto'
            }}>
              通过参数化表单实现零延迟交互，结合 IndexedDB 事务锁确保离线数据入库的原子性。
              所有操作自动记录审计日志，支持完整的离线审计。
            </p>
            
            <div style={{ display: 'flex', justifyContent: 'center', gap: '16px' }}>
              <AnimatedButton
                variant="primary"
                size="medium"
                onClick={() => setShowTransactionForm(true)}
              >
                📝 新增交易
              </AnimatedButton>
              
              <AnimatedButton
                variant="success"
                size="medium"
                onClick={() => setActiveTab('performance')}
              >
                ⚡ 压力测试
              </AnimatedButton>
            </div>

            <div style={{
              marginTop: '40px',
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '16px'
            }}>
              {[
                { icon: '⚡', title: '零延迟交互', desc: '实时验证，防抖自动保存' },
                { icon: '🔒', title: '事务锁保证', desc: '原子性写入，数据一致性' },
                { icon: '📋', title: '自动审计', desc: '所有操作自动记录日志' }
              ].map((item, index) => (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 + index * 0.1 }}
                  style={{
                    padding: '20px',
                    background: '#fafafa',
                    borderRadius: '12px',
                    border: '1px solid #e0e0e0'
                  }}
                >
                  <div style={{ fontSize: '32px', marginBottom: '8px' }}>{item.icon}</div>
                  <h4 style={{ marginBottom: '4px', fontSize: '14px' }}>{item.title}</h4>
                  <p style={{ fontSize: '12px', color: '#666', margin: 0 }}>{item.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </AnimatedContainer>
      )}
    </div>
  );

  const renderPerformance = () => (
    <PerformanceMonitor />
  );

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return renderDashboard();
      case 'transactions':
        return renderTransactions();
      case 'performance':
        return renderPerformance();
      default:
        return renderDashboard();
    }
  };

  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f5f7fa' }}>
      <motion.header
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        style={{
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
          padding: '20px 0 0 0',
          boxShadow: '0 4px 20px rgba(102, 126, 234, 0.3)'
        }}
      >
        <div className="container">
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '16px'
          }}>
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
            >
              <h1 style={{
                color: 'white',
                fontSize: '28px',
                fontWeight: 700,
                margin: 0,
                display: 'flex',
                alignItems: 'center',
                gap: '12px'
              }}>
                <span>💰</span>
                FinanceFlow
                <span style={{
                  fontSize: '14px',
                  fontWeight: 400,
                  opacity: 0.8,
                  background: 'rgba(255,255,255,0.2)',
                  padding: '4px 12px',
                  borderRadius: '20px'
                }}>
                  现代化轻量级财务前端架构
                </span>
              </h1>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '16px',
                color: 'rgba(255,255,255,0.9)',
                fontSize: '14px'
              }}
            >
              <span style={{
                background: 'rgba(255,255,255,0.15)',
                padding: '6px 14px',
                borderRadius: '20px'
              }}>
                📊 交易: {transactionCount.toLocaleString()} 条
              </span>
            </motion.div>
          </div>

          <div style={{
            display: 'flex',
            gap: '4px'
          }}>
            {tabs.map((tab) => (
              <motion.button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                whileHover={activeTab !== tab.id ? { background: 'rgba(255,255,255,0.1)' } : {}}
                whileTap={activeTab !== tab.id ? { scale: 0.98 } : {}}
                style={{
                  padding: '12px 24px',
                  fontSize: '15px',
                  fontWeight: 500,
                  color: activeTab === tab.id ? '#667eea' : 'rgba(255,255,255,0.8)',
                  background: activeTab === tab.id ? '#f5f7fa' : 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  borderRadius: '8px 8px 0 0',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  transition: 'all 0.2s ease'
                }}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
              </motion.button>
            ))}
          </div>
        </div>
      </motion.header>

      <main className="container" style={{ paddingTop: '24px', paddingBottom: '40px' }}>
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            {renderContent()}
          </motion.div>
        </AnimatePresence>
      </main>

      <motion.footer
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1 }}
        style={{
          padding: '24px 0',
          textAlign: 'center',
          color: '#999',
          fontSize: '13px',
          borderTop: '1px solid #e0e0e0',
          background: 'white'
        }}
      >
        <p style={{ margin: 0 }}>
          FinanceFlow - 基于 React + TypeScript 的现代化轻量级财务前端架构
        </p>
        <p style={{ margin: '8px 0 0 0', fontSize: '12px' }}>
          IndexedDB 持久化 | Web Worker 计算 | Recharts 可视化 | Framer Motion 动效
        </p>
      </motion.footer>
    </div>
  );
};

export default App;
