const nodemailer = require("nodemailer");

let transporter;

const getTransporter = () => {
  if (transporter) return transporter;

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 465),
    secure: String(process.env.SMTP_SECURE || "true") === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  return transporter;
};

const sendMail = async ({ to, subject, html, text }) => {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error("SMTP_USER and SMTP_PASS are required");
  }

  return getTransporter().sendMail({
    from: `"${process.env.EMAIL_FROM_NAME || "WhatsApp Clone"}" <${
      process.env.EMAIL_FROM_ADDRESS || process.env.SMTP_USER
    }>`,
    to,
    subject,
    text,
    html,
  });
};

const sendOtpEmail = async ({ email, otp, purpose }) => {
  const title = purpose === "add_account" ? "Verify added account" : "Verify your email";

  return sendMail({
    to: email,
    subject: `${title} - ${otp}`,
    text: `Your verification code is ${otp}. It expires in ${process.env.OTP_EXPIRES_MINUTES || 10} minutes.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:14px">
      <h2 style="margin-top:0">${title}</h2>
      <p>Use this six-digit verification code:</p>
      <div style="font-size:34px;font-weight:700;letter-spacing:8px;color:#00a884">${otp}</div>
      <p style="color:#667781">This code expires in ${process.env.OTP_EXPIRES_MINUTES || 10} minutes.</p>
    </div>`,
  });
};

const sendSecurityLoginEmail = async ({ email }) =>
  sendMail({
    to: email,
    subject: "New login detected",
    text: "Your WhatsApp Clone account was logged in successfully.",
    html: `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;border:1px solid #e5e7eb;border-radius:14px">
      <h2>Security notification</h2>
      <p>Your account was logged in successfully.</p>
      <p style="color:#667781">If this was not you, enable two-step verification and review your account settings.</p>
    </div>`,
  });

module.exports = { sendOtpEmail, sendSecurityLoginEmail };
