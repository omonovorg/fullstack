// Central API handler for GrandStay Hotel Management System

const API_BASE = '/api';

// LocalStorage Keys
const TOKEN_KEY = 'gsh_token';
const USER_KEY = 'gsh_user';

// Auth State Helpers
function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function getUser() {
  const userJson = localStorage.getItem(USER_KEY);
  if (!userJson) return null;
  try {
    return JSON.parse(userJson);
  } catch (e) {
    return null;
  }
}

function setSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

// Redirect if unauthenticated (protecting client pages)
function checkAuth() {
  const token = getToken();
  const user = getUser();
  const currentPath = window.location.pathname;

  if ((!token || !user) && currentPath !== '/login' && currentPath !== '/' && !currentPath.endsWith('login.html')) {
    window.location.href = '/login';
    return null;
  }
  return user;
}

// Check role permission for a page
function checkPagePermission(allowedRoles) {
  const user = checkAuth();
  if (!user) return;

  if (!allowedRoles.includes(user.role)) {
    window.location.href = '/403';
  }
}

// Centralized Fetch Wrapper
async function apiRequest(endpoint, options = {}) {
  const token = getToken();
  
  // Setup headers
  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const config = {
    ...options,
    headers,
  };

  try {
    const response = await fetch(`${API_BASE}${endpoint}`, config);
    
    // Auto logout on unauthorized
    if (response.status === 401) {
      clearSession();
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
      throw new Error('Session expired. Please log in again.');
    }

    // Auto redirect to forbidden on 403
    if (response.status === 403) {
      window.location.href = '/403';
      throw new Error('Forbidden resource access.');
    }

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Something went wrong.');
    }

    return data;
  } catch (error) {
    console.error('API Request Error:', error);
    throw error;
  }
}

// Beautiful toast alert injection
function showAlert(message, type = 'success') {
  const container = document.getElementById('notification-container');
  if (!container) return;

  const alertDiv = document.createElement('div');
  alertDiv.className = `alert alert-${type === 'success' ? 'success' : 'danger'} alert-dismissible fade show border-0 shadow-sm mb-2`;
  alertDiv.role = 'alert';
  alertDiv.innerHTML = `
    <div class="d-flex align-items-center gap-2">
      <i class="bi ${type === 'success' ? 'bi-check-circle-fill' : 'bi-exclamation-triangle-fill'}"></i>
      <div>${message}</div>
    </div>
    <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
  `;

  container.appendChild(alertDiv);

  // Auto dismiss after 4 seconds
  setTimeout(() => {
    const bsAlert = new bootstrap.Alert(alertDiv);
    bsAlert.close();
  }, 4000);
}

// Side-bar setup helper
function setupSidebarAndHeader() {
  const user = getUser();
  if (!user) return;

  // Insert notification container if not present
  if (!document.getElementById('notification-container')) {
    const notifyContainer = document.createElement('div');
    notifyContainer.id = 'notification-container';
    notifyContainer.className = 'notification-container';
    document.body.appendChild(notifyContainer);
  }

  // Populate sidebar menu dynamically according to roles
  const sidebarContainer = document.getElementById('sidebar-container');
  if (sidebarContainer) {
    const currentPath = window.location.pathname;
    
    // Links definition with allowed roles
    const navLinks = [
      { path: '/dashboard', label: 'Dashboard', icon: 'bi-grid-fill', roles: ['admin', 'receptionist', 'housekeeper'] },
      { path: '/rooms', label: 'Rooms Management', icon: 'bi-door-closed-fill', roles: ['admin', 'receptionist', 'housekeeper'] },
      { path: '/guests', label: 'Guests Management', icon: 'bi-people-fill', roles: ['admin', 'receptionist'] },
      { path: '/bookings', label: 'Bookings Management', icon: 'bi-calendar-check-fill', roles: ['admin', 'receptionist'] }
    ];

    let linksHtml = '';
    navLinks.forEach(link => {
      if (link.roles.includes(user.role)) {
        const isActive = currentPath === link.path || currentPath.endsWith(link.path) || currentPath.includes(link.path + '.html');
        linksHtml += `
          <li class="sidebar-nav-item ${isActive ? 'active' : ''}">
            <a href="${link.path}">
              <i class="${link.icon}"></i>
              <span>${link.label}</span>
            </a>
          </li>
        `;
      }
    });

    // Sidebar Layout
    sidebarContainer.innerHTML = `
      <div class="sidebar">
        <div class="brand">
          <i class="bi bi-building"></i>
          <span>GrandStay <span>HMS</span></span>
        </div>
        <ul class="sidebar-nav">
          ${linksHtml}
        </ul>
        <div class="sidebar-footer">
          <div class="text-white small fw-bold mb-1">${user.name}</div>
          <div class="text-muted small mb-3 text-capitalize">${user.role}</div>
          <button id="logout-btn" class="btn btn-sm btn-outline-warning w-100 d-flex align-items-center justify-content-center gap-1">
            <i class="bi bi-box-arrow-right"></i>
            <span>Log Out</span>
          </button>
        </div>
      </div>
    `;

    // Logout Click Handler
    document.getElementById('logout-btn').addEventListener('click', () => {
      clearSession();
      window.location.href = '/login';
    });
  }

  // Dynamic user-profile display in headers
  const headerUserSpan = document.getElementById('header-user-name');
  if (headerUserSpan) {
    headerUserSpan.innerText = user.name;
  }
}
