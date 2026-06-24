// Bookings Management JavaScript File

let allBookings = [];
let guestsList = [];
let roomsList = [];

document.addEventListener('DOMContentLoaded', async () => {
  const user = checkAuth();
  if (!user) return;

  // Enforce access control
  checkPagePermission(['admin', 'receptionist']);

  setupSidebarAndHeader();

  // Elements
  const bookingsTableBody = document.getElementById('bookings-table-body');
  const addBookingBtnContainer = document.getElementById('add-booking-btn-container');
  const filterPayment = document.getElementById('filter-payment-status');
  const filterBooking = document.getElementById('filter-booking-status');
  
  // Modals and Forms
  const bookingModalEl = document.getElementById('bookingModal');
  const bookingModal = bookingModalEl ? new bootstrap.Modal(bookingModalEl) : null;
  const bookingForm = document.getElementById('booking-form');
  const modalTitle = document.getElementById('bookingModalLabel');
  
  // Form fields
  const bookingIdInput = document.getElementById('booking-id');
  const guestSelect = document.getElementById('booking-guest-id');
  const roomSelect = document.getElementById('booking-room-id');
  const checkInInput = document.getElementById('booking-check-in');
  const checkOutInput = document.getElementById('booking-check-out');
  const paymentSelect = document.getElementById('booking-payment');
  const bookingStatusSelect = document.getElementById('booking-status');

  // Add Booking button visibility
  if (addBookingBtnContainer) {
    addBookingBtnContainer.innerHTML = `
      <button class="btn btn-warning fw-bold text-dark d-flex align-items-center gap-2 shadow-sm" id="btn-open-create-modal">
        <i class="bi bi-calendar-plus-fill"></i> New Booking
      </button>
    `;
    
    document.getElementById('btn-open-create-modal').addEventListener('click', () => {
      openBookingModal();
    });
  }

  // Load supporting data: guests and rooms for selection dropdowns
  async function loadFormData() {
    try {
      guestsList = await apiRequest('/guests');
      roomsList = await apiRequest('/rooms');
      
      // Populate guests select
      if (guestSelect) {
        guestSelect.innerHTML = '<option value="" disabled selected>Select Guest</option>' + 
          guestsList.map(g => `<option value="${g.id}">${g.fullName} (${g.passportNumber})</option>`).join('');
      }
    } catch (error) {
      console.error('Failed to load form dropdown data:', error);
    }
  }

  // Populate rooms select dropdown based on availability or current booking
  function populateRoomsDropdown(currentRoomId = null) {
    if (!roomSelect) return;

    // Filter available rooms, or keep the room currently booked
    const availableRooms = roomsList.filter(r => r.status === 'Available' || r.id === parseInt(currentRoomId, 10));

    roomSelect.innerHTML = '<option value="" disabled selected>Select Room</option>' +
      availableRooms.map(r => {
        const isCurrent = r.id === parseInt(currentRoomId, 10);
        const statusLabel = r.status === 'Available' ? 'Available' : 'Currently Assigned';
        return `<option value="${r.id}" ${isCurrent ? 'selected' : ''}>Room ${r.roomNumber} - ${r.type} ($${r.price}/night) [${statusLabel}]</option>`;
      }).join('');
  }

  // Load Bookings function
  async function loadBookings() {
    try {
      const qPay = filterPayment.value;
      const qBook = filterBooking.value;

      let queryParams = `?paymentStatus=${encodeURIComponent(qPay)}&bookingStatus=${encodeURIComponent(qBook)}`;
      const bookings = await apiRequest(`/bookings${queryParams}`);
      allBookings = bookings;
      renderBookings(bookings);
    } catch (error) {
      console.error('Failed to fetch bookings:', error);
      showAlert('Failed to load bookings list.', 'danger');
    }
  }

  // Render Bookings function
  function renderBookings(bookings) {
    if (!bookingsTableBody) return;

    if (bookings.length === 0) {
      bookingsTableBody.innerHTML = `<tr><td colspan="8" class="text-center text-muted py-4">No bookings found.</td></tr>`;
      return;
    }

    bookingsTableBody.innerHTML = bookings.map(b => {
      let bStatusBadge = 'badge-confirmed';
      if (b.bookingStatus === 'Checked-In') bStatusBadge = 'badge-checkedin';
      else if (b.bookingStatus === 'Checked-Out') bStatusBadge = 'badge-checkedout';
      else if (b.bookingStatus === 'Cancelled') bStatusBadge = 'badge-cancelled';

      let pStatusBadge = b.paymentStatus === 'Paid' ? 'badge-paid' : 'badge-pending';

      // Inline action check-in or check-out buttons for easy receptionist flow
      let inlineActionHtml = '';
      if (b.bookingStatus === 'Confirmed') {
        inlineActionHtml = `
          <button class="btn btn-xs btn-success btn-inline-checkin" data-id="${b.id}" title="Quick Check-In">
            <i class="bi bi-box-arrow-in-right"></i> Check-In
          </button>
        `;
      } else if (b.bookingStatus === 'Checked-In') {
        inlineActionHtml = `
          <button class="btn btn-xs btn-outline-dark btn-inline-checkout" data-id="${b.id}" title="Quick Check-Out">
            <i class="bi bi-box-arrow-left"></i> Check-Out
          </button>
        `;
      }

      // Action buttons depending on role
      let deleteBtnHtml = '';
      if (user.role === 'admin') {
        deleteBtnHtml = `
          <button class="btn btn-outline-danger btn-delete" data-id="${b.id}" title="Delete Booking">
            <i class="bi bi-trash-fill"></i>
          </button>
        `;
      }

      return `
        <tr>
          <td class="fw-bold">#${b.id}</td>
          <td>
            <a href="/guest-profile?id=${b.guestId}" class="fw-bold text-dark text-decoration-none">${b.guestName}</a>
            <div class="text-muted small">${b.guestPhone}</div>
          </td>
          <td>
            <div class="fw-bold">Room ${b.roomNumber}</div>
            <span class="text-muted small">${b.roomType}</span>
          </td>
          <td>
            <div class="small">In: <strong>${b.checkInDate}</strong></div>
            <div class="small">Out: <strong>${b.checkOutDate}</strong></div>
          </td>
          <td><span class="badge ${pStatusBadge} px-2 py-1">${b.paymentStatus}</span></td>
          <td><span class="badge ${bStatusBadge} px-2 py-1">${b.bookingStatus}</span></td>
          <td style="min-width: 120px;">${inlineActionHtml}</td>
          <td>
            <div class="btn-group btn-group-sm">
              <button class="btn btn-outline-primary btn-edit" data-id="${b.id}" title="Edit Reservation">
                <i class="bi bi-pencil-fill"></i>
              </button>
              ${deleteBtnHtml}
            </div>
          </td>
        </tr>
      `;
    }).join('');

    // Attach listeners
    document.querySelectorAll('.btn-edit').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const id = parseInt(e.currentTarget.getAttribute('data-id'), 10);
        openBookingModal(id);
      });
    });

    document.querySelectorAll('.btn-inline-checkin').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const id = parseInt(e.currentTarget.getAttribute('data-id'), 10);
        if (confirm('Perform Check-In for this guest now? This will mark room status as Occupied.')) {
          try {
            await apiRequest(`/bookings/${id}`, {
              method: 'PUT',
              body: JSON.stringify({ bookingStatus: 'Checked-In' })
            });
            showAlert('Guest checked-in successfully.');
            // Refresh lists
            await loadFormData();
            await loadBookings();
          } catch (err) {
            showAlert(err.message, 'danger');
          }
        }
      });
    });

    document.querySelectorAll('.btn-inline-checkout').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const id = parseInt(e.currentTarget.getAttribute('data-id'), 10);
        if (confirm('Perform Check-Out for this guest now? This will free the room and mark status as Cleaning.')) {
          try {
            await apiRequest(`/bookings/${id}`, {
              method: 'PUT',
              body: JSON.stringify({ bookingStatus: 'Checked-Out', paymentStatus: 'Paid' })
            });
            showAlert('Guest checked-out successfully. Room status updated to Cleaning.');
            // Refresh lists
            await loadFormData();
            await loadBookings();
          } catch (err) {
            showAlert(err.message, 'danger');
          }
        }
      });
    });

    if (user.role === 'admin') {
      document.querySelectorAll('.btn-delete').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          const id = parseInt(e.currentTarget.getAttribute('data-id'), 10);
          if (confirm('Are you sure you want to delete this booking? This is irreversible.')) {
            try {
              await apiRequest(`/bookings/${id}`, { method: 'DELETE' });
              showAlert('Booking deleted successfully.');
              await loadFormData();
              await loadBookings();
            } catch (err) {
              showAlert(err.message, 'danger');
            }
          }
        });
      });
    }
  }

  // Open Edit/Create Booking Modal
  function openBookingModal(bookingId = null) {
    if (!bookingForm || !bookingModal) return;
    
    bookingForm.reset();
    bookingIdInput.value = '';

    if (bookingId) {
      // Edit Mode
      const booking = allBookings.find(b => b.id === bookingId);
      if (!booking) return;

      bookingIdInput.value = booking.id;
      guestSelect.value = booking.guestId;
      
      // Populate room list ensuring current room is present
      populateRoomsDropdown(booking.roomId);
      roomSelect.value = booking.roomId;
      
      checkInInput.value = booking.checkInDate;
      checkOutInput.value = booking.checkOutDate;
      paymentSelect.value = booking.paymentStatus;
      bookingStatusSelect.value = booking.bookingStatus;

      modalTitle.innerText = `Edit Booking #${booking.id}`;
    } else {
      // Create Mode
      populateRoomsDropdown(); // Load empty/Available rooms
      modalTitle.innerText = 'Create New Reservation';
    }

    bookingModal.show();
  }

  // Handle Form Submission
  if (bookingForm) {
    bookingForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const bId = bookingIdInput.value;
      const isEdit = bId !== '';

      const bookingData = {
        guestId: parseInt(guestSelect.value, 10),
        roomId: parseInt(roomSelect.value, 10),
        checkInDate: checkInInput.value,
        checkOutDate: checkOutInput.value,
        paymentStatus: paymentSelect.value,
        bookingStatus: bookingStatusSelect.value
      };

      try {
        let endpoint = '/bookings';
        let method = 'POST';

        if (isEdit) {
          endpoint = `/bookings/${bId}`;
          method = 'PUT';
        }

        await apiRequest(endpoint, {
          method,
          body: JSON.stringify(bookingData)
        });

        showAlert(isEdit ? 'Booking updated successfully.' : 'Booking created successfully.');
        if (bookingModal) bookingModal.hide();
        await loadFormData(); // Refresh local list of rooms/status
        await loadBookings();
      } catch (err) {
        showAlert(err.message, 'danger');
      }
    });
  }

  // Bind Filters
  if (filterPayment) filterPayment.addEventListener('change', loadBookings);
  if (filterBooking) filterBooking.addEventListener('change', loadBookings);

  // Initial Load sequential
  await loadFormData();
  await loadBookings();
});
