const { Resend } = require("resend");

let resendClient = null;

const getResendClient = () => {
  if (resendClient) {
    return resendClient;
  }

  const apiKey = String(
    process.env.RESEND_API_KEY || ""
  ).trim();

  if (!apiKey) {
    throw new Error(
      "RESEND_API_KEY is required"
    );
  }

  resendClient = new Resend(apiKey);

  return resendClient;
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
    process.env.EMAIL_FROM_NAME ||
    "WhatsApp Clone";

  const fromAddress =
    process.env.EMAIL_FROM_ADDRESS ||
    "onboarding@resend.dev";

  const resend = getResendClient();

  const { data, error } =
    await resend.emails.send({
      from: `${fromName} <${fromAddress}>`,
      to: [recipient],
      subject,
      text,
      html,
    });

  if (error) {
    console.error(
      "Resend email error:",
      error
    );

    throw new Error(
      error.message ||
        "Email could not be sent"
    );
  }

  return data;
};

const sendOtpEmail = async ({
  email,
  otp,
  purpose,
}) => {
  const title =
    purpose === "add_account"
      ? "Verify added account"
      : "Verify your email";

  const expiryMinutes =
    process.env
      .OTP_EXPIRES_MINUTES || 10;

  return sendMail({
    to: email,
    subject: `${title} - ${otp}`,

    text:
      `Your verification code is ${otp}. ` +
      `It expires in ${expiryMinutes} minutes.`,

    html: `
      <div style="
        font-family: Arial, sans-serif;
        max-width: 520px;
        margin: auto;
        padding: 24px;
        border: 1px solid #e5e7eb;
        border-radius: 14px;
      ">
        <h2 style="margin-top:0">
          ${title}
        </h2>

        <p>
          Use this six-digit verification code:
        </p>

        <div style="
          font-size: 34px;
          font-weight: 700;
          letter-spacing: 8px;
          color: #00a884;
        ">
          ${otp}
        </div>

        <p style="color:#667781">
          This code expires in
          ${expiryMinutes} minutes.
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
      "was logged in successfully.",

    html: `
      <div style="
        font-family: Arial, sans-serif;
        max-width: 520px;
        margin: auto;
        padding: 24px;
        border: 1px solid #e5e7eb;
        border-radius: 14px;
      ">
        <h2>Security notification</h2>

        <p>
          Your account was logged in
          successfully.
        </p>

        <p style="color:#667781">
          If this was not you, enable
          two-step verification and review
          your account settings.
        </p>
      </div>
    `,
  });
};

module.exports = {
  sendOtpEmail,
  sendSecurityLoginEmail,
};