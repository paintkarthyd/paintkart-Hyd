// PAINTKART HYDERABAD - Main Client Script
// Optimized for Mobile App Experience and Desktop/Laptop Interactivity

document.addEventListener('DOMContentLoaded', () => {
  initMobileMenu();
  initServicesFilter();
  initPortfolioFilter();
  initQuickAreaTags();
  initServiceSelectButtons();
  initBookingForm();
  initModalHandlers();
  initFloatingButtonScroll();
});

// 1. Mobile Menu Drawer & Backdrop Handlers
function initMobileMenu() {
  const toggleBtn = document.getElementById('mobileToggle');
  const closeBtn = document.getElementById('mobileDrawerClose');
  const drawer = document.getElementById('mobileDrawer');
  const backdrop = document.getElementById('drawerBackdrop');

  function openDrawer() {
    if (drawer) drawer.classList.add('active');
    if (backdrop) backdrop.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeDrawer() {
    if (drawer) drawer.classList.remove('active');
    if (backdrop) backdrop.classList.remove('active');
    document.body.style.overflow = '';
  }

  if (toggleBtn) {
    toggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openDrawer();
    });
  }

  if (closeBtn) {
    closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeDrawer();
    });
  }

  if (backdrop) {
    backdrop.addEventListener('click', closeDrawer);
  }

  // Close drawer when any mobile-nav-link or drawer button is tapped
  document.querySelectorAll('.mobile-nav-link, .mobile-drawer-footer .btn').forEach(link => {
    link.addEventListener('click', () => {
      closeDrawer();
    });
  });

  // Reset drawer state on screen resize to laptop/desktop
  window.addEventListener('resize', () => {
    if (window.innerWidth > 768) {
      closeDrawer();
    }
  });
}

// 2. Services Filter Tabs
function initServicesFilter() {
  const filterBtns = document.querySelectorAll('.services-filter .filter-btn');
  const serviceCards = document.querySelectorAll('.service-card');

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const filter = btn.getAttribute('data-filter');

      serviceCards.forEach(card => {
        const category = card.getAttribute('data-category');
        if (filter === 'all' || category === filter || category.includes(filter)) {
          card.style.display = 'flex';
        } else {
          card.style.display = 'none';
        }
      });
    });
  });
}

// 3. Portfolio Filter Tabs
function initPortfolioFilter() {
  const filterBtns = document.querySelectorAll('.portfolio-filter .filter-btn');
  const portfolioCards = document.querySelectorAll('.portfolio-card');

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const filter = btn.getAttribute('data-filter');

      portfolioCards.forEach(card => {
        const cat = card.getAttribute('data-category');
        if (filter === 'all' || cat === filter) {
          card.style.display = 'flex';
        } else {
          card.style.display = 'none';
        }
      });
    });
  });
}

// 4. Quick Area Tags click to fill input
function initQuickAreaTags() {
  const tags = document.querySelectorAll('.quick-tag');
  const locationInput = document.getElementById('location');

  tags.forEach(tag => {
    tag.addEventListener('click', () => {
      const area = tag.textContent.trim();
      if (locationInput) {
        locationInput.value = area;
        locationInput.focus();
      }
    });
  });
}

// 5. "Book This Service" buttons
function initServiceSelectButtons() {
  const selectBtns = document.querySelectorAll('.btn-select-service');
  const serviceSelect = document.getElementById('service');
  const bookingSection = document.getElementById('book-inspection');

  selectBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const serviceName = btn.getAttribute('data-service');
      if (serviceSelect && serviceName) {
        serviceSelect.value = serviceName;
      }
      if (bookingSection) {
        bookingSection.scrollIntoView({ behavior: 'smooth' });
      }
    });
  });
}

// Helper: Save booking to local storage and dispatch cross-tab update
function saveBookingToLocal(booking) {
  try {
    const localList = JSON.parse(localStorage.getItem('pk_local_bookings') || '[]');
    const idx = localList.findIndex(b => b.id === booking.id);
    if (idx >= 0) {
      localList[idx] = { ...localList[idx], ...booking };
    } else {
      localList.unshift(booking);
    }
    localStorage.setItem('pk_local_bookings', JSON.stringify(localList));
    window.dispatchEvent(new CustomEvent('pk_booking_added', { detail: booking }));
  } catch (e) {
    console.warn('Could not save to localStorage:', e);
  }
}

// 6. Booking Form Submission & WhatsApp Sync
function initBookingForm() {
  const form = document.getElementById('bookingForm');
  const submitBtn = document.getElementById('submitBtn');

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = document.getElementById('name').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const email = document.getElementById('email').value.trim();
    const projectType = document.getElementById('projectType').value;
    const service = document.getElementById('service').value;
    const location = document.getElementById('location').value.trim();
    const areaScope = document.getElementById('areaScope').value.trim();
    const preferredDate = document.getElementById('preferredDate').value;
    const notes = document.getElementById('notes').value.trim();

    if (!name || !phone || !service || !location) {
      alert('Please fill in all required fields (Name, Phone, Service, and Location in Hyderabad).');
      return;
    }

    // Set loading state
    const originalBtnText = submitBtn.innerHTML;
    submitBtn.disabled = true;
    submitBtn.innerHTML = `
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="spin-icon">
        <circle cx="12" cy="12" r="10" stroke-opacity="0.25"></circle>
        <path d="M12 2a10 10 0 0 1 10 10"></path>
      </svg>
      Recording Booking & Syncing WhatsApp...
    `;

    const payload = {
      name,
      phone,
      email,
      projectType,
      service,
      location,
      areaScope,
      preferredDate,
      notes
    };

    // Immediately generate client-side record so admin portal gets it instantly
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const clientBooking = {
      id: `PK-${dateStr}-${randomNum}`,
      ...payload,
      status: 'New',
      adminNotes: '',
      createdAt: new Date().toISOString()
    };

    // Persist immediately in localStorage
    saveBookingToLocal(clientBooking);

    try {
      const response = await fetch('/api/bookings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        const result = await response.json();
        if (result.success && result.booking) {
          saveBookingToLocal(result.booking);
          showConfirmationModal(result.booking, result.waUrl, result.emailUrl);
          try {
            window.open(result.waUrl, '_blank');
          } catch (err) {
            console.warn('Popup blocked, client can use direct modal button:', err);
          }
          form.reset();
          return;
        }
      }
      throw new Error('API offline or static hosting environment');
    } catch (err) {
      console.warn('Handling booking with direct client-side WhatsApp dispatch:', err);

      const ownerNumber = '916301965520';
      const waText = 
`*NEW PAINTING BOOKING / INQUIRY* 🎨
*PAINTKART - Hyderabad*
──────────────────────
📋 *Ref ID:* ${clientBooking.id}
👤 *Client Name:* ${clientBooking.name}
📞 *Phone:* ${clientBooking.phone}
${clientBooking.email ? `📧 *Email:* ${clientBooking.email}\n` : ''}🏢 *Project Type:* ${clientBooking.projectType}
🛠️ *Service Required:* ${clientBooking.service}
📍 *Location in Hyderabad:* ${clientBooking.location}
${clientBooking.areaScope ? `📐 *Scope / Area:* ${clientBooking.areaScope}\n` : ''}${clientBooking.preferredDate ? `📅 *Preferred Service Date:* ${clientBooking.preferredDate}\n` : ''}${clientBooking.notes ? `📝 *Requirements / Notes:* ${clientBooking.notes}\n` : ''}──────────────────────
_Submitted via Paintkart Portal at ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}_`;

      const fallbackWaUrl = `https://wa.me/${ownerNumber}?text=${encodeURIComponent(waText)}`;
      showConfirmationModal(clientBooking, fallbackWaUrl);
      try {
        window.open(fallbackWaUrl, '_blank');
      } catch (e) {
        console.warn('Popup blocked, use modal button:', e);
      }
      form.reset();
    } finally {
      submitBtn.disabled = false;
      submitBtn.innerHTML = originalBtnText;
    }
  });
}

// 7. Show Confirmation Modal
function showConfirmationModal(booking, waUrl, emailUrl) {
  const modal = document.getElementById('confirmationModal');
  if (!modal) return;

  document.getElementById('modalRefId').textContent = booking.id;
  document.getElementById('modalClientName').textContent = booking.name;
  document.getElementById('modalPhone').textContent = booking.phone;
  document.getElementById('modalService').textContent = booking.service;
  document.getElementById('modalLocation').textContent = booking.location;
  document.getElementById('modalDate').textContent = booking.preferredDate || 'Earliest available';

  const waBtn = document.getElementById('modalWaBtn');
  if (waBtn) {
    waBtn.href = waUrl;
  }

  // Generate Email notification URL to owner
  if (!emailUrl) {
    const emailSubject = encodeURIComponent(`[New Booking ${booking.id}] ${booking.name} - ${booking.service}`);
    const emailBody = encodeURIComponent(
`NEW PAINTING BOOKING / INQUIRY - PAINTKART HYDERABAD
─────────────────────────────────────────────
Ref ID: ${booking.id}
Client Name: ${booking.name}
Phone: ${booking.phone}
Email: ${booking.email || 'N/A'}
Project Type: ${booking.projectType || 'General'}
Service Required: ${booking.service}
Location in Hyderabad: ${booking.location}
Scope / Area: ${booking.areaScope || 'N/A'}
Preferred Service Date: ${booking.preferredDate || 'Earliest available'}
Notes / Requirements: ${booking.notes || 'None provided'}
─────────────────────────────────────────────
Submitted via Paintkart Official Portal`
    );
    emailUrl = `mailto:paintkart.hyd@gmail.com?subject=${emailSubject}&body=${emailBody}`;
  }

  const emailBtn = document.getElementById('modalEmailBtn');
  if (emailBtn) {
    emailBtn.href = emailUrl;
  }

  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
}

// 8. Modal Handlers
function initModalHandlers() {
  const modal = document.getElementById('confirmationModal');
  const closeBtns = document.querySelectorAll('.close-modal-trigger');

  if (modal) {
    closeBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        modal.classList.remove('active');
        document.body.style.overflow = '';
      });
    });

    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.classList.remove('active');
        document.body.style.overflow = '';
      }
    });
  }
}

// 9. Floating Quick Booking Button - Smart Desktop Visibility
function initFloatingButtonScroll() {
  const floatBtn = document.querySelector('.floating-book-btn');
  const heroSection = document.getElementById('home');
  const bookingSection = document.getElementById('book-inspection');

  if (!floatBtn || !heroSection) return;

  function updateVisibility() {
    if (window.innerWidth <= 768) {
      floatBtn.classList.remove('visible');
      return;
    }

    const scrollY = window.scrollY || window.pageYOffset;
    const heroHeight = heroSection.offsetHeight || 500;
    let nearBooking = false;

    if (bookingSection) {
      const rect = bookingSection.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) {
        nearBooking = true;
      }
    }

    // Only appear once user has scrolled past hero, and hide when looking at the booking form
    if (scrollY > heroHeight * 0.7 && !nearBooking) {
      floatBtn.classList.add('visible');
    } else {
      floatBtn.classList.remove('visible');
    }
  }

  window.addEventListener('scroll', updateVisibility, { passive: true });
  window.addEventListener('resize', updateVisibility, { passive: true });
  updateVisibility();
}
