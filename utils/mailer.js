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
    process.env.SMTP_PORT || 587
  );

  const secure =
    String(
      process.env.SMTP_SECURE || "false"
    )
      .trim()
      .toLowerCase() === "true";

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

  if (
    !Number.isInteger(port) ||
    port <= 0
  ) {
    throw new Error(
      "SMTP_PORT must be a valid port number"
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

      /*
       * Microsoft 365 uses STARTTLS
       * with port 587.
       */
      requireTLS: port === 587,

      auth: {
        user,
        pass,
      },

      connectionTimeout: 30000,
      greetingTimeout: 30000,
      socketTimeout: 60000,

      tls: {
        minVersion: "TLSv1.2",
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
      "Microsoft 365 SMTP connected successfully"
    );

    return true;
  } catch (error) {
    console.error(
      "Microsoft 365 SMTP connection failed:",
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

  const emailSubject = String(
    subject || ""
  ).trim();

  if (!recipient) {
    throw new Error(
      "Email recipient is required"
    );
  }

  if (!emailSubject) {
    throw new Error(
      "Email subject is required"
    );
  }

  const fromName = String(
    process.env.EMAIL_FROM_NAME ||
      "WhatsApp Clone"
  ).trim();

  const fromAddress = String(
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

  try {
    const info =
      await mailTransporter.sendMail({
        from: {
          name: fromName,
          address: fromAddress,
        },

        to: recipient,
        subject: emailSubject,
        text:
          text ||
          "Please open this email in an HTML-compatible email client.",
        html,
      });

    console.log(
      "Email sent successfully:",
      {
        recipient,
        messageId: info.messageId,
        accepted: info.accepted,
        rejected: info.rejected,
      }
    );

    return info;
  } catch (error) {
    console.error(
      "Email sending failed:",
      {
        recipient,
        error:
          error instanceof Error
            ? error.message
            : error,
      }
    );

    throw error;
  }
};

const sendOtpEmail = async ({
  email,
  otp,
  purpose,
}) => {
  const safeEmail = String(
    email || ""
  ).trim();

  const safeOtp = String(
    otp || ""
  ).trim();

  if (!safeEmail) {
    throw new Error(
      "Email is required for OTP"
    );
  }

  if (!safeOtp) {
    throw new Error(
      "OTP is required"
    );
  }

  let title = "Verify your email";

  if (purpose === "login") {
    title = "Verify your login";
  } else if (
    purpose === "add_account"
  ) {
    title = "Verify added account";
  } else if (
    purpose === "signup"
  ) {
    title = "Verify your registration";
  } else if (
    purpose === "forgot_password"
  ) {
    title = "Reset your password";
  }

  const expiryMinutes = Number(
    process.env
      .OTP_EXPIRES_MINUTES || 10
  );

  return sendMail({
    to: safeEmail,

    subject: `${title} - ${safeOtp}`,

    text:
      `Your verification code is ${safeOtp}. ` +
      `It expires in ${expiryMinutes} minutes.`,

    html: `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="UTF-8" />
          <meta
            name="viewport"
            content="width=device-width, initial-scale=1.0"
          />

          <title>${title}</title>
        </head>

        <body
          style="
            margin: 0;
            padding: 0;
            background-color: #f4f6f8;
            font-family: Arial, sans-serif;
          "
        >
          <table
            width="100%"
            cellpadding="0"
            cellspacing="0"
            border="0"
            style="
              background-color: #f4f6f8;
              padding: 30px 15px;
            "
          >
            <tr>
              <td align="center">
                <table
                  width="100%"
                  cellpadding="0"
                  cellspacing="0"
                  border="0"
                  style="
                    max-width: 520px;
                    background-color: #ffffff;
                    border: 1px solid #e5e7eb;
                    border-radius: 14px;
                    overflow: hidden;
                  "
                >
                  <tr>
                    <td
                      align="center"
                      style="
                        padding: 22px;
                        background-color: #00a884;
                      "
                    >
                      <h1
                        style="
                          margin: 0;
                          color: #ffffff;
                          font-size: 24px;
                        "
                      >
                        WhatsApp Clone
                      </h1>
                    </td>
                  </tr>

                  <tr>
                    <td
                      style="
                        padding: 30px 24px;
                      "
                    >
                      <h2
                        style="
                          margin: 0 0 18px;
                          color: #111827;
                          font-size: 22px;
                        "
                      >
                        ${title}
                      </h2>

                      <p
                        style="
                          margin: 0;
                          color: #374151;
                          line-height: 1.6;
                        "
                      >
                        Use this six-digit
                        verification code:
                      </p>

                      <div
                        style="
                          margin: 24px 0;
                          padding: 18px 10px;
                          text-align: center;
                          font-size: 34px;
                          font-weight: 700;
                          letter-spacing: 8px;
                          color: #00a884;
                          background-color: #f0fdf9;
                          border-radius: 10px;
                        "
                      >
                        ${safeOtp}
                      </div>

                      <p
                        style="
                          margin: 0 0 14px;
                          color: #667781;
                          line-height: 1.6;
                        "
                      >
                        This code expires in
                        <strong>
                          ${expiryMinutes} minutes
                        </strong>.
                      </p>

                      <p
                        style="
                          margin: 0;
                          color: #667781;
                          line-height: 1.6;
                        "
                      >
                        If you did not request
                        this code, you can safely
                        ignore this email.
                      </p>
                    </td>
                  </tr>

                  <tr>
                    <td
                      align="center"
                      style="
                        padding: 18px;
                        background-color: #f9fafb;
                        color: #6b7280;
                        font-size: 13px;
                      "
                    >
                      This is an automated
                      security email. Please do
                      not share your OTP with
                      anyone.
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
      </html>
    `,
  });
};

const sendSecurityLoginEmail = async ({
  email,
}) => {
  const safeEmail = String(
    email || ""
  ).trim();

  if (!safeEmail) {
    throw new Error(
      "Email is required"
    );
  }

  return sendMail({
    to: safeEmail,

    subject: "New login detected",

    text:
      "Your WhatsApp Clone account was logged in successfully. " +
      "If this was not you, review your account security immediately.",

    html: `
      <!DOCTYPE html>
      <html lang="en">
        <head>
          <meta charset="UTF-8" />
          <meta
            name="viewport"
            content="width=device-width, initial-scale=1.0"
          />

          <title>
            New login detected
          </title>
        </head>

        <body
          style="
            margin: 0;
            padding: 0;
            background-color: #f4f6f8;
            font-family: Arial, sans-serif;
          "
        >
          <table
            width="100%"
            cellpadding="0"
            cellspacing="0"
            border="0"
            style="
              background-color: #f4f6f8;
              padding: 30px 15px;
            "
          >
            <tr>
              <td align="center">
                <table
                  width="100%"
                  cellpadding="0"
                  cellspacing="0"
                  border="0"
                  style="
                    max-width: 520px;
                    background-color: #ffffff;
                    border: 1px solid #e5e7eb;
                    border-radius: 14px;
                    overflow: hidden;
                  "
                >
                  <tr>
                    <td
                      align="center"
                      style="
                        padding: 22px;
                        background-color: #00a884;
                      "
                    >
                      <h1
                        style="
                          margin: 0;
                          color: #ffffff;
                          font-size: 24px;
                        "
                      >
                        WhatsApp Clone
                      </h1>
                    </td>
                  </tr>

                  <tr>
                    <td
                      style="
                        padding: 30px 24px;
                      "
                    >
                      <h2
                        style="
                          margin: 0 0 18px;
                          color: #111827;
                          font-size: 22px;
                        "
                      >
                        Security notification
                      </h2>

                      <p
                        style="
                          margin: 0 0 14px;
                          color: #374151;
                          line-height: 1.6;
                        "
                      >
                        Your WhatsApp Clone
                        account was logged in
                        successfully.
                      </p>

                      <p
                        style="
                          margin: 0;
                          color: #667781;
                          line-height: 1.6;
                        "
                      >
                        If this was not you,
                        change your password,
                        enable two-step
                        verification, and review
                        your account settings
                        immediately.
                      </p>
                    </td>
                  </tr>

                  <tr>
                    <td
                      align="center"
                      style="
                        padding: 18px;
                        background-color: #f9fafb;
                        color: #6b7280;
                        font-size: 13px;
                      "
                    >
                      This is an automated
                      security notification.
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </body>
      </html>
    `,
  });
};

module.exports = {
  sendOtpEmail,
  sendSecurityLoginEmail,
  verifyEmailConnection,
};