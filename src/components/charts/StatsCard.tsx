import React from 'react';
import { motion } from 'framer-motion';

interface StatsCardProps {
  title: string;
  value: string | number;
  icon?: string;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  color?: 'primary' | 'success' | 'warning' | 'danger' | 'info';
  delay?: number;
}

const colorConfig = {
  primary: {
    bg: '#E3F2FD',
    text: '#1976D2',
    border: '#BBDEFB'
  },
  success: {
    bg: '#E8F5E9',
    text: '#388E3C',
    border: '#C8E6C9'
  },
  warning: {
    bg: '#FFF3E0',
    text: '#F57C00',
    border: '#FFE0B2'
  },
  danger: {
    bg: '#FFEBEE',
    text: '#D32F2F',
    border: '#FFCDD2'
  },
  info: {
    bg: '#E0F7FA',
    text: '#0097A7',
    border: '#B2EBF2'
  }
};

const StatsCard: React.FC<StatsCardProps> = ({
  title,
  value,
  icon,
  trend,
  color = 'primary',
  delay = 0
}) => {
  const config = colorConfig[color];

  const formatValue = (val: string | number): string => {
    if (typeof val === 'number') {
      if (Math.abs(val) >= 10000) {
        return `¥${(val / 10000).toFixed(2)}万`;
      }
      return `¥${val.toLocaleString()}`;
    }
    return val;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay }}
      className="card"
      style={{
        background: `linear-gradient(135deg, ${config.bg} 0%, white 100%)`,
        border: `1px solid ${config.border}`,
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      <motion.div
        style={{
          position: 'absolute',
          right: '-20px',
          top: '-20px',
          width: '120px',
          height: '120px',
          borderRadius: '50%',
          background: config.bg,
          opacity: 0.5
        }}
        animate={{
          scale: [1, 1.1, 1],
        }}
        transition={{
          duration: 3,
          repeat: Infinity,
          ease: 'easeInOut'
        }}
      />
      
      {icon && (
        <div style={{
          fontSize: '32px',
          marginBottom: '12px',
          position: 'relative',
          zIndex: 1
        }}>
          {icon}
        </div>
      )}
      
      <h3 style={{
        fontSize: '14px',
        color: '#666',
        fontWeight: 500,
        marginBottom: '8px',
        position: 'relative',
        zIndex: 1
      }}>
        {title}
      </h3>
      
      <p style={{
        fontSize: '28px',
        fontWeight: 700,
        color: config.text,
        marginBottom: '8px',
        position: 'relative',
        zIndex: 1
      }}>
        {formatValue(value)}
      </p>
      
      {trend && (
        <div style={{
          display: 'flex',
          alignItems: 'center',
          fontSize: '12px',
          color: trend.isPositive ? '#4CAF50' : '#F44336',
          position: 'relative',
          zIndex: 1
        }}>
          <span style={{ marginRight: '4px' }}>
            {trend.isPositive ? '↑' : '↓'}
          </span>
          <span>
            {trend.isPositive ? '+' : ''}{trend.value.toFixed(1)}%
          </span>
          <span style={{ color: '#999', marginLeft: '4px' }}>vs 上月</span>
        </div>
      )}
    </motion.div>
  );
};

export default StatsCard;
