(() => {
  'use strict';

  const THEME_STORAGE_KEY = 'proper-campaign-2027-theme';
  const scriptEl = document.currentScript;
  const mode = (scriptEl && scriptEl.dataset.mode) || 'login';
  const errorBox = document.getElementById('auth-error');
  const googleContainer = document.getElementById('google-signin-btn');
  const googleNote = document.getElementById('google-unconfigured-note');

  function initTheme() {
    let theme = 'light';
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') {
        theme = saved;
      } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        theme = 'dark';
      }
    } catch {
      // Ignore storage errors
    }
    document.documentElement.setAttribute('data-theme', theme);
  }

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.hidden = false;
  }

  function clearError() {
    errorBox.hidden = true;
    errorBox.textContent = '';
  }

  async function submitJson(url, body) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Request failed.');
    }
    return data;
  }

  async function handleGoogleCredential(response) {
    clearError();
    try {
      const data = await submitJson('/api/auth/google', { idToken: response.credential });
      window.location.href = data.redirectTo || '/';
    } catch (err) {
      showError(err.message);
    }
  }

  async function initGoogleSignIn() {
    try {
      const res = await fetch('/api/auth/config');
      const cfg = await res.json();
      if (!cfg.googleClientId) {
        googleNote.hidden = false;
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = () => {
        if (!window.google || !window.google.accounts || !window.google.accounts.id) return;
        window.google.accounts.id.initialize({
          client_id: cfg.googleClientId,
          callback: handleGoogleCredential,
        });
        window.google.accounts.id.renderButton(googleContainer, {
          theme: document.documentElement.getAttribute('data-theme') === 'dark' ? 'filled_black' : 'outline',
          size: 'large',
          width: 320,
          text: mode === 'signup' ? 'signup_with' : 'continue_with',
        });
      };
      document.head.appendChild(script);
    } catch {
      googleNote.hidden = false;
    }
  }

  if (mode === 'login') {
    const form = document.getElementById('login-form');
    const submitBtn = document.getElementById('login-submit-btn');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearError();
      const email = document.getElementById('login-email').value.trim();
      const password = document.getElementById('login-password').value;
      submitBtn.disabled = true;
      try {
        const data = await submitJson('/api/auth/login', { email, password });
        window.location.href = data.redirectTo || '/';
      } catch (err) {
        showError(err.message);
        submitBtn.disabled = false;
      }
    });
  } else {
    const form = document.getElementById('signup-form');
    const submitBtn = document.getElementById('signup-submit-btn');
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearError();
      const name = document.getElementById('signup-name').value.trim();
      const email = document.getElementById('signup-email').value.trim();
      const password = document.getElementById('signup-password').value;
      submitBtn.disabled = true;
      try {
        const data = await submitJson('/api/auth/signup', { name, email, password });
        window.location.href = data.redirectTo || '/';
      } catch (err) {
        showError(err.message);
        submitBtn.disabled = false;
      }
    });
  }

  initTheme();
  initGoogleSignIn();
})();
