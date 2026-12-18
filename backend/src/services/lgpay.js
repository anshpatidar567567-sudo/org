import { createHash, timingSafeEqual } from "node:crypto";
import { getEnv } from "../config/env.js";
import { ApiError } from "../utils/api-error.js";

const CREATE_URL = "https://www.lg-pay.com/api/order/create";
const QUERY_URL = "https://www.lg-pay.com/api/order/query";

export function getLgPayConfig() {
  const { LGPAY_APP_ID, LGPAY_KEY, LGPAY_TRADE_TYPE, SERVER_URL } = getEnv();
  if (!LGPAY_APP_ID || !LGPAY_KEY || !LGPAY_TRADE_TYPE || !SERVER_URL) {
    throw new ApiError(503, "PAYMENTS_NOT_CONFIGURED", "LGPay credentials are not configured.");
  }
  return { appId: LGPAY_APP_ID, key: LGPAY_KEY, tradeType: LGPAY_TRADE_TYPE, serverUrl: SERVER_URL };
}

export function generateLgPaySign(params, secretKey) {
  const pairs = Object.entries(params)
    .filter(([name, value]) => name !== "sign" && value !== undefined && value !== null && value !== "")
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([name, value]) => `${name}=${String(value)}`);
  const input = `${pairs.join("&")}&key=${secretKey}`;
  return createHash("md5").update(input, "utf8").digest("hex").toUpperCase();
}

export function verifyLgPaySignature(params, secretKey) {
  if (typeof params?.sign !== "string" || !/^[A-F\d]{32}$/i.test(params.sign)) return false;
  const supplied = Buffer.from(params.sign.toUpperCase(), "utf8");
  const expected = Buffer.from(generateLgPaySign(params, secretKey), "utf8");
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

async function postLgPay(url, params) {
  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(
        Object.entries(params).map(([name, value]) => [name, String(value)]),
      ),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    throw new ApiError(502, "PAYMENT_PROVIDER_UNAVAILABLE", "LGPay could not be reached.");
  }
  if (!response.ok) {
    throw new ApiError(502, "PAYMENT_PROVIDER_ERROR", "LGPay returned an invalid response.");
  }
  try {
    return await response.json();
  } catch {
    throw new ApiError(502, "PAYMENT_PROVIDER_ERROR", "LGPay returned an invalid response.");
  }
}

export async function createLgPayOrder({ orderSn, amountPaise, notifyUrl, ip, remark }) {
  const config = getLgPayConfig();
  const params = {
    app_id: config.appId,
    trade_type: config.tradeType,
    order_sn: orderSn,
    money: String(amountPaise),
    notify_url: notifyUrl,
    ip,
  };
  if (remark) params.remark = remark;
  params.sign = generateLgPaySign(params, config.key);
  const result = await postLgPay(CREATE_URL, params);
  if (result?.status !== 1 || typeof result?.data?.pay_url !== "string") {
    throw new ApiError(502, "PAYMENT_ORDER_FAILED", "Could not start LGPay payment.");
  }
  let payUrl;
  try {
    payUrl = new URL(result.data.pay_url);
  } catch {
    throw new ApiError(502, "PAYMENT_ORDER_FAILED", "LGPay returned an invalid payment URL.");
  }
  if (payUrl.protocol !== "https:" && payUrl.protocol !== "http:") {
    throw new ApiError(502, "PAYMENT_ORDER_FAILED", "LGPay returned an invalid payment URL.");
  }
  return { payUrl: payUrl.toString(), orderSn };
}

export async function queryLgPayOrder(orderSn) {
  const config = getLgPayConfig();
  const params = { app_id: config.appId, order_sn: orderSn };
  params.sign = generateLgPaySign(params, config.key);
  return postLgPay(QUERY_URL, params);
}
