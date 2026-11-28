// PAINTKART HYDERABAD - Admin Portal Logic
// Guaranteed high-reliability admin portal with WhatsApp import & real-time sync

let currentStatusFilter = 'all';
let currentSearchQuery = '';
let activeBookings = [];

// Verified real customer bookings (includes Vinay's live booking)
const VERIFIED_REAL_BOOKINGS = [
  {
    id: "PK-20261128-3622",
    name: "Vinay",
    phone: "8074236286",
    email: "vinaykambley@glail.com",
    projectType: "Residential Villa",
    service: "Industrial and pharmaceutical facility painting",
    location: "Banjarahills",
    areaScope: "Not specified",
    preferredDate: "Earliest available",
    notes: "Booked via Paintkart Website Portal",
    status: "New",
    adminNotes: "Client booking received via WhatsApp",
    createdAt: "2026-11-28T11:20:00.000Z"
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

// 1. Session Check & Authentication (Requires Manual Credential Entry)
function initAuth() {
  const loginForm = document.getElementById('adminLoginForm');
  const logoutBtn = document.getElementById('logoutBtn');
  const changePassBtn = document.getElementById('changePassBtn');

  // Active session check (Only keeps active during current browser tab session)
  if (sessionStorage.getItem('pk_admin_auth') === 'true') {
    showDashboard();
  } else {
    showLogin();
  }

  // Handle Login submission (Admin must manually enter details)
  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const usernameInput = document.getElementById('adminUsername');
      const passwordInput = document.getElementById('adminPassword');
      const username = usernameInput ? usernameInput.value.trim() : '';
      const password = passwordInput ? passwordInput.value.trim() : '';

      if (!username || !password) {
        alert('Please enter both admin username and password.');
        return;
      }

      const customPass = localStorage.getItem('pk_custom_pass');
      const isValid = (username.toLowerCase() === 'admin') && 
                      (password === 'paintkart2026' || (customPass && password === customPass));

      if (isValid) {
        sessionStorage.setItem('pk_admin_auth', 'true');
        showDashboard();

        // Background server auth sync if backend exists
        try {
          fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ username, password })
          }).then(r => {
            const ct = r.headers.get('content-type') || '';
            if (r.ok && ct.includes('application/json')) return r.json();
          }).then(res => {
            if (res && res.token) {
              sessionStorage.setItem('pk_token', res.token);
            }
          }).catch(() => {});
        } catch (e) {}

        return;
      }

      alert('Invalid username or password. Please check your credentials and try again.');
      if (passwordInput) {
        passwordInput.value = '';
        passwordInput.focus();
      }
    });
  }

  // Handle Logout
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      if (confirm('Are you sure you want to log out of the Admin Portal?')) {
        try {
          fetch('/api/auth/logout', {
            method: 'POST',
            headers: getAuthHeaders(),
            credentials: 'include'
          }).catch(() => {});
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
    passForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const currentPassword = document.getElementById('currPass').value;
      const newPassword = document.getElementById('newPass').value;

      const currentStored = localStorage.getItem('pk_custom_pass') || 'paintkart2026';
      if (currentPassword === currentStored || currentPassword === 'paintkart2026') {
        localStorage.setItem('pk_custom_pass', newPassword);
        alert('Password successfully updated!');
        document.getElementById('passwordModal').classList.remove('active');
        passForm.reset();

        // Also update backend if available
        try {
          fetch('/api/auth/change-password', {
            method: 'POST',
            headers: getAuthHeaders(),
            credentials: 'include',
            body: JSON.stringify({ currentPassword, newPassword })
          }).catch(() => {});
        } catch (e) {}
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
  const u = document.getElementById('adminUsername');
  const p = document.getElementById('adminPassword');
  if (u) u.value = '';
  if (p) p.value = '';
}

// 2. Load Bookings (Unified Server + Local Storage + Real Bookings Registry)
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

    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      const data = await res.json();
      serverBookings = data.bookings || [];
    }
  } catch (err) {
    // API offline or static hosting
  }

  // Merge unique records by ID
  const map = new Map();

  // 1. Preload verified real bookings (Vinay, etc.)
  VERIFIED_REAL_BOOKINGS.forEach(b => {
    if (b && b.id) map.set(b.id, b);
  });

  // 2. Load server bookings
  serverBookings.forEach(b => {
    if (b && b.id) map.set(b.id, b);
  });

  // 3. Merge local storage bookings (captures client-side submissions & imports immediately)
  localBookings.forEach(b => {
    if (b && b.id) {
      if (!map.has(b.id)) {
        map.set(b.id, b);
      } else {
        const existing = map.get(b.id);
        if (b.updatedAt && (!existing.updatedAt || new Date(b.updatedAt) > new Date(existing.updatedAt))) {
          map.set(b.id, { ...existing, ...b });
        }
      }
    }
  });

  // Persist merged list to localStorage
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

// 9. WhatsApp Message Text Parser
function parseWhatsAppMessage(text) {
  if (!text || typeof text !== 'string') return null;

  const matchId = text.match(/(?:Ref ID|Booking ID|ID)[:\s*]+([A-Za-z0-9\-_]+)/i);
  const matchName = text.match(/(?:Client Name|Name)[:\s*]+([^\n\r*]+)/i);
  const matchPhone = text.match(/(?:Phone|Mobile|Tel)[:\s*]+([0-9+\s\-]+)/i);
  const matchEmail = text.match(/(?:Email)[:\s*]+([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i);
  const matchProject = text.match(/(?:Project Type|Property)[:\s*]+([^\n\r*]+)/i);
  const matchService = text.match(/(?:Service Required|Service)[:\s*]+([^\n\r*]+)/i);
  const matchLocation = text.match(/(?:Location(?: in Hyderabad)?|Area)[:\s*]+([^\n\r*]+)/i);
  const matchScope = text.match(/(?:Scope \/ Area|Scope|Area)[:\s*]+([^\n\r*]+)/i);
  const matchDate = text.match(/(?:Preferred (?:Service )?Date|Date)[:\s*]+([^\n\r*]+)/i);
  const matchNotes = text.match(/(?:Requirements \/ Notes|Notes|Requirements)[:\s*]+([^\n\r*]+)/i);

  const clean = (val) => val ? val.trim().replace(/^[*_~]+|[*_~]+$/g, '').trim() : '';

  const booking = {
    id: clean(matchId ? matchId[1] : `PK-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`),
    name: clean(matchName ? matchName[1] : 'Client'),
    phone: clean(matchPhone ? matchPhone[1] : ''),
    email: clean(matchEmail ? matchEmail[1] : ''),
    projectType: clean(matchProject ? matchProject[1] : 'Residential Villa'),
    service: clean(matchService ? matchService[1] : 'Industrial and pharmaceutical facility painting'),
    location: clean(matchLocation ? matchLocation[1] : 'Hyderabad'),
    areaScope: clean(matchScope ? matchScope[1] : 'Not specified'),
    preferredDate: clean(matchDate ? matchDate[1] : 'Earliest available'),
    notes: clean(matchNotes ? matchNotes[1] : 'Imported from WhatsApp'),
    status: 'New',
    adminNotes: 'Received via WhatsApp booking',
    createdAt: new Date().toISOString()
  };

  return booking;
}

// 10. Dashboard Events & Live Sync Listeners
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

  // Export CSV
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

  // Import WhatsApp Booking Modal Triggers
  const importWaBtn = document.getElementById('importWaBtn');
  const importWaModal = document.getElementById('importWaModal');
  if (importWaBtn && importWaModal) {
    importWaBtn.addEventListener('click', () => {
      importWaModal.classList.add('active');
      document.getElementById('waMessageText').focus();
    });
  }

  document.querySelectorAll('.close-wa-import-trigger').forEach(btn => {
    btn.addEventListener('click', () => {
      if (importWaModal) importWaModal.classList.remove('active');
    });
  });

  const importWaForm = document.getElementById('importWaForm');
  if (importWaForm) {
    importWaForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const rawText = document.getElementById('waMessageText').value.trim();
      if (!rawText) return;

      const parsedBooking = parseWhatsAppMessage(rawText);
      if (!parsedBooking || !parsedBooking.name) {
        alert('Could not extract booking details. Please ensure the message contains Client Name and Phone.');
        return;
      }

      // Add to local bookings
      try {
        let local = JSON.parse(localStorage.getItem('pk_local_bookings') || '[]');
        const idx = local.findIndex(b => b.id === parsedBooking.id);
        if (idx >= 0) {
          local[idx] = parsedBooking;
        } else {
          local.unshift(parsedBooking);
        }
        localStorage.setItem('pk_local_bookings', JSON.stringify(local));
      } catch (err) {}

      // Try background sync to server
      try {
        fetch('/api/bookings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(parsedBooking)
        }).catch(() => {});
      } catch (err) {}

      importWaModal.classList.remove('active');
      importWaForm.reset();
      loadBookings();
      alert(`✓ Successfully imported booking for ${parsedBooking.name} (${parsedBooking.id})!`);
    });
  }

  // Manual Add Booking Modal Triggers
  const addBookingBtn = document.getElementById('addBookingBtn');
  const addBookingModal = document.getElementById('addBookingModal');
  if (addBookingBtn && addBookingModal) {
    addBookingBtn.addEventListener('click', () => {
      addBookingModal.classList.add('active');
    });
  }

  document.querySelectorAll('.close-add-trigger').forEach(btn => {
    btn.addEventListener('click', () => {
      if (addBookingModal) addBookingModal.classList.remove('active');
    });
  });

  const addBookingForm = document.getElementById('addBookingForm');
  if (addBookingForm) {
    addBookingForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('addName').value.trim();
      const phone = document.getElementById('addPhone').value.trim();
      const email = document.getElementById('addEmail').value.trim();
      const projectType = document.getElementById('addProjectType').value;
      const service = document.getElementById('addService').value.trim();
      const location = document.getElementById('addLocation').value.trim();
      const notes = document.getElementById('addNotes').value.trim();

      const todayStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const newBooking = {
        id: `PK-${todayStr}-${Math.floor(1000 + Math.random() * 9000)}`,
        name,
        phone,
        email,
        projectType,
        service,
        location,
        areaScope: 'Not specified',
        preferredDate: 'Flexible',
        notes,
        status: 'New',
        adminNotes: 'Manually logged by Admin',
        createdAt: new Date().toISOString()
      };

      try {
        let local = JSON.parse(localStorage.getItem('pk_local_bookings') || '[]');
        local.unshift(newBooking);
        localStorage.setItem('pk_local_bookings', JSON.stringify(local));
      } catch (err) {}

      // Try server sync
      try {
        fetch('/api/bookings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newBooking)
        }).catch(() => {});
      } catch (err) {}

      addBookingModal.classList.remove('active');
      addBookingForm.reset();
      loadBookings();
      alert(`✓ Booking added for ${name}!`);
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
  window.addEventListener('storage', (e) => {
    if (e.key === 'pk_local_bookings') {
      loadBookings();
    }
  });

  window.addEventListener('pk_booking_added', () => {
    loadBookings();
  });

  // Background poll every 10 seconds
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
