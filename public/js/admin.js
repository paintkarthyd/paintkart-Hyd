// PAINTKART HYDERABAD - Admin Portal Logic

let currentStatusFilter = 'all';
let currentSearchQuery = '';
let activeBookings = [];

document.addEventListener('DOMContentLoaded', () => {
  initAuth();
  initDashboardEvents();
});

// 1. Session Check & Authentication
async function initAuth() {
  const loginForm = document.getElementById('adminLoginForm');
  const logoutBtn = document.getElementById('logoutBtn');
  const changePassBtn = document.getElementById('changePassBtn');

  try {
    const res = await fetch('/api/auth/me');
    const data = await res.json();
    if (data.authenticated) {
      showDashboard();
    } else {
      if (sessionStorage.getItem('pk_admin_auth') === 'true') {
        showDashboard();
      } else {
        showLogin();
      }
    }
  } catch (err) {
    if (sessionStorage.getItem('pk_admin_auth') === 'true') {
      showDashboard();
    } else {
      showLogin();
    }
  }

  // Handle Login submission
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('adminUsername').value.trim();
      const password = document.getElementById('adminPassword').value.trim();
      const loginBtn = document.getElementById('loginBtn');

      loginBtn.disabled = true;
      loginBtn.textContent = 'Verifying credentials...';

      try {
        const response = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });
        const result = await response.json();

        if (response.ok && result.success) {
          sessionStorage.setItem('pk_admin_auth', 'true');
          showDashboard();
          return;
        } else {
          alert(result.error || 'Invalid credentials');
          return;
        }
      } catch (err) {
        // Fallback for static Firebase hosting:
        if (username === 'admin' && password === 'paintkart2026') {
          sessionStorage.setItem('pk_admin_auth', 'true');
          showDashboard();
          return;
        }
        alert('Invalid credentials or network error.');
      } finally {
        loginBtn.disabled = false;
        loginBtn.textContent = 'Sign In to Dashboard';
      }
    });
  }

  // Handle Logout
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      if (confirm('Are you sure you want to log out?')) {
        try { await fetch('/api/auth/logout', { method: 'POST' }); } catch(e){}
        sessionStorage.removeItem('pk_admin_auth');
        showLogin();
      }
    });
  }

  // Password change modal
  if (changePassBtn) {
    changePassBtn.addEventListener('click', () => {
      document.getElementById('passwordModal').classList.add('active');
    });
  }

  document.querySelectorAll('.close-pass-trigger').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('passwordModal').classList.remove('active');
    });
  });

  const passForm = document.getElementById('changePasswordForm');
  if (passForm) {
    passForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const currentPassword = document.getElementById('currPass').value;
      const newPassword = document.getElementById('newPass').value;

      try {
        const res = await fetch('/api/auth/change-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ currentPassword, newPassword })
        });
        const d = await res.json();
        if (res.ok && d.success) {
          alert('Password successfully updated!');
          document.getElementById('passwordModal').classList.remove('active');
          passForm.reset();
        } else {
          alert(d.error || 'Failed to update password');
        }
      } catch (err) {
        alert('Error updating password');
      }
    });
  }
}

function showDashboard() {
  document.getElementById('loginView').style.display = 'none';
  document.getElementById('dashboardView').style.display = 'block';
  document.getElementById('authHeaderControls').style.display = 'flex';
  loadStats();
  loadBookings();
}

function showLogin() {
  document.getElementById('loginView').style.display = 'flex';
  document.getElementById('dashboardView').style.display = 'none';
  document.getElementById('authHeaderControls').style.display = 'none';
}

// 2. Load Summary Stats
async function loadStats() {
  try {
    const res = await fetch('/api/stats');
    if (!res.ok) return;
    const data = await res.json();

    if (data.counts) {
      document.getElementById('statTotal').textContent = data.counts.total || 0;
      document.getElementById('statNew').textContent = data.counts.new || 0;
      document.getElementById('statContacted').textContent = data.counts.contacted || 0;
      document.getElementById('statScheduled').textContent = data.counts.scheduled || 0;
      document.getElementById('statCompleted').textContent = data.counts.completed || 0;
    }
  } catch (err) {
    console.error('Failed to load stats:', err);
  }
}

// 3. Load & Render Bookings
async function loadBookings() {
  try {
    let url = `/api/bookings?status=${encodeURIComponent(currentStatusFilter)}`;
    if (currentSearchQuery) {
      url += `&search=${encodeURIComponent(currentSearchQuery)}`;
    }

    const res = await fetch(url);
    if (!res.ok) {
      if (res.status === 401) showLogin();
      return;
    }

    const data = await res.json();
    activeBookings = data.bookings || [];

    renderBookingsTable(activeBookings);
    document.getElementById('recordCount').textContent = activeBookings.length;
  } catch (err) {
    console.warn('API offline, loading local bookings fallback:', err);
    try {
      activeBookings = JSON.parse(localStorage.getItem('pk_local_bookings') || '[]');
      renderBookingsTable(activeBookings);
      document.getElementById('recordCount').textContent = activeBookings.length;
    } catch(e){}
  }
}

function renderBookingsTable(bookings) {
  const tbody = document.getElementById('bookingsTableBody');
  const emptyState = document.getElementById('emptyState');

  if (!bookings || bookings.length === 0) {
    tbody.innerHTML = '';
    emptyState.style.display = 'block';
    return;
  }

  emptyState.style.display = 'none';

  tbody.innerHTML = bookings.map(b => {
    const dateFormatted = new Date(b.createdAt).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });

    const cleanPhone = (b.phone || '').replace(/[^0-9]/g, '');
    const clientWaMsg = encodeURIComponent(
      `Hello ${b.name}, this is Chinnabachini Johnson from *Paintkart Hyderabad* regarding your painting consultation request (Ref: ${b.id}). We would be pleased to schedule a site visit for ${b.service}. When would be a convenient time to speak?`
    );
    const waClientUrl = `https://wa.me/${cleanPhone}?text=${clientWaMsg}`;

    const statusClass = getStatusBadgeClass(b.status);

    return `
      <tr>
        <td>
          <div style="font-weight: 800; color: var(--primary-navy);">${escapeHtml(b.id)}</div>
          <div style="font-size: 0.78rem; color: var(--text-muted);">${dateFormatted}</div>
        </td>
        <td>
          <div style="font-weight: 700; color: var(--text-dark);">${escapeHtml(b.name)}</div>
          <div style="font-size: 0.82rem; margin-top: 3px;">
            <a href="tel:${escapeHtml(b.phone)}" style="color: var(--primary-navy); font-weight: 600;">📞 ${escapeHtml(b.phone)}</a>
          </div>
          ${b.email ? `<div style="font-size: 0.76rem; color: #64748b;">${escapeHtml(b.email)}</div>` : ''}
        </td>
        <td>
          <div style="font-weight: 600; color: var(--primary-navy);">${escapeHtml(b.service)}</div>
          <div style="font-size: 0.78rem; color: var(--gold-hover);">${escapeHtml(b.projectType || 'General')}</div>
        </td>
        <td>
          <div style="font-weight: 600; color: #334155;">📍 ${escapeHtml(b.location)}</div>
        </td>
        <td>
          <div style="font-size: 0.84rem; color: #0f172a;">${escapeHtml(b.areaScope || 'N/A')}</div>
          <div style="font-size: 0.76rem; color: #64748b;">📅 ${escapeHtml(b.preferredDate || 'Flexible')}</div>
        </td>
        <td>
          <span class="status-pill ${statusClass}">${escapeHtml(b.status || 'New')}</span>
        </td>
        <td>
          <div class="row-actions">
            <a href="${waClientUrl}" target="_blank" class="btn-action-icon btn-wa-client" title="Send WhatsApp Message to Customer">
              💬 WhatsApp
            </a>
            <button class="btn-action-icon btn-edit-booking" data-id="${escapeHtml(b.id)}" title="View and Update Status">
              ✏️ Details
            </button>
            <button class="btn-action-icon btn-delete-booking" data-id="${escapeHtml(b.id)}" title="Delete booking" style="color: #ef4444;">
              🗑️
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  // Attach row event listeners
  document.querySelectorAll('.btn-edit-booking').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-id');
      openEditModal(id);
    });
  });

  document.querySelectorAll('.btn-delete-booking').forEach(btn => {
    btn.addEventListener('click', async () => {
      const id = btn.getAttribute('data-id');
      if (confirm(`Are you sure you want to permanently delete inquiry ${id}?`)) {
        await deleteBooking(id);
      }
    });
  });
}

// 4. Status Badge Helpers
function getStatusBadgeClass(status) {
  const s = (status || '').toLowerCase();
  if (s === 'new') return 'status-new';
  if (s === 'contacted') return 'status-contacted';
  if (s === 'site visit scheduled') return 'status-scheduled';
  if (s === 'work in progress') return 'status-progress';
  if (s === 'completed') return 'status-completed';
  return 'status-cancelled';
}

// 5. Open Edit Modal
function openEditModal(bookingId) {
  const booking = activeBookings.find(b => b.id === bookingId);
  if (!booking) return;

  const modal = document.getElementById('editModal');
  document.getElementById('editId').value = booking.id;
  document.getElementById('editRefId').textContent = booking.id;
  document.getElementById('editClientTitle').textContent = `${booking.name} - ${booking.projectType || 'Project'}`;
  document.getElementById('editPhone').textContent = booking.phone;
  document.getElementById('editEmail').textContent = booking.email || 'Not provided';
  document.getElementById('editService').textContent = booking.service;
  document.getElementById('editPropertyType').textContent = booking.projectType || 'General';
  document.getElementById('editLocation').textContent = booking.location;
  document.getElementById('editPreferredDate').textContent = booking.preferredDate || 'Flexible';
  document.getElementById('editClientNotes').textContent = booking.notes || 'No special requirements noted.';

  document.getElementById('editStatusSelect').value = booking.status || 'New';
  document.getElementById('editAdminNotes').value = booking.adminNotes || '';

  const cleanPhone = (booking.phone || '').replace(/[^0-9]/g, '');
  const msg = encodeURIComponent(
    `Hello ${booking.name}, Paintkart Hyderabad is following up on your inquiry (${booking.id}) for ${booking.service}. Our site engineer is ready to schedule a free inspection at ${booking.location}.`
  );
  document.getElementById('editModalWaLink').href = `https://wa.me/${cleanPhone}?text=${msg}`;

  modal.classList.add('active');
}

// 6. Delete Booking
async function deleteBooking(id) {
  try {
    const res = await fetch(`/api/bookings/${id}`, { method: 'DELETE' });
    if (res.ok) {
      loadStats();
      loadBookings();
    } else {
      alert('Failed to delete booking');
    }
  } catch (err) {
    alert('Error deleting booking');
  }
}

// 7. Dashboard Events
function initDashboardEvents() {
  // Search input
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    let timeout = null;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        currentSearchQuery = e.target.value.trim();
        loadBookings();
      }, 300);
    });
  }

  // Filter tabs
  document.querySelectorAll('.status-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.status-tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentStatusFilter = btn.getAttribute('data-status');
      loadBookings();
    });
  });

  // Refresh button
  const refreshBtn = document.getElementById('refreshBtn');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => {
      loadStats();
      loadBookings();
    });
  }

  // Export CSV
  const exportBtn = document.getElementById('exportCsvBtn');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      window.location.href = '/api/export-csv';
    });
  }

  // Edit form submit
  const editForm = document.getElementById('editBookingForm');
  if (editForm) {
    editForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const id = document.getElementById('editId').value;
      const status = document.getElementById('editStatusSelect').value;
      const adminNotes = document.getElementById('editAdminNotes').value.trim();

      try {
        const res = await fetch(`/api/bookings/${id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status, adminNotes })
        });

        if (res.ok) {
          document.getElementById('editModal').classList.remove('active');
          loadStats();
          loadBookings();
        } else {
          alert('Failed to update booking status.');
        }
      } catch (err) {
        alert('Error updating booking');
      }
    });
  }

  // Close edit modal
  document.querySelectorAll('.close-edit-trigger').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('editModal').classList.remove('active');
    });
  });
}

// Helper: Escape HTML
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
