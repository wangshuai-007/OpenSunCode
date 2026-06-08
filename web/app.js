const statusText = document.getElementById("status-text");
const statusPill = document.getElementById("status-pill");
const savedCount = document.getElementById("saved-count");
const savedList = document.getElementById("saved-list");
const fetchResult = document.getElementById("fetch-result");
const appidInput = document.getElementById("appid-input");
const loginButton = document.getElementById("login-btn");
const clearButton = document.getElementById("clear-btn");
const fetchButton = document.getElementById("fetch-btn");
const cookieCloudHostInput = document.getElementById("cookiecloud-host");
const cookieCloudUuidInput = document.getElementById("cookiecloud-uuid");
const cookieCloudPasswordInput = document.getElementById("cookiecloud-password");
const cookieCloudDomainsInput = document.getElementById("cookiecloud-domains");
const cookieCloudSaveButton = document.getElementById("cookiecloud-save-btn");
const cookieCloudPath = document.getElementById("cookiecloud-path");
const cookieCloudSources = document.getElementById("cookiecloud-sources");
const cookieCloudResult = document.getElementById("cookiecloud-result");

function setBusy(button, isBusy) {
  button.disabled = isBusy;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    headers: {
      "content-type": "application/json"
    },
    ...options
  });
  const json = await response.json();
  if (!response.ok || json.ok === false) {
    if (
      response.status === 404 &&
      url === "/api/cookiecloud-config"
    ) {
      throw new Error(
        "当前本地服务进程较旧，尚未加载 CookieCloud 配置接口。请先停止服务并重新执行 npm run serve。"
      );
    }
    throw new Error(json.message ?? `请求失败: ${response.status}`);
  }
  return json;
}

function renderImages(images) {
  savedCount.textContent = `${images.length} 项`;

  if (!images.length) {
    savedList.innerHTML = `<p class="hint">还没有保存任何图片。完成一次登录并抓图后，这里会展示已落盘的文件。</p>`;
    return;
  }

  savedList.innerHTML = images
    .map((item) => {
      const pagesUrl = item.pagesUrl ?? item.publicUrls?.githubPages;
      const jsdelivrUrl = item.jsdelivrUrl ?? item.publicUrls?.jsdelivr;

      return `
        <article class="saved-card">
          <img src="/${escapeHtml(item.relativePath)}" alt="${escapeHtml(item.appid)}" />
          <h3>${escapeHtml(item.appid)}</h3>
          <p>${escapeHtml(item.fileName)}</p>
          <p>来源：${escapeHtml(item.source)}</p>
          <p>保存时间：${escapeHtml(item.savedAt)}</p>
          <p>仓库路径：<code>${escapeHtml(item.relativePath)}</code></p>
          ${
            pagesUrl || jsdelivrUrl
              ? `
                <div class="saved-links">
                  ${
                    pagesUrl
                      ? `<a href="${escapeHtml(pagesUrl)}" target="_blank" rel="noopener noreferrer">GitHub Pages</a>`
                      : ""
                  }
                  ${
                    jsdelivrUrl
                      ? `<a href="${escapeHtml(jsdelivrUrl)}" target="_blank" rel="noopener noreferrer">jsDelivr</a>`
                      : ""
                  }
                </div>
              `
              : `<p>公开链接会在仓库初始化 GitHub remote 或 Action 运行后自动补齐。</p>`
          }
        </article>
      `;
    })
    .join("");
}

function renderStatus(status) {
  statusText.textContent = status.message;
  statusPill.textContent = status.isAuthenticated ? "已登录" : "未登录";
  statusPill.className = status.isAuthenticated
    ? "pill pill-ready"
    : "pill pill-idle";
}

async function refreshStatus() {
  const payload = await requestJson("/api/status", {
    method: "GET",
    headers: {}
  });
  renderStatus(payload.status);
  renderImages(payload.images);
}

function renderCookieCloudConfig(payload) {
  cookieCloudHostInput.value = payload.config.host ?? "";
  cookieCloudUuidInput.value = payload.config.uuid ?? "";
  cookieCloudPasswordInput.value = payload.config.password ?? "";
  cookieCloudDomainsInput.value = (payload.config.domainKeywords ?? []).join(", ");
  cookieCloudPath.innerHTML = `配置文件：<code>${escapeHtml(payload.configPath)}</code>`;
  cookieCloudSources.textContent =
    `当前来源：host=${payload.sources.host}，uuid=${payload.sources.uuid}，password=${payload.sources.password}，domains=${payload.sources.domainKeywords}`;
  cookieCloudResult.innerHTML =
    `关键 cookie：${payload.requiredCookieNames.map((name) => `<code>${escapeHtml(name)}</code>`).join("、")}。` +
    (payload.effectiveConfig.hasPassword ? " 当前已检测到可用密码来源。" : " 当前还没有可用密码来源。");
}

async function refreshCookieCloudConfig() {
  const payload = await requestJson("/api/cookiecloud-config", {
    method: "GET",
    headers: {}
  });
  renderCookieCloudConfig(payload);
}

loginButton.addEventListener("click", async () => {
  setBusy(loginButton, true);
  try {
    await requestJson("/api/login", {
      method: "POST",
      body: "{}"
    });
    statusText.textContent = "登录浏览器已启动，请在新窗口完成扫码。";
    await refreshStatus();
  } catch (error) {
    statusText.textContent = error instanceof Error ? error.message : String(error);
  } finally {
    setBusy(loginButton, false);
  }
});

clearButton.addEventListener("click", async () => {
  setBusy(clearButton, true);
  try {
    await requestJson("/api/session/clear", {
      method: "POST",
      body: "{}"
    });
    fetchResult.textContent = "本地登录态已清理。";
    await refreshStatus();
  } catch (error) {
    fetchResult.textContent =
      error instanceof Error ? error.message : String(error);
  } finally {
    setBusy(clearButton, false);
  }
});

fetchButton.addEventListener("click", async () => {
  const appid = appidInput.value.trim();
  if (!appid) {
    fetchResult.textContent = "请先填写 appid。";
    return;
  }

  setBusy(fetchButton, true);
  fetchResult.textContent = "正在抓取图片...";

  try {
    const payload = await requestJson("/api/fetch", {
      method: "POST",
      body: JSON.stringify({ appid })
    });
    fetchResult.textContent = `已保存到 ${payload.result.relativePath}`;
    await refreshStatus();
  } catch (error) {
    fetchResult.textContent =
      error instanceof Error ? error.message : String(error);
  } finally {
    setBusy(fetchButton, false);
  }
});

cookieCloudSaveButton.addEventListener("click", async () => {
  setBusy(cookieCloudSaveButton, true);
  try {
    const payload = await requestJson("/api/cookiecloud-config", {
      method: "POST",
      body: JSON.stringify({
        host: cookieCloudHostInput.value.trim(),
        uuid: cookieCloudUuidInput.value.trim(),
        password: cookieCloudPasswordInput.value,
        domainKeywords: cookieCloudDomainsInput.value
      })
    });
    renderCookieCloudConfig(payload);
    cookieCloudResult.textContent = payload.message;
  } catch (error) {
    cookieCloudResult.textContent =
      error instanceof Error ? error.message : String(error);
  } finally {
    setBusy(cookieCloudSaveButton, false);
  }
});

appidInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    fetchButton.click();
  }
});

refreshStatus();
refreshCookieCloudConfig();
setInterval(refreshStatus, 4000);
