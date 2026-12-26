/**
 * COMPREHENSIVE BUG TEST SUITE — Budget Coach
 * Tests: NLP Parser, Amount Extraction, Bank SMS, Rule Engine, Agent Flow, Edge Cases
 */
import { parseFinancialInput, extractAmount, parseBankSms, resolveCategory } from '../nlp';
import { processRuleBasedAI, AIResponse } from '../ruleEngine';
import { executeTool } from '../agent';
import * as fin from '../finance';
import { getStore, getProfile, initStore } from '../store';

let passed = 0;
let failed = 0;
const failures: string[] = [];

function assert(testName: string, condition: boolean, details?: string) {
  if (condition) {
    passed++;
    console.log(`  ✅ ${testName}`);
  } else {
    failed++;
    const msg = `  ❌ ${testName}${details ? ' — ' + details : ''}`;
    console.log(msg);
    failures.push(msg);
  }
}

function resetStore() {
  (global as any).__BUDGET_STORE__ = undefined;
  getStore(); // reinitializes
}

// ═══════════════════════════════════════════════════════════════════════════════
console.log('\n╔═══════════════════════════════════════════════════════╗');
console.log('║   BUDGET COACH — COMPREHENSIVE BUG TEST SUITE        ║');
console.log('╚═══════════════════════════════════════════════════════╝\n');

// ─── SECTION 1: Amount Extraction ─────────────────────────────────────────────
console.log('═══ 1. AMOUNT EXTRACTION ═══');

assert('50k → 50000', extractAmount('50k') === 50000);
assert('1.5k → 1500', extractAmount('1.5k') === 1500);
assert('2.5L → 250000', extractAmount('2.5 lac') === 250000);
assert('2.5 lakh → 250000', extractAmount('2.5 lakh') === 250000);
assert('₹500 → 500', extractAmount('₹500') === 500);
assert('Rs.450.00 → 450', extractAmount('Rs.450.00') === 450);
assert('rs 120 → 120', extractAmount('rs 120') === 120);
assert('INR 4000 → 4000', extractAmount('INR 4000') === 4000);
assert('4000 rs → 4000', extractAmount('4000 rs') === 4000);
assert('10,000 → 10000', extractAmount('10,000') === 10000);
assert('1,50,000 → 150000', extractAmount('1,50,000') === 150000);
assert('plain number 450 → 450', extractAmount('I spent 450 on food') === 450);
assert('no amount → 0', extractAmount('hello world') === 0);
assert('3.5k thousand → 3500', extractAmount('3.5k') === 3500);
assert('500 bucks → 500', extractAmount('500 bucks') === 500);

// ─── SECTION 2: Category Resolution ──────────────────────────────────────────
console.log('\n═══ 2. CATEGORY RESOLUTION ═══');

assert('biryani → Food', resolveCategory('biryani') === 'Food');
assert('swiggy → Food', resolveCategory('swiggy order') === 'Food');
assert('zomato → Food', resolveCategory('zomato delivery') === 'Food');
assert('chai → Food', resolveCategory('chai and snack') === 'Food');
assert('uber → Transport', resolveCategory('uber cab') === 'Transport');
assert('ola → Transport', resolveCategory('ola ride') === 'Transport');
assert('metro → Transport', resolveCategory('metro pass') === 'Transport');
assert('petrol → Transport', resolveCategory('petrol fill') === 'Transport');
assert('netflix → Fun', resolveCategory('netflix subscription') === 'Fun');
assert('amazon → Fun', resolveCategory('amazon shopping') === 'Fun');
assert('rent → Housing', resolveCategory('monthly rent') === 'Housing');
assert('electricity → Housing', resolveCategory('electricity bill') === 'Housing');
assert('tuition → Education', resolveCategory('tuition fee') === 'Education');
assert('doctor → Healthcare', resolveCategory('doctor visit') === 'Healthcare');
assert('sip → Savings', resolveCategory('monthly sip') === 'Savings');
assert('random → Other', resolveCategory('something random xyz') === 'Other');

// ─── SECTION 3: Bank SMS Parsing ─────────────────────────────────────────────
console.log('\n═══ 3. BANK SMS PARSING ═══');

const sms1 = parseBankSms('Sent Rs.450.00 from HDFC Bank A/c 1234 to ZOMATO on 16-10-26 UPI:42901');
assert('HDFC debit SMS detected', sms1.isSms === true);
assert('HDFC debit amount 450', sms1.amount === 450);
assert('HDFC debit type expense', sms1.type === 'expense');
assert('HDFC bank detected', sms1.bank === 'HDFC Bank');

const sms2 = parseBankSms('Dear SBI User, your A/c has been debited by Rs 120.00 on 16Oct26 by transfer to AUTO');
assert('SBI debit SMS detected', sms2.isSms === true);
assert('SBI debit amount 120', sms2.amount === 120);
assert('SBI bank detected', sms2.bank === 'SBI');

const sms3 = parseBankSms('Rs.5000.00 credited to your ICICI Bank A/c from SALARY on 01-11-26');
assert('ICICI credit SMS detected', sms3.isSms === true);
assert('ICICI credit type income', sms3.type === 'income');
assert('ICICI credit amount 5000', sms3.amount === 5000);

const sms4 = parseBankSms('hello how are you');
assert('Non-SMS message not parsed', sms4.isSms === false);

const sms5 = parseBankSms('Your Paytm Bank wallet has been debited by Rs.99.00 for UPI payment to SPOTIFY');
assert('Paytm debit SMS detected', sms5.isSms === true);
assert('Paytm amount 99', sms5.amount === 99);

// ─── SECTION 4: NLP Intent — LOG_EXPENSE (should match) ──────────────────────
console.log('\n═══ 4. NLP — LOG_EXPENSE (SHOULD MATCH) ═══');

const expenseTests = [
  { input: 'spent 200 on chai', desc: 'spent verb' },
  { input: 'I spent ₹500 on petrol', desc: 'currency + spend' },
  { input: 'biryani 150', desc: 'short: item + amount' },
  { input: 'chai 30', desc: 'short: chai 30' },
  { input: 'paid 1200 for books', desc: 'paid verb' },
  { input: 'bought groceries for 800 rs', desc: 'bought + rs suffix' },
  { input: '₹500 petrol', desc: 'currency prefix only' },
  { input: 'ordered food 350', desc: 'ordered verb' },
  { input: 'recharge 199', desc: 'recharge short' },
];

for (const t of expenseTests) {
  const r = parseFinancialInput(t.input);
  assert(`"${t.input}" → LOG_EXPENSE (${t.desc})`, r.intent === 'LOG_EXPENSE',
    `got ${r.intent}, amount=${r.amount}`);
}

// ─── SECTION 5: NLP — Should NOT be LOG_EXPENSE (critical bug tests) ─────────
console.log('\n═══ 5. NLP — MUST NOT BE LOG_EXPENSE (BUG TESTS) ═══');

const notExpenseTests = [
  { input: 'current balance is 50k', desc: 'balance statement' },
  { input: 'my balance is 30000', desc: 'balance declaration' },
  { input: 'i have 50000', desc: 'have statement' },
  { input: 'i have saved 10k', desc: 'savings statement' },
  { input: 'balance left is 20000', desc: 'balance left' },
  { input: 'my current account has 1 lakh', desc: 'account balance' },
  { input: 'i want to buy a bike of worth 2.5 lac in upcoming 6 months, how can i afford it?', desc: 'advisory question' },
  { input: 'how can i save 5000 per month?', desc: 'savings question' },
  { input: 'can I afford 15000 headphones?', desc: 'affordability check' },
  { input: 'what if I save 1000 more?', desc: 'what-if' },
  { input: 'plan a budget for me', desc: 'planning request' },
  { input: 'how much can I spend today?', desc: 'daily limit query' },
  { input: 'what is my weekend budget?', desc: 'weekend budget query' },
  { input: 'tell me my goals', desc: 'goals query (verb)' },
  { input: 'analyze my budget health', desc: 'audit request' },
  { input: 'how to save money on food', desc: 'savings tips' },
  { input: 'suggest ways to reduce expenses', desc: 'general advice' },
  { input: 'i want to save for a car worth 8 lakh', desc: 'saving goal long-term' },
  { input: 'emergency, I have no money left', desc: 'financial emergency' },
];

for (const t of notExpenseTests) {
  const r = parseFinancialInput(t.input);
  assert(`"${t.input}" ≠ LOG_EXPENSE (${t.desc})`, r.intent !== 'LOG_EXPENSE',
    `got ${r.intent}, amount=${r.amount}, desc="${r.description}"`);
}

// ─── SECTION 6: NLP — Income Detection ───────────────────────────────────────
console.log('\n═══ 6. NLP — LOG_INCOME ═══');

const incomeTests = [
  { input: 'received 5000 salary', desc: 'received salary' },
  { input: 'got paid 15000', desc: 'got paid' },
  { input: 'cashback of 200', desc: 'cashback' },
  { input: 'refund 450', desc: 'refund' },
  { input: 'stipend 3000', desc: 'stipend' },
  { input: 'bonus 5000', desc: 'bonus' },
  { input: 'freelance 8000', desc: 'freelance' },
  { input: 'current balance is 50k', desc: 'balance = income logging' },
  { input: 'my balance is 30000', desc: 'balance decl = income' },
];

for (const t of incomeTests) {
  const r = parseFinancialInput(t.input);
  assert(`"${t.input}" → LOG_INCOME (${t.desc})`, r.intent === 'LOG_INCOME',
    `got ${r.intent}, amount=${r.amount}`);
}

// ─── SECTION 7: NLP — Specific Intents ───────────────────────────────────────
console.log('\n═══ 7. NLP — SPECIFIC INTENTS ═══');

assert('"yes" → CONFIRM', parseFinancialInput('yes').intent === 'CONFIRM');
assert('"ok" → CONFIRM', parseFinancialInput('ok').intent === 'CONFIRM');
assert('"confirm" → CONFIRM', parseFinancialInput('confirm').intent === 'CONFIRM');
assert('"no" → CANCEL', parseFinancialInput('no').intent === 'CANCEL');
assert('"cancel" → CANCEL', parseFinancialInput('cancel').intent === 'CANCEL');

assert('"how much can i spend today" → DAILY_SAFE_LIMIT',
  parseFinancialInput('how much can i spend today').intent === 'DAILY_SAFE_LIMIT');
assert('"daily safe limit" → DAILY_SAFE_LIMIT',
  parseFinancialInput('daily safe limit').intent === 'DAILY_SAFE_LIMIT');

assert('"what is my weekend budget" → WEEKEND_BUDGET',
  parseFinancialInput('what is my weekend budget').intent === 'WEEKEND_BUDGET');
assert('"party budget saturday" → WEEKEND_BUDGET',
  parseFinancialInput('party budget saturday').intent === 'WEEKEND_BUDGET');

assert('"analyze my budget health" → FINANCIAL_AUDIT',
  parseFinancialInput('analyze my budget health').intent === 'FINANCIAL_AUDIT_50_30_20');
assert('"50/30/20 breakdown" → FINANCIAL_AUDIT',
  parseFinancialInput('50/30/20 breakdown').intent === 'FINANCIAL_AUDIT_50_30_20');

assert('"emergency no money left" → FINANCIAL_EMERGENCY',
  parseFinancialInput('emergency no money left').intent === 'FINANCIAL_EMERGENCY');

assert('"what if I save 2000 more" → WHAT_IF',
  parseFinancialInput('what if I save 2000 more').intent === 'WHAT_IF');

assert('"can I afford 1500 headphones" → CHECK_AFFORDABILITY',
  parseFinancialInput('can I afford 1500 headphones').intent === 'CHECK_AFFORDABILITY');

assert('"how to save money" → SAVINGS_TIPS',
  parseFinancialInput('how to save money').intent === 'SAVINGS_TIPS');

// Goals query
assert('"show my goals" → GOALS_QUERY',
  parseFinancialInput('show my goals').intent === 'GOALS_QUERY');

// Budget status
assert('"budget" → BUDGET_HEALTH',
  parseFinancialInput('budget').intent === 'BUDGET_HEALTH');

// Unknown / passthrough to LLM
assert('"hello how are you" → UNKNOWN',
  parseFinancialInput('hello how are you').intent === 'UNKNOWN');
assert('"explain compound interest" → UNKNOWN',
  parseFinancialInput('explain compound interest').intent === 'UNKNOWN');

// ─── SECTION 8: Future Planning NOT triggering affordability ──────────────────
console.log('\n═══ 8. FUTURE PLANNING vs AFFORDABILITY ═══');

const futureTests = [
  'i want to buy a bike of worth 2.5 lac in upcoming 6 months, how can i afford it?',
  'how to afford a laptop in 3 months?',
  'plan to save for iPhone next year',
  'can i buy a car in 2 years?',
];

for (const t of futureTests) {
  const r = parseFinancialInput(t);
  assert(`"${t.slice(0, 50)}..." ≠ CHECK_AFFORDABILITY`, r.intent !== 'CHECK_AFFORDABILITY',
    `got ${r.intent}`);
}

// Immediate affordability SHOULD trigger
const immediateTests = [
  'can I afford 1500 headphones?',
  'should I buy 2000 shoes?',
  'can I spend 500 on lunch?',
];

for (const t of immediateTests) {
  const r = parseFinancialInput(t);
  assert(`"${t}" → CHECK_AFFORDABILITY`, r.intent === 'CHECK_AFFORDABILITY',
    `got ${r.intent}`);
}

// ─── SECTION 9: Finance Module ───────────────────────────────────────────────
console.log('\n═══ 9. FINANCE MODULE ═══');
resetStore();

const bal = fin.getBalance('default');
assert('Balance is a number', typeof bal.balance === 'number');
assert('Balance = income - expenses', bal.balance === 25000 - (150 + 80 + 299 + 500 + 120 + 400 + 200 + 60),
  `got ${bal.balance}, expected ${25000 - (150 + 80 + 299 + 500 + 120 + 400 + 200 + 60)}`);
assert('Total income = 25000', bal.total_income === 25000);
assert('Total expense calculated', bal.total_expense === 1809, `got ${bal.total_expense}`);
assert('Safe to spend >= 0', bal.safe_to_spend >= 0);
assert('Days remaining >= 0', bal.days_remaining >= 0);

const budgetStatus = fin.getBudgetStatus('default');
assert('Food budget exists', budgetStatus['Food'] !== undefined);
assert('Food spent calculated', budgetStatus['Food'].spent > 0);
assert('Budget pct is number', typeof budgetStatus['Food'].pct === 'number');

const afford = fin.checkAffordability('default', 500);
assert('Affordability returns verdict', ['Safe', 'Risky', 'Wait'].includes(afford.verdict));
assert('Affordability has tip', typeof afford.tip === 'string' && afford.tip.length > 0);

const insights = fin.getSpendingInsights('default');
assert('Spending insights has daily_avg', typeof insights.daily_avg === 'number');
assert('Spending insights has forecast', typeof insights.forecast_month_end === 'number');

const goalsProgress = fin.getGoalsProgress('default');
assert('Goals progress has items', goalsProgress.length > 0);
assert('Laptop goal exists', goalsProgress[0].name === 'Laptop');
assert('Laptop goal pct calculated', goalsProgress[0].pct === 20, `got ${goalsProgress[0].pct}`);

const whatif = fin.runWhatIf('default', 'save more', 3000);
assert('What-if returns results', whatif.results.length > 0);

// ─── SECTION 10: Tool Execution ──────────────────────────────────────────────
console.log('\n═══ 10. TOOL EXECUTION ═══');
resetStore();

const balResult = executeTool('get_balance', {}, 'default');
assert('get_balance works', balResult.balance !== undefined);

const affordResult = executeTool('check_affordability', { amount: 1000 }, 'default');
assert('check_affordability works', affordResult.verdict !== undefined);

const budgetResult = executeTool('get_budget_status', {}, 'default');
assert('get_budget_status works', budgetResult['Food'] !== undefined);

const insightsResult = executeTool('get_spending_insights', {}, 'default');
assert('get_spending_insights works', insightsResult.daily_avg !== undefined);

const whatifResult = executeTool('run_whatif', { scenario: 'test', amount: 1000 }, 'default');
assert('run_whatif works', whatifResult.results !== undefined);

const goalsResult = executeTool('get_goals', {}, 'default');
assert('get_goals works', Array.isArray(goalsResult));

const expenseResult = executeTool('log_expense', { amount: 100, description: 'test', category: 'Food' }, 'default');
assert('log_expense returns pending', expenseResult.status === 'pending_confirmation');
assert('log_expense amount correct', expenseResult.amount === 100);

const incomeResult = executeTool('log_income', { amount: 5000, description: 'Freelance' }, 'default');
assert('log_income returns saved', incomeResult.status === 'saved');
assert('log_income updates balance', incomeResult.balance !== undefined);

const unknownResult = executeTool('unknown_tool', {}, 'default');
assert('Unknown tool returns error', unknownResult.error !== undefined);

// ─── SECTION 11: Rule Engine ─────────────────────────────────────────────────
console.log('\n═══ 11. RULE ENGINE ═══');
resetStore();

const ruleExpense = processRuleBasedAI(
  { intent: 'LOG_EXPENSE', amount: 250, description: 'biryani', category: 'Food', isBankSms: false },
  'default', 'biryani 250'
);
assert('Rule engine LOG_EXPENSE has pending', ruleExpense.pending !== null);
assert('Rule engine LOG_EXPENSE pending amount', ruleExpense.pending?.amount === 250);
assert('Rule engine LOG_EXPENSE reply has confirm text', ruleExpense.reply.includes('Confirm'));
assert('Rule engine LOG_EXPENSE grants XP', ruleExpense.xp_gained === 10);

resetStore();
const ruleIncome = processRuleBasedAI(
  { intent: 'LOG_INCOME', amount: 5000, description: 'salary', category: 'Income', isBankSms: false },
  'default', 'received 5000 salary'
);
assert('Rule engine LOG_INCOME reply exists', ruleIncome.reply.length > 0);
assert('Rule engine LOG_INCOME has Income credited', ruleIncome.reply.includes('Income credited'));

resetStore();
const ruleAfford = processRuleBasedAI(
  { intent: 'CHECK_AFFORDABILITY', amount: 1500, description: 'headphones', category: 'Fun', isBankSms: false },
  'default', 'can i afford 1500 headphones'
);
assert('Rule engine AFFORDABILITY has verdict', ruleAfford.reply.includes('verdict'));

resetStore();
const ruleDaily = processRuleBasedAI(
  { intent: 'DAILY_SAFE_LIMIT', amount: 0, description: '', category: '', isBankSms: false },
  'default', 'how much can i spend today'
);
assert('Rule engine DAILY_SAFE has daily limit', ruleDaily.reply.includes('Daily Safe'));

resetStore();
const ruleWeekend = processRuleBasedAI(
  { intent: 'WEEKEND_BUDGET', amount: 0, description: '', category: '', isBankSms: false },
  'default', 'weekend budget'
);
assert('Rule engine WEEKEND has cap', ruleWeekend.reply.includes('Weekend'));

resetStore();
const ruleAudit = processRuleBasedAI(
  { intent: 'FINANCIAL_AUDIT_50_30_20', amount: 0, description: '', category: '', isBankSms: false },
  'default', 'budget audit'
);
assert('Rule engine AUDIT has 50/30/20', ruleAudit.reply.includes('50'));

resetStore();
const ruleEmergency = processRuleBasedAI(
  { intent: 'FINANCIAL_EMERGENCY', amount: 0, description: 'Emergency triage', category: 'Other', isBankSms: false },
  'default', 'emergency i have no money'
);
assert('Rule engine EMERGENCY has survival', ruleEmergency.reply.includes('Emergency'));

resetStore();
const ruleWhatIf = processRuleBasedAI(
  { intent: 'WHAT_IF', amount: 1000, description: '', category: '', scenario: 'what if i save 1000 more', isBankSms: false },
  'default', 'what if i save 1000 more'
);
assert('Rule engine WHAT_IF has simulation', ruleWhatIf.reply.includes('Simulation'));

resetStore();
const ruleGoals = processRuleBasedAI(
  { intent: 'GOALS_QUERY', amount: 0, description: '', category: '', isBankSms: false },
  'default', 'my goals'
);
assert('Rule engine GOALS has goal data', ruleGoals.reply.includes('Laptop') || ruleGoals.reply.includes('goal'));

resetStore();
const ruleSavings = processRuleBasedAI(
  { intent: 'SAVINGS_TIPS', amount: 0, description: '', category: 'Food', isBankSms: false },
  'default', 'how to save money on food'
);
assert('Rule engine SAVINGS_TIPS has tips', ruleSavings.reply.includes('Tips') || ruleSavings.reply.includes('tips'));

const ruleConfirm = processRuleBasedAI(
  { intent: 'CONFIRM', amount: 0, description: '', category: '', isBankSms: false },
  'default', 'yes'
);
assert('Rule engine CONFIRM reply', ruleConfirm.reply.includes('confirm') || ruleConfirm.reply.includes('Confirm'));

const ruleCancel = processRuleBasedAI(
  { intent: 'CANCEL', amount: 0, description: '', category: '', isBankSms: false },
  'default', 'no'
);
assert('Rule engine CANCEL reply', ruleCancel.reply.includes('dismissed'));

const ruleUnknown = processRuleBasedAI(
  { intent: 'UNKNOWN', amount: 0, description: '', category: '', isBankSms: false },
  'default', 'random gibberish'
);
assert('Rule engine UNKNOWN has help text', ruleUnknown.reply.includes('Budget Coach'));

// ─── SECTION 12: Edge Cases & Regression Tests ───────────────────────────────
console.log('\n═══ 12. EDGE CASES & REGRESSION TESTS ═══');

// Empty input
const emptyResult = parseFinancialInput('');
assert('Empty input → UNKNOWN', emptyResult.intent === 'UNKNOWN');

// Just a number
const justNum = parseFinancialInput('500');
assert('"500" alone → LOG_EXPENSE (short input)', justNum.intent === 'LOG_EXPENSE',
  `got ${justNum.intent}`);

// Very long gibberish with a number
const longGibberish = parseFinancialInput('this is a very long message about nothing in particular just testing 500 to see what happens');
assert('Long gibberish with 500 → NOT LOG_EXPENSE', longGibberish.intent !== 'LOG_EXPENSE',
  `got ${longGibberish.intent}`);

// Multiple amounts in one message
const multiAmt = parseFinancialInput('spent 200 on chai and 300 on samosa');
assert('Multiple amounts picks first', multiAmt.amount === 200, `got ${multiAmt.amount}`);

// Unicode / emoji
const emojiMsg = parseFinancialInput('spent ₹100 on 🍕');
assert('Emoji in message still works', emojiMsg.intent === 'LOG_EXPENSE' && emojiMsg.amount === 100,
  `got ${emojiMsg.intent}, amount=${emojiMsg.amount}`);

// "do it" should not be expense
const doIt = parseFinancialInput('do it');
assert('"do it" → NOT LOG_EXPENSE', doIt.intent !== 'LOG_EXPENSE', `got ${doIt.intent}`);

// "Processed your request" — this is the LLM fallback text, should be UNKNOWN
const processed = parseFinancialInput('Processed your request');
assert('"Processed your request" → UNKNOWN', processed.intent === 'UNKNOWN', `got ${processed.intent}`);

// Profile tests
resetStore();
const profile = getProfile('default');
assert('Profile has XP', typeof profile.xp === 'number');
assert('Profile has level', typeof profile.level === 'number');
assert('Profile has streak', typeof profile.streak === 'number');

// New user profile creation
const newProfile = getProfile('brand_new_user');
assert('New user profile created', newProfile.user_id === 'brand_new_user');
assert('New user starts at level 1', newProfile.level === 1);
assert('New user starts at 0 XP', newProfile.xp === 0);

// Store transactions consistency
resetStore();
const store = getStore();
assert('Store has transactions', store.transactions.length > 0);
assert('Store has budgets', store.budgets.length > 0);
assert('Store has goals', store.goals.length > 0);
assert('Store nextId > 0', store.nextId > 0);

// Income logging updates store
resetStore();
const storeBefore = getStore();
const txnCountBefore = storeBefore.transactions.length;
executeTool('log_income', { amount: 10000, description: 'Test income' }, 'default');
const txnCountAfter = storeBefore.transactions.length;
assert('log_income adds transaction', txnCountAfter === txnCountBefore + 1,
  `before=${txnCountBefore}, after=${txnCountAfter}`);

// Balance updates after income
resetStore();
const balBefore = fin.getBalance('default');
executeTool('log_income', { amount: 5000, description: 'Extra' }, 'default');
const balAfter = fin.getBalance('default');
assert('Balance increases after income', balAfter.balance === balBefore.balance + 5000,
  `before=${balBefore.balance}, after=${balAfter.balance}`);

// ─── SECTION 13: Bike Planning Query E2E (the original bug scenario) ─────────
console.log('\n═══ 13. BIKE PLANNING QUERY E2E ═══');

const bikeQuery = 'i want to buy a bike of worth 2.5 lac in upcoming 6 months, how can i afford it?';
const bikeParsed = parseFinancialInput(bikeQuery);
assert('Bike query NOT LOG_EXPENSE', bikeParsed.intent !== 'LOG_EXPENSE',
  `got ${bikeParsed.intent}`);
assert('Bike query NOT CHECK_AFFORDABILITY', bikeParsed.intent !== 'CHECK_AFFORDABILITY',
  `got ${bikeParsed.intent}`);
// Should be UNKNOWN (passed to LLM) or GOALS_QUERY
assert('Bike query is UNKNOWN or GOALS_QUERY',
  bikeParsed.intent === 'UNKNOWN' || bikeParsed.intent === 'GOALS_QUERY',
  `got ${bikeParsed.intent}`);

// ─── SECTION 14: "current balance is 50k" Bug (the screenshot bug) ───────────
console.log('\n═══ 14. "CURRENT BALANCE IS 50K" BUG FIX ═══');

const bal50k = parseFinancialInput('current balance is 50k');
assert('"current balance is 50k" NOT LOG_EXPENSE', bal50k.intent !== 'LOG_EXPENSE',
  `got ${bal50k.intent}, amount=${bal50k.amount}, cat=${bal50k.category}`);
assert('"current balance is 50k" → LOG_INCOME', bal50k.intent === 'LOG_INCOME',
  `got ${bal50k.intent}`);
assert('"current balance is 50k" amount = 50000', bal50k.amount === 50000,
  `got ${bal50k.amount}`);

// More balance statement variants
const balVariants = [
  'my balance is 30000',
  'i have 50000',
  'i have saved 10k',
  'balance left is 20000',
];
for (const v of balVariants) {
  const r = parseFinancialInput(v);
  assert(`"${v}" NOT LOG_EXPENSE`, r.intent !== 'LOG_EXPENSE',
    `got ${r.intent}, amount=${r.amount}`);
}

// ─── SECTION 15: Agent Orchestrator Logic ────────────────────────────────────
console.log('\n═══ 15. AGENT ORCHESTRATOR ROUTING ═══');

// Test that deterministic intents go to rule engine, not LLM
const deterministicIntents = [
  { input: 'spent 200 on chai', expected: 'LOG_EXPENSE' },
  { input: 'received 5000 salary', expected: 'LOG_INCOME' },
  { input: '50/30/20 audit', expected: 'FINANCIAL_AUDIT_50_30_20' },
  { input: 'how much can i spend today', expected: 'DAILY_SAFE_LIMIT' },
  { input: 'weekend budget', expected: 'WEEKEND_BUDGET' },
];

for (const t of deterministicIntents) {
  const parsed = parseFinancialInput(t.input);
  const shouldRouteToRuleEngine = parsed.isBankSms ||
    parsed.intent === 'LOG_EXPENSE' ||
    parsed.intent === 'LOG_INCOME' ||
    parsed.intent === 'FINANCIAL_AUDIT_50_30_20' ||
    parsed.intent === 'DAILY_SAFE_LIMIT' ||
    parsed.intent === 'WEEKEND_BUDGET';
  assert(`"${t.input}" routes to rule engine`, shouldRouteToRuleEngine,
    `intent=${parsed.intent}`);
}

// Non-deterministic should go to LLM
const llmIntents = [
  'explain compound interest',
  'i want to buy a bike of worth 2.5 lac in upcoming 6 months, how can i afford it?',
  'hello',
  'what financial advice do you have',
];

for (const t of llmIntents) {
  const parsed = parseFinancialInput(t);
  const shouldRouteToRuleEngine = parsed.isBankSms ||
    parsed.intent === 'LOG_EXPENSE' ||
    parsed.intent === 'LOG_INCOME' ||
    parsed.intent === 'FINANCIAL_AUDIT_50_30_20' ||
    parsed.intent === 'DAILY_SAFE_LIMIT' ||
    parsed.intent === 'WEEKEND_BUDGET';
  assert(`"${t.slice(0, 40)}..." routes to LLM`, !shouldRouteToRuleEngine,
    `intent=${parsed.intent}`);
}

// ─── SECTION 16: XP & Gamification ──────────────────────────────────────────
console.log('\n═══ 16. XP & GAMIFICATION ═══');

resetStore();
const p = getProfile('default');
const oldXP = p.xp;
const expResult = processRuleBasedAI(
  { intent: 'LOG_EXPENSE', amount: 100, description: 'test', category: 'Food', isBankSms: false },
  'default', 'test 100'
);
assert('Expense grants 10 XP', expResult.xp_gained === 10);

resetStore();
const p2 = getProfile('xp_test_user');
p2.xp = 490; // just below level up
p2.level = 1;
const expResult2 = processRuleBasedAI(
  { intent: 'LOG_EXPENSE', amount: 100, description: 'test', category: 'Food', isBankSms: false },
  'xp_test_user', 'test 100'
);
assert('Level up triggers at 500 XP', expResult2.level_up === true);

// ═══════════════════════════════════════════════════════════════════════════════
console.log('\n╔═══════════════════════════════════════════════════════╗');
console.log(`║   RESULTS: ${passed} passed, ${failed} failed`);
console.log('╚═══════════════════════════════════════════════════════╝');

if (failures.length > 0) {
  console.log('\n🔴 FAILURES:');
  for (const f of failures) console.log(f);
}

process.exit(failed > 0 ? 1 : 0);
