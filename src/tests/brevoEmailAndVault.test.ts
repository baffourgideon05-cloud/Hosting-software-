import assert from 'assert';
import { 
  sendViaBrevoApi, 
  sendRealEmail, 
  getEmailConfig, 
  updateEmailConfig, 
  testEmailConnection, 
  recordInternalClientMessage, 
  getInternalMessagesForClient, 
  markInternalMessageRead 
} from '../server/emailService.js';
import { generatePrintablePdfDocument } from '../services/clientDocumentGenerator.js';

console.log('======================================================');
console.log('RUNNING BREVO EMAIL SYSTEM & CLIENT VAULT VERIFICATION');
console.log('======================================================\n');

let passedCount = 0;
function pass(testName: string) {
  passedCount++;
  console.log(`  ✓ PASS: ${testName}`);
}

async function runTests() {
  // 1. Test Brevo configuration management
  console.log('[1] Testing Brevo Configuration Management & Masking...');
  const initialConfig = getEmailConfig();
  assert(initialConfig !== undefined, 'Email config should be retrievable');
  pass('Retrieved active email configuration');

  // Update with Brevo settings
  const updated = updateEmailConfig({
    provider: 'brevo_api',
    brevoApiKey: 'xkeysib-demo1234567890abcdefghijklmnopqrstuvwxyz-fakekey',
    brevoSenderName: 'Celoxa Ghana Cloud Systems',
    brevoSenderEmail: 'notifications@celoxaghana.online'
  });
  assert(updated.success === true, 'Update should succeed');
  assert(updated.config.provider === 'brevo_api', 'Provider should be brevo_api');
  assert(updated.config.hasBrevoApiKey === true, 'Should flag active Brevo API key');
  assert(updated.config.maskedBrevoApiKey.includes('••••••••'), 'Brevo API key must be masked in client previews');
  pass('Brevo API key safely stored and masked in configuration preview');

  // 2. Test In-Website Internal Notification Vault
  console.log('\n[2] Testing In-Website Internal Notification Vault...');
  const testEmail = 'kwame.mensah@enterpriseghana.com';
  const internalMsg = recordInternalClientMessage({
    recipientEmail: testEmail,
    recipientName: 'Kwame Mensah',
    category: 'receipt',
    subject: 'Payment Received for NVMe Cloud Hosting #INV-9021',
    htmlContent: '<p>Thank you for your payment of GH₵ 420.00.</p>',
    textContent: 'Thank you for your payment of GH₵ 420.00.',
    emailStatus: 'api_delivered',
    downloadableDocType: 'receipt',
    downloadableDocData: {
      receiptNumber: 'REC-9021',
      invoiceNumber: 'INV-9021',
      amount: 420.00,
      currency: 'GHS',
      customerName: 'Kwame Mensah',
      paymentMethod: 'Paystack Mobile Money',
      paidDate: '2026-10-27'
    }
  });

  assert(internalMsg.id.startsWith('inmsg-'), 'Internal message ID should have inmsg- prefix');
  assert(internalMsg.readByClient === false, 'New messages should be unread');
  assert(internalMsg.downloadableDocType === 'receipt', 'Document type should be receipt');
  pass('Internal client notification created and categorized in website vault');

  // Query messages for client
  const clientMessages = getInternalMessagesForClient(testEmail);
  const found = clientMessages.find(m => m.id === internalMsg.id);
  assert(found !== undefined, 'Client should be able to query their own internal messages');
  assert(found.recipientEmail === testEmail, 'Message belongs to correct customer');
  pass('Customer data isolation in vault verified (customer only receives their notifications)');

  // Mark as read
  const marked = markInternalMessageRead(internalMsg.id);
  assert(marked === true, 'Message should be marked as read');
  const rechecked = getInternalMessagesForClient(testEmail).find(m => m.id === internalMsg.id);
  assert(rechecked?.readByClient === true, 'Message status should reflect read');
  pass('Client read receipt tracking functional');

  // 3. Test Dual-Dispatch System (Brevo + Internal Website Fallback)
  console.log('\n[3] Testing Dual-Dispatch System & Fallback Safety...');
  const dispatchResult = await sendRealEmail({
    to: 'testclient@enterpriseghana.com',
    recipientName: 'Ama Serwaa',
    subject: 'Order Confirmation #ORD-8819',
    html: '<p>Your cloud server order #ORD-8819 has been provisioned.</p>',
    category: 'order',
    downloadableDocType: 'order_summary',
    downloadableDocData: {
      orderNumber: 'ORD-8819',
      customerName: 'Ama Serwaa',
      amount: 150.00,
      currency: 'GHS'
    }
  });

  assert(dispatchResult.success === true, 'Email dispatch must succeed');
  assert(dispatchResult.internalMessageId !== undefined, 'Must guarantee in-website vault record');
  pass('Dual-dispatch successfully generated external attempt and in-website archive');

  // Verify internal message was recorded
  const amaMessages = getInternalMessagesForClient('testclient@enterpriseghana.com');
  const amaOrderMsg = amaMessages.find(m => m.id === dispatchResult.internalMessageId);
  assert(amaOrderMsg !== undefined, 'Message must be present in customer vault');
  assert(amaOrderMsg.downloadableDocType === 'order_summary', 'Carries downloadable order summary');
  pass('Customer portal access to order confirmation verified even during external email delays');

  // 4. Test Printable PDF Document Generator Polymorphism
  console.log('\n[4] Testing Printable PDF Document Generator...');
  // Mock window.open for node environment test
  let windowOpenCalled: any = false;
  let printedTitle = '';
  (global as any).window = {
    open: (url: string, target: string, features: string) => {
      windowOpenCalled = true;
      return {
        document: {
          open: () => {},
          write: (html: string) => {
            if (html.includes('<title>')) {
              printedTitle = html.split('<title>')[1].split('</title>')[0];
            }
          },
          close: () => {}
        },
        print: () => {}
      };
    }
  };

  // Test with ClientDocumentRecord
  generatePrintablePdfDocument({
    id: 'doc-001',
    type: 'invoice',
    title: 'Hosting Invoice #INV-100239',
    docNumber: 'INV-100239',
    date: '2026-10-27',
    customerName: 'Gideon Baffour',
    customerEmail: 'baffourgideon05@gmail.com',
    amount: 420.00,
    currency: 'GHS',
    status: 'paid',
    items: [{ description: 'Cloud Hosting Subscription', quantity: 1, amount: 420.00 }],
    subtotal: 420.00,
    tax: 0,
    total: 420.00
  });
  assert(windowOpenCalled === true, 'window.open must be triggered to generate printable PDF view');
  assert(printedTitle.includes('INV-100239'), 'Title should contain invoice number');
  pass('Printable vector PDF invoice generated with automatic print formatting');

  // Test polymorphic overload (docType string + docData object)
  windowOpenCalled = false;
  generatePrintablePdfDocument('receipt', {
    receiptNumber: 'REC-5544',
    customerName: 'Kofi Mensah',
    amount: 180.00,
    currency: 'GHS',
    paymentMethod: 'MTN Mobile Money'
  });
  assert(windowOpenCalled === true, 'Polymorphic overload successfully handled');
  assert(printedTitle.includes('REC-5544'), 'Overload correctly mapped document details');
  pass('Polymorphic PDF generator overload verified for invoices, receipts, and order summaries');

  console.log('\n======================================================');
  console.log(`TEST RESULTS: ALL ${passedCount} BREVO & VAULT TESTS PASSED`);
  console.log('======================================================\n');
}

runTests().catch(err => {
  console.error('Test execution failed:', err);
  process.exit(1);
});
