import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Transaction, Account, Category } from '../../types';
import { transactionService, accountService, categoryService } from '../../services/database';
import { transactionManager } from '../../services/transactionManager';

interface TransactionFormProps {
  onSuccess?: (transaction: Transaction) => void;
  onCancel?: () => void;
  initialData?: Partial<Transaction>;
}

interface FormField {
  name: string;
  label: string;
  type: 'text' | 'number' | 'select' | 'date' | 'textarea' | 'tags';
  required: boolean;
  placeholder?: string;
  options?: { value: string; label: string }[];
  validation?: {
    min?: number;
    max?: number;
    pattern?: RegExp;
    custom?: (value: any) => string | null;
  };
}

interface FormErrors {
  [key: string]: string;
}

interface FormState {
  type: 'income' | 'expense';
  amount: string;
  category: string;
  account: string;
  date: string;
  description: string;
  tags: string;
}

const formFields: FormField[] = [
  {
    name: 'type',
    label: '交易类型',
    type: 'select',
    required: true,
    options: [
      { value: 'income', label: '收入' },
      { value: 'expense', label: '支出' }
    ]
  },
  {
    name: 'amount',
    label: '金额',
    type: 'number',
    required: true,
    placeholder: '请输入金额',
    validation: {
      min: 0.01,
      custom: (value: string) => {
        const num = parseFloat(value);
        if (isNaN(num) || num <= 0) {
          return '请输入有效的金额';
        }
        return null;
      }
    }
  },
  {
    name: 'category',
    label: '分类',
    type: 'select',
    required: true,
    options: []
  },
  {
    name: 'account',
    label: '账户',
    type: 'select',
    required: true,
    options: []
  },
  {
    name: 'date',
    label: '日期',
    type: 'date',
    required: true
  },
  {
    name: 'description',
    label: '描述',
    type: 'textarea',
    required: false,
    placeholder: '可选：输入交易描述'
  },
  {
    name: 'tags',
    label: '标签',
    type: 'tags',
    required: false,
    placeholder: '用逗号分隔多个标签'
  }
];

const TransactionForm: React.FC<TransactionFormProps> = ({
  onSuccess,
  onCancel,
  initialData
}) => {
  const [formState, setFormState] = useState<FormState>({
    type: initialData?.type || 'expense',
    amount: initialData?.amount?.toString() || '',
    category: initialData?.category || '',
    account: initialData?.account || '',
    date: initialData?.date || new Date().toISOString().split('T')[0],
    description: initialData?.description || '',
    tags: initialData?.tags?.join(', ') || ''
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastSaveTimeRef = useRef<number>(0);

  useEffect(() => {
    const loadData = async () => {
      const [accountsData, categoriesData] = await Promise.all([
        accountService.getAll(),
        categoryService.getAll()
      ]);
      setAccounts(accountsData);
      setCategories(categoriesData);
      
      if (accountsData.length > 0 && !formState.account) {
        setFormState(prev => ({ ...prev, account: accountsData[0].name }));
      }
    };
    loadData();
  }, []);

  const validateField = useCallback((name: string, value: any): string | null => {
    const field = formFields.find(f => f.name === name);
    if (!field) return null;

    if (field.required && (!value || (typeof value === 'string' && value.trim() === ''))) {
      return `${field.label}不能为空`;
    }

    if (field.validation) {
      if (field.validation.min !== undefined) {
        const numValue = parseFloat(value);
        if (!isNaN(numValue) && numValue < field.validation.min) {
          return `${field.label}不能小于${field.validation.min}`;
        }
      }
      if (field.validation.max !== undefined) {
        const numValue = parseFloat(value);
        if (!isNaN(numValue) && numValue > field.validation.max) {
          return `${field.label}不能大于${field.validation.max}`;
        }
      }
      if (field.validation.custom) {
        const error = field.validation.custom(value);
        if (error) return error;
      }
    }

    return null;
  }, []);

  const validateForm = useCallback((): boolean => {
    const newErrors: FormErrors = {};
    
    for (const field of formFields) {
      const value = formState[field.name as keyof FormState];
      const error = validateField(field.name, value);
      if (error) {
        newErrors[field.name] = error;
      }
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [formState, validateField]);

  const handleFieldChange = useCallback((name: string, value: any) => {
    setFormState(prev => ({ ...prev, [name]: value }));
    
    const error = validateField(name, value);
    setErrors(prev => ({
      ...prev,
      [name]: error || ''
    }));

    if (name === 'amount' && value) {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      
      const now = Date.now();
      const timeSinceLastSave = now - lastSaveTimeRef.current;
      
      if (timeSinceLastSave > 2000) {
        debounceTimerRef.current = setTimeout(() => {
          if (validateForm()) {
            setSaveStatus('saving');
            lastSaveTimeRef.current = Date.now();
            setTimeout(() => setSaveStatus('saved'), 500);
          }
        }, 500);
      }
    }
  }, [validateField, validateForm]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    setSaveStatus('saving');

    try {
      const transactionData: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'> = {
        type: formState.type,
        amount: parseFloat(formState.amount),
        category: formState.category,
        account: formState.account,
        date: formState.date,
        description: formState.description,
        tags: formState.tags.split(',').map(t => t.trim()).filter(t => t)
      };

      if (initialData?.id) {
        const updated = await transactionService.update(initialData.id, transactionData);
        if (updated && onSuccess) {
          onSuccess(updated);
        }
      } else {
        const now = Date.now();
        const newTransaction: Transaction = {
          ...transactionData,
          id: `txn_${now}_${Math.random().toString(36).substr(2, 9)}`,
          createdAt: now,
          updatedAt: now
        };

        const result = await transactionManager.atomicTransactionWithAudit(
          [{
            type: 'add',
            storeName: 'transactions',
            value: newTransaction
          }],
          {
            action: 'create',
            entityType: 'transaction',
            entityId: newTransaction.id,
            details: `创建交易: ${transactionData.description || transactionData.category}`,
            user: 'current_user'
          }
        );

        if (result.success && onSuccess) {
          onSuccess(newTransaction);
        }
      }

      setSaveStatus('saved');
      
      setFormState({
        type: 'expense',
        amount: '',
        category: '',
        account: accounts[0]?.name || '',
        date: new Date().toISOString().split('T')[0],
        description: '',
        tags: ''
      });

    } catch (error) {
      console.error('Error saving transaction:', error);
      setSaveStatus('error');
    } finally {
      setIsSubmitting(false);
      setTimeout(() => setSaveStatus('idle'), 2000);
    }
  };

  const incomeCategories = categories.filter(c => c.type === 'income');
  const expenseCategories = categories.filter(c => c.type === 'expense');
  const currentCategories = formState.type === 'income' ? incomeCategories : expenseCategories;

  useEffect(() => {
    if (currentCategories.length > 0 && !currentCategories.find(c => c.name === formState.category)) {
      setFormState(prev => ({ ...prev, category: currentCategories[0].name }));
    }
  }, [formState.type, currentCategories]);

  const getFieldOptions = (fieldName: string) => {
    switch (fieldName) {
      case 'category':
        return currentCategories.map(c => ({ value: c.name, label: c.name }));
      case 'account':
        return accounts.map(a => ({ value: a.name, label: a.name }));
      default:
        const field = formFields.find(f => f.name === fieldName);
        return field?.options || [];
    }
  };

  const renderField = (field: FormField) => {
    const value = formState[field.name as keyof FormState];
    const error = errors[field.name];
    const options = getFieldOptions(field.name);

    const commonInputStyle: React.CSSProperties = {
      width: '100%',
      padding: '12px 16px',
      fontSize: '16px',
      border: `1px solid ${error ? '#F44336' : '#e0e0e0'}`,
      borderRadius: '8px',
      outline: 'none',
      transition: 'border-color 0.2s, box-shadow 0.2s',
      backgroundColor: 'white'
    };

    switch (field.type) {
      case 'select':
        return (
          <select
            value={value as string}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            style={commonInputStyle}
          >
            <option value="">请选择{field.label}</option>
            {options.map(opt => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        );

      case 'number':
        return (
          <input
            type="number"
            step="0.01"
            value={value as string}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            placeholder={field.placeholder}
            style={commonInputStyle}
          />
        );

      case 'date':
        return (
          <input
            type="date"
            value={value as string}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            style={commonInputStyle}
          />
        );

      case 'textarea':
        return (
          <textarea
            value={value as string}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            placeholder={field.placeholder}
            rows={3}
            style={{
              ...commonInputStyle,
              resize: 'vertical',
              minHeight: '80px'
            }}
          />
        );

      case 'tags':
        return (
          <input
            type="text"
            value={value as string}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            placeholder={field.placeholder}
            style={commonInputStyle}
          />
        );

      default:
        return (
          <input
            type="text"
            value={value as string}
            onChange={(e) => handleFieldChange(field.name, e.target.value)}
            placeholder={field.placeholder}
            style={commonInputStyle}
          />
        );
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="card"
      style={{ maxWidth: '600px', margin: '0 auto' }}
    >
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '24px'
      }}>
        <h2 style={{ margin: 0 }}>
          {initialData?.id ? '编辑交易' : '新建交易'}
        </h2>
        
        <AnimatePresence>
          {saveStatus === 'saving' && (
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{ color: '#1976D2', fontSize: '14px' }}
            >
              正在保存...
            </motion.span>
          )}
          {saveStatus === 'saved' && (
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              style={{ color: '#4CAF50', fontSize: '14px' }}
            >
              ✓ 已保存
            </motion.span>
          )}
        </AnimatePresence>
      </div>

      <form onSubmit={handleSubmit}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '16px',
          marginBottom: '24px'
        }}>
          {formFields.slice(0, 4).map(field => (
            <div key={field.name}>
              <label style={{
                display: 'block',
                marginBottom: '8px',
                fontWeight: 500,
                color: '#333'
              }}>
                {field.label}
                {field.required && <span style={{ color: '#F44336', marginLeft: '4px' }}>*</span>}
              </label>
              {renderField(field)}
              {errors[field.name] && (
                <motion.p
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  style={{
                    color: '#F44336',
                    fontSize: '12px',
                    margin: '4px 0 0 0'
                  }}
                >
                  {errors[field.name]}
                </motion.p>
              )}
            </div>
          ))}
        </div>

        <div style={{ marginBottom: '24px' }}>
          {formFields.slice(4).map(field => (
            <div key={field.name} style={{ marginBottom: '16px' }}>
              <label style={{
                display: 'block',
                marginBottom: '8px',
                fontWeight: 500,
                color: '#333'
              }}>
                {field.label}
                {field.required && <span style={{ color: '#F44336', marginLeft: '4px' }}>*</span>}
              </label>
              {renderField(field)}
              {errors[field.name] && (
                <motion.p
                  initial={{ opacity: 0, y: -5 }}
                  animate={{ opacity: 1, y: 0 }}
                  style={{
                    color: '#F44336',
                    fontSize: '12px',
                    margin: '4px 0 0 0'
                  }}
                >
                  {errors[field.name]}
                </motion.p>
              )}
            </div>
          ))}
        </div>

        <div style={{
          display: 'flex',
          gap: '12px',
          justifyContent: 'flex-end'
        }}>
          {onCancel && (
            <motion.button
              type="button"
              onClick={onCancel}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              style={{
                padding: '12px 24px',
                fontSize: '16px',
                fontWeight: 500,
                color: '#666',
                backgroundColor: '#f5f5f5',
                border: '1px solid #e0e0e0',
                borderRadius: '8px',
                cursor: 'pointer'
              }}
            >
              取消
            </motion.button>
          )}
          
          <motion.button
            type="submit"
            disabled={isSubmitting}
            whileHover={!isSubmitting ? { scale: 1.02 } : {}}
            whileTap={!isSubmitting ? { scale: 0.98 } : {}}
            style={{
              padding: '12px 32px',
              fontSize: '16px',
              fontWeight: 600,
              color: 'white',
              backgroundColor: isSubmitting ? '#90CAF9' : '#1976D2',
              border: 'none',
              borderRadius: '8px',
              cursor: isSubmitting ? 'not-allowed' : 'pointer'
            }}
          >
            {isSubmitting ? '保存中...' : (initialData?.id ? '更新' : '保存')}
          </motion.button>
        </div>
      </form>
    </motion.div>
  );
};

export default TransactionForm;
