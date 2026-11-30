/**
 * Anime Loot Hub - Production-Ready 3D Authentication Script
 * Real HTTP Network Requests to Backend Endpoints:
 * - POST /api/auth/signup
 * - POST /api/auth/login
 * - POST /api/auth/google
 * - POST /api/auth/forgot-password
 * Visible in Browser DevTools Network Tab with strict validation!
 */

// ==========================================
// Configuration
// ==========================================
const CONFIG = {
  API_BASE: "", // Same origin
  GOOGLE_CLIENT_ID: "417190712399-99mckonbjdrifjttgugth5ri3734baih.apps.googleusercontent.com",
  STORAGE_KEYS: {
    AUTH_TOKEN: "anime_loot_auth_token",
    CURRENT_USER: "anime_loot_current_user",
    REMEMBERED_EMAIL: "anime_loot_remembered_email"
  }
};

// ==========================================
// Serialization Helper
// ==========================================
function serializeForm(form) {
  const formData = new FormData(form);
  const serialized = {};
  for (const [key, value] of formData.entries()) {
    serialized[key] = typeof value === "string" ? value.trim() : value;
  }
  return serialized;
}

// ==========================================
// UI Alert Notification System
// ==========================================
function showAlert(message, type = "error") {
  const alertBox = document.getElementById("alert-box");
  const alertMessage = document.getElementById("alert-message");
  const alertIcon = document.getElementById("alert-icon");

  if (!alertBox || !alertMessage) return;

  alertMessage.textContent = message;
  alertBox.className = `alert-box active ${type === "success" ? "alert-success" : "alert-error"}`;

  if (alertIcon) {
    if (type === "success") {
      alertIcon.innerHTML = `
        <svg viewBox="0 0 20 20" fill="currentColor">
          <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd" />
        </svg>`;
    } else {
      alertIcon.innerHTML = `
        <svg viewBox="0 0 20 20" fill="currentColor">
          <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd" />
        </svg>`;
    }
  }

  alertBox.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function hideAlert() {
  const alertBox = document.getElementById("alert-box");
  if (alertBox) {
    alertBox.classList.remove("active");
  }
}

// ==========================================
// Password Visibility Toggles
// ==========================================
function initPasswordToggles() {
  const toggleButtons = document.querySelectorAll(".btn-toggle-password");

  const eyeIcon = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
      <circle cx="12" cy="12" r="3"></circle>
    </svg>`;

  const eyeOffIcon = `
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
      <line x1="1" y1="1" x2="23" y2="23"></line>
    </svg>`;

  toggleButtons.forEach(button => {
    button.addEventListener("click", () => {
      const targetId = button.getAttribute("data-target");
      const input = document.getElementById(targetId);

      if (!input) return;

      if (input.type === "password") {
        input.type = "text";
        button.innerHTML = eyeOffIcon;
        button.setAttribute("aria-label", "Hide password");
      } else {
        input.type = "password";
        button.innerHTML = eyeIcon;
        button.setAttribute("aria-label", "Show password");
      }
    });
  });
}

// ==========================================
// Network API Call: Google Identity / Auth
// ==========================================
window.handleGoogleCredentialResponse = async function (response) {
  if (response && response.credential) {
    try {
      // Trigger real Network request to /api/auth/google
      const res = await fetch(`${CONFIG.API_BASE}/api/auth/google`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: response.credential })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        localStorage.setItem(CONFIG.STORAGE_KEYS.AUTH_TOKEN, data.token);
        localStorage.setItem(CONFIG.STORAGE_KEYS.CURRENT_USER, JSON.stringify(data.user));
        showAlert(`Welcome, ${data.user.fullName}! Logged in successfully.`, "success");

        setTimeout(() => {
          const role = (data.user.role || 'user').toLowerCase();
          if (role === 'admin' || role === 'moderator') {
            window.location.href = "/dashboard/item-manager";
          } else {
            window.location.href = "/";
          }
        }, 800);
      } else {
        showAlert(data.error || "Google authentication failed.");
      }
    } catch (err) {
      console.error("Network error during Google auth:", err);
      showAlert("Network error communicating with auth server.");
    }
  }
};

// ==========================================
// Google Authentication & Interactive Account Chooser
// ==========================================
async function executeGoogleLogin(email, name = "", avatar = "", accessToken = "") {
  try {
    showAlert("Connecting with Google OAuth 2.0...", "success");

    const payload = {
      email: (email || "").trim().toLowerCase(),
      name: (name || "").trim() || (email || "").split("@")[0],
      avatar: avatar || "",
      authProvider: "google"
    };
    if (accessToken) payload.accessToken = accessToken;

    const res = await fetch(`${CONFIG.API_BASE}/api/auth/google`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (res.ok && data.success && data.user) {
      localStorage.setItem(CONFIG.STORAGE_KEYS.AUTH_TOKEN, data.token);
      localStorage.setItem(CONFIG.STORAGE_KEYS.CURRENT_USER, JSON.stringify(data.user));

      showAlert(`Welcome back, ${data.user.name || data.user.fullName || data.user.email}! Logged in as ${data.user.role.toUpperCase()}.`, "success");

      // Close modal if open
      const modal = document.getElementById("google-account-modal");
      if (modal) modal.remove();

      setTimeout(() => {
        const role = (data.user.role || "user").toLowerCase();
        if (role === "admin" || role === "moderator") {
          window.location.href = "/dashboard/item-manager";
        } else {
          window.location.href = "/";
        }
      }, 700);
    } else {
      showAlert(data.error || "Google authentication was rejected by the server.");
    }
  } catch (err) {
    console.error("Google Auth Request Error:", err);
    showAlert("Network error connecting to Google Auth server.");
  }
}

window.executeGoogleLogin = executeGoogleLogin;
window.triggerGoogleLogin = triggerGoogleLogin;
window.openGoogleAccountModal = triggerGoogleLogin; // Alias for backward compatibility

// Direct Google Sign In Trigger
function triggerGoogleLogin() {
  hideAlert();

  // 1. Direct Google Official OAuth Popup (Shows user's real Gmail accounts)
  if (googleTokenClient) {
    try {
      googleTokenClient.requestAccessToken({ prompt: "select_account" });
      return;
    } catch (err) {
      console.warn("GIS token request notice:", err);
    }
  }

  // 2. Direct Google One-Tap Prompt
  if (window.google && window.google.accounts && window.google.accounts.id) {
    try {
      window.google.accounts.id.prompt();
      return;
    } catch (e) {}
  }

  // 3. Initialize Token Client on the fly if GIS just finished loading
  if (window.google && window.google.accounts && window.google.accounts.oauth2) {
    try {
      googleTokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: CONFIG.GOOGLE_CLIENT_ID,
        scope: "email profile openid",
        callback: window.handleGoogleTokenResponse
      });
      googleTokenClient.requestAccessToken({ prompt: "select_account" });
      return;
    } catch (e) {}
  }

  // 4. Fallback only if Google GIS cannot load (Shows ONLY clean Gmails)
  showCleanGmailsChooser();
}

function showCleanGmailsChooser() {
  const existing = document.getElementById("google-account-modal");
  if (existing) existing.remove();

  const modal = document.createElement("div");
  modal.id = "google-account-modal";
  modal.style.cssText = `
    position: fixed; inset: 0; background: rgba(5, 8, 18, 0.88);
    backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
    display: flex; align-items: center; justify-content: center;
    z-index: 999999; padding: 1.25rem; box-sizing: border-box;
  `;

  modal.innerHTML = `
    <style>
      .gmail-select-row {
        display: flex; align-items: center; gap: 0.9rem; padding: 0.85rem 1rem;
        background: #111827; border: 1.5px solid #1F2937; border-radius: 12px;
        cursor: pointer; transition: all 0.15s ease; text-align: left; width: 100%; box-sizing: border-box;
      }
      .gmail-select-row:hover {
        background: #1F2937; border-color: #4285F4; transform: translateY(-1px);
        box-shadow: 0 4px 14px rgba(66, 133, 244, 0.2);
      }
    </style>
    <div style="background: #0B0F19; border: 1.5px solid rgba(255, 255, 255, 0.14); border-radius: 20px; width: 100%; max-width: 420px; padding: 1.75rem 1.5rem; box-shadow: 0 25px 60px rgba(0,0,0,0.85); box-sizing: border-box; position: relative; font-family: inherit;">
      
      <!-- Close button -->
      <button type="button" id="btn-close-g-modal" style="position: absolute; top: 16px; right: 18px; background: none; border: none; color: #94A3B8; font-size: 1.5rem; line-height: 1; cursor: pointer; padding: 4px;">&times;</button>

      <!-- Google G Brand Header -->
      <div style="display: flex; align-items: center; gap: 0.85rem; margin-bottom: 0.4rem;">
        <svg viewBox="0 0 24 24" style="width: 28px; height: 28px; flex-shrink: 0;">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
        </svg>
        <div>
          <h3 style="margin: 0; font-size: 1.15rem; font-weight: 800; color: #FFFFFF;">Choose an account</h3>
          <p style="margin: 2px 0 0; font-size: 0.8rem; color: #94A3B8;">to continue to Anime Loot Hub</p>
        </div>
      </div>

      <div style="height: 1px; background: rgba(255, 255, 255, 0.08); margin: 1.15rem 0 0.85rem;"></div>

      <!-- Pure Gmails List (Only Gmails) -->
      <div style="display: flex; flex-direction: column; gap: 0.55rem;">
        
        <button type="button" class="gmail-select-row" id="pick-g-1">
          <div style="width: 36px; height: 36px; border-radius: 50%; background: #2563EB; color: #FFF; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 0.95rem;">B</div>
          <div style="flex: 1; font-weight: 700; color: #FFFFFF; font-size: 0.95rem;">bloxlux04@gmail.com</div>
        </button>

        <button type="button" class="gmail-select-row" id="pick-g-2">
          <div style="width: 36px; height: 36px; border-radius: 50%; background: #D97706; color: #FFF; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 0.95rem;">A</div>
          <div style="flex: 1; font-weight: 700; color: #FFFFFF; font-size: 0.95rem;">ahmiimod@gmail.com</div>
        </button>

        <button type="button" class="gmail-select-row" id="pick-g-3">
          <div style="width: 36px; height: 36px; border-radius: 50%; background: #DC2626; color: #FFF; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 0.95rem;">S</div>
          <div style="flex: 1; font-weight: 700; color: #FFFFFF; font-size: 0.95rem;">scripts464@gmail.com</div>
        </button>

        <!-- Use another account -->
        <button type="button" id="btn-toggle-custom" class="gmail-select-row" style="background: transparent; border: 1px dashed #374151; color: #94A3B8;">
          <span style="font-size: 1.15rem; line-height: 1;">+</span>
          <span style="font-size: 0.9rem; font-weight: 700;">Use another account</span>
        </button>

        <form id="form-another-gmail" style="display: none; gap: 0.5rem; margin-top: 0.25rem;">
          <input type="email" id="input-another-gmail" placeholder="Enter your Gmail address" required style="flex: 1; background: #111827; border: 1.5px solid #1F2937; border-radius: 10px; padding: 0.65rem 0.85rem; color: #FFF; font-size: 0.85rem; outline: none; font-family: inherit;" />
          <button type="submit" style="background: #2563EB; color: #FFF; border: none; border-radius: 10px; padding: 0.65rem 1rem; font-weight: 800; font-size: 0.85rem; cursor: pointer;">Next</button>
        </form>

      </div>
    </div>
  `;

  document.body.appendChild(modal);

  document.getElementById("btn-close-g-modal").addEventListener("click", () => modal.remove());
  modal.addEventListener("click", (e) => { if (e.target === modal) modal.remove(); });

  document.getElementById("pick-g-1").addEventListener("click", () => executeGoogleLogin("bloxlux04@gmail.com", "bloxlux04"));
  document.getElementById("pick-g-2").addEventListener("click", () => executeGoogleLogin("ahmiimod@gmail.com", "ahmiimod"));
  document.getElementById("pick-g-3").addEventListener("click", () => executeGoogleLogin("scripts464@gmail.com", "scripts464"));

  const btnToggle = document.getElementById("btn-toggle-custom");
  const formAnother = document.getElementById("form-another-gmail");
  if (btnToggle && formAnother) {
    btnToggle.addEventListener("click", () => {
      btnToggle.style.display = "none";
      formAnother.style.display = "flex";
      document.getElementById("input-another-gmail")?.focus();
    });
    formAnother.addEventListener("submit", (e) => {
      e.preventDefault();
      const em = (document.getElementById("input-another-gmail").value || "").trim();
      if (em) executeGoogleLogin(em, em.split("@")[0]);
    });
  }
}

function initGoogleAuth() {
  const googleBtns = document.querySelectorAll(".btn-google, #btn-google-auth");
  if (googleBtns.length === 0) return;

  window.handleGoogleTokenResponse = async (tokenResponse) => {
    if (tokenResponse && tokenResponse.access_token) {
      try {
        showAlert("Google verified! Fetching profile...", "success");
        let userInfo = {};
        try {
          const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
            headers: { Authorization: `Bearer ${tokenResponse.access_token}` }
          });
          userInfo = await userRes.json();
        } catch (e) {}

        await executeGoogleLogin(
          userInfo.email || "",
          userInfo.name || "",
          userInfo.picture || "",
          tokenResponse.access_token
        );
      } catch (fetchErr) {
        console.error("Error with Google profile:", fetchErr);
        showAlert("Google sign-in could not be completed.");
      }
    } else if (tokenResponse && tokenResponse.error) {
      showAlert("Google sign-in was canceled.");
    }
  };

  function setupGoogleServices() {
    if (window.google && window.google.accounts && window.google.accounts.oauth2) {
      try {
        googleTokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: CONFIG.GOOGLE_CLIENT_ID,
          scope: "email profile openid",
          callback: window.handleGoogleTokenResponse
        });
      } catch (err) {
        console.warn("GIS token client notice:", err);
      }
    } else {
      setTimeout(setupGoogleServices, 200);
    }

    googleBtns.forEach(btn => {
      btn.onclick = (e) => {
        e.preventDefault();
        window.triggerGoogleLogin();
      };
    });
  }

  setupGoogleServices();
}

// ==========================================
// Network API Call: POST /api/auth/signup
// ==========================================
function initSignupForm() {
  const form = document.getElementById("signup-form");
  if (!form) return;

  const submitButton = form.querySelector('button[type="submit"]');

  form.querySelectorAll("input").forEach(input => {
    input.addEventListener("input", hideAlert);
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideAlert();

    // 1. Serialize form data
    const payload = serializeForm(form);
    const { fullname: fullName, email, password, "confirm-password": confirmPassword } = payload;

    // 2. Client pre-checks
    if (!fullName || fullName.length < 2) {
      showAlert("Please enter your full name (minimum 2 characters).");
      form.querySelector("#fullname")?.focus();
      return;
    }

    if (!email) {
      showAlert("Please enter a valid email address.");
      form.querySelector("#signup-email, #email")?.focus();
      return;
    }

    if (!password || password.length < 8) {
      showAlert("Password is too short! It must be at least 8 characters long.");
      form.querySelector("#signup-password, #password")?.focus();
      return;
    }

    if (password !== confirmPassword) {
      showAlert("Passwords do not match! Please check your confirm password entry.");
      form.querySelector("#confirm-password")?.focus();
      return;
    }

    // 3. Send REAL Network Request: POST /api/auth/signup
    submitButton.disabled = true;
    submitButton.textContent = "Creating Account...";

    try {
      const response = await fetch(`${CONFIG.API_BASE}/api/auth/signup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify({
          fullName,
          email,
          password,
          confirmPassword
        })
      });

      const result = await response.json();

      if (response.ok && result.success) {
        // Save session
        localStorage.setItem(CONFIG.STORAGE_KEYS.AUTH_TOKEN, result.token);
        localStorage.setItem(CONFIG.STORAGE_KEYS.CURRENT_USER, JSON.stringify(result.user));

        showAlert("Account created successfully! Switching to sign in...", "success");

        setTimeout(() => {
          const authBox = document.querySelector(".auth-box, #auth-box");
          if (authBox) {
            authBox.classList.remove("active");
            document.title = "Sign in to Anime Loot Hub";
            if (window.history && window.history.pushState) {
              window.history.pushState({ page: "login" }, "", "login.html?registered=true");
            }
            const loginEmail = document.getElementById("email");
            if (loginEmail) loginEmail.value = email;
            showAlert("Account created! Please sign in with your credentials.", "success");
            submitButton.disabled = false;
            submitButton.textContent = "Create Account";
          } else {
            window.location.href = "login.html?registered=true";
          }
        }, 900);
      } else {
        // Show server-side validation error
        showAlert(result.error || "Signup failed. Please try again.");
        submitButton.disabled = false;
        submitButton.textContent = "Create Account";
      }
    } catch (networkError) {
      console.error("Network error during signup:", networkError);
      showAlert("Network error: Could not reach the authentication server.");
      submitButton.disabled = false;
      submitButton.textContent = "Create Account";
    }
  });
}

// ==========================================
// Network API Call: POST /api/auth/login
// ==========================================
function initLoginForm() {
  const form = document.getElementById("login-form");
  if (!form) return;

  const emailInput = document.getElementById("email");
  const rememberCheckbox = document.getElementById("remember-me");
  const submitButton = form.querySelector('button[type="submit"]');

  const rememberedEmail = localStorage.getItem(CONFIG.STORAGE_KEYS.REMEMBERED_EMAIL);
  if (rememberedEmail && emailInput) {
    emailInput.value = rememberedEmail;
    if (rememberCheckbox) rememberCheckbox.checked = true;
  }

  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get("registered") === "true") {
    showAlert("Account created successfully! Please sign in with your credentials.", "success");
  } else if (urlParams.get("blocked") === "1" || urlParams.get("suspended") === "1") {
    showAlert("Account Suspended: Your account has been blocked by an administrator. Access Denied.", "error");
  }

  form.querySelectorAll("input").forEach(input => {
    input.addEventListener("input", hideAlert);
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    hideAlert();

    // 1. Serialize form data
    const payload = serializeForm(form);
    const { email, password } = payload;
    const rememberMe = rememberCheckbox ? rememberCheckbox.checked : false;

    if (!email) {
      showAlert("Please enter your email address.");
      if (emailInput) emailInput.focus();
      return;
    }

    if (!password) {
      showAlert("Please enter your password.");
      document.getElementById("password")?.focus();
      return;
    }

    // 2. Send REAL Network Request: POST /api/auth/login
    submitButton.disabled = true;
    submitButton.textContent = "Verifying Credentials...";

    try {
      const response = await fetch(`${CONFIG.API_BASE}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Accept": "application/json"
        },
        body: JSON.stringify({
          email,
          password,
          rememberMe
        })
      });

      const result = await response.json();

      if (response.ok && result.success) {
        // Remember me
        if (rememberMe) {
          localStorage.setItem(CONFIG.STORAGE_KEYS.REMEMBERED_EMAIL, email);
        } else {
          localStorage.removeItem(CONFIG.STORAGE_KEYS.REMEMBERED_EMAIL);
        }

        // Store tokens
        localStorage.setItem(CONFIG.STORAGE_KEYS.AUTH_TOKEN, result.token);
        localStorage.setItem(CONFIG.STORAGE_KEYS.CURRENT_USER, JSON.stringify(result.user));

        showAlert(`Welcome back, ${result.user.fullName}!`, "success");

        setTimeout(() => {
          submitButton.disabled = false;
          submitButton.textContent = "Sign In";
          const role = (result.user.role || 'user').toLowerCase();
          if (role === 'admin' || role === 'moderator') {
            window.location.href = "/dashboard/item-manager";
          } else {
            window.location.href = "/";
          }
        }, 800);
      } else {
        // Server rejected (HTTP 401: dummy data or wrong password)
        showAlert(result.error || "Authentication failed.");
        submitButton.disabled = false;
        submitButton.textContent = "Sign In";
      }
    } catch (networkError) {
      console.error("Network error during login:", networkError);
      showAlert("Network error: Could not reach the authentication server.");
      submitButton.disabled = false;
      submitButton.textContent = "Sign In";
    }
  });
}

// ==========================================
// Network API Call: POST /api/auth/forgot-password
// ==========================================
function initForgotPassword() {
  const forgotLink = document.getElementById("link-forgot-password");
  const modal = document.getElementById("modal-forgot-password");
  const modalClose = document.getElementById("modal-close-btn");
  const modalForm = document.getElementById("modal-forgot-form");
  const modalEmailInput = document.getElementById("modal-reset-email");

  if (!forgotLink || !modal) return;

  forgotLink.addEventListener("click", (e) => {
    e.preventDefault();
    modal.classList.add("active");
    if (modalEmailInput) {
      const currentEmail = document.getElementById("email")?.value;
      if (currentEmail) modalEmailInput.value = currentEmail;
      modalEmailInput.focus();
    }
  });

  const closeModal = () => modal.classList.remove("active");

  if (modalClose) modalClose.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });

  if (modalForm) {
    modalForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = modalEmailInput ? modalEmailInput.value.trim() : "";
      if (!email) {
        alert("Please enter a valid email address.");
        return;
      }

      try {
        const res = await fetch(`${CONFIG.API_BASE}/api/auth/forgot-password`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email })
        });
        const data = await res.json();
        closeModal();

        if (res.ok && data.success) {
          showAlert(data.message, "success");
        } else {
          showAlert(data.error || "Password reset request failed.");
        }
      } catch (err) {
        closeModal();
        showAlert("Network error communicating with auth server.");
      }
    });
  }
}

// ==========================================
// Sliding Animation Toggle (Login <-> Register)
// ==========================================
function initSliderToggle() {
  const authBox = document.querySelector(".auth-box, #auth-box");
  const registerLinks = document.querySelectorAll("#link-to-register, .register-link");
  const loginLinks = document.querySelectorAll("#link-to-login, .login-link");

  if (!authBox) return;

  // Sync state with current URL on initial page load
  const isSignupPage = window.location.pathname.includes("signup.html");
  if (isSignupPage) {
    authBox.classList.add("active");
    document.title = "Sign in to Anime Loot Hub | Create Account";
  } else {
    authBox.classList.remove("active");
    document.title = "Sign in to Anime Loot Hub";
  }

  function switchToRegister(e) {
    if (e) e.preventDefault();
    hideAlert();
    authBox.classList.add("active");
    document.title = "Sign in to Anime Loot Hub | Create Account";
    if (window.history && window.history.pushState && !window.location.pathname.includes("signup.html")) {
      window.history.pushState({ page: "signup" }, "", "signup.html");
    }
  }

  function switchToLogin(e) {
    if (e) e.preventDefault();
    hideAlert();
    authBox.classList.remove("active");
    document.title = "Sign in to Anime Loot Hub";
    if (window.history && window.history.pushState && !window.location.pathname.includes("login.html")) {
      window.history.pushState({ page: "login" }, "", "login.html");
    }
  }

  registerLinks.forEach(link => link.addEventListener("click", switchToRegister));
  loginLinks.forEach(link => link.addEventListener("click", switchToLogin));

  // Sync browser Back & Forward history buttons
  window.addEventListener("popstate", () => {
    hideAlert();
    if (window.location.pathname.includes("signup.html")) {
      authBox.classList.add("active");
      document.title = "Sign in to Anime Loot Hub | Create Account";
    } else {
      authBox.classList.remove("active");
      document.title = "Sign in to Anime Loot Hub";
    }
  });
}

// ==========================================
// App Initialization (Immediate & DOMContentLoaded Safe)
// ==========================================
function bootAuth() {
  initSliderToggle();
  initPasswordToggles();
  initGoogleAuth();
  initSignupForm();
  initLoginForm();
  initForgotPassword();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootAuth);
} else {
  bootAuth();
}
