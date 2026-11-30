/**
 * Anime Loot Hub - Admin & Moderator Dashboard Script
 * Manages Roblox-style Loot Items, MongoDB Sync, and Strict Role Management
 */

// ==========================================
// Robot Avatar Assets & Fallback Resolver
// ==========================================
const DEFAULT_ROBOT_AVATAR = "/robot_avatar.svg";
const FALLBACK_ROBOT_B64 = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxMDAgMTAwIj4KICA8ZGVmcz4KICAgIDxsaW5lYXJHcmFkaWVudCBpZD0iYmciIHgxPSIwJSIgeTE9IjAlIiB4Mj0iMTAwJSIgeTI9IjEwMCUiPgogICAgICA8c3RvcCBvZmZzZXQ9IjAlIiBzdG9wLWNvbG9yPSIjMWUxYjRiIi8+CiAgICAgIDxzdG9wIG9mZnNldD0iMTAwJSIgc3RvcC1jb2xvcj0iIzBmMTcyYSIvPgogICAgPC9saW5lYXJHcmFkaWVudD4KICAgIDxsaW5lYXJHcmFkaWVudCBpZD0iaGYiIHgxPSIwJSIgeTE9IjAlIiB4Mj0iMTAwJSIgeTI9IjEwMCUiPgogICAgICA8c3RvcCBvZmZzZXQ9IjAlIiBzdG9wLWNvbG9yPSIjNjM2NmYxIi8+CiAgICAgIDxzdG9wIG9mZnNldD0iMTAwJSIgc3RvcC1jb2xvcj0iIzhiNWNmNiIvPgogICAgPC9saW5lYXJHcmFkaWVudD4KICA8L2RlZnM+CiAgPGNpcmNsZSBjeD0iNTAiIGN5PSI1MCIgcj0iNDgiIGZpbGw9InVybCgjYmcpIiBzdHJva2U9IiM4MThjZjgiIHN0cm9rZS13aWR0aD0iMiIvPgogIDxsaW5lIHgxPSI1MCIgeTE9IjI2IiB4Mj0iNTAiIHkyPSIxNSIgc3Ryb2tlPSIjYzdkMmZlIiBzdHJva2Utd2lkdGg9IjMiIHN0cm9rZS1saW5lY2FwPSJyb3VuZCIvPgogIDxjaXJjbGUgY3g9IjUwIiBjeT0iMTMiIHI9IjQuNSIgZmlsbD0iIzM4YmRmOCIvPgogIDxyZWN0IHg9IjE4IiB5PSI0MSIgd2lkdGg9IjYiIGhlaWdodD0iMTUiIHJ4PSIzIiBmaWxsPSIjOTRhM2I4Ii8+CiAgPHJlY3QgeD0iNzYiIHk9IjQxIiB3aWR0aD0iNiIgaGVpZ2h0PSIxNSIgcng9IjMiIGZpbGw9IiM5NGEzYjgiLz4KICA8cmVjdCB4PSIyNCIgeT0iMjciIHdpZHRoPSI1MiIgaGVpZ2h0PSI0MyIgcng9IjEyIiBmaWxsPSJ1cmwoI2hmKSIgc3Ryb2tlPSIjYTViNGZjIiBzdHJva2Utd2lkdGg9IjEuNSIvPgogIDxyZWN0IHg9IjMwIiB5PSIzNCIgd2lkdGg9IjQwIiBoZWlnaHQ9IjIyIiByeD0iNiIgZmlsbD0iIzA5MGQxNiIvPgogIDxjaXJjbGUgY3g9IjQxIiBjeT0iNDUiIHI9IjQuNSIgZmlsbD0iIzM4YmRmOCIvPgogIDxjaXJjbGUgY3g9IjQxIiBjeT0iNDUiIHI9IjIiIGZpbGw9IiNmZmZmZmYiLz4KICA8Y2lyY2xlIGN4PSI1OSIgY3k9IjQ1IiByPSI0LjUiIGZpbGw9IiMzOGJkZjgiLz4KICA8Y2lyY2xlIGN4PSI1OSIgY3k9IjQ1IiByPSIyIiBmaWxsPSIjZmZmZmZmIi8+CiAgPHJlY3QgeD0iNDIiIHk9IjU5IiB3aWR0aD0iMTYiIGhlaWdodD0iMyIgcng9IjEuNSIgZmlsbD0iIzA2YjZkNCIvPgogIDxwYXRoIGQ9Ik0gMjggNzggUSA1MCA3MiA3MiA3OCBMIDc2IDk2IFEgNTAgOTkgMjQgOTYgWiIgZmlsbD0iIzMzNDE1NSIvPgogIDxjaXJjbGUgY3g9IjUwIiBjeT0iODUiIHI9IjMiIGZpbGw9IiMzOGJkZjgiLz4KPC9zdmc+";

function resolveUserAvatar(userOrAvatar) {
  const avatar = typeof userOrAvatar === 'object' && userOrAvatar ? userOrAvatar.avatar : userOrAvatar;
  if (avatar && typeof avatar === 'string' && avatar.trim() && !avatar.includes('api.dicebear.com')) {
    return avatar.trim();
  }
  return DEFAULT_ROBOT_AVATAR;
}

// ==========================================
// State & User Session
// ==========================================
let currentUser = getCurrentUser();

function getCurrentUser() {
  try {
    const raw = localStorage.getItem("anime_loot_current_user");
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

// Function to switch roles on the fly (Admin, Moderator, User)
window.switchActiveRole = function(targetRole) {
  let user = getCurrentUser() || {};
  if (targetRole === 'admin') {
    user = {
      name: "Scripts Admin",
      fullName: "Scripts Admin",
      email: "scripts464@gmail.com",
      role: "admin",
      avatar: "/robot_avatar.svg"
    };
  } else if (targetRole === 'moderator') {
    user = {
      name: "Ahmii Mod",
      fullName: "Ahmii Mod",
      email: "ahmiimod@gmail.com",
      role: "moderator",
      avatar: "/robot_avatar.svg"
    };
  } else {
    user = {
      name: "Wolf X",
      fullName: "Wolf X",
      email: "bloxlux04@gmail.com",
      role: "user",
      avatar: "/robot_avatar.svg"
    };
  }
  localStorage.setItem("anime_loot_current_user", JSON.stringify(user));
  currentUser = user;
  showDashAlert(`Switched session to ${user.name} (${user.role.toUpperCase()})!`, "success");
  verifyRoleAndInit();
};

// ==========================================
// UI Alert Helpers
// ==========================================
function showDashAlert(message, type = "error") {
  const box = document.getElementById("dash-alert-box");
  const msg = document.getElementById("dash-alert-message");
  const icon = document.getElementById("dash-alert-icon");
  if (!box || !msg) return;

  msg.textContent = message;
  box.className = `alert-box active ${type === "success" ? "alert-success" : "alert-error"}`;

  if (icon) {
    if (type === "success") {
      icon.innerHTML = `<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"/></svg>`;
    } else {
      icon.innerHTML = `<svg viewBox="0 0 20 20" fill="currentColor"><path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"/></svg>`;
    }
  }

  box.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function hideDashAlert() {
  const box = document.getElementById("dash-alert-box");
  if (box) box.classList.remove("active");
}

// ==========================================
// Role Enforcement & Page Init
// ==========================================
function verifyRoleAndInit() {
  currentUser = getCurrentUser();
  if (!currentUser) {
    window.location.href = "/login";
    return;
  }

  const role = (currentUser.role || "user").toLowerCase();

  // STRICT ACCESS CONTROL: Standard Users are blocked from Staff Dashboard
  if (role !== "admin" && role !== "moderator") {
    window.location.href = "/";
    return;
  }

  const viewStoreBtn = document.getElementById("btn-view-store");
  if (viewStoreBtn) {
    viewStoreBtn.href = '/';
  }

  document.title = `${role === 'moderator' ? 'Moderator' : (role === 'admin' ? 'Admin' : 'Staff')} Dashboard | Anime Loot Hub`;

  // 3. Populate Topbar User Info IMMEDIATELY
  const nameEl = document.getElementById("dash-user-name");
  const emailEl = document.getElementById("dash-user-email");
  const avatarEl = document.getElementById("dash-user-avatar");
  const roleBadge = document.getElementById("current-role-badge");

  if (nameEl) nameEl.textContent = currentUser.fullName || currentUser.name || "Member";
  if (emailEl) emailEl.textContent = currentUser.email || "bloxlux04@gmail.com";
  if (avatarEl) {
    avatarEl.src = resolveUserAvatar(currentUser);
    avatarEl.onerror = () => { avatarEl.src = FALLBACK_ROBOT_B64; };
  }

  if (roleBadge) {
    roleBadge.textContent = role.toUpperCase();
    roleBadge.className = `role-pill ${role}`;
    roleBadge.title = `Authenticated Role: ${role.toUpperCase()}`;
    roleBadge.style.cursor = "default";
    roleBadge.onclick = null;
  }

  // 4. If Moderator, show restriction notices
  const modNotice = document.getElementById("moderator-notice");
  if (modNotice) {
    modNotice.style.display = (role === "moderator" || role === "user") ? "inline-flex" : "none";
  }

  // 5. Determine active tab from URL slug and switch
  const initialTab = getTabFromUrl();
  switchTab(initialTab, false);

  // Background preload pending items counter for sidebar badge
  fetch("/api/items/pending")
    .then(r => r.json())
    .then(data => {
      if (data && data.success && Array.isArray(data.items)) {
        const badgeEl = document.getElementById("review-badge-count");
        if (badgeEl) {
          badgeEl.textContent = data.items.length;
          badgeEl.style.display = data.items.length > 0 ? "inline-flex" : "none";
        }
      }
    })
    .catch(() => {});

  // Background preload pending trades counter for sidebar badge
  fetch("/api/trades?status=pending")
    .then(r => r.json())
    .then(data => {
      if (data && data.success && Array.isArray(data.trades)) {
        const badgeEl = document.getElementById("review-trades-badge-count");
        if (badgeEl) {
          badgeEl.textContent = data.trades.length;
          badgeEl.style.display = data.trades.length > 0 ? "inline-flex" : "none";
        }
      }
    })
    .catch(() => {});
}

// ==========================================
// Sidebar & Tab Navigation with Dynamic Slugs
// ==========================================
function getTabFromUrl() {
  const path = (window.location.pathname || '').toLowerCase();
  const hash = (window.location.hash || '').toLowerCase();

  if (path.includes('user-management') || path.includes('/users') || hash === '#users') {
    return 'user-management';
  }
  if (path.includes('review-trades') || path.includes('/trades') || hash === '#trades') {
    return 'review-trades';
  }
  if (path.includes('review-items') || path.includes('/reviews') || hash === '#reviews') {
    return 'review-items';
  }
  return 'item-manager';
}

function switchTab(tabName, updateHistory = true) {
  hideDashAlert();

  const navItems = document.getElementById("nav-item-manager");
  const navUsers = document.getElementById("nav-user-manager");
  const navReviews = document.getElementById("nav-review-manager");
  const navReviewTrades = document.getElementById("nav-review-trades");
  const secItems = document.getElementById("section-item-manager");
  const secUsers = document.getElementById("section-user-manager");
  const secReviews = document.getElementById("section-review-manager");
  const secReviewTrades = document.getElementById("section-trade-review-manager");

  // Deactivate all sections & tabs
  if (navItems) navItems.classList.remove("active");
  if (navUsers) navUsers.classList.remove("active");
  if (navReviews) navReviews.classList.remove("active");
  if (navReviewTrades) navReviewTrades.classList.remove("active");
  if (secItems) secItems.style.display = "none";
  if (secUsers) secUsers.style.display = "none";
  if (secReviews) secReviews.style.display = "none";
  if (secReviewTrades) secReviewTrades.style.display = "none";

  const rolePrefix = ((currentUser && currentUser.role) === 'moderator' ? 'Moderator' : 'Admin');
  let targetSlug = '/dashboard';
  let pageTitle = `${rolePrefix} Dashboard | Anime Loot Hub`;

  if (tabName === 'user-management') {
    if (navUsers) navUsers.classList.add("active");
    if (secUsers) secUsers.style.display = "block";
    targetSlug = '/dashboard/user-management';
    pageTitle = `User Management - ${rolePrefix} | Anime Loot Hub`;
    loadUsers();
  } else if (tabName === 'review-items') {
    if (navReviews) navReviews.classList.add("active");
    if (secReviews) secReviews.style.display = "block";
    targetSlug = '/dashboard/review-items';
    pageTitle = `Review Items - ${rolePrefix} | Anime Loot Hub`;
    loadPendingItems();
  } else if (tabName === 'review-trades') {
    if (navReviewTrades) navReviewTrades.classList.add("active");
    if (secReviewTrades) secReviewTrades.style.display = "block";
    targetSlug = '/dashboard/review-trades';
    pageTitle = `Review Trades - ${rolePrefix} | Anime Loot Hub`;
    loadPendingTrades();
  } else {
    if (navItems) navItems.classList.add("active");
    if (secItems) secItems.style.display = "block";
    targetSlug = '/dashboard/item-manager';
    pageTitle = `Item Manager - ${rolePrefix} | Anime Loot Hub`;
    loadItems();
  }

  document.title = pageTitle;

  // Update browser URL slug without page reload and without showing internal IDs
  if (updateHistory) {
    if (window.location.pathname !== targetSlug) {
      window.history.pushState({ tab: tabName }, pageTitle, targetSlug);
    }
  } else {
    if (window.location.pathname !== targetSlug) {
      window.history.replaceState({ tab: tabName }, pageTitle, targetSlug);
    }
  }
}

function initNavigation() {
  const navItems = document.getElementById("nav-item-manager");
  const navUsers = document.getElementById("nav-user-manager");
  const navReviews = document.getElementById("nav-review-manager");
  const navReviewTrades = document.getElementById("nav-review-trades");

  const btnMenuToggle = document.getElementById("btn-toggle-menu");
  const sidebar = document.getElementById("dash-sidebar");
  const backdrop = document.getElementById("sidebar-backdrop");

  const closeSidebarMobile = () => {
    if (sidebar) sidebar.classList.remove("open");
    if (backdrop) backdrop.classList.remove("active");
  };

  if (btnMenuToggle) {
    btnMenuToggle.addEventListener("click", () => {
      if (sidebar) sidebar.classList.toggle("open");
      if (backdrop) backdrop.classList.toggle("active");
    });
  }

  if (backdrop) {
    backdrop.addEventListener("click", closeSidebarMobile);
  }

  if (navItems) {
    navItems.addEventListener("click", (e) => {
      e.preventDefault();
      switchTab('item-manager', true);
      closeSidebarMobile();
    });
  }

  if (navUsers) {
    navUsers.addEventListener("click", (e) => {
      e.preventDefault();
      switchTab('user-management', true);
      closeSidebarMobile();
    });
  }

  if (navReviews) {
    navReviews.addEventListener("click", (e) => {
      e.preventDefault();
      switchTab('review-items', true);
      closeSidebarMobile();
    });
  }

  if (navReviewTrades) {
    navReviewTrades.addEventListener("click", (e) => {
      e.preventDefault();
      switchTab('review-trades', true);
      closeSidebarMobile();
    });
  }

  // Handle browser Back / Forward buttons seamlessly
  window.addEventListener("popstate", () => {
    const tab = getTabFromUrl();
    switchTab(tab, false);
  });

  // Logout button
  const btnLogout = document.getElementById("btn-logout");
  if (btnLogout) {
    btnLogout.addEventListener("click", () => {
      localStorage.removeItem("anime_loot_auth_token");
      localStorage.removeItem("anime_loot_current_user");
      window.location.href = "login.html";
    });
  }
}

// ==========================================
// Item Manager Logic (Roblox Items in MongoDB)
// ==========================================
async function loadItems() {
  const container = document.getElementById("items-container");
  if (!container) return;

  try {
    const token = localStorage.getItem("anime_loot_auth_token") || "";
    const res = await fetch("/api/items?status=all", {
      headers: token ? { "Authorization": `Bearer ${token}` } : {}
    });
    const data = await res.json();

    if (res.ok && data.success && Array.isArray(data.items)) {
      if (data.items.length === 0) {
        container.innerHTML = `
          <div style="grid-column: 1 / -1; text-align: center; padding: 3rem; background: rgba(14, 21, 42, 0.45); border: 1.5px dashed rgba(255, 255, 255, 0.15); border-radius: 16px;">
            <p style="font-size: 1.1rem; font-weight: 700; color: #F8FAFC;">No items currently listed.</p>
            <p style="color: #94A3B8; margin-top: 0.35rem;">Click the "+ Add New Item" button above to add your first item.</p>
          </div>`;
        return;
      }

      const isCurrentAdmin = (currentUser.role || "").toLowerCase() === "admin";

      container.innerHTML = data.items.map(item => `
        <div class="item-card-3d" data-id="${item._id}">
          <div class="item-image-wrap">
            <span class="item-rarity-badge">${escapeHtml(item.rarity || "Legendary")}</span>
            <img class="item-image" src="${escapeHtml(item.image || item.imageUrl || '/logo.png')}" alt="${escapeHtml(item.name)}" onerror="this.src='/logo.png';">
          </div>
          <div class="item-card-body">
            <span class="item-category-tag">${escapeHtml(item.category || "Pet")} &bull; Demand: ${escapeHtml(item.demand || "High")}</span>
            <h3 class="item-name">${escapeHtml(item.name)}</h3>
            
            <div class="item-value-box">
              <span class="item-value-label">Trading Value</span>
              <span class="item-value-num">💎 ${Number(item.value || 0).toLocaleString()}</span>
            </div>

            <div class="item-card-actions">
              ${isCurrentAdmin ? `
                <button type="button" class="btn-delete-item" onclick="deleteItem('${item._id}', '${escapeHtml(item.name)}')">
                  Delete Item
                </button>
              ` : `
                <button type="button" class="btn-delete-item" style="opacity: 0.5; cursor: not-allowed;" title="Admin permission required to delete store items" disabled>
                  Admin Only
                </button>
              `}
            </div>
          </div>
        </div>
      `).join("");
    } else {
      container.innerHTML = `<p style="color: #64748B;">Could not load items.</p>`;
    }
  } catch (err) {
    console.error("Error loading items:", err);
    container.innerHTML = `<p style="color: #64748B;">Network error fetching items.</p>`;
  }
}

// Global Delete Item Handler
window.deleteItem = async function (itemId, itemName) {
  if ((currentUser.role || "").toLowerCase() !== "admin") {
    alert("Permission Denied: Only Admin accounts can delete store items.");
    return;
  }
  if (!confirm(`Are you sure you want to delete "${itemName}"?`)) return;

  try {
    const res = await fetch(`/api/items/${itemId}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requesterRole: currentUser.role
      })
    });

    const data = await res.json();
    if (res.ok && data.success) {
      showDashAlert(`Item "${itemName}" removed successfully.`, "success");
      loadItems();
    } else {
      showDashAlert(data.error || "Failed to delete item.");
    }
  } catch (err) {
    showDashAlert("Network error while deleting item.");
  }
};

// Modal: Add Item Popup
function initAddItemModal() {
  const modal = document.getElementById("modal-add-item");
  const btnOpen = document.getElementById("btn-open-add-item-modal");
  const btnClose = document.getElementById("btn-close-item-modal");
  const form = document.getElementById("form-add-item");

  if (!modal || !btnOpen || !form) return;

  btnOpen.addEventListener("click", () => {
    modal.classList.add("active");
    form.reset();
    document.getElementById("item-name")?.focus();
  });

  const closeModal = () => modal.classList.remove("active");
  if (btnClose) btnClose.addEventListener("click", closeModal);

  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  // Submit Add Item Form (Serialized)
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideDashAlert();

    const formData = new FormData(form);
    const payload = {
      name: formData.get("name")?.toString().trim(),
      image: formData.get("image")?.toString().trim(),
      value: Number(formData.get("value")),
      category: formData.get("category"),
      rarity: formData.get("rarity"),
      demand: formData.get("demand"),
      requesterRole: currentUser.role,
      submittedByEmail: currentUser.email || "",
      createdBy: currentUser.fullName || currentUser.email
    };

    if (!payload.name || !payload.image || !payload.value) {
      alert("Please fill all required fields.");
      return;
    }

    try {
      const res = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await res.json();
      if (res.ok && data.success) {
        closeModal();
        showDashAlert(`Item "${payload.name}" added successfully!`, "success");
        loadItems();
      } else {
        alert(data.error || "Could not add item.");
      }
    } catch (err) {
      alert("Network error communicating with server.");
    }
  });
}

// ==========================================
// User Management Logic (MongoDB user_crud_db)
// ==========================================
async function loadUsers() {
  const tbody = document.getElementById("users-table-body");
  if (!tbody) return;

  try {
    const res = await fetch("/api/users");
    const data = await res.json();

    if (res.ok && data.success && Array.isArray(data.users)) {
      if (data.users.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 2rem;">No registered users found.</td></tr>`;
        return;
      }

      const isCurrentAdmin = (currentUser.role || "").toLowerCase() === "admin";

      tbody.innerHTML = data.users.map(u => {
        const isUserActive = u.isActive !== false;
        const userAvatar = resolveUserAvatar(u);
        const joinedDate = u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "Recent";

        // Admin can change role in 1 click; Moderator sees static badge
        const roleCellHtml = isCurrentAdmin
          ? `
            <select onchange="changeUserRole('${u._id}', this.value)" class="role-pill ${(u.role || "user").toLowerCase()}" style="cursor: pointer; outline: none; font-family: inherit;">
              <option value="user" ${(u.role || "user") === 'user' ? 'selected' : ''}>USER</option>
              <option value="moderator" ${(u.role || "user") === 'moderator' ? 'selected' : ''}>MODERATOR</option>
              <option value="admin" ${(u.role || "user") === 'admin' ? 'selected' : ''}>ADMIN</option>
            </select>`
          : `<span class="role-pill ${(u.role || "user").toLowerCase()}">${(u.role || "user").toUpperCase()}</span>`;

        // Admin has full delete button; Moderator has disabled button with restricted tooltip
        const actionHtml = isCurrentAdmin
          ? `
            <div class="table-actions">
              <button type="button" class="btn-table-action" onclick="toggleUserStatus('${u._id}', ${isUserActive})">
                ${isUserActive ? "Block" : "Unblock"}
              </button>
              <button type="button" class="btn-table-action delete" onclick="deleteUser('${u._id}', '${escapeHtml(u.email)}')">
                Delete
              </button>
            </div>`
          : `
            <div class="table-actions" title="Moderators cannot delete users">
              <button type="button" class="btn-table-action disabled">
                Admin Only
              </button>
            </div>`;

        return `
          <tr>
            <td>
              <div class="user-cell">
                <img class="user-table-avatar" src="${escapeHtml(userAvatar)}" onerror="this.onerror=null; this.src='${FALLBACK_ROBOT_B64}';" alt="${escapeHtml(u.name || "User")}">
                <div>
                  <strong>${escapeHtml(u.name || "Member")}</strong>
                </div>
              </div>
            </td>
            <td>${escapeHtml(u.email || "")}</td>
            <td>${roleCellHtml}</td>
            <td>
              <span class="status-badge ${isUserActive ? "active" : "blocked"}">
                ${isUserActive ? "Active" : "Blocked"}
              </span>
            </td>
            <td>${escapeHtml(joinedDate)}</td>
            <td>${actionHtml}</td>
          </tr>
        `;
      }).join("");
    } else {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color: #64748B;">Could not load users.</td></tr>`;
    }
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color: #64748B;">Network error fetching users.</td></tr>`;
  }
}

// Global Delete User Handler (Admin Only)
window.deleteUser = async function (userId, userEmail) {
  // Client check
  if ((currentUser.role || "").toLowerCase() !== "admin") {
    alert("Permission Denied: Only Admin accounts can delete users.");
    return;
  }

  if (!confirm(`Are you sure you want to permanently delete user "${userEmail}"?`)) return;

  try {
    const res = await fetch(`/api/users/${userId}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requesterRole: currentUser.role,
        requesterEmail: currentUser.email
      })
    });

    const data = await res.json();
    if (res.ok && data.success) {
      showDashAlert(`User ${userEmail} deleted successfully.`, "success");
      loadUsers();
    } else {
      showDashAlert(data.error || "Could not delete user.");
    }
  } catch (err) {
    showDashAlert("Network error while deleting user.");
  }
};

// Global Toggle User Active/Blocked Status (Admin Only)
window.toggleUserStatus = async function (userId, currentActive) {
  if ((currentUser.role || "").toLowerCase() !== "admin") {
    alert("Permission Denied: Only Admin can change user status.");
    return;
  }

  try {
    const res = await fetch(`/api/users/${userId}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requesterRole: currentUser.role,
        requesterEmail: currentUser.email,
        isActive: !currentActive
      })
    });

    const data = await res.json();
    if (res.ok && data.success) {
      showDashAlert(currentActive ? "User has been BLOCKED and access revoked." : "User has been UNBLOCKED and activated.", "success");
      loadUsers();
    } else {
      showDashAlert(data.error || "Failed to update status.");
    }
  } catch (err) {
    showDashAlert("Network error updating user status.");
  }
};

// Global Change User Role (Admin Only)
window.changeUserRole = async function (userId, newRole) {
  if ((currentUser.role || "").toLowerCase() !== "admin") {
    alert("Permission Denied: Only Admin can change user roles.");
    return;
  }

  try {
    const res = await fetch(`/api/users/${userId}/role`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role: newRole,
        newRole: newRole,
        requesterRole: currentUser.role
      })
    });

    const data = await res.json();
    if (res.ok && data.success) {
      showDashAlert(`Role updated to ${newRole.toUpperCase()}!`, "success");
      loadUsers();
    } else {
      showDashAlert(data.error || "Failed to update role.");
      loadUsers();
    }
  } catch (err) {
    showDashAlert("Network error updating user role.");
  }
};

// ==========================================
// Review Items Manager (Pending User Submissions)
// ==========================================
async function loadPendingItems() {
  const container = document.getElementById("pending-items-container");
  const badgeEl = document.getElementById("review-badge-count");
  const bannerCountEl = document.getElementById("review-banner-count");

  try {
    const res = await fetch("/api/items/pending");
    const data = await res.json();

    const pendingCount = (res.ok && data.success && Array.isArray(data.items)) ? data.items.length : 0;

    // Update Counter Badges
    if (badgeEl) {
      badgeEl.textContent = pendingCount;
      badgeEl.style.display = pendingCount > 0 ? "inline-flex" : "none";
    }
    if (bannerCountEl) {
      bannerCountEl.textContent = `${pendingCount} Pending`;
    }

    if (!container) return;

    if (res.ok && data.success && Array.isArray(data.items)) {
      if (data.items.length === 0) {
        container.innerHTML = `
          <div style="grid-column: 1 / -1; text-align: center; padding: 3.5rem 1.5rem; background: rgba(14, 21, 42, 0.45); border: 1.5px dashed rgba(255, 255, 255, 0.15); border-radius: 16px;">
            <div style="font-size: 2.5rem; margin-bottom: 0.5rem;">🎉</div>
            <p style="font-size: 1.15rem; font-weight: 800; color: #F8FAFC;">No items pending review!</p>
            <p style="color: #94A3B8; margin-top: 0.35rem; font-size: 0.9rem;">Whenever a user posts a new item from the store, it will appear here for your approval.</p>
          </div>`;
        return;
      }

      container.innerHTML = data.items.map(item => {
        const submittedDate = item.createdAt ? new Date(item.createdAt).toLocaleString() : "Just now";
        const submitter = item.submittedByEmail || item.createdBy || "Community User";

        return `
          <div class="item-card-3d" data-id="${item._id}" style="border: 1.5px solid #F59E0B; box-shadow: 0 4px 16px rgba(245, 158, 11, 0.12);">
            <div class="item-image-wrap">
              <span class="item-rarity-badge" style="background: rgba(245, 158, 11, 0.95);">${escapeHtml(item.rarity || "Legendary")}</span>
              <img class="item-image" src="${escapeHtml(item.image || item.imageUrl)}" alt="${escapeHtml(item.name)}" onerror="this.src='https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=400';">
            </div>
            <div class="item-card-body">
              <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; margin-bottom: 0.4rem;">
                <span class="item-category-tag">${escapeHtml(item.category || "Pet")} &bull; Demand: ${escapeHtml(item.demand || "High")}</span>
                <span style="font-size: 0.65rem; font-weight: 800; color: #D97706; background: #FEF3C7; padding: 0.15rem 0.45rem; border-radius: 4px;">PENDING</span>
              </div>
              <h3 class="item-name">${escapeHtml(item.name)}</h3>
              
              <div class="item-value-box">
                <span class="item-value-label">Proposed Value</span>
                <span class="item-value-num">💎 ${Number(item.value || 0).toLocaleString()}</span>
              </div>

              <div style="font-size: 0.75rem; color: #64748B; background: #F8FAFC; border: 1px solid #E2E8F0; padding: 0.5rem 0.65rem; border-radius: 8px; margin-bottom: 0.75rem;">
                <div><strong>Submitted by:</strong> <span style="color: #0F172A;">${escapeHtml(submitter)}</span></div>
                <div style="margin-top: 0.2rem;"><strong>Time:</strong> ${escapeHtml(submittedDate)}</div>
              </div>

              <div class="item-card-actions" style="display: flex; gap: 0.5rem;">
                <button type="button" class="btn-approve-item" onclick="approvePendingItem('${item._id}', '${escapeHtml(item.name)}')">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                  Approve &amp; Publish
                </button>
                <button type="button" class="btn-reject-item" onclick="rejectPendingItem('${item._id}', '${escapeHtml(item.name)}')">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                  Reject
                </button>
              </div>
            </div>
          </div>
        `;
      }).join("");
    } else {
      if (container) container.innerHTML = `<p style="color: #64748B;">Could not load pending items.</p>`;
    }
  } catch (err) {
    console.error("Error loading pending items:", err);
    if (container) container.innerHTML = `<p style="color: #64748B;">Network error loading pending items.</p>`;
  }
}

// Global Approve Handler
window.approvePendingItem = async function (itemId, itemName) {
  if (!confirm(`Are you sure you want to approve "${itemName}"?\n\nThis will instantly publish the item to the public store catalog.`)) return;

  try {
    const res = await fetch(`/api/items/${itemId}/approve`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requesterRole: currentUser.role,
        requesterEmail: currentUser.email
      })
    });

    const data = await res.json();
    if (res.ok && data.success) {
      showDashAlert(`Item "${itemName}" approved and published to the live store!`, "success");
      loadPendingItems();
      loadItems(); // update item count / store manager list
    } else {
      showDashAlert(data.error || "Failed to approve item.");
    }
  } catch (err) {
    showDashAlert("Network error while approving item.");
  }
};

// Global Reject Handler
window.rejectPendingItem = async function (itemId, itemName) {
  if (!confirm(`Are you sure you want to reject "${itemName}"?\n\nThis item will be permanently removed.`)) return;

  try {
    const res = await fetch(`/api/items/${itemId}/reject`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requesterRole: currentUser.role,
        requesterEmail: currentUser.email
      })
    });

    const data = await res.json();
    if (res.ok && data.success) {
      showDashAlert(`Item "${itemName}" has been rejected and removed.`, "success");
      loadPendingItems();
    } else {
      showDashAlert(data.error || "Failed to reject item.");
    }
  } catch (err) {
    showDashAlert("Network error while rejecting item.");
  }
};

// ==========================================
// Review Community Trades Logic (Admin & Moderator Moderation)
// ==========================================
async function loadPendingTrades() {
  const container = document.getElementById("pending-trades-container");
  const badgeEl = document.getElementById("review-trades-badge-count");
  const bannerCountEl = document.getElementById("review-trades-banner-count");

  try {
    const res = await fetch("/api/trades?status=pending");
    const data = await res.json();

    const pendingCount = (res.ok && data.success && Array.isArray(data.trades)) ? data.trades.length : 0;

    // Update Counter Badges
    if (badgeEl) {
      badgeEl.textContent = pendingCount;
      badgeEl.style.display = pendingCount > 0 ? "inline-flex" : "none";
    }
    if (bannerCountEl) {
      bannerCountEl.textContent = `${pendingCount} Pending`;
    }

    if (!container) return;

    if (res.ok && data.success && Array.isArray(data.trades)) {
      if (data.trades.length === 0) {
        container.innerHTML = `
          <div style="grid-column: 1 / -1; text-align: center; padding: 3.5rem 1.5rem; background: rgba(14, 21, 42, 0.45); border: 1.5px dashed rgba(255, 255, 255, 0.15); border-radius: 16px; backdrop-filter: blur(12px);">
            <div style="font-size: 2.5rem; margin-bottom: 0.5rem;">🎉</div>
            <p style="font-size: 1.15rem; font-weight: 800; color: #F8FAFC;">No trades pending review!</p>
            <p style="color: #94A3B8; margin-top: 0.35rem; font-size: 0.9rem;">Whenever a user posts a trade proposal, it will wait here for Admin or Moderator review before going live.</p>
          </div>`;
        return;
      }

      const isAdmin = currentUser && currentUser.role === 'admin';

      container.innerHTML = data.trades.map(trade => {
        const submittedDate = trade.createdAt ? new Date(trade.createdAt).toLocaleString() : "Just now";
        const creatorName = trade.creatorName || "Community Trader";
        const creatorEmail = trade.creatorEmail || "N/A";
        const creatorRole = (trade.creatorRole || "user").toLowerCase();
        const calc = trade.calculation || { status: 'FAIR', diffValue: 0, diffPercent: 0, summary: 'Fair Trade' };

        const statusBadgeClass = calc.status === 'WIN' ? 'status-win' : (calc.status === 'LOSS' ? 'status-loss' : 'status-fair');
        const statusLabel = calc.status === 'WIN' ? '🟢 WIN / PROFIT' : (calc.status === 'LOSS' ? '🔴 OVERPAY / LOSS' : '🔵 FAIR TRADE');

        return `
          <div class="pending-trade-card" data-trade-id="${escapeHtml(trade.tradeId)}">
            <!-- Trade Card Header -->
            <div class="pending-trade-header">
              <div class="pending-trade-user">
                <img class="pending-trade-avatar" src="${resolveUserAvatar(trade.creatorAvatar || trade)}" alt="${escapeHtml(creatorName)}" onerror="this.src='${FALLBACK_ROBOT_B64}';">
                <div>
                  <div style="display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap;">
                    <span class="pending-trade-user-name">${escapeHtml(creatorName)}</span>
                    <span class="role-pill ${escapeHtml(creatorRole)}">${escapeHtml(creatorRole.toUpperCase())}</span>
                    <span style="font-size: 0.65rem; font-weight: 800; color: #D97706; background: #FEF3C7; padding: 0.15rem 0.45rem; border-radius: 4px;">PENDING REVIEW</span>
                  </div>
                  <div class="pending-trade-user-meta">
                    <span>${escapeHtml(creatorEmail)}</span> &bull; <span>${escapeHtml(submittedDate)}</span> &bull; <span>ID: <code>${escapeHtml(trade.tradeId)}</code></span>
                  </div>
                </div>
              </div>
              <div class="feed-card-badge ${statusBadgeClass}">
                ${statusLabel}
              </div>
            </div>

            <!-- Trade Offer Body: Give vs Want -->
            <div class="pending-trade-body">
              <!-- Give Side -->
              <div class="pending-trade-side give">
                <div class="pending-side-title">
                  <span>OFFERING (YOU GIVE)</span>
                  <span class="pending-side-total">💎 ${(Number(trade.giveTotalValue) || 0).toLocaleString()}</span>
                </div>
                <div class="pending-items-list">
                  ${(trade.giveItems && trade.giveItems.length > 0) ? trade.giveItems.map(item => `
                    <div class="pending-item-chip" title="${escapeHtml(item.name)} (💎 ${(Number(item.value) || 0).toLocaleString()})">
                      <img src="${item.image || '/logo.png'}" alt="${escapeHtml(item.name)}" onerror="this.src='/logo.png';">
                      <div class="pending-item-info">
                        <span class="pending-item-name">${escapeHtml(item.name)}</span>
                        <span class="pending-item-val">💎 ${(Number(item.value) || 0).toLocaleString()}</span>
                      </div>
                    </div>
                  `).join('') : '<span style="color: #64748B; font-size: 0.8rem;">No items</span>'}
                </div>
              </div>

              <!-- Center Exchange Arrow -->
              <div class="pending-exchange-icon">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4"></path></svg>
              </div>

              <!-- Want Side -->
              <div class="pending-trade-side want">
                <div class="pending-side-title">
                  <span>WANTING (YOU WANT)</span>
                  <span class="pending-side-total">💎 ${(Number(trade.wantTotalValue) || 0).toLocaleString()}</span>
                </div>
                <div class="pending-items-list">
                  ${(trade.wantItems && trade.wantItems.length > 0) ? trade.wantItems.map(item => `
                    <div class="pending-item-chip" title="${escapeHtml(item.name)} (💎 ${(Number(item.value) || 0).toLocaleString()})">
                      <img src="${item.image || '/logo.png'}" alt="${escapeHtml(item.name)}" onerror="this.src='/logo.png';">
                      <div class="pending-item-info">
                        <span class="pending-item-name">${escapeHtml(item.name)}</span>
                        <span class="pending-item-val">💎 ${(Number(item.value) || 0).toLocaleString()}</span>
                      </div>
                    </div>
                  `).join('') : '<span style="color: #64748B; font-size: 0.8rem;">No items</span>'}
                </div>
              </div>
            </div>

            <!-- Value Calculation Bar & Note -->
            <div class="pending-trade-info-row">
              <div class="pending-calc-summary">
                <strong>Analysis:</strong> ${escapeHtml(calc.summary || 'Fair Trade')}
                <span style="opacity: 0.85; margin-left: 0.4rem;">(Diff: ${calc.diffValue >= 0 ? '+' : ''}${(Number(calc.diffValue) || 0).toLocaleString()} / ${calc.diffPercent >= 0 ? '+' : ''}${calc.diffPercent || 0}%)</span>
              </div>
              ${trade.note ? `
                <div class="pending-trade-note">
                  <span>💬 "${escapeHtml(trade.note)}"</span>
                </div>
              ` : ''}
            </div>

            <!-- Review Actions: Admin & Mod can Approve/Reject. ONLY Admin can Delete! -->
            <div class="pending-trade-actions">
              <button type="button" class="btn-approve-item" onclick="approvePendingTrade('${escapeHtml(trade.tradeId)}', '${escapeHtml(creatorName)}')">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                Accept &amp; Publish
              </button>
              <button type="button" class="btn-reject-item" onclick="rejectPendingTrade('${escapeHtml(trade.tradeId)}', '${escapeHtml(creatorName)}')">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                Reject
              </button>

              ${isAdmin ? `
                <button type="button" class="btn-delete-trade-admin" onclick="deleteTradeAdmin('${escapeHtml(trade.tradeId)}')">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                  Delete Trade
                </button>
              ` : `
                <div class="mod-locked-pill" title="Access Restriction: Only Admin can delete trades from the database. Moderators can only Accept or Reject trade reviews.">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
                  <span>Delete Locked (Admin Only)</span>
                </div>
              `}
            </div>
          </div>
        `;
      }).join("");
    } else {
      if (container) container.innerHTML = `<p style="color: #94A3B8;">Could not load pending trades.</p>`;
    }
  } catch (err) {
    console.error("Error loading pending trades:", err);
    if (container) container.innerHTML = `<p style="color: #EF4444;">Network error loading pending trades.</p>`;
  }
}

// Global Approve Trade Handler (Admin & Moderator)
window.approvePendingTrade = async function (tradeId, creatorName) {
  if (!confirm(`Are you sure you want to approve trade "${tradeId}" by ${creatorName}?\n\nThis will instantly broadcast the trade live to the community trade floor!`)) return;

  try {
    const res = await fetch(`/api/trades/${tradeId}/approve`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requesterRole: currentUser.role,
        requesterEmail: currentUser.email
      })
    });

    const data = await res.json();
    if (res.ok && data.success) {
      showDashAlert(`Trade ${tradeId} approved and published live to Community Floor!`, "success");
      loadPendingTrades();
    } else {
      showDashAlert(data.error || "Failed to approve trade.");
    }
  } catch (err) {
    showDashAlert("Network error while approving trade.");
  }
};

// Global Reject Trade Handler (Admin & Moderator)
window.rejectPendingTrade = async function (tradeId, creatorName) {
  if (!confirm(`Are you sure you want to reject trade "${tradeId}" by ${creatorName}?`)) return;

  try {
    const res = await fetch(`/api/trades/${tradeId}/reject`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requesterRole: currentUser.role,
        requesterEmail: currentUser.email
      })
    });

    const data = await res.json();
    if (res.ok && data.success) {
      showDashAlert(`Trade ${tradeId} rejected and removed from review queue.`, "success");
      loadPendingTrades();
    } else {
      showDashAlert(data.error || "Failed to reject trade.");
    }
  } catch (err) {
    showDashAlert("Network error while rejecting trade.");
  }
};

// Global Delete Trade Handler (Strictly Admin Only)
window.deleteTradeAdmin = async function (tradeId) {
  if (currentUser && currentUser.role !== 'admin') {
    showDashAlert("Access Denied: Only Admin can delete trades from the database! Moderators can only Accept or Reject trade reviews.");
    return;
  }

  if (!confirm(`ADMIN ACTION: Permanently delete trade "${tradeId}" from the database?`)) return;

  try {
    const res = await fetch(`/api/trades/${tradeId}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        requesterRole: currentUser.role,
        requesterEmail: currentUser.email
      })
    });

    const data = await res.json();
    if (res.ok && data.success) {
      showDashAlert(`Trade ${tradeId} permanently deleted from database.`, "success");
      loadPendingTrades();
    } else {
      showDashAlert(data.error || "Failed to delete trade.");
    }
  } catch (err) {
    showDashAlert("Network error while deleting trade.");
  }
};

window.loadPendingTrades = loadPendingTrades;

// Security helper
function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// ==========================================
// Initialization
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  verifyRoleAndInit();
  initNavigation();
  initAddItemModal();
});

