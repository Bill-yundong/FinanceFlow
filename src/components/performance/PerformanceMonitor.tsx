import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar } from 'recharts';
import { dataGeneratorService } from '../../services/dataGeneratorService';
import { aggregationService } from '../../services/aggregationService';
import { transactionService } from '../../services/database';

interface GeneratorProgress {
  generated: number;
  total: number;
  batch: number;
  totalBatches: number;
}

interface GenerationStats {
  totalGenerated: number;
  totalInserted: number;
  generationTime: number;
  insertionTime: number;
  totalTime: number;
  transactionsPerSecond: number;
}

interface PerformanceRecord {
  dataSize: number;
  generationTime: number;
  insertionTime: number;
  totalTime: number;
  tps: number;
  aggregationTime: number;
  timestamp: number;
}

const dataSizeOptions = [
  { value: 10000, label: '1万条', color: '#4CAF50' },
  { value: 50000, label: '5万条', color: '#2196F3' },
  { value: 100000, label: '10万条', color: '#FF9800' },
  { value: 500000, label: '50万条', color: '#E91E63' },
  { value: 1000000, label: '100万条', color: '#9C27B0' }
];

const PerformanceMonitor: React.FC = () => {
  const [currentProgress, setCurrentProgress] = useState<GeneratorProgress | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isAggregating, setIsAggregating] = useState(false);
  const [transactionCount, setTransactionCount] = useState(0);
  const [performanceRecords, setPerformanceRecords] = useState<PerformanceRecord[]>([]);
  const [lastStats, setLastStats] = useState<GenerationStats | null>(null);
  const [lastAggregationTime, setLastAggregationTime] = useState<number>(0);
  const [selectedSize, setSelectedSize] = useState(100000);
  const [showResults, setShowResults] = useState(false);

  const updateTransactionCountRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const loadCount = async () => {
      const count = await transactionService.getCount();
      setTransactionCount(count);
    };
    loadCount();

    updateTransactionCountRef.current = setInterval(async () => {
      const count = await transactionService.getCount();
      setTransactionCount(count);
    }, 2000);

    return () => {
      if (updateTransactionCountRef.current) {
        clearInterval(updateTransactionCountRef.current);
      }
    };
  }, []);

  const formatNumber = (num: number): string => {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + 'M';
    }
    if (num >= 1000) {
      return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
  };

  const formatTime = (ms: number): string => {
    if (ms >= 60000) {
      const minutes = Math.floor(ms / 60000);
      const seconds = ((ms % 60000) / 1000).toFixed(1);
      return `${minutes}m ${seconds}s`;
    }
    if (ms >= 1000) {
      return (ms / 1000).toFixed(2) + 's';
    }
    return ms.toFixed(0) + 'ms';
  };

  const handleGenerate = async () => {
    if (isGenerating) return;

    setIsGenerating(true);
    setShowResults(false);

    try {
      const stats = await dataGeneratorService.generate(
        {
          count: selectedSize,
          startDate: '2024-01-01',
          endDate: '2026-12-31',
          incomeRatio: 0.15
        },
        {
          onProgress: (progress) => {
            setCurrentProgress(progress);
          },
          onError: (error) => {
            console.error('Generation error:', error);
          }
        }
      );

      setLastStats(stats);
      setShowResults(true);

      const transactions = await transactionService.getAll();
      
      setIsAggregating(true);
      const startTime = performance.now();
      await aggregationService.getDashboardStats(transactions);
      const aggregationTime = performance.now() - startTime;
      setLastAggregationTime(aggregationTime);
      setIsAggregating(false);

      const record: PerformanceRecord = {
        dataSize: stats.totalInserted,
        generationTime: stats.generationTime,
        insertionTime: stats.insertionTime,
        totalTime: stats.totalTime,
        tps: stats.transactionsPerSecond,
        aggregationTime,
        timestamp: Date.now()
      };

      setPerformanceRecords(prev => [...prev, record].slice(-10));

    } catch (error) {
      console.error('Error during generation:', error);
    } finally {
      setIsGenerating(false);
      setCurrentProgress(null);
    }
  };

  const handleCancel = () => {
    dataGeneratorService.cancel();
    setIsGenerating(false);
    setCurrentProgress(null);
  };

  const progressPercentage = currentProgress
    ? (currentProgress.generated / currentProgress.total) * 100
    : 0;

  const chartData = performanceRecords.map((record, index) => ({
    name: `测试${index + 1}`,
    数据量: record.dataSize,
    生成耗时: Math.round(record.generationTime),
    插入耗时: Math.round(record.insertionTime),
    总耗时: Math.round(record.totalTime),
    聚合耗时: Math.round(record.aggregationTime),
    每秒处理: record.tps
  }));

  const selectedOption = dataSizeOptions.find(o => o.value === selectedSize);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="card"
      style={{ maxWidth: '1200px', margin: '0 auto' }}
    >
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '24px'
      }}>
        <h2 style={{ margin: 0 }}>⚡ 性能监控 & 压力测试</h2>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '8px 16px',
          background: '#E3F2FD',
          borderRadius: '20px',
          color: '#1976D2',
          fontSize: '14px',
          fontWeight: 500
        }}>
          <span>📊</span>
          <span>当前交易数: {transactionCount.toLocaleString()}</span>
        </div>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: '16px',
        marginBottom: '24px'
      }}>
        {[
          { label: '生成耗时', value: lastStats?.generationTime, unit: 'ms', color: '#4CAF50' },
          { label: '插入耗时', value: lastStats?.insertionTime, unit: 'ms', color: '#2196F3' },
          { label: '聚合计算', value: lastAggregationTime, unit: 'ms', color: '#FF9800' },
          { label: '处理速度', value: lastStats?.transactionsPerSecond, unit: '条/秒', color: '#E91E63' }
        ].map((stat, index) => (
          <motion.div
            key={stat.label}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: index * 0.1 }}
            style={{
              padding: '16px',
              background: '#fafafa',
              borderRadius: '12px',
              border: `1px solid ${stat.color}20`
            }}
          >
            <p style={{
              fontSize: '12px',
              color: '#666',
              margin: '0 0 8px 0'
            }}>
              {stat.label}
            </p>
            <p style={{
              fontSize: '24px',
              fontWeight: 700,
              color: stat.color,
              margin: 0
            }}>
              {stat.value !== undefined ? formatNumber(stat.value) : '--'}
              <span style={{ fontSize: '12px', fontWeight: 400, marginLeft: '4px' }}>
                {stat.value !== undefined ? stat.unit : ''}
              </span>
            </p>
          </motion.div>
        ))}
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '24px',
        marginBottom: '24px'
      }}>
        <div style={{
          padding: '20px',
          background: '#fafafa',
          borderRadius: '12px'
        }}>
          <h3 style={{ margin: '0 0 16px 0', fontSize: '16px' }}>
            选择测试数据量
          </h3>
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
            marginBottom: '16px'
          }}>
            {dataSizeOptions.map(option => (
              <motion.button
                key={option.value}
                onClick={() => !isGenerating && setSelectedSize(option.value)}
                whileHover={!isGenerating ? { scale: 1.05 } : {}}
                whileTap={!isGenerating ? { scale: 0.95 } : {}}
                style={{
                  padding: '10px 20px',
                  fontSize: '14px',
                  fontWeight: 600,
                  color: selectedSize === option.value ? 'white' : '#666',
                  backgroundColor: selectedSize === option.value ? option.color : 'white',
                  border: `2px solid ${option.color}`,
                  borderRadius: '8px',
                  cursor: isGenerating ? 'not-allowed' : 'pointer',
                  opacity: isGenerating ? 0.6 : 1
                }}
              >
                {option.label}
              </motion.button>
            ))}
          </div>

          <AnimatePresence>
            {isGenerating && currentProgress && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
              >
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  marginBottom: '8px'
                }}>
                  <span style={{ fontSize: '14px', color: '#666' }}>
                    生成进度
                  </span>
                  <span style={{ fontSize: '14px', fontWeight: 600, color: selectedOption?.color }}>
                    {currentProgress.generated.toLocaleString()} / {currentProgress.total.toLocaleString()}
                    ({progressPercentage.toFixed(1)}%)
                  </span>
                </div>
                <div style={{
                  width: '100%',
                  height: '8px',
                  background: '#e0e0e0',
                  borderRadius: '4px',
                  overflow: 'hidden'
                }}>
                  <motion.div
                    style={{
                      height: '100%',
                      background: selectedOption?.color || '#1976D2',
                      borderRadius: '4px'
                    }}
                    initial={{ width: 0 }}
                    animate={{ width: `${progressPercentage}%` }}
                    transition={{ duration: 0.3 }}
                  />
                </div>
                <p style={{ fontSize: '12px', color: '#999', marginTop: '8px' }}>
                  批次: {currentProgress.batch} / {currentProgress.totalBatches}
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
            <motion.button
              onClick={handleGenerate}
              disabled={isGenerating}
              whileHover={!isGenerating ? { scale: 1.02 } : {}}
              whileTap={!isGenerating ? { scale: 0.98 } : {}}
              style={{
                flex: 1,
                padding: '14px 24px',
                fontSize: '16px',
                fontWeight: 600,
                color: 'white',
                backgroundColor: isGenerating ? '#90CAF9' : (selectedOption?.color || '#1976D2'),
                border: 'none',
                borderRadius: '8px',
                cursor: isGenerating ? 'not-allowed' : 'pointer'
              }}
            >
              {isGenerating ? '生成中...' : (isAggregating ? '聚合计算中...' : '开始压力测试')}
            </motion.button>
            
            {isGenerating && (
              <motion.button
                onClick={handleCancel}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                style={{
                  padding: '14px 24px',
                  fontSize: '16px',
                  fontWeight: 600,
                  color: '#F44336',
                  backgroundColor: '#FFEBEE',
                  border: 'none',
                  borderRadius: '8px',
                  cursor: 'pointer'
                }}
              >
                取消
              </motion.button>
            )}
          </div>
        </div>

        <div style={{
          padding: '20px',
          background: '#fafafa',
          borderRadius: '12px'
        }}>
          <h3 style={{ margin: '0 0 16px 0', fontSize: '16px' }}>
            架构优势说明
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {[
              {
                icon: '🗄️',
                title: 'IndexedDB 事务锁',
                desc: '所有写入操作通过事务队列串行执行，确保数据一致性和原子性'
              },
              {
                icon: '⚡',
                title: 'Web Worker 计算',
                desc: '大规模聚合计算在后台线程执行，不阻塞 UI 主线程，保持界面流畅'
              },
              {
                icon: '📊',
                title: 'Recharts 可视化',
                desc: '高性能图表渲染，支持百万级数据的实时可视化'
              },
              {
                icon: '✨',
                title: 'Framer Motion',
                desc: '流畅的交互动画，提升用户体验'
              }
            ].map((item, index) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: index * 0.1 }}
                style={{
                  display: 'flex',
                  gap: '12px',
                  padding: '12px',
                  background: 'white',
                  borderRadius: '8px',
                  border: '1px solid #e0e0e0'
                }}
              >
                <span style={{ fontSize: '24px' }}>{item.icon}</span>
                <div>
                  <h4 style={{ margin: '0 0 4px 0', fontSize: '14px' }}>
                    {item.title}
                  </h4>
                  <p style={{ margin: 0, fontSize: '12px', color: '#666' }}>
                    {item.desc}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showResults && lastStats && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            style={{
              padding: '20px',
              background: 'linear-gradient(135deg, #E8F5E9 0%, #C8E6C9 100%)',
              borderRadius: '12px',
              border: '1px solid #81C784',
              marginBottom: '24px'
            }}
          >
            <h3 style={{
              margin: '0 0 16px 0',
              color: '#2E7D32',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <span>✅</span>
              <span>压力测试完成</span>
            </h3>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: '16px'
            }}>
              {[
                { label: '数据量', value: lastStats.totalInserted.toLocaleString() + ' 条' },
                { label: '总耗时', value: formatTime(lastStats.totalTime) },
                { label: '处理速度', value: lastStats.transactionsPerSecond.toLocaleString() + ' 条/秒' },
                { label: '生成耗时', value: formatTime(lastStats.generationTime) },
                { label: '插入耗时', value: formatTime(lastStats.insertionTime) },
                { label: '聚合计算', value: formatTime(lastAggregationTime) }
              ].map(item => (
                <div key={item.label} style={{
                  background: 'white',
                  padding: '12px 16px',
                  borderRadius: '8px'
                }}>
                  <p style={{ margin: '0 0 4px 0', fontSize: '12px', color: '#666' }}>
                    {item.label}
                  </p>
                  <p style={{ margin: 0, fontSize: '16px', fontWeight: 600, color: '#2E7D32' }}>
                    {item.value}
                  </p>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {performanceRecords.length > 0 && (
        <div style={{ marginTop: '24px' }}>
          <h3 style={{ margin: '0 0 16px 0', fontSize: '16px' }}>
            📈 历史性能记录
          </h3>
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '24px'
          }}>
            <div style={{
              height: '300px',
              background: '#fafafa',
              padding: '16px',
              borderRadius: '12px'
            }}>
              <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#666' }}>
                耗时对比 (ms)
              </h4>
              <ResponsiveContainer width="100%" height="85%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="生成耗时" fill="#4CAF50" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="插入耗时" fill="#2196F3" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="聚合耗时" fill="#FF9800" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div style={{
              height: '300px',
              background: '#fafafa',
              padding: '16px',
              borderRadius: '12px'
            }}>
              <h4 style={{ margin: '0 0 12px 0', fontSize: '14px', color: '#666' }}>
                处理速度 (条/秒) & 数据量
              </h4>
              <ResponsiveContainer width="100%" height="85%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 12 }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Line 
                    yAxisId="left"
                    type="monotone" 
                    dataKey="每秒处理" 
                    stroke="#E91E63" 
                    strokeWidth={2}
                    dot={{ fill: '#E91E63' }}
                  />
                  <Line 
                    yAxisId="right"
                    type="monotone" 
                    dataKey="数据量" 
                    stroke="#9C27B0" 
                    strokeWidth={2}
                    dot={{ fill: '#9C27B0' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
};

export default PerformanceMonitor;
