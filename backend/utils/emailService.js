const nodemailer = require('nodemailer');

// Create reusable transporter
let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT) || 587,
    secure: false, // TLS
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD
    },
    tls: {
      rejectUnauthorized: false
    }
  });
  return transporter;
};

const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000';
const FROM_EMAIL = process.env.EMAIL_FROM || `"Smart Attendance System" <${process.env.EMAIL_USER}>`;

// ── HTML Email Base Template ──────────────────────────────────────────────
const baseTemplate = (content) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; background: #0f172a; color: #e2e8f0; }
    .wrapper { max-width: 600px; margin: 0 auto; padding: 40px 20px; }
    .card {
      background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%);
      border: 1px solid rgba(99,102,241,0.3);
      border-radius: 16px;
      overflow: hidden;
    }
    .header {
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      padding: 32px;
      text-align: center;
    }
    .header h1 { color: white; font-size: 22px; font-weight: 700; letter-spacing: -0.5px; }
    .header p { color: rgba(255,255,255,0.8); font-size: 13px; margin-top: 6px; }
    .body { padding: 36px 32px; }
    .body h2 { font-size: 20px; font-weight: 700; color: #f1f5f9; margin-bottom: 12px; }
    .body p { color: #94a3b8; font-size: 15px; line-height: 1.7; margin-bottom: 16px; }
    .btn {
      display: inline-block;
      background: linear-gradient(135deg, #6366f1, #8b5cf6);
      color: white !important;
      text-decoration: none;
      padding: 14px 32px;
      border-radius: 10px;
      font-size: 15px;
      font-weight: 600;
      margin: 8px 0 20px;
      letter-spacing: 0.3px;
    }
    .info-box {
      background: rgba(99,102,241,0.1);
      border: 1px solid rgba(99,102,241,0.2);
      border-radius: 10px;
      padding: 16px;
      margin: 20px 0;
    }
    .info-box p { color: #a5b4fc; font-size: 13px; margin: 0; }
    .expiry { color: #f87171 !important; font-size: 13px !important; }
    .footer { padding: 20px 32px; border-top: 1px solid rgba(99,102,241,0.15); text-align: center; }
    .footer p { color: #475569; font-size: 12px; line-height: 1.6; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="card">
      <div class="header">
        <h1>🎓 Smart Attendance System</h1>
        <p>Automated email — please do not reply</p>
      </div>
      ${content}
    </div>
  </div>
</body>
</html>
`;

// ── Send Email Verification ───────────────────────────────────────────────
const sendVerificationEmail = async (to, name, token) => {
  const verifyUrl = `${CLIENT_URL}/verify-email/${token}`;
  const html = baseTemplate(`
    <div class="body">
      <h2>Verify Your Email Address</h2>
      <p>Hi <strong>${name || 'there'}</strong>,</p>
      <p>Welcome to the Smart Attendance System! Please verify your email address to activate your account.</p>
      <center>
        <a href="${verifyUrl}" class="btn">✉️ Verify Email</a>
      </center>
      <div class="info-box">
        <p>⏱️ This link expires in <strong>24 hours</strong>. If you didn't register, you can safely ignore this email.</p>
      </div>
      <p>Or copy and paste this link in your browser:</p>
      <p style="word-break:break-all;font-size:12px;color:#6366f1;">${verifyUrl}</p>
    </div>
    <div class="footer">
      <p>© ${new Date().getFullYear()} Smart Attendance System. All rights reserved.</p>
    </div>
  `);

  return getTransporter().sendMail({
    from: FROM_EMAIL,
    to,
    subject: '✉️ Verify your email — Smart Attendance System',
    html
  });
};

// ── Send Password Reset Email ─────────────────────────────────────────────
const sendPasswordResetEmail = async (to, name, token) => {
  const resetUrl = `${CLIENT_URL}/reset-password/${token}`;
  const html = baseTemplate(`
    <div class="body">
      <h2>Reset Your Password</h2>
      <p>Hi <strong>${name || 'there'}</strong>,</p>
      <p>We received a request to reset your password. Click the button below to create a new password.</p>
      <center>
        <a href="${resetUrl}" class="btn">🔑 Reset Password</a>
      </center>
      <div class="info-box">
        <p class="expiry">⚠️ This link expires in <strong>1 hour</strong>. After that you'll need to request a new link.</p>
      </div>
      <p>If you didn't request this, please ignore this email — your password won't change.</p>
      <p>Or copy and paste this link in your browser:</p>
      <p style="word-break:break-all;font-size:12px;color:#6366f1;">${resetUrl}</p>
    </div>
    <div class="footer">
      <p>© ${new Date().getFullYear()} Smart Attendance System. All rights reserved.</p>
    </div>
  `);

  return getTransporter().sendMail({
    from: FROM_EMAIL,
    to,
    subject: '🔑 Password Reset Request — Smart Attendance System',
    html
  });
};

const sendRegistrationInviteEmail = async (to, name, role) => {
  const inviteUrl = new URL('/register', CLIENT_URL);
  inviteUrl.searchParams.set('email', to);
  inviteUrl.searchParams.set('role', role);
  const safeName = String(name || 'there').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
  const safeEmail = String(to).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[character]);
  const html = baseTemplate(`
    <div class="body">
      <h2>You're invited to AttendX</h2>
      <p>Hi <strong>${safeName}</strong>,</p>
      <p>An administrator has invited you to register as a <strong>${role}</strong>. Use the institutional email address below to complete your account setup.</p>
      <div class="info-box"><p>${safeEmail}</p></div>
      <center><a href="${inviteUrl.toString()}" class="btn">Complete registration</a></center>
      <p>If you weren't expecting this invitation, you can ignore this email.</p>
    </div>
    <div class="footer"><p>© ${new Date().getFullYear()} AttendX. All rights reserved.</p></div>
  `);

  return getTransporter().sendMail({
    from: FROM_EMAIL,
    to,
    subject: "You're invited to register for AttendX",
    html
  });
};

// ── Send Defaulter Low Attendance Warning Email ──────────────────────────
const sendDefaulterWarningEmail = async ({ to, studentName, subjectName, percentage, level = 'WARNING', guardianEmail }) => {
  const isCritical = level === 'CRITICAL' || percentage < 60;
  const badgeColor = isCritical ? '#ef4444' : '#f59e0b';
  const alertTitle = isCritical ? 'CRITICAL LOW ATTENDANCE ALERT' : 'ATTENDANCE DEFICIT WARNING';

  const html = baseTemplate(`
    <div class="body">
      <div style="background:${badgeColor}20;border:1px solid ${badgeColor};border-radius:8px;padding:12px;margin-bottom:20px;text-align:center;">
        <strong style="color:${badgeColor};font-size:14px;letter-spacing:1px;text-transform:uppercase;">
          ⚠️ ${alertTitle}
        </strong>
      </div>
      <h2>Attendance Threshold Notice</h2>
      <p>Dear <strong>${studentName || 'Student'}</strong>,</p>
      <p>This automated advisory notifies you that your cumulative attendance for <strong>${subjectName || 'your enrolled courses'}</strong> has fallen below the statutory institutional requirement of <strong>75%</strong>.</p>
      
      <div class="info-box" style="background:#1e293b;border-left:4px solid ${badgeColor};padding:16px;">
        <p style="margin:4px 0;"><strong>Course:</strong> ${subjectName || 'Aggregate'}</p>
        <p style="margin:4px 0;"><strong>Current Attendance:</strong> <span style="font-size:18px;font-weight:bold;color:${badgeColor};">${percentage}%</span></p>
        <p style="margin:4px 0;"><strong>Severity Level:</strong> ${level}</p>
        <p style="margin:4px 0;"><strong>Required Minimum:</strong> 75.0%</p>
      </div>

      <p>${isCritical 
        ? 'Your attendance is critically low. Immediate intervention and submission of justified medical/official excuses to the Academic Dean are mandatory to prevent semester debarment.'
        : 'Please ensure regular attendance in upcoming sessions to recover your standing above the mandatory 75% threshold.'}
      </p>

      <center>
        <a href="${CLIENT_URL}/student" class="btn">View Attendance Ledger</a>
      </center>
    </div>
    <div class="footer">
      <p>© ${new Date().getFullYear()} AttendX Smart Attendance System. Statutory Academic Telemetry.</p>
    </div>
  `);

  const recipients = [to];
  if (isCritical && guardianEmail) {
    recipients.push(guardianEmail);
  }

  // Attempt to send email; if transporter auth is not configured in test/dev, log warning safely
  try {
    return await getTransporter().sendMail({
      from: FROM_EMAIL,
      to: recipients.join(', '),
      subject: `⚠️ [${level}] Attendance Deficit Warning: ${subjectName || 'Academic Course'} (${percentage}%)`,
      html
    });
  } catch (err) {
    console.warn(`[EmailService] Defaulter alert dispatch to ${recipients.join(', ')} bypassed:`, err.message);
    return { mockSent: true, recipients, percentage };
  }
};

// ── Verify transporter connection ─────────────────────────────────────────
const verifyConnection = async () => {
  try {
    await getTransporter().verify();
    console.log('✅ Email service connected successfully');
    return true;
  } catch (error) {
    console.warn('⚠️  Email service not connected (check EMAIL_USER and EMAIL_PASSWORD in .env):', error.message);
    return false;
  }
};

module.exports = { 
  sendVerificationEmail, 
  sendPasswordResetEmail, 
  sendRegistrationInviteEmail,
  sendDefaulterWarningEmail, 
  verifyConnection 
};
