(function (global) {
  "use strict";

  const API_BASE_URL = "https://multi-app-api.saisathomevongvilay.workers.dev";

  async function parseJsonSafe(res) {
    return await res.json().catch(() => ({}));
  }

  function buildAuthHeaders(token) {
    const cleanToken = typeof token === "string" ? token.trim() : "";
    if (!cleanToken) {
      throw new Error("ກະລຸນາໃສ່ ADMIN_TOKEN ກ່ອນ");
    }
    return {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${cleanToken}`,
      "X-Admin-Token": cleanToken,
    };
  }

  /**
   * ດຶງຂໍ້ມູນຕາມຊື່ແອັບ (GET /api/items?app=...)
   * @param {string} app - "store" | "learning" | "dorm"
   */
  async function getItems(app) {
    const url = `${API_BASE_URL}/api/items?app=${encodeURIComponent(app)}`;
    const res = await fetch(url, { cache: "no-store" });
    const data = await parseJsonSafe(res);
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  }

  /**
   * ເພີ່ມຂໍ້ມູນໃໝ່ (POST /api/items?app=...)
   */
  async function createItem(app, payload, token) {
    const url = `${API_BASE_URL}/api/items?app=${encodeURIComponent(app)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: buildAuthHeaders(token),
      cache: "no-store",
      body: JSON.stringify(payload),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  }

  /**
   * ແກ້ໄຂຂໍ້ມູນ (PUT /api/items/:id?app=...)
   */
  async function updateItem(app, id, payload, token) {
    const url = `${API_BASE_URL}/api/items/${encodeURIComponent(id)}?app=${encodeURIComponent(app)}`;
    const res = await fetch(url, {
      method: "PUT",
      headers: buildAuthHeaders(token),
      cache: "no-store",
      body: JSON.stringify(payload),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  }

  /**
   * ລົບຂໍ້ມູນ (DELETE /api/items/:id?app=...)
   */
  async function deleteItem(app, id, token) {
    const url = `${API_BASE_URL}/api/items/${encodeURIComponent(id)}?app=${encodeURIComponent(app)}`;
    const res = await fetch(url, {
      method: "DELETE",
      headers: buildAuthHeaders(token),
      cache: "no-store",
    });
    const data = await parseJsonSafe(res);
    if (!res.ok) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    return data;
  }

  /**
   * ຊ່ວຍສະແດງລາຍການແບບປ້ອງກັນ XSS (ໃຊ້ createElement + textContent)
   */
  function renderItemsSafe(container, items, options = {}) {
    if (!container) return;
    container.replaceChildren();

    const emptyText = options.emptyText || "ຍັງບໍ່ມີຂໍ້ມູນໃນແອັບນີ້";
    if (!Array.isArray(items) || items.length === 0) {
      const emptyEl = document.createElement("p");
      emptyEl.textContent = emptyText;
      container.appendChild(emptyEl);
      return;
    }

    const fragment = document.createDocumentFragment();
    for (const item of items) {
      const card = document.createElement("article");
      card.className = options.cardClass || "card";

      const titleEl = document.createElement("h3");
      titleEl.textContent = item.title ?? "";

      const detailEl = document.createElement("p");
      detailEl.textContent = item.detail ?? "";

      const metaEl = document.createElement("div");
      metaEl.className = options.metaClass || "meta";
      const timeText = item.updatedAt || item.createdAt || "";
      metaEl.textContent = timeText ? `ອັບເດດ: ${timeText}` : "";

      card.append(titleEl, detailEl);
      if (metaEl.textContent) {
        card.appendChild(metaEl);
      }

      if (typeof options.onRenderCard === "function") {
        options.onRenderCard(card, item);
      }

      fragment.appendChild(card);
    }

    container.appendChild(fragment);
  }

  global.MultiAppApi = {
    API_BASE_URL,
    getItems,
    createItem,
    updateItem,
    deleteItem,
    renderItemsSafe,
  };
})(window);
