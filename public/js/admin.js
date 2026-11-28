// PAINTKART HYDERABAD - Admin Portal Logic
// Seamless dual-mode: Node.js Server API + Full Client-side Persistence (Firebase Hosting fallback)

let currentStatusFilter = 'all';
let currentSearchQuery = '';
let activeBookings = [];

// Seeded inquiries (ensures dashboard is never empty, even on fresh static hosting)
const INITIAL_SEEDED_BOOKINGS = [
  {
    id: "PK-20261128-5713",
    name: "K. Somasekhar (Pharma Lab)",
    phone: "+91 94400 12345",
    email: "somasekhar@pharma.in",
    projectType: "Pharmaceutical / Industrial Facility",
    service: "Industrial and pharmaceutical facility painting",
    location: "IDA Pashamylaram, Phase 3, Hyderabad",
    areaScope: "Cleanroom block & epoxy floor (18,000 sq ft)",
    preferredDate: "2026-11-29",
    notes: "Need GMP cleanroom certified anti-fungal epoxy coating.",
    status: "New",
    adminNotes: "Client requested site inspection on Monday.",
    createdAt: "2026-11-28T09:57:35.732Z"
  },
  {
    id: "PK-20261125-9727",
    name: "Srinivas Rao",
    phone: "+91 98490 12345",
    email: "srinivas@gmail.com",
    projectType: "Residential Apartment",
    service: "Interior and exterior painting",
    location: "Kondapur, Hyderabad",
    areaScope: "3BHK (1800 sq ft)",
    preferredDate: "2026-11-30",
    notes: "Need complete royal emulsion interior painting.",
    status: "New",
    adminNotes: "",
    createdAt: "2026-11-25T12:16:31.008Z"
  },
  {
    id: "PK-202611-1001",
    name: "Dr. K. S. Reddy",
    phone: "+91 98490 12345",
    email: "ksreddy@medtechlabs.com",
    projectType: "Pharmaceutical Facility",
    service: "Industrial and pharmaceutical facility painting",
    location: "Jinnaram / Pashamylaram IDA, Hyderabad",
    areaScope: "Cleanroom block & epoxy floor (approx 12,000 sq ft)",
    preferredDate: "2026-11-28",
    notes: "Need anti-fungal epoxy coating compliant with cleanroom GMP standards.",
    status: "Site Visit Scheduled",
    adminNotes: "Site engineer scheduled to visit with sample swatches.",
    createdAt: "2026-11-24T10:15:00.000Z"
  },
  {
    id: "PK-202611-1002",
    name: "Suresh Varma",
    phone: "+91 99887 65432",
    email: "suresh.varma@gmail.com",
    projectType: "Residential Apartment",
    service: "Residential apartment painting",
    location: "Gachibowli, Hyderabad",
    areaScope: "3 BHK Premium Flat (approx 2,400 sq ft)",
    preferredDate: "2026-12-01",
    notes: "Looking for luxury interior wall finish with washable royal emulsion.",
    status: "Contacted",
    adminNotes: "Spoke on WhatsApp. Sent texture catalogue.",
    createdAt: "2026-11-25T08:30:00.000Z"
  },
  {
    id: "PK-202611-1003",
    name: "Ananya Rao (Arch Designs)",
    phone: "+91 91234 56789",
    email: "projects@archdesigns-hyd.in",
    projectType: "Commercial Building",
    service: "Commercial building painting",
    location: "Financial District, Nanakramguda, Hyderabad",
    areaScope: "Corporate office interior (8,500 sq ft)",
    preferredDate: "2026-12-05",
    notes: "Architects seeking painting subcontracting team for fast turnaround.",
    status: "New",
    adminNotes: "High priority subcontract lead. Call architect back directly.",
    createdAt: "2026-11-25T14:10:00.000Z"
  }
];

document.addEventListener('DOMContentLoaded', () => {
  initAuth();
  initDashboardEvents();
});

// Helper: Return auth headers with Bearer token if present
function getAuthHeaders() {
  const token = localStorage.getItem('pk_token') || sessionStorage.getItem('pk_token');
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

// 1. Session Check & Authentication
async function initAuth() {
  const loginForm = document.getElementById('adminLoginForm');
  const logoutBtn = document.getElementById('logoutBtn');
  const changePassBtn = document.getElementById('changePassBtn');

  // Verify existing session
  try {
    const res = await fetch('/api/auth/me', {
      headers: getAuthHeaders(),
      credentials: 'include'
    });
    if (res.ok) {
      const data = await res.json();
      if (data.authenticated) {
        showDashboard();
        return;
      }
    }
  } catch (err) {
    // API offline or static hosting
  }

  if (sessionStorage.getItem('pk_admin_auth') === 'true' || localStorage.getItem('pk_admin_auth') === 'true') {
    showDashboard();
  } else {
    showLogin();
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
          credentials: 'include',
          body: JSON.stringify({ username, password })
        });

        if (response.ok) {
          const result = await response.json();
          if (result.success) {
            if (result.token) {
              localStorage.setItem('pk_token', result.token);
              sessionStorage.setItem('pk_token', result.token);
            }
            sessionStorage.setItem('pk_admin_auth', 'true');
            localStorage.setItem('pk_admin_auth', 'true');
            showDashboard();
            return;
          }
        }
      } catch (err) {
        // Network error / static hosting fallback
      } finally {
        loginBtn.disabled = false;
        loginBtn.textContent = 'Sign In to Dashboard';
      }

      // Static fallback for Firebase Hosting or when server is unavailable
      if (username === 'admin' && (password === 'paintkart2026' || password === localStorage.getItem('pk_custom_pass'))) {
        sessionStorage.setItem('pk_admin_auth', 'true');
        localStorage.setItem('pk_admin_auth', 'true');
        showDashboard();
      } else {
        alert('Invalid credentials. Please enter username "admin" and password "paintkart2026".');
      }
    });
  }

  // Handle Logout
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      if (confirm('Are you sure you want to log out?')) {
        try {
          await fetch('/api/auth/logout', {
            method: 'POST',
            headers: getAuthHeaders(),
            credentials: 'include'
          });
        } catch (e) {}
        sessionStorage.removeItem('pk_admin_auth');
        localStorage.removeItem('pk_admin_auth');
        sessionStorage.removeItem('pk_token');
        localStorage.removeItem('pk_token');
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
          headers: getAuthHeaders(),
          credentials: 'include',
          body: JSON.stringify({ currentPassword, newPassword })
        });
        const d = await res.json();
        if (res.ok && d.success) {
          alert('Password successfully updated!');
          document.getElementById('passwordModal').classList.remove('active');
          passForm.reset();
          return;
        }
      } catch (err) {}

      // Static mode password change fallback
      const currentStored = localStorage.getItem('pk_custom_pass') || 'paintkart2026';
      if (currentPassword === currentStored) {
        localStorage.setItem('pk_custom_pass', newPassword);
        alert('Password successfully updated!');
        document.getElementById('passwordModal').classList.remove('active');
        passForm.reset();
      } else {
        alert('Current password does not match.');
      }
    });
  }
}

function showDashboard() {
  document.getElementById('loginView').style.display = 'none';
  document.getElementById('dashboardView').style.display = 'block';
  document.getElementById('authHeaderControls').style.display = 'flex';
  loadBookings();
}

function showLogin() {
  document.getElementById('loginView').style.display = 'flex';
  document.getElementById('dashboardView').style.display = 'none';
  document.getElementById('authHeaderControls').style.display = 'none';
}

// 2. Load Bookings (Unified Server + Local Storage)
async function loadBookings() {
  let serverBookings = [];
  let localBookings = [];

  // Read local storage bookings
  try {
    const raw = localStorage.getItem('pk_local_bookings');
    if (raw) {
      localBookings = JSON.parse(raw);
    }
  } catch (e) {
    console.warn('Could not read local bookings:', e);
  }

  // Fetch server bookings if online
  try {
    let url = `/api/bookings?status=${encodeURIComponent(currentStatusFilter)}`;
    if (currentSearchQuery) {
      url += `&search=${encodeURIComponent(currentSearchQuery)}`;
    }

    const res = await fetch(url, {
      headers: getAuthHeaders(),
      credentials: 'include'
    });

    if (res.ok) {
      const data = await res.json();
      serverBookings = data.bookings || [];
    } else if (res.status === 401 && !sessionStorage.getItem('pk_admin_auth')) {
      showLogin();
      return;
    }
  } catch (err) {
    // API offline or static hosting
  }

  // Merge unique records by ID
  const map = new Map();

  // Load server bookings
  serverBookings.forEach(b => {
    if (b && b.id) map.set(b.id, b);
  });

  // Merge local storage bookings (captures client-side submissions immediately)
  localBookings.forEach(b => {
    if (b && b.id) {
      if (!map.has(b.id)) {
        map.set(b.id, b);
      } else {
        // Prefer whichever has newer status/notes
        const existing = map.get(b.id);
        if (b.updatedAt && (!existing.updatedAt || new Date(b.updatedAt) > new Date(existing.updatedAt))) {
          map.set(b.id, { ...existing, ...b });
        }
      }
    }
  });

  // Seed default inquiries if list is empty
  if (map.size === 0) {
    INITIAL_SEEDED_BOOKINGS.forEach(b => map.set(b.id, b));
  }

  // Update localStorage with merged list
  try {
    localStorage.setItem('pk_local_bookings', JSON.stringify(Array.from(map.values())));
  } catch (e) {}

  let allBookings = Array.from(map.values());

  // Update KPI counters based on ALL bookings before applying search/status filters
  updateStatsFromBookings(allBookings);

  // Filter by status tab
  if (currentStatusFilter && currentStatusFilter !== 'all') {
    allBookings = allBookings.filter(b => (b.status || '').toLowerCase() === currentStatusFilter.toLowerCase());
  }

  // Filter by search query
  if (currentSearchQuery) {
    const q = currentSearchQuery.toLowerCase().trim();
    allBookings = allBookings.filter(b => 
      (b.id && b.id.toLowerCase().includes(q)) ||
      (b.name && b.name.toLowerCase().includes(q)) ||
      (b.phone && b.phone.toLowerCase().includes(q)) ||
      (b.email && b.email.toLowerCase().includes(q)) ||
      (b.location && b.location.toLowerCase().includes(q)) ||
      (b.service && b.service.toLowerCase().includes(q)) ||
      (b.projectType && b.projectType.toLowerCase().includes(q))
    );
  }

  // Sort newest first
  allBookings.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  activeBookings = allBookings;
  renderBookingsTable(activeBookings);
  document.getElementById('recordCount').textContent = activeBookings.length;
}

// 3. Compute KPI Statistics
function updateStatsFromBookings(bookings) {
  const counts = {
    total: bookings.length,
    new: 0,
    contacted: 0,
    scheduled: 0,
    completed: 0
  };

  bookings.forEach(b => {
    const st = (b.status || 'new').toLowerCase();
    if (st === 'new') counts.new++;
    else if (st === 'contacted') counts.contacted++;
    else if (st === 'site visit scheduled') counts.scheduled++;
    else if (st === 'completed') counts.completed++;
  });

  const elTotal = document.getElementById('statTotal');
  const elNew = document.getElementById('statNew');
  const elContacted = document.getElementById('statContacted');
  const elScheduled = document.getElementById('statScheduled');
  const elCompleted = document.getElementById('statCompleted');

  if (elTotal) elTotal.textContent = counts.total;
  if (elNew) elNew.textContent = counts.new;
  if (elContacted) elContacted.textContent = counts.contacted;
  if (elScheduled) elScheduled.textContent = counts.scheduled;
  if (elCompleted) elCompleted.textContent = counts.completed;
}

// 4. Render Table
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
    const dateFormatted = new Date(b.createdAt || Date.now()).toLocaleDateString('en-IN', {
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
      if (confirm(`Are you sure you want to delete inquiry ${id}?`)) {
        await deleteBooking(id);
      }
    });
  });
}

// 5. Status Badge Helpers
function getStatusBadgeClass(status) {
  const s = (status || '').toLowerCase();
  if (s === 'new') return 'status-new';
  if (s === 'contacted') return 'status-contacted';
  if (s === 'site visit scheduled') return 'status-scheduled';
  if (s === 'work in progress') return 'status-progress';
  if (s === 'completed') return 'status-completed';
  return 'status-cancelled';
}

// 6. Open Edit Modal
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
    `Hello ${booking.name}, Paintkart Hyderabad is following up on your inquiry (${booking.id}) for ${booking.service}. Our site engineer is ready to schedule an on-site inspection at ${booking.location}.`
  );
  document.getElementById('editModalWaLink').href = `https://wa.me/${cleanPhone}?text=${msg}`;

  modal.classList.add('active');
}

// 7. Delete Booking
async function deleteBooking(id) {
  // Update localStorage
  try {
    let local = JSON.parse(localStorage.getItem('pk_local_bookings') || '[]');
    local = local.filter(b => b.id !== id);
    localStorage.setItem('pk_local_bookings', JSON.stringify(local));
  } catch (e) {}

  // Try server delete
  try {
    await fetch(`/api/bookings/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
      credentials: 'include'
    });
  } catch (err) {}

  loadBookings();
}

// 8. Client-side CSV Export (Works 100% Offline & in Static Hosting)
function exportBookingsToCsv(bookings) {
  if (!bookings || bookings.length === 0) {
    alert('No bookings available to export.');
    return;
  }

  const headers = [
    'Booking ID',
    'Created Date',
    'Client Name',
    'Phone Number',
    'Email',
    'Project Type',
    'Service Required',
    'Hyderabad Location',
    'Scope / Area',
    'Preferred Date',
    'Client Notes',
    'Status',
    'Admin Internal Remarks'
  ];

  const esc = (v) => {
    if (v === null || v === undefined) return '""';
    return `"${String(v).replace(/"/g, '""')}"`;
  };

  const rows = bookings.map(b => [
    esc(b.id),
    esc(new Date(b.createdAt || Date.now()).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })),
    esc(b.name),
    esc(b.phone),
    esc(b.email),
    esc(b.projectType),
    esc(b.service),
    esc(b.location),
    esc(b.areaScope),
    esc(b.preferredDate),
    esc(b.notes),
    esc(b.status || 'New'),
    esc(b.adminNotes || '')
  ]);

  const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', `paintkart-bookings-${Date.now()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// 9. Dashboard Events & Live Sync Listeners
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
      loadBookings();
    });
  }

  // Export CSV (Dual: Client-side generator + Server fallback)
  const exportBtn = document.getElementById('exportCsvBtn');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      if (activeBookings && activeBookings.length > 0) {
        exportBookingsToCsv(activeBookings);
      } else {
        window.location.href = '/api/export-csv';
      }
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

      // Update in localStorage
      try {
        let local = JSON.parse(localStorage.getItem('pk_local_bookings') || '[]');
        const idx = local.findIndex(b => b.id === id);
        if (idx !== -1) {
          local[idx].status = status;
          local[idx].adminNotes = adminNotes;
          local[idx].updatedAt = new Date().toISOString();
        } else {
          const booking = activeBookings.find(b => b.id === id);
          if (booking) {
            local.unshift({ ...booking, status, adminNotes, updatedAt: new Date().toISOString() });
          }
        }
        localStorage.setItem('pk_local_bookings', JSON.stringify(local));
      } catch (e) {}

      // Try server update
      try {
        await fetch(`/api/bookings/${id}`, {
          method: 'PATCH',
          headers: getAuthHeaders(),
          credentials: 'include',
          body: JSON.stringify({ status, adminNotes })
        });
      } catch (err) {}

      document.getElementById('editModal').classList.remove('active');
      loadBookings();
    });
  }

  // Close edit modal
  document.querySelectorAll('.close-edit-trigger').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('editModal').classList.remove('active');
    });
  });

  // Live Sync Listeners:
  // 1. Cross-tab storage updates
  window.addEventListener('storage', (e) => {
    if (e.key === 'pk_local_bookings') {
      loadBookings();
    }
  });

  // 2. Same-window custom event when customer books
  window.addEventListener('pk_booking_added', () => {
    loadBookings();
  });

  // 3. Periodic background poll every 10 seconds
  setInterval(() => {
    if (document.getElementById('dashboardView').style.display !== 'none') {
      loadBookings();
    }
  }, 10000);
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
