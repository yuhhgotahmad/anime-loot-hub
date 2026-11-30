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
            window.location.href = "/dashboard";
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

let googleTokenClient = null;

function initGoogleAuth() {
  const googleBtns = document.querySelectorAll(".btn-google, #btn-google-auth");
  if (googleBtns.length === 0) return;

  function setupGoogleServices() {
    if (!window.google || !window.google.accounts) {
      setTimeout(setupGoogleServices, 150);
      return;
    }

    try {
      // 1. Initialize Google Identity One-Tap / Credential Service
      if (window.google.accounts.id) {
        window.google.accounts.id.initialize({
          client_id: CONFIG.GOOGLE_CLIENT_ID,
          callback: window.handleGoogleCredentialResponse,
          auto_select: false
        });
      }

      // 2. Initialize OAuth2 Token Client for DIRECT Click Popup (Never blocked!)
      if (window.google.accounts.oauth2) {
        googleTokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: CONFIG.GOOGLE_CLIENT_ID,
          scope: "email profile openid",
          callback: async (tokenResponse) => {
            if (tokenResponse && tokenResponse.access_token) {
              try {
                showAlert("Google verified! Fetching your profile...", "success");

                // Fetch real user profile from Google
                const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
                  headers: { Authorization: `Bearer ${tokenResponse.access_token}` }
                });
                const userInfo = await userRes.json();

                // Send to backend API to save in MongoDB
                const apiRes = await fetch(`${CONFIG.API_BASE}/api/auth/google`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    accessToken: tokenResponse.access_token,
                    userInfo: userInfo
                  })
                });

                const data = await apiRes.json();
                if (apiRes.ok && data.success) {
                  localStorage.setItem(CONFIG.STORAGE_KEYS.AUTH_TOKEN, data.token);
                  localStorage.setItem(CONFIG.STORAGE_KEYS.CURRENT_USER, JSON.stringify(data.user));

                  showAlert(`Welcome back, ${data.user.fullName}! Logged in successfully.`, "success");

                  setTimeout(() => {
                    const role = (data.user.role || 'user').toLowerCase();
                    if (role === 'admin' || role === 'moderator') {
                      window.location.href = "/dashboard/item-manager";
                    } else {
                      window.location.href = "/dashboard";
                    }
                  }, 800);
                } else {
                  showAlert(data.error || "Google sign-in could not be completed on server.");
                }
              } catch (fetchErr) {
                console.error("Error fetching Google profile:", fetchErr);
                showAlert("Failed to retrieve Google profile data.");
              }
            } else if (tokenResponse && tokenResponse.error) {
              console.warn("Google OAuth error:", tokenResponse);
              showAlert(`Google sign-in was canceled or encountered an error.`);
            }
          }
        });
      }

      // 3. Button Click Event
      googleBtns.forEach(btn => {
        btn.addEventListener("click", (e) => {
          e.preventDefault();
          hideAlert();

          if (googleTokenClient) {
            // Opens Google's official Account Chooser Popup Window
            googleTokenClient.requestAccessToken({ prompt: "select_account" });
          } else if (window.google && window.google.accounts && window.google.accounts.id) {
            window.google.accounts.id.prompt();
          } else {
            showAlert("Google Identity Services is loading. Please click again.");
          }
        });
      });
    } catch (err) {
      console.error("Google Auth initialization error:", err);
    }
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
            window.location.href = "/dashboard";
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
// App Initialization
// ==========================================
document.addEventListener("DOMContentLoaded", () => {
  initSliderToggle();
  initPasswordToggles();
  initGoogleAuth();
  initSignupForm();
  initLoginForm();
  initForgotPassword();
});
