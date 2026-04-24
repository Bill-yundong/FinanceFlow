import React, { ReactNode } from 'react';
import { motion } from 'framer-motion';

interface AnimatedContainerProps {
  children: ReactNode;
  variant?: 'fadeIn' | 'slideUp' | 'slideDown' | 'slideLeft' | 'slideRight' | 'scale' | 'rotate';
  delay?: number;
  duration?: number;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
}

const variants = {
  fadeIn: {
    hidden: { opacity: 0 },
    visible: { opacity: 1 },
    exit: { opacity: 0 }
  },
  slideUp: {
    hidden: { opacity: 0, y: 40 },
    visible: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: 40 }
  },
  slideDown: {
    hidden: { opacity: 0, y: -40 },
    visible: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -40 }
  },
  slideLeft: {
    hidden: { opacity: 0, x: 40 },
    visible: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: 40 }
  },
  slideRight: {
    hidden: { opacity: 0, x: -40 },
    visible: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -40 }
  },
  scale: {
    hidden: { opacity: 0, scale: 0.8 },
    visible: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.8 }
  },
  rotate: {
    hidden: { opacity: 0, rotate: -10, scale: 0.9 },
    visible: { opacity: 1, rotate: 0, scale: 1 },
    exit: { opacity: 0, rotate: 10, scale: 0.9 }
  }
};

const AnimatedContainer: React.FC<AnimatedContainerProps> = ({
  children,
  variant = 'fadeIn',
  delay = 0,
  duration = 0.5,
  className,
  style,
  onClick
}) => {
  const selectedVariant = variants[variant];

  return (
    <motion.div
      initial="hidden"
      animate="visible"
      exit="exit"
      variants={selectedVariant}
      transition={{
        duration,
        delay,
        ease: 'easeOut'
      }}
      className={className}
      style={style}
      onClick={onClick}
    >
      {children}
    </motion.div>
  );
};

interface AnimatedListProps {
  items: ReactNode[];
  itemVariant?: 'fadeIn' | 'slideUp' | 'slideDown' | 'slideLeft' | 'slideRight' | 'scale' | 'rotate';
  staggerDelay?: number;
  className?: string;
}

export const AnimatedList: React.FC<AnimatedListProps> = ({
  items,
  itemVariant = 'slideUp',
  staggerDelay = 0.1,
  className
}) => {
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="visible"
      variants={{
        visible: {
          transition: {
            staggerChildren: staggerDelay
          }
        }
      }}
    >
      {items.map((item, index) => (
        <AnimatedContainer
          key={index}
          variant={itemVariant}
          delay={index * staggerDelay}
        >
          {item}
        </AnimatedContainer>
      ))}
    </motion.div>
  );
};

interface AnimatedButtonProps {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'success';
  size?: 'small' | 'medium' | 'large';
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

const buttonColors = {
  primary: {
    bg: '#1976D2',
    hoverBg: '#1565C0',
    text: '#FFFFFF'
  },
  secondary: {
    bg: '#757575',
    hoverBg: '#616161',
    text: '#FFFFFF'
  },
  danger: {
    bg: '#D32F2F',
    hoverBg: '#C62828',
    text: '#FFFFFF'
  },
  success: {
    bg: '#388E3C',
    hoverBg: '#2E7D32',
    text: '#FFFFFF'
  }
};

const buttonSizes = {
  small: {
    padding: '8px 16px',
    fontSize: '14px',
    borderRadius: '6px'
  },
  medium: {
    padding: '12px 24px',
    fontSize: '16px',
    borderRadius: '8px'
  },
  large: {
    padding: '16px 32px',
    fontSize: '18px',
    borderRadius: '10px'
  }
};

export const AnimatedButton: React.FC<AnimatedButtonProps> = ({
  children,
  onClick,
  variant = 'primary',
  size = 'medium',
  disabled = false,
  className,
  style
}) => {
  const colors = buttonColors[variant];
  const sizes = buttonSizes[size];

  return (
    <motion.button
      onClick={onClick}
      disabled={disabled}
      className={className}
      style={{
        ...sizes,
        backgroundColor: colors.bg,
        color: colors.text,
        border: 'none',
        cursor: disabled ? 'not-allowed' : 'pointer',
        fontWeight: 600,
        outline: 'none',
        ...style
      }}
      whileHover={!disabled ? {
        backgroundColor: colors.hoverBg,
        scale: 1.02
      } : {}}
      whileTap={!disabled ? {
        scale: 0.98
      } : {}}
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.2 }}
    >
      {children}
    </motion.button>
  );
};

interface AnimatedSpinnerProps {
  size?: number;
  color?: string;
}

export const AnimatedSpinner: React.FC<AnimatedSpinnerProps> = ({
  size = 40,
  color = '#1976D2'
}) => {
  return (
    <motion.div
      style={{
        width: size,
        height: size,
        border: `3px solid ${color}20`,
        borderTopColor: color,
        borderRadius: '50%'
      }}
      animate={{
        rotate: 360
      }}
      transition={{
        duration: 1,
        repeat: Infinity,
        ease: 'linear'
      }}
    />
  );
};

export default AnimatedContainer;
