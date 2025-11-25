// src/utils/lsb.js
import CryptoJS from "crypto-js";
import { Buffer } from "buffer";

/* AES helpers */
export function encryptAES(message, secretKey) {
  return CryptoJS.AES.encrypt(message, secretKey).toString();
}
export function decryptAES(cipherText, secretKey) {
  try {
    const bytes = CryptoJS.AES.decrypt(cipherText, secretKey);
    const plain = bytes.toString(CryptoJS.enc.Utf8);
    return plain;
  } catch (e) {
    return "";
  }
}

/* CRC32 (for PNG chunk) */
function makeCRCTable() {
  let c, crcTable = [];
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    crcTable[n] = c;
  }
  return crcTable;
}
const crcTable = makeCRCTable();
function crc32(buf) {
  let crc = 0 ^ -1;
  for (let i = 0; i < buf.length; i++) {
    crc = (crc >>> 8) ^ crcTable[(crc ^ buf[i]) & 0xff];
  }
  return (crc ^ -1) >>> 0;
}

/* Build a tEXt chunk */
function makePngTextChunk(keyword, text) {
  const keywordBuf = Buffer.from(keyword, "latin1");
  const textBuf = Buffer.from(text, "utf8");
  const zero = Buffer.from([0]);
  const dataBuf = Buffer.concat([keywordBuf, zero, textBuf]);
  const chunkType = Buffer.from("tEXt", "ascii");
  const crcInput = Buffer.concat([chunkType, dataBuf]);
  const crc = crc32(crcInput);

  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(dataBuf.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc >>> 0, 0);

  return Buffer.concat([lenBuf, chunkType, dataBuf, crcBuf]);
}

function findIENDIndex(buf) {
  const needle = Buffer.from("IEND", "ascii");
  for (let i = buf.length - 12; i >= 0; i--) {
    if (buf.slice(i, i + 4).equals(needle)) {
      return i;
    }
  }
  return -1;
}

function stripDataUriPrefix(base64OrDataUri) {
  if (typeof base64OrDataUri !== "string") return base64OrDataUri;
  const idx = base64OrDataUri.indexOf("base64,");
  if (idx !== -1) return base64OrDataUri.slice(idx + 7);
  return base64OrDataUri;
}

/* Public: embed AES(encryptedMessage) into PNG tEXt 'stego' chunk.
   Input: base64 (or dataURI). Output: base64 (NO data: prefix)
*/
export function encodeEncryptedMessage(imageBase64OrDataUri, message, secretKey) {
  const encrypted = encryptAES(message, secretKey);
  const base64 = stripDataUriPrefix(imageBase64OrDataUri);
  const buf = Buffer.from(base64, "base64");

  const pngSig = Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]);
  if (!buf.slice(0,8).equals(pngSig)) {
    throw new Error("Image is not a PNG. Convert to PNG first.");
  }

  const textChunk = makePngTextChunk("stego", encrypted);
  const iendIndex = findIENDIndex(buf);
  if (iendIndex === -1) throw new Error("Invalid PNG (no IEND).");

  const before = buf.slice(0, iendIndex);
  const after = buf.slice(iendIndex);
  const newBuf = Buffer.concat([before, textChunk, after]);

  return newBuf.toString("base64"); // no data: prefix
}

/* Public: read tEXt 'stego' chunk and AES-decrypt it
   Input: base64 (or dataURI), secretKey. Output: plaintext message.
*/
export function decodeEncryptedMessage(imageBase64OrDataUri, secretKey) {
  const base64 = stripDataUriPrefix(imageBase64OrDataUri);
  const buf = Buffer.from(base64, "base64");

  const pngSig = Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]);
  if (!buf.slice(0,8).equals(pngSig)) {
    throw new Error("Image is not a PNG. Cannot decode.");
  }

  let offset = 8;
  while (offset < buf.length) {
    if (offset + 8 > buf.length) break;
    const length = buf.readUInt32BE(offset);
    const type = buf.slice(offset + 4, offset + 8).toString("ascii");
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > buf.length) break;
    const data = buf.slice(dataStart, dataEnd);

    if (type === "tEXt") {
      const zeroIndex = data.indexOf(0);
      if (zeroIndex >= 0) {
        const keyword = data.slice(0, zeroIndex).toString("latin1");
        const text = data.slice(zeroIndex + 1).toString("utf8");
        if (keyword === "stego") {
          const plain = decryptAES(text, secretKey);
          if (!plain) throw new Error("Decryption failed or wrong key.");
          return plain;
        }
      }
    }

    offset = dataEnd + 4;
  }

  throw new Error("No hidden message found in the PNG.");
}



// import CryptoJS from "crypto-js";

// // -----------------------------------------
// // TEXT ↔ BINARY HELPERS
// // -----------------------------------------

// export function textToBinary(text) {
//   return text
//     .split("")
//     .map((char) => char.charCodeAt(0).toString(2).padStart(8, "0"))
//     .join("");
// }

// export function binaryToText(binary) {
//   let text = "";
//   for (let i = 0; i < binary.length; i += 8) {
//     let byte = binary.substring(i, i + 8);
//     text += String.fromCharCode(parseInt(byte, 2));
//   }
//   return text;
// }

// // -----------------------------------------
// // AES ENCRYPTION / DECRYPTION
// // -----------------------------------------

// export function encryptAES(message, secretKey) {
//   return CryptoJS.AES.encrypt(message, secretKey).toString();
// }

// export function decryptAES(cipherText, secretKey) {
//   try {
//     const bytes = CryptoJS.AES.decrypt(cipherText, secretKey);
//     return bytes.toString(CryptoJS.enc.Utf8);
//   } catch (e) {
//     return "❌ Wrong decryption key!";
//   }
// }

// // -----------------------------------------
// // LSB ENCODE
// // -----------------------------------------

// export function encodeLSB(base64ImageData, message) {
//   const delimiter = "00000000"; // end marker
//   const binaryMessage = textToBinary(message) + delimiter;

//   let bytes = Uint8Array.from(atob(base64ImageData), (c) => c.charCodeAt(0));

//   if (binaryMessage.length > bytes.length) {
//     throw new Error("❌ Message too large for image.");
//   }

//   let bitIndex = 0;

//   for (let i = 0; i < bytes.length && bitIndex < binaryMessage.length; i++) {
//     bytes[i] = (bytes[i] & 0xfe) | parseInt(binaryMessage[bitIndex]);
//     bitIndex++;
//   }

//   return btoa(String.fromCharCode.apply(null, bytes));
// }

// // -----------------------------------------
// // LSB DECODE
// // -----------------------------------------

// export function decodeLSB(base64ImageData) {
//   const bytes = Uint8Array.from(atob(base64ImageData), (c) => c.charCodeAt(0));

//   let binary = "";

//   for (let i = 0; i < bytes.length; i++) {
//     binary += (bytes[i] & 1).toString();
//   }

//   let message = "";
//   for (let i = 0; i < binary.length; i += 8) {
//     const byte = binary.substring(i, i + 8);
//     if (byte === "00000000") break; // delimiter found
//     message += String.fromCharCode(parseInt(byte, 2));
//   }

//   return message;
// }

// // -----------------------------------------
// // COMBINED LOGIC
// // -----------------------------------------

// // Encode with AES + LSB
// export function encodeEncryptedMessage(imageBase64, message, secretKey) {
//   const encrypted = encryptAES(message, secretKey);
//   return encodeLSB(imageBase64, encrypted);
// }

// // Decode + AES Decrypt
// export function decodeEncryptedMessage(imageBase64, secretKey) {
//   const hiddenText = decodeLSB(imageBase64);
//   return decryptAES(hiddenText, secretKey);
// }

