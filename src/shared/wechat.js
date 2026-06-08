export const WECHAT_COMMUNITY_HOME_URL =
  "https://developers.weixin.qq.com/community/homepage";
export const WECHAT_COMMUNITY_LOGIN_URL =
  "https://developers.weixin.qq.com/community/error/emergency?forceLogin=true&force_redirect_url=%2Fcommunity%2Fhomepage";
export const WECHAT_COMMUNITY_REFERER =
  "https://developers.weixin.qq.com/community/";
export const WECHAT_SUNCODE_BASE_URL =
  "https://developers.weixin.qq.com/community/ngi/personal/suncode";

export function buildSuncodeUrl(appid) {
  return `${WECHAT_SUNCODE_BASE_URL}/${encodeURIComponent(appid)}`;
}

export function buildGetUserInfoUrl() {
  return `https://developers.weixin.qq.com/community/ngi/getuserinfo?random=${Math.random()}`;
}
