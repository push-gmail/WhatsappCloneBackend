const crypto = require("crypto");
const bcrypt = require("bcryptjs");

const generateOtp = () => crypto.randomInt(100000, 1000000).toString();

const hashValue = async (value) => {
  const rounds = Number(process.env.BCRYPT_ROUNDS || 10);
  return bcrypt.hash(String(value), rounds);
};

const compareValue = async (plainValue, hashedValue) => {
  if (!plainValue || !hashedValue) return false;
  return bcrypt.compare(String(plainValue), hashedValue);
};

module.exports = { generateOtp, hashValue, compareValue };
