// Guest Profile Detail View JS

document.addEventListener('DOMContentLoaded', async () => {
  const user = checkAuth();
  if (!user) return;

  // Enforce access control
  checkPagePermission(['admin', 'receptionist']);

  setupSidebarAndHeader();

  // Parse ID query param
  const urlParams = new URLSearchParams(window.location.search);
  const guestId = urlParams.get('id');

  if (!guestId) {
    showAlert('No guest ID provided in search query. Redirecting back to guests list.', 'danger');
    setTimeout(() => {
      window.location.href = '/guests';
    }, 2000);
    return;
  }

  // Element targets
  const gNameEl = document.getElementById('g-fullName');
  const gIdEl = document.getElementById('g-id');
  const gEmailEl = document.getElementById('g-email');
  const gPassportEl = document.getElementById('g-passport');
  const gPhoneEl = document.getElementById('g-phone');
  const gAddressEl = document.getElementById('g-address');
  
  const activeRoomCardEl = document.getElementById('active-room-card-container');
  const bookingsHistoryTableBody = document.getElementById('guest-bookings-history-body');

  try {
    const data = await apiRequest(`/guests/${guestId}`);
    const { guest, currentRoom, bookings } = data;

    // Fill personal details
    if (gNameEl) gNameEl.innerText = guest.fullName;
    if (gIdEl) gIdEl.innerText = guest.id;
    if (gEmailEl) gEmailEl.innerText = guest.email;
    if (gPassportEl) gPassportEl.innerText = guest.passportNumber;
    if (gPhoneEl) gPhoneEl.innerText = guest.phone;
    if (gAddressEl) gAddressEl.innerText = guest.address || 'Not Specified';

    // Render Active Room Card if available
    if (activeRoomCardEl) {
      if (currentRoom) {
        let badgeClass = 'badge-available';
        if (currentRoom.status === 'Occupied') badgeClass = 'badge-occupied';
        else if (currentRoom.status === 'Cleaning') badgeClass = 'badge-cleaning';

        activeRoomCardEl.innerHTML = `
          <div class="card card-luxury h-100 border-start border-4 border-success">
            <div class="card-body">
              <div class="d-flex justify-content-between align-items-start mb-3">
                <div>
                  <h6 class="text-uppercase text-muted tracking-wider small mb-1">Current Stay Room</h6>
                  <h3 class="fw-bold mb-0 text-dark">Room ${currentRoom.roomNumber}</h3>
                </div>
                <span class="badge ${badgeClass} px-3 py-2 fs-7">${currentRoom.status}</span>
              </div>
              <div class="row text-center mt-4">
                <div class="col-6 border-end">
                  <div class="text-muted small">Room Type</div>
                  <div class="fw-bold fs-6 text-dark">${currentRoom.type}</div>
                </div>
                <div class="col-6">
                  <div class="text-muted small">Daily Rate</div>
                  <div class="fw-bold fs-6 text-success">$${currentRoom.price}</div>
                </div>
              </div>
            </div>
          </div>
        `;
      } else {
        activeRoomCardEl.innerHTML = `
          <div class="card card-luxury h-100 text-center py-5">
            <div class="card-body d-flex flex-column justify-content-center">
              <i class="bi bi-door-closed text-muted mb-2" style="font-size: 2.5rem;"></i>
              <h5 class="text-muted mb-0">No Active Room Stay</h5>
              <p class="text-muted small mt-1 mb-0">This guest is not currently checked-in to any room.</p>
            </div>
          </div>
        `;
      }
    }

    // Render bookings history list
    if (bookingsHistoryTableBody) {
      if (bookings.length === 0) {
        bookingsHistoryTableBody.innerHTML = `<tr><td colspan="7" class="text-center text-muted py-4">No reservations on file.</td></tr>`;
      } else {
        bookingsHistoryTableBody.innerHTML = bookings.map(b => {
          let statusBadge = '';
          if (b.bookingStatus === 'Confirmed') statusBadge = '<span class="badge badge-confirmed">Confirmed</span>';
          else if (b.bookingStatus === 'Checked-In') statusBadge = '<span class="badge badge-checkedin">Checked-In</span>';
          else if (b.bookingStatus === 'Checked-Out') statusBadge = '<span class="badge badge-checkedout">Checked-Out</span>';
          else if (b.bookingStatus === 'Cancelled') statusBadge = '<span class="badge badge-cancelled">Cancelled</span>';

          let payBadge = '';
          if (b.paymentStatus === 'Paid') payBadge = '<span class="badge badge-paid">Paid</span>';
          else payBadge = '<span class="badge badge-pending">Pending</span>';

          return `
            <tr>
              <td class="fw-bold">#${b.id}</td>
              <td><span class="badge bg-secondary">Room ${b.roomNumber}</span></td>
              <td>${b.roomType}</td>
              <td>${b.checkInDate}</td>
              <td>${b.checkOutDate}</td>
              <td>${payBadge}</td>
              <td>${statusBadge}</td>
            </tr>
          `;
        }).join('');
      }
    }

  } catch (error) {
    console.error('Error fetching guest profile info:', error);
    showAlert('Failed to load guest profile and history details.', 'danger');
  }
});
