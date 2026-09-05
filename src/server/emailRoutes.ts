import express from 'express';
import { 
  sendRealEmail, 
  getEmailConfig, 
  updateEmailConfig, 
  testSmtpConnection, 
  getEmailLogs 
} from './emailService.js';

export const emailRouter = express.Router();

// Get current SMTP Configuration (with password masked)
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

// Update SMTP Configuration
emailRouter.post('/config', async (req, res) => {
  try {
    const { host, port, secure, user, pass, fromName, fromEmail, replyTo, provider } = req.body;
    
    const result = updateEmailConfig({
      host: host ? String(host).trim() : undefined,
      port: port ? parseInt(String(port), 10) : undefined,
      secure: typeof secure === 'boolean' ? secure : undefined,
      user: user ? String(user).trim() : undefined,
      pass: pass !== undefined ? String(pass).trim() : undefined,
      fromName: fromName ? String(fromName).trim() : undefined,
      fromEmail: fromEmail ? String(fromEmail).trim() : undefined,
      replyTo: replyTo ? String(replyTo).trim() : undefined,
      provider: provider || 'custom',
    });

    res.json({
      success: true,
      message: 'SMTP settings updated successfully',
      config: result.config,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to update email configuration' });
  }
});

// Dispatch a Real Email
emailRouter.post('/send', async (req, res) => {
  try {
    const { to, subject, html, text, fromName, fromEmail, replyTo, category } = req.body;

    if (!to || !subject || !html) {
      return res.status(400).json({ 
        error: 'Missing required parameters: "to", "subject", and "html" are required.' 
      });
    }

    const result = await sendRealEmail({
      to: String(to).trim(),
      subject: String(subject).trim(),
      html: String(html),
      text: text ? String(text) : undefined,
      fromName: fromName ? String(fromName).trim() : undefined,
      fromEmail: fromEmail ? String(fromEmail).trim() : undefined,
      replyTo: replyTo ? String(replyTo).trim() : undefined,
      category: category ? String(category) : 'transactional',
    });

    if (!result.success) {
      return res.status(200).json({
        success: false,
        warning: result.error,
        message: 'Email processed by application. Note: Real SMTP delivery requires saving an active SMTP password.',
        error: result.error,
      });
    }

    res.json({
      success: true,
      message: `Email successfully delivered to ${to}`,
      messageId: result.messageId,
      response: result.response,
    });
  } catch (err: any) {
    console.error('Email send error:', err);
    res.status(500).json({ error: err.message || 'Failed to send email' });
  }
});

// Test SMTP Connection & Send Test Email to specified address
emailRouter.post('/test-connection', async (req, res) => {
  try {
    const { testRecipient, customConfig } = req.body;

    // If custom config provided, temporarily update before testing
    if (customConfig) {
      updateEmailConfig(customConfig);
    }

    const result = await testSmtpConnection(testRecipient);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({
      success: false,
      message: `Test connection error: ${err.message || 'Unknown network error'}`,
    });
  }
});

// Get Server-Side Email Delivery Logs
emailRouter.get('/logs', (req, res) => {
  try {
    const logs = getEmailLogs();
    res.json({
      success: true,
      total: logs.length,
      logs,
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Failed to fetch email logs' });
  }
});
