import crypto from "node:crypto";

function md5Buffer(input) {
  return crypto.createHash("md5").update(input).digest();
}

function evpBytesToKey(passwordBuffer, saltBuffer, keyLength, ivLength) {
  let derived = Buffer.alloc(0);
  let block = Buffer.alloc(0);

  while (derived.length < keyLength + ivLength) {
    block = md5Buffer(Buffer.concat([block, passwordBuffer, saltBuffer]));
    derived = Buffer.concat([derived, block]);
  }

  return {
    key: derived.subarray(0, keyLength),
    iv: derived.subarray(keyLength, keyLength + ivLength)
  };
}

export function buildCookieCloudPassword(uuid, password) {
  return crypto
    .createHash("md5")
    .update(`${uuid}-${password}`)
    .digest("hex")
    .slice(0, 16);
}

export function decryptLegacyCiphertext(encryptedText, password) {
  const payload = Buffer.from(encryptedText, "base64");

  if (payload.length < 17 || payload.subarray(0, 8).toString("utf8") !== "Salted__") {
    throw new Error(
      "CookieCloud 返回的密文不是受支持的 Salted__ 格式，请检查插件版本或补充新的解密分支。"
    );
  }

  const salt = payload.subarray(8, 16);
  const cipherText = payload.subarray(16);
  const { key, iv } = evpBytesToKey(
    Buffer.from(password, "utf8"),
    salt,
    32,
    16
  );
  const decipher = crypto.createDecipheriv("aes-256-cbc", key, iv);
  decipher.setAutoPadding(true);
  return Buffer.concat([decipher.update(cipherText), decipher.final()]).toString(
    "utf8"
  );
}

export function decryptCookieCloudEnvelope({ uuid, password, encrypted }) {
  if (!uuid || !password || !encrypted) {
    throw new Error("CookieCloud 解密缺少 uuid、password 或 encrypted。");
  }

  const keyPassword = buildCookieCloudPassword(uuid, password);
  const decryptedText = decryptLegacyCiphertext(encrypted, keyPassword);
  return JSON.parse(decryptedText);
}
