import express from 'express';
import { requireRoles } from './security/apiSecurity.js';
import { 
  sendRealEmail, 
  getEmailConfig, 
  updateEmailConfig, 
  testEmailConnection, 
  getEmailLogs,
  getInternalMessagesForClient,
  markInternalMessageRead,
  recordInternalClientMessage
} from './emailService.js';

export const emailRouter = express.Router();

// 1. Get current Email Configuration (Brevo API key & password masked)
emailRouter.get('/config', (req, res) => {
  try {
    const config = getEmailConfig();
    res.json({
      success: true,
      config,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch email configuration' });
  }
});

// 2. Update Email / Brevo Configuration
emailRouter.post('/config', requireRoles(['super_admin', 'administrator']), async (req, res) => {
  try {
    const { 
      provider, 
      brevoApiKey, 
      brevoSenderName, 
      brevoSenderEmail,
      host, 
      port, 
      secure, 
      user, 
      pass, 
      fromName, 
      fromEmail, 
      replyTo 
    } = req.body;
    
    const result = updateEmailConfig({
      provider: provider || 'brevo_api',
      brevoApiKey: brevoApiKey !== undefined ? String(brevoApiKey).trim() : undefined,
      brevoSenderName: brevoSenderName ? String(brevoSenderName).trim() : undefined,
      brevoSenderEmail: brevoSenderEmail ? String(brevoSenderEmail).trim() : undefined,
      host: host ? String(host).trim() : undefined,
      port: port ? parseInt(String(port), 10) : undefined,
      secure: typeof secure === 'boolean' ? secure : undefined,
      user: user ? String(user).trim() : undefined,
      pass: pass !== undefined ? String(pass).trim() : undefined,
      fromName: fromName ? String(fromName).trim() : undefined,
      fromEmail: fromEmail ? String(fromEmail).trim() : undefined,
      replyTo: replyTo ? String(replyTo).trim() : undefined,
    });

    res.json({
      success: true,
      message: 'Email & Brevo settings updated successfully',
      config: result.config,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to update email configuration' });
  }
});

// 3. Dispatch an Email via Brevo API / SMTP and persist in Internal Notification Vault
emailRouter.post('/send', async (req, res) => {
  try {
    const { 
      to, 
      recipientName, 
      subject, 
      html, 
      text, 
      fromName, 
      fromEmail, 
      replyTo, 
      category,
      downloadableDocType,
      downloadableDocData 
    } = req.body;

    if (!to || !subject || !html) {
      return res.status(400).json({ 
        error: 'Missing required parameters: "to", "subject", and "html" are required.' 
      });
    }

    const result = await sendRealEmail({
      to: String(to).trim(),
      recipientName: recipientName ? String(recipientName).trim() : undefined,
      subject: String(subject).trim(),
      html: String(html),
      text: text ? String(text) : undefined,
      fromName: fromName ? String(fromName).trim() : undefined,
      fromEmail: fromEmail ? String(fromEmail).trim() : undefined,
      replyTo: replyTo ? String(replyTo).trim() : undefined,
      category: category || 'general',
      downloadableDocType,
      downloadableDocData
    });

    res.json({
      success: true,
      deliveryMethod: result.deliveryMethod,
      messageId: result.messageId,
      internalMessageId: result.internalMessageId,
      error: result.error,
      message: result.deliveryMethod === 'brevo_api'
        ? `Delivered via Brevo Live REST API to ${to} and saved to customer portal.`
        : result.deliveryMethod === 'smtp'
        ? `Delivered via SMTP relay to ${to} and saved to customer portal.`
        : `Stored in Customer In-Website Notification Vault${result.error ? `: ${result.error}` : ' (external email not yet configured).'}`
    });
  } catch (err: any) {
    console.error('Email send error:', err);
    res.status(500).json({ error: err.message || 'Failed to send email' });
  }
});

// 4. Test Brevo API / SMTP Connection & send sample email
emailRouter.post('/test-connection', async (req, res) => {
  try {
    const { testRecipient, customConfig } = req.body;

    if (!testRecipient) {
      return res.status(400).json({ error: 'Test recipient email is required.' });
    }

    const result = await testEmailConnection(String(testRecipient).trim(), customConfig);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({
      success: false,
      message: err.message || 'Error occurred while testing email connection',
    });
  }
});

// 5. Get Email Dispatch Logs
emailRouter.get('/logs', requireRoles(['super_admin', 'administrator', 'staff']), (req, res) => {
  try {
    const logs = getEmailLogs();
    res.json({
      success: true,
      logs,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch email logs' });
  }
});

// 6. INTERNAL IN-WEBSITE NOTIFICATIONS & RECEIPTS (Customer Access Area)
emailRouter.get('/internal-messages', (req, res) => {
  try {
    const email = req.query.email as string | undefined;
    const messages = getInternalMessagesForClient(email);
    res.json({
      success: true,
      messages
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch internal messages' });
  }
});

// 7. Mark internal message as read
emailRouter.post('/internal-messages/:id/read', (req, res) => {
  try {
    const { id } = req.params;
    const ok = markInternalMessageRead(id);
    res.json({ success: ok });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to mark message read' });
  }
});
