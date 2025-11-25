import CryptoJS from "crypto-js";

// Use a key you control. For demo, use env/config; avoid hardcoding in production.
const DEFAULT_KEY = "my_very_secret_key_123!"; // change this

export function encryptAES(plainText, key = DEFAULT_KEY) {
  return CryptoJS.AES.encrypt(plainText, key).toString();
}

export function decryptAES(cipherText, key = DEFAULT_KEY) {
  try {
    const bytes = CryptoJS.AES.decrypt(cipherText, key);
    const text = bytes.toString(CryptoJS.enc.Utf8);
    return text;
  } catch (e) {
    return ""; // failed to decrypt
  }
}
