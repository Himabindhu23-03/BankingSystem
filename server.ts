import express, { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';

interface User {
  id: number;
  email: string;
  passwordHash: string; // simulated bcrypt
  roles: string[];
}

interface Customer {
  id: number;
  customerId: string;
  userId: number;
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  address: string;
  createdAt: string;
}

interface Account {
  id: number;
  accountNumber: string;
  customerId: number;
  customerCode: string;
  customerName: string;
  accountType: 'SAVINGS' | 'CURRENT';
  balance: number;
  status: 'ACTIVE' | 'BLOCKED' | 'CLOSED';
  createdAt: string;
}

interface Transaction {
  id: number;
  transactionId: string;
  senderAccountNumber?: string;
  senderName?: string;
  receiverAccountNumber?: string;
  receiverName?: string;
  transactionType: 'DEPOSIT' | 'WITHDRAWAL' | 'TRANSFER' | 'TRANSFER_RECEIVED';
  amount: number;
  balanceAfter: number;
  description: string;
  status: 'SUCCESS' | 'FAILED' | 'PENDING';
  createdAt: string;
}

// In-Memory Database (matches MySQL schema and seed data)
const db = {
  users: [
    { id: 1, email: 'admin@smartbank.com', passwordHash: 'AdminPassword123!', roles: ['ROLE_ADMIN'] },
    { id: 2, email: 'john.doe@example.com', passwordHash: 'Password123!', roles: ['ROLE_CUSTOMER'] },
    { id: 3, email: 'sarah.jenkins@example.com', passwordHash: 'Password123!', roles: ['ROLE_CUSTOMER'] },
    { id: 4, email: 'michael.smith@example.com', passwordHash: 'Password123!', roles: ['ROLE_CUSTOMER'] },
  ] as User[],

  customers: [
    {
      id: 1,
      customerId: 'CUST-10001',
      userId: 2,
      fullName: 'John Doe',
      email: 'john.doe@example.com',
      phone: '+1 (555) 234-5678',
      dateOfBirth: '1988-05-14',
      address: '742 Evergreen Terrace, Springfield, IL',
      createdAt: '2026-01-15T09:30:00Z',
    },
    {
      id: 2,
      customerId: 'CUST-10002',
      userId: 3,
      fullName: 'Sarah Jenkins',
      email: 'sarah.jenkins@example.com',
      phone: '+1 (555) 876-5432',
      dateOfBirth: '1992-11-20',
      address: '1204 Pineview Crescent, Austin, TX',
      createdAt: '2026-02-01T14:15:00Z',
    },
    {
      id: 3,
      customerId: 'CUST-10003',
      userId: 4,
      fullName: 'Michael Smith',
      email: 'michael.smith@example.com',
      phone: '+1 (555) 432-1098',
      dateOfBirth: '1985-02-08',
      address: '458 Beacon Hill Rd, Boston, MA',
      createdAt: '2026-02-18T11:00:00Z',
    },
  ] as Customer[],

  accounts: [
    {
      id: 1,
      accountNumber: 'SB-10023451',
      customerId: 1,
      customerCode: 'CUST-10001',
      customerName: 'John Doe',
      accountType: 'SAVINGS',
      balance: 24850.0,
      status: 'ACTIVE',
      createdAt: '2026-01-15T09:35:00Z',
    },
    {
      id: 2,
      accountNumber: 'SB-10023452',
      customerId: 2,
      customerCode: 'CUST-10002',
      customerName: 'Sarah Jenkins',
      accountType: 'CURRENT',
      balance: 8420.5,
      status: 'ACTIVE',
      createdAt: '2026-02-01T14:20:00Z',
    },
    {
      id: 3,
      accountNumber: 'SB-10023453',
      customerId: 3,
      customerCode: 'CUST-10003',
      customerName: 'Michael Smith',
      accountType: 'SAVINGS',
      balance: 1200.0,
      status: 'BLOCKED',
      createdAt: '2026-02-18T11:05:00Z',
    },
  ] as Account[],

  transactions: [
    {
      id: 1,
      transactionId: 'TXN-90124810',
      senderAccountNumber: 'External Wire',
      senderName: 'Acme Corp Payroll',
      receiverAccountNumber: 'SB-10023451',
      receiverName: 'John Doe',
      transactionType: 'DEPOSIT',
      amount: 5000.0,
      balanceAfter: 24850.0,
      description: 'Payroll Direct Deposit - Acme Corp',
      status: 'SUCCESS',
      createdAt: '2026-09-20T10:15:00Z',
    },
    {
      id: 2,
      transactionId: 'TXN-90124811',
      senderAccountNumber: 'SB-10023451',
      senderName: 'John Doe',
      receiverAccountNumber: 'ATM Cash Out',
      receiverName: 'ATM Cash Withdrawal',
      transactionType: 'WITHDRAWAL',
      amount: 450.0,
      balanceAfter: 19850.0,
      description: 'ATM Cash Withdrawal - Main St Branch',
      status: 'SUCCESS',
      createdAt: '2026-09-18T16:42:00Z',
    },
    {
      id: 3,
      transactionId: 'TXN-90124812',
      senderAccountNumber: 'SB-10023451',
      senderName: 'John Doe',
      receiverAccountNumber: 'SB-10023452',
      receiverName: 'Sarah Jenkins',
      transactionType: 'TRANSFER',
      amount: 1200.0,
      balanceAfter: 20300.0,
      description: 'Rent Contribution & Utilities',
      status: 'SUCCESS',
      createdAt: '2026-09-15T12:00:00Z',
    },
    {
      id: 4,
      transactionId: 'TXN-90124813',
      senderAccountNumber: 'SB-10023451',
      senderName: 'John Doe',
      receiverAccountNumber: 'SB-10023452',
      receiverName: 'Sarah Jenkins',
      transactionType: 'TRANSFER_RECEIVED',
      amount: 1200.0,
      balanceAfter: 8420.5,
      description: 'Transfer from John Doe (Rent Contribution & Utilities)',
      status: 'SUCCESS',
      createdAt: '2026-09-15T12:00:00Z',
    },
  ] as Transaction[],
};

// Simple JWT Simulator
function generateToken(email: string, roles: string[]): string {
  const payload = {
    sub: email,
    roles,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 86400,
  };
  return 'smartbank_jwt_' + Buffer.from(JSON.stringify(payload)).toString('base64');
}

function verifyToken(authHeader?: string): { email: string; roles: string[] } | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.substring(7);
  try {
    if (token.startsWith('smartbank_jwt_')) {
      const json = Buffer.from(token.replace('smartbank_jwt_', ''), 'base64').toString('utf-8');
      const payload = JSON.parse(json);
      return { email: payload.sub, roles: payload.roles };
    }
  } catch (e) {
    return null;
  }
  return null;
}

async function startServer() {
  const app = express();
  const port = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  app.use(express.json());

  // ----------------------------------------------------
  // REST API Routes (Mirroring Java Spring Boot Backend)
  // ----------------------------------------------------

  // 1. POST /api/auth/login
  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const user = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    if (!user || user.passwordHash !== password) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const token = generateToken(user.email, user.roles);
    const customer = db.customers.find((c) => c.userId === user.id);
    const account = customer ? db.accounts.find((a) => a.customerId === customer.id) : null;

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        tokenType: 'Bearer',
        userId: user.id,
        email: user.email,
        fullName: customer ? customer.fullName : 'Administrator',
        customerId: customer?.customerId || null,
        accountNumber: account?.accountNumber || null,
        roles: user.roles,
      },
    });
  });

  // 2. POST /api/auth/register
  app.post('/api/auth/register', (req: Request, res: Response) => {
    const { fullName, email, phone, dateOfBirth, address, password, confirmPassword, accountType } = req.body;

    if (!fullName || !email || !phone || !dateOfBirth || !address || !password) {
      return res.status(400).json({ success: false, message: 'All registration fields are required' });
    }

    if (password !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'Passwords do not match' });
    }

    if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
      return res.status(409).json({ success: false, message: 'Email already registered' });
    }

    const newUserId = db.users.length + 1;
    const newCustomerId = db.customers.length + 1;
    const customerCode = `CUST-${10000 + newCustomerId}`;
    const accountNumber = `SB-100${23450 + newCustomerId}`;

    const newUser: User = {
      id: newUserId,
      email,
      passwordHash: password,
      roles: ['ROLE_CUSTOMER'],
    };
    db.users.push(newUser);

    const newCustomer: Customer = {
      id: newCustomerId,
      customerId: customerCode,
      userId: newUserId,
      fullName,
      email,
      phone,
      dateOfBirth,
      address,
      createdAt: new Date().toISOString(),
    };
    db.customers.push(newCustomer);

    const newAccount: Account = {
      id: db.accounts.length + 1,
      accountNumber,
      customerId: newCustomerId,
      customerCode,
      customerName: fullName,
      accountType: accountType === 'CURRENT' ? 'CURRENT' : 'SAVINGS',
      balance: 500.0, // Welcome deposit
      status: 'ACTIVE',
      createdAt: new Date().toISOString(),
    };
    db.accounts.push(newAccount);

    // Initial deposit transaction
    const initialTx: Transaction = {
      id: db.transactions.length + 1,
      transactionId: `TXN-${Math.floor(10000000 + Math.random() * 90000000)}`,
      senderAccountNumber: 'Bank Welcome Grant',
      senderName: 'SmartBank Onboarding',
      receiverAccountNumber: accountNumber,
      receiverName: fullName,
      transactionType: 'DEPOSIT',
      amount: 500.0,
      balanceAfter: 500.0,
      description: 'Account Opening Welcome Credit',
      status: 'SUCCESS',
      createdAt: new Date().toISOString(),
    };
    db.transactions.unshift(initialTx);

    const token = generateToken(email, ['ROLE_CUSTOMER']);

    res.status(201).json({
      success: true,
      message: 'Customer registered successfully',
      data: {
        token,
        tokenType: 'Bearer',
        userId: newUserId,
        email,
        fullName,
        customerId: customerCode,
        accountNumber,
        roles: ['ROLE_CUSTOMER'],
      },
    });
  });

  // 3. GET /api/customers/profile
  app.get('/api/customers/profile', (req: Request, res: Response) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const customer = db.customers.find((c) => c.email.toLowerCase() === auth.email.toLowerCase());
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer profile not found' });
    }

    const accounts = db.accounts.filter((a) => a.customerId === customer.id);

    res.json({
      success: true,
      data: {
        ...customer,
        accounts,
      },
    });
  });

  // 4. PUT /api/customers/profile
  app.put('/api/customers/profile', (req: Request, res: Response) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const customer = db.customers.find((c) => c.email.toLowerCase() === auth.email.toLowerCase());
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer profile not found' });
    }

    const { fullName, phone, address } = req.body;
    if (fullName) customer.fullName = fullName;
    if (phone) customer.phone = phone;
    if (address) customer.address = address;

    // Update account customer name as well
    db.accounts.forEach((a) => {
      if (a.customerId === customer.id) {
        a.customerName = customer.fullName;
      }
    });

    res.json({
      success: true,
      message: 'Profile updated successfully',
      data: customer,
    });
  });

  // 5. PUT /api/customers/change-password
  app.put('/api/customers/change-password', (req: Request, res: Response) => {
    const auth = verifyToken(req.headers.authorization);
    if (!auth) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const { currentPassword, newPassword, confirmPassword } = req.body;
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'New passwords do not match' });
    }

    const user = db.users.find((u) => u.email.toLowerCase() === auth.email.toLowerCase());
    if (!user || user.passwordHash !== currentPassword) {
      return res.status(400).json({ success: false, message: 'Current password is incorrect' });
    }

    user.passwordHash = newPassword;
    res.json({ success: true, message: 'Password changed successfully' });
  });

  // 6. GET /api/accounts/:accountNumber
  app.get('/api/accounts/:accountNumber', (req: Request, res: Response) => {
    const { accountNumber } = req.params;
    const account = db.accounts.find((a) => a.accountNumber.toUpperCase() === accountNumber.toUpperCase());
    if (!account) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }
    res.json({ success: true, data: account });
  });

  // 7. GET /api/accounts/:accountNumber/balance
  app.get('/api/accounts/:accountNumber/balance', (req: Request, res: Response) => {
    const { accountNumber } = req.params;
    const account = db.accounts.find((a) => a.accountNumber.toUpperCase() === accountNumber.toUpperCase());
    if (!account) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }
    res.json({ success: true, data: { accountNumber: account.accountNumber, balance: account.balance } });
  });

  // 8. POST /api/transactions/deposit
  app.post('/api/transactions/deposit', (req: Request, res: Response) => {
    const { accountNumber, amount, description } = req.body;
    const numericAmount = parseFloat(amount);

    if (isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Deposit amount must be greater than 0' });
    }

    const account = db.accounts.find((a) => a.accountNumber.toUpperCase() === (accountNumber || '').toUpperCase());
    if (!account) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }

    if (account.status !== 'ACTIVE') {
      return res.status(403).json({ success: false, message: `Account is ${account.status}. Deposits not permitted.` });
    }

    account.balance = Math.round((account.balance + numericAmount) * 100) / 100;

    const tx: Transaction = {
      id: db.transactions.length + 1,
      transactionId: `TXN-${Math.floor(10000000 + Math.random() * 90000000)}`,
      senderAccountNumber: 'Direct Cash / Check',
      senderName: 'Self / Deposit Desk',
      receiverAccountNumber: account.accountNumber,
      receiverName: account.customerName,
      transactionType: 'DEPOSIT',
      amount: numericAmount,
      balanceAfter: account.balance,
      description: description || 'Cash Deposit',
      status: 'SUCCESS',
      createdAt: new Date().toISOString(),
    };
    db.transactions.unshift(tx);

    res.json({
      success: true,
      message: 'Deposit successful',
      data: tx,
    });
  });

  // 9. POST /api/transactions/withdraw
  app.post('/api/transactions/withdraw', (req: Request, res: Response) => {
    const { accountNumber, amount, description } = req.body;
    const numericAmount = parseFloat(amount);

    if (isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Withdrawal amount must be greater than 0' });
    }

    const account = db.accounts.find((a) => a.accountNumber.toUpperCase() === (accountNumber || '').toUpperCase());
    if (!account) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }

    if (account.status !== 'ACTIVE') {
      return res.status(403).json({ success: false, message: `Account is ${account.status}. Withdrawals blocked.` });
    }

    if (account.balance < numericAmount) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient balance',
        availableBalance: account.balance,
      });
    }

    account.balance = Math.round((account.balance - numericAmount) * 100) / 100;

    const tx: Transaction = {
      id: db.transactions.length + 1,
      transactionId: `TXN-${Math.floor(10000000 + Math.random() * 90000000)}`,
      senderAccountNumber: account.accountNumber,
      senderName: account.customerName,
      receiverAccountNumber: 'ATM / Cash Counter',
      receiverName: 'Cash Withdrawal',
      transactionType: 'WITHDRAWAL',
      amount: numericAmount,
      balanceAfter: account.balance,
      description: description || 'Cash Withdrawal',
      status: 'SUCCESS',
      createdAt: new Date().toISOString(),
    };
    db.transactions.unshift(tx);

    res.json({
      success: true,
      message: 'Withdrawal successful',
      data: tx,
    });
  });

  // 10. POST /api/transactions/transfer (Atomic Transaction Execution)
  app.post('/api/transactions/transfer', (req: Request, res: Response) => {
    const { senderAccountNumber, receiverAccountNumber, amount, description } = req.body;
    const numericAmount = parseFloat(amount);

    if (isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Transfer amount must be greater than 0' });
    }

    if ((senderAccountNumber || '').trim().toUpperCase() === (receiverAccountNumber || '').trim().toUpperCase()) {
      return res.status(400).json({ success: false, message: 'Sender cannot transfer to same account' });
    }

    // Step 1: Validate sender
    const sender = db.accounts.find((a) => a.accountNumber.toUpperCase() === (senderAccountNumber || '').toUpperCase());
    if (!sender) {
      return res.status(404).json({ success: false, message: 'Sender account not found' });
    }
    if (sender.status !== 'ACTIVE') {
      return res.status(403).json({ success: false, message: `Sender account is ${sender.status}` });
    }

    // Step 2: Validate receiver
    const receiver = db.accounts.find((a) => a.accountNumber.toUpperCase() === (receiverAccountNumber || '').toUpperCase());
    if (!receiver) {
      return res.status(404).json({ success: false, message: 'Receiver account not found' });
    }
    if (receiver.status !== 'ACTIVE') {
      return res.status(403).json({ success: false, message: `Receiver account is ${receiver.status}` });
    }

    // Step 3: Check balance
    if (sender.balance < numericAmount) {
      return res.status(400).json({
        success: false,
        message: 'Insufficient balance',
        availableBalance: sender.balance,
      });
    }

    // Step 4 & 5: Deduct and Add (Atomic database transaction)
    const senderOrigBalance = sender.balance;
    const receiverOrigBalance = receiver.balance;

    try {
      sender.balance = Math.round((sender.balance - numericAmount) * 100) / 100;
      receiver.balance = Math.round((receiver.balance + numericAmount) * 100) / 100;

      const transferTxId = `TXN-${Math.floor(10000000 + Math.random() * 90000000)}`;

      // Step 6: Create transaction records
      const senderTx: Transaction = {
        id: db.transactions.length + 1,
        transactionId: transferTxId,
        senderAccountNumber: sender.accountNumber,
        senderName: sender.customerName,
        receiverAccountNumber: receiver.accountNumber,
        receiverName: receiver.customerName,
        transactionType: 'TRANSFER',
        amount: numericAmount,
        balanceAfter: sender.balance,
        description: description || `Transfer to ${receiver.accountNumber}`,
        status: 'SUCCESS',
        createdAt: new Date().toISOString(),
      };

      const receiverTx: Transaction = {
        id: db.transactions.length + 2,
        transactionId: `TXN-${Math.floor(10000000 + Math.random() * 90000000)}`,
        senderAccountNumber: sender.accountNumber,
        senderName: sender.customerName,
        receiverAccountNumber: receiver.accountNumber,
        receiverName: receiver.customerName,
        transactionType: 'TRANSFER_RECEIVED',
        amount: numericAmount,
        balanceAfter: receiver.balance,
        description: `Transfer from ${sender.accountNumber}${description ? ` - ${description}` : ''}`,
        status: 'SUCCESS',
        createdAt: new Date().toISOString(),
      };

      db.transactions.unshift(senderTx);
      db.transactions.unshift(receiverTx);

      // Step 7: Return commit confirmation
      res.json({
        success: true,
        message: 'Transfer successful',
        data: senderTx,
      });
    } catch (err: any) {
      // Rollback on any failure
      sender.balance = senderOrigBalance;
      receiver.balance = receiverOrigBalance;
      res.status(500).json({ success: false, message: 'Transfer failed. Transaction rolled back.' });
    }
  });

  // 11. GET /api/transactions (Filtered by account and parameters)
  app.get('/api/transactions', (req: Request, res: Response) => {
    const { accountNumber, type, search, sort = 'desc' } = req.query as Record<string, string>;

    let list = db.transactions;

    if (accountNumber) {
      const acc = accountNumber.toUpperCase();
      list = list.filter((t) => t.senderAccountNumber?.toUpperCase() === acc || t.receiverAccountNumber?.toUpperCase() === acc);
    }

    if (type && type !== 'ALL') {
      list = list.filter((t) => t.transactionType === type);
    }

    if (search) {
      const q = search.toLowerCase();
      list = list.filter(
        (t) =>
          t.transactionId.toLowerCase().includes(q) ||
          t.description?.toLowerCase().includes(q) ||
          t.senderAccountNumber?.toLowerCase().includes(q) ||
          t.receiverAccountNumber?.toLowerCase().includes(q)
      );
    }

    list = [...list].sort((a, b) => {
      const dateA = new Date(a.createdAt).getTime();
      const dateB = new Date(b.createdAt).getTime();
      return sort === 'asc' ? dateA - dateB : dateB - dateA;
    });

    res.json({
      success: true,
      data: {
        content: list,
        totalElements: list.length,
        totalPages: 1,
      },
    });
  });

  // 12. GET /api/transactions/recent
  app.get('/api/transactions/recent', (req: Request, res: Response) => {
    const { accountNumber, limit = '5' } = req.query as Record<string, string>;
    const take = parseInt(limit, 10);
    const acc = (accountNumber || '').toUpperCase();

    const list = db.transactions
      .filter((t) => !acc || t.senderAccountNumber?.toUpperCase() === acc || t.receiverAccountNumber?.toUpperCase() === acc)
      .slice(0, take);

    res.json({ success: true, data: list });
  });

  // 13. GET /api/transactions/summary
  app.get('/api/transactions/summary', (req: Request, res: Response) => {
    const { accountNumber } = req.query as Record<string, string>;
    const acc = (accountNumber || '').toUpperCase();

    let totalDeposits = 0;
    let totalWithdrawals = 0;

    db.transactions.forEach((t) => {
      if (t.status === 'SUCCESS') {
        if (t.receiverAccountNumber?.toUpperCase() === acc && (t.transactionType === 'DEPOSIT' || t.transactionType === 'TRANSFER_RECEIVED')) {
          totalDeposits += t.amount;
        }
        if (t.senderAccountNumber?.toUpperCase() === acc && (t.transactionType === 'WITHDRAWAL' || t.transactionType === 'TRANSFER')) {
          totalWithdrawals += t.amount;
        }
      }
    });

    res.json({
      success: true,
      data: {
        totalDeposits: Math.round(totalDeposits * 100) / 100,
        totalWithdrawals: Math.round(totalWithdrawals * 100) / 100,
      },
    });
  });

  // 14. GET /api/transactions/:transactionId
  app.get('/api/transactions/:transactionId', (req: Request, res: Response) => {
    const { transactionId } = req.params;
    const tx = db.transactions.find((t) => t.transactionId.toUpperCase() === transactionId.toUpperCase());
    if (!tx) {
      return res.status(404).json({ success: false, message: 'Transaction not found' });
    }
    res.json({ success: true, data: tx });
  });

  // ----------------------------------------------------
  // Admin Endpoints
  // ----------------------------------------------------

  // 15. GET /api/admin/dashboard
  app.get('/api/admin/dashboard', (req: Request, res: Response) => {
    const totalCustomers = db.customers.length;
    const totalAccounts = db.accounts.length;
    const activeAccounts = db.accounts.filter((a) => a.status === 'ACTIVE').length;
    const blockedAccounts = db.accounts.filter((a) => a.status === 'BLOCKED').length;

    let totalBankBalance = 0;
    db.accounts.forEach((a) => (totalBankBalance += a.balance));

    let totalDeposits = 0;
    let totalWithdrawals = 0;
    let totalTransfers = 0;

    db.transactions.forEach((t) => {
      if (t.transactionType === 'DEPOSIT') totalDeposits += t.amount;
      if (t.transactionType === 'WITHDRAWAL') totalWithdrawals += t.amount;
      if (t.transactionType === 'TRANSFER') totalTransfers += t.amount;
    });

    const monthlyVolume = [
      { month: 'Apr', deposits: 42000, withdrawals: 24000, transfers: 18000 },
      { month: 'May', deposits: 51000, withdrawals: 29000, transfers: 22000 },
      { month: 'Jun', deposits: 63000, withdrawals: 34000, transfers: 27500 },
      { month: 'Jul', deposits: 74000, withdrawals: 38000, transfers: 31000 },
      { month: 'Aug', deposits: 89000, withdrawals: 43000, transfers: 36000 },
      { month: 'Sep', deposits: 98500, withdrawals: 47500, transfers: 41200 },
    ];

    const accountTypeDistribution = [
      { name: 'Savings Accounts', value: db.accounts.filter((a) => a.accountType === 'SAVINGS').length },
      { name: 'Current Accounts', value: db.accounts.filter((a) => a.accountType === 'CURRENT').length },
    ];

    const customerGrowthMonthly = [
      { month: 'Apr', count: 180 },
      { month: 'May', count: 240 },
      { month: 'Jun', count: 310 },
      { month: 'Jul', count: 390 },
      { month: 'Aug', count: 480 },
      { month: 'Sep', count: 560 },
    ];

    res.json({
      success: true,
      data: {
        totalCustomers,
        totalAccounts,
        activeAccounts,
        blockedAccounts,
        totalBankBalance: Math.round(totalBankBalance * 100) / 100,
        totalDeposits: Math.round(totalDeposits * 100) / 100,
        totalWithdrawals: Math.round(totalWithdrawals * 100) / 100,
        totalTransfers: Math.round(totalTransfers * 100) / 100,
        monthlyTransactionVolume: monthlyVolume,
        accountTypeDistribution,
        customerGrowthMonthly,
      },
    });
  });

  // 16. GET /api/admin/customers
  app.get('/api/admin/customers', (req: Request, res: Response) => {
    const { search } = req.query as Record<string, string>;
    let list = db.customers.map((c) => {
      const acc = db.accounts.find((a) => a.customerId === c.id);
      return {
        ...c,
        accountNumber: acc?.accountNumber || 'N/A',
        accountType: acc?.accountType || 'SAVINGS',
        balance: acc?.balance || 0,
        status: acc?.status || 'ACTIVE',
        accountId: acc?.id,
      };
    });

    if (search) {
      const s = search.toLowerCase();
      list = list.filter(
        (c) =>
          c.fullName.toLowerCase().includes(s) ||
          c.email.toLowerCase().includes(s) ||
          c.customerId.toLowerCase().includes(s) ||
          c.phone.includes(s) ||
          c.accountNumber.toLowerCase().includes(s)
      );
    }

    res.json({ success: true, data: list });
  });

  // 17. GET /api/admin/accounts
  app.get('/api/admin/accounts', (req: Request, res: Response) => {
    const { search } = req.query as Record<string, string>;
    let list = db.accounts;

    if (search) {
      const s = search.toLowerCase();
      list = list.filter(
        (a) =>
          a.accountNumber.toLowerCase().includes(s) ||
          a.customerName.toLowerCase().includes(s) ||
          a.customerCode.toLowerCase().includes(s)
      );
    }

    res.json({ success: true, data: list });
  });

  // 18. PUT /api/admin/accounts/:id/block
  app.put('/api/admin/accounts/:id/block', (req: Request, res: Response) => {
    const id = parseInt(req.params.id, 10);
    const account = db.accounts.find((a) => a.id === id);
    if (!account) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }
    account.status = 'BLOCKED';
    res.json({ success: true, message: 'Account blocked successfully', data: account });
  });

  // 19. PUT /api/admin/accounts/:id/activate
  app.put('/api/admin/accounts/:id/activate', (req: Request, res: Response) => {
    const id = parseInt(req.params.id, 10);
    const account = db.accounts.find((a) => a.id === id);
    if (!account) {
      return res.status(404).json({ success: false, message: 'Account not found' });
    }
    account.status = 'ACTIVE';
    res.json({ success: true, message: 'Account activated successfully', data: account });
  });

  // 20. GET /api/admin/transactions
  app.get('/api/admin/transactions', (req: Request, res: Response) => {
    const { search, type } = req.query as Record<string, string>;
    let list = db.transactions;

    if (type && type !== 'ALL') {
      list = list.filter((t) => t.transactionType === type);
    }

    if (search) {
      const s = search.toLowerCase();
      list = list.filter(
        (t) =>
          t.transactionId.toLowerCase().includes(s) ||
          t.senderAccountNumber?.toLowerCase().includes(s) ||
          t.receiverAccountNumber?.toLowerCase().includes(s) ||
          t.description?.toLowerCase().includes(s)
      );
    }

    res.json({
      success: true,
      data: {
        content: list,
        totalElements: list.length,
      },
    });
  });

  // 21. GET /api/admin/reports
  app.get('/api/admin/reports', (req: Request, res: Response) => {
    const totalTransactions = db.transactions.length;
    let totalDeposits = 0;
    let totalWithdrawals = 0;
    let totalTransfers = 0;

    db.transactions.forEach((t) => {
      if (t.transactionType === 'DEPOSIT') totalDeposits += t.amount;
      if (t.transactionType === 'WITHDRAWAL') totalWithdrawals += t.amount;
      if (t.transactionType === 'TRANSFER') totalTransfers += t.amount;
    });

    const netFlow = totalDeposits - totalWithdrawals;

    const dailyTransactions = [
      { date: '2026-09-17', txCount: 45, volume: 28400.0 },
      { date: '2026-09-18', txCount: 52, volume: 34100.5 },
      { date: '2026-09-19', txCount: 38, volume: 19850.0 },
      { date: '2026-09-20', txCount: 24, volume: 14300.0 },
      { date: '2026-09-21', txCount: 64, volume: 48200.75 },
      { date: '2026-09-22', txCount: 71, volume: 53900.0 },
    ];

    const monthlySummary = [
      { month: 'Apr', totalDeposits: 125000, totalWithdrawals: 82000, net: 43000 },
      { month: 'May', totalDeposits: 148000, totalWithdrawals: 91000, net: 57000 },
      { month: 'Jun', totalDeposits: 172000, totalWithdrawals: 104000, net: 68000 },
      { month: 'Jul', totalDeposits: 189000, totalWithdrawals: 112000, net: 77000 },
      { month: 'Aug', totalDeposits: 210000, totalWithdrawals: 124000, net: 86000 },
      { month: 'Sep', totalDeposits: 235000, totalWithdrawals: 131000, net: 104000 },
    ];

    const accountStatusBreakdown = [
      { status: 'ACTIVE', count: db.accounts.filter((a) => a.status === 'ACTIVE').length },
      { status: 'BLOCKED', count: db.accounts.filter((a) => a.status === 'BLOCKED').length },
      { status: 'CLOSED', count: db.accounts.filter((a) => a.status === 'CLOSED').length },
    ];

    res.json({
      success: true,
      data: {
        generatedDate: new Date().toISOString().replace('T', ' ').substring(0, 19),
        totalTransactionsCount: totalTransactions,
        totalDepositAmount: Math.round(totalDeposits * 100) / 100,
        totalWithdrawalAmount: Math.round(totalWithdrawals * 100) / 100,
        totalTransferAmount: Math.round(totalTransfers * 100) / 100,
        netBankFlow: Math.round(netFlow * 100) / 100,
        dailyTransactions,
        monthlySummary,
        accountStatusBreakdown,
      },
    });
  });

  // ----------------------------------------------------
  // Vite Integration (SPA Serving)
  // ----------------------------------------------------
  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.resolve('dist')));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.resolve('dist/index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`SmartBank Server running at http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
});
