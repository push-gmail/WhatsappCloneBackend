const nodemailer = require("nodemailer");

let transporter = null;

const getTransporter = () => {
  if (transporter) {
    return transporter;
  }

  const host = String(
    process.env.SMTP_HOST || ""
  ).trim();

  const port = Number(
    process.env.SMTP_PORT || 465
  );

  const secure =
    String(
      process.env.SMTP_SECURE || "true"
    ).toLowerCase() === "true";

  const user = String(
    process.env.SMTP_USER || ""
  ).trim();

  const pass = String(
    process.env.SMTP_PASS || ""
  ).trim();

  if (!host) {
    throw new Error(
      "SMTP_HOST is required"
    );
  }

  if (!user) {
    throw new Error(
      "SMTP_USER is required"
    );
  }

  if (!pass) {
    throw new Error(
      "SMTP_PASS is required"
    );
  }

  transporter =
    nodemailer.createTransport({
      host,
      port,
      secure,

      auth: {
        user,
        pass,
      },
    });

  return transporter;
};

const verifyEmailConnection = async () => {
  try {
    const mailTransporter =
      getTransporter();

    await mailTransporter.verify();

    console.log(
      "Gmail SMTP connected successfully"
    );

    return true;
  } catch (error) {
    console.error(
      "Gmail SMTP connection failed:",
      error instanceof Error
        ? error.message
        : error
    );

    return false;
  }
};

const sendMail = async ({
  to,
  subject,
  html,
  text,
}) => {
  const recipient = String(
    to || ""
  ).trim();

  if (!recipient) {
    throw new Error(
      "Email recipient is required"
    );
  }

  const fromName =
    String(
      process.env.EMAIL_FROM_NAME ||
        "WhatsApp Clone"
    ).trim();

  const fromAddress =
    String(
      process.env.EMAIL_FROM_ADDRESS ||
        process.env.SMTP_USER ||
        ""
    ).trim();

  if (!fromAddress) {
    throw new Error(
      "EMAIL_FROM_ADDRESS or SMTP_USER is required"
    );
  }

  const mailTransporter =
    getTransporter();

  const info =
    await mailTransporter.sendMail({
      from: {
        name: fromName,
        address: fromAddress,
      },

      to: recipient,
      subject,
      text,
      html,
    });

  console.log(
    "Email sent successfully:",
    {
      recipient,
      messageId: info.messageId,
    }
  );

  return info;
};

const sendOtpEmail = async ({
  email,
  otp,
  purpose,
}) => {
  let title = "Verify your email";

  if (purpose === "login") {
    title = "Verify your login";
  }

  if (purpose === "add_account") {
    title = "Verify added account";
  }

  const expiryMinutes =
    Number(
      process.env
        .OTP_EXPIRES_MINUTES || 10
    );

  return sendMail({
    to: email,

    subject: `${title} - ${otp}`,

    text:
      `Your verification code is ${otp}. ` +
      `It expires in ${expiryMinutes} minutes.`,

    html: `
      <div
        style="
          font-family: Arial, sans-serif;
          max-width: 520px;
          margin: 30px auto;
          padding: 24px;
          border: 1px solid #e5e7eb;
          border-radius: 14px;
          background: #ffffff;
        "
      >
        <h2
          style="
            margin-top: 0;
            color: #111827;
          "
        >
          ${title}
        </h2>

        <p
          style="
            color: #374151;
            line-height: 1.6;
          "
        >
          Use this six-digit verification code:
        </p>

        <div
          style="
            margin: 24px 0;
            padding: 16px;
            text-align: center;
            font-size: 34px;
            font-weight: 700;
            letter-spacing: 8px;
            color: #00a884;
            background: #f0fdf9;
            border-radius: 10px;
          "
        >
          ${otp}
        </div>

        <p
          style="
            color: #667781;
            line-height: 1.6;
          "
        >
          This code expires in
          ${expiryMinutes} minutes.
        </p>

        <p
          style="
            color: #667781;
            line-height: 1.6;
          "
        >
          If you did not request this code,
          you can safely ignore this email.
        </p>
      </div>
    `,
  });
};

const sendSecurityLoginEmail = async ({
  email,
}) => {
  return sendMail({
    to: email,

    subject: "New login detected",

    text:
      "Your WhatsApp Clone account " +
      "was logged in successfully. " +
      "If this was not you, review your account security.",

    html: `
      <div
        style="
          font-family: Arial, sans-serif;
          max-width: 520px;
          margin: 30px auto;
          padding: 24px;
          border: 1px solid #e5e7eb;
          border-radius: 14px;
          background: #ffffff;
        "
      >
        <h2
          style="
            margin-top: 0;
            color: #111827;
          "
        >
          Security notification
        </h2>

        <p
          style="
            color: #374151;
            line-height: 1.6;
          "
        >
          Your WhatsApp Clone account was
          logged in successfully.
        </p>

        <p
          style="
            color: #667781;
            line-height: 1.6;
          "
        >
          If this was not you, enable
          two-step verification and review
          your account settings immediately.
        </p>
      </div>
    `,
  });
};

module.exports = {
  sendOtpEmail,
  sendSecurityLoginEmail,
  verifyEmailConnection,
};