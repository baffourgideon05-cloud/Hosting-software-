import { PaymentMethodSettings, PaymentSubmission } from '../types';

export const DEFAULT_PAYMENT_SETTINGS: PaymentMethodSettings = {
  creditCardEnabled: true,
  customPayment: {
    enabled: true,
    title: 'Custom Bank Transfer & Mobile Money',
    description: 'Direct payment via Ghanaian Bank Account or Mobile Money (MTN MoMo, Telecel Cash, AirtelTigo Money).',
    instructions: `1. Send the exact total payment amount to the bank or Mobile Money account specified below.
2. Please use your Order Reference (e.g., APX-109283) as the transaction remark or reference note.
3. Once completed, enter your Transaction ID or Mobile Money reference code in the field below to submit for instant verification.`,
    bankName: 'GCB Bank Ghana PLC',
    accountNumber: '1011182736450',
    accountName: 'ApexDomain Digital Services Ghana Ltd',
    swiftCode: 'GCBGHAC',
    momoProvider: 'MTN Mobile Money / Telecel Cash',
    momoNumber: '024 123 4567 / 020 987 6543',
    momoName: 'ApexDomain Ghana Ltd',
    requireProofOfPayment: true,
  },
  paystack: {
    enabled: true,
    testMode: false,
    environment: 'live',
    publicKey: 'pk_live_93621f2292fc2f1396ddc18fea182881a6f55e1b',
    isSecretKeyConfigured: true,
    maskedSecretKey: '••••••••••••••••••••••••••••••••',
    merchantName: 'Celoxa Ghana / ApexDomain (Live Paystack Gateway)',
    allowedChannels: ['card', 'mobile_money', 'bank_transfer', 'ussd'],
    currencyPreference: 'GHS',
    callbackUrl: 'https://celoxaghana.online/',
    webhookUrl: 'https://celoxaghana.online/api/payments/paystack/webhook',
    lastUpdated: '2026-08-17T00:00:00.000Z',
    healthStatus: 'healthy',
  },
};

export const INITIAL_PAYMENT_SUBMISSIONS: PaymentSubmission[] = [];
