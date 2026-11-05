import { 
  sendRealEmail, 
  sendWelcomeVerificationEmail, 
  sendOrderReceiptEmail, 
  sendInvoiceCreatedEmail, 
  sendSupportTicketEmail, 
  sendPasswordChangedAlert,
  getInternalMessagesForClient 
} from '../server/emailService.js';
import { accountRecoveryService } from '../server/security/accountRecoveryService.js';
import { iamStore } from '../server/iamStore.js';

async function runLiveEmailTests() {
  console.log('======================================================');
  console.log('TESTING LIVE TRANSACTIONAL EMAIL SYSTEM');
  console.log('======================================================\n');

  const testEmail = 'baffourgideon05@gmail.com'; // Verified inbox

  // Test 1: Welcome & Account Activation Email
  console.log('[1] Testing Live Welcome & Verification Email...');
  const welcomeRes = await sendWelcomeVerificationEmail({
    to: testEmail,
    fullName: 'Gideon Baffour',
    verificationToken: '492817a8c3d902e1f4b8'
  });
  console.log('  Welcome Result:', { success: welcomeRes.success, deliveryMethod: welcomeRes.deliveryMethod, messageId: welcomeRes.messageId });
  if (!welcomeRes.success) throw new Error('Welcome email dispatch failed');
  console.log('  ✓ Welcome email dispatched successfully to real inbox');

  // Test 2: Official Tax Receipt & Order Confirmation Email
  console.log('\n[2] Testing Live Official Tax Receipt & Order Confirmation Email...');
  const orderReceiptRes = await sendOrderReceiptEmail({
    to: testEmail,
    customerName: 'Gideon Baffour',
    orderId: 'ORD-98241',
    reference: `PSTK-VERIF-${Date.now()}`,
    amount: 520,
    currency: 'GHS',
    channel: 'mtn_momo',
    items: [
      { type: 'domain', domainName: 'cloudaccra.com.gh', years: 2, price: 180 },
      { type: 'hosting', hostingPackage: 'Enterprise Cloud NVMe', domainName: 'cloudaccra.com.gh', price: 340 }
    ]
  });
  console.log('  Order Receipt Result:', { success: orderReceiptRes.success, deliveryMethod: orderReceiptRes.deliveryMethod, messageId: orderReceiptRes.messageId });
  if (!orderReceiptRes.success) throw new Error('Order receipt email dispatch failed');
  console.log('  ✓ Official tax receipt dispatched successfully to real inbox');

  // Test 3: Support Ticket Notification Email
  console.log('\n[3] Testing Live Support Ticket Email Notification...');
  const ticketRes = await sendSupportTicketEmail({
    to: testEmail,
    customerName: 'Gideon Baffour',
    ticketNumber: 'TK-84729',
    subject: 'Production SSL Certificate Provisioning',
    department: 'Technical Operations',
    priority: 'high',
    message: 'Hello Gideon, our network team has deployed the ECC 256-bit TLS certificate for your root domain. Please allow 5 minutes for caching to clear.',
    isStaffReply: true
  });
  console.log('  Ticket Result:', { success: ticketRes.success, deliveryMethod: ticketRes.deliveryMethod, messageId: ticketRes.messageId });
  if (!ticketRes.success) throw new Error('Support ticket email dispatch failed');
  console.log('  ✓ Support ticket email dispatched successfully to real inbox');

  // Test 4: 6-Digit Password Reset OTP Email
  console.log('\n[4] Testing Live 6-Digit Password Reset Authorization Email...');
  const recoveryRes = await accountRecoveryService.initiateRecovery(testEmail, '198.51.100.42');
  console.log('  Recovery Result:', recoveryRes);
  if (!recoveryRes.success) throw new Error('Account recovery initiation failed');
  console.log('  ✓ 6-Digit password reset OTP dispatched successfully to real inbox');

  // Test 5: In-Website Client Notification Vault Access
  console.log('\n[5] Testing Customer Notification Vault In-Website Storage...');
  const clientMsgs = getInternalMessagesForClient(testEmail);
  console.log(`  Found ${clientMsgs.length} messages in customer vault for ${testEmail}`);
  const hasReceipt = clientMsgs.some(m => m.category === 'receipt');
  const hasWelcome = clientMsgs.some(m => m.subject.includes('Welcome'));
  const hasSecurity = clientMsgs.some(m => m.category === 'security');
  
  if (!hasReceipt || !hasWelcome || !hasSecurity) {
    throw new Error('Customer vault is missing categorized records');
  }
  console.log('  ✓ Verified customer has in-website access to receipts, welcome orders, and security codes');

  console.log('\n======================================================');
  console.log('ALL LIVE TRANSACTIONAL EMAIL TESTS PASSED SUCCESSFULLY');
  console.log('======================================================');
}

runLiveEmailTests().catch(err => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
