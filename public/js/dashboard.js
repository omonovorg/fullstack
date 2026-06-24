// Dashboard operations file

document.addEventListener('DOMContentLoaded', async () => {
  const user = checkAuth();
  if (!user) return;

  setupSidebarAndHeader();

  // Elements to update
  const totalRoomsEl = document.getElementById('total-rooms');
  const availableRoomsEl = document.getElementById('available-rooms');
  const occupiedRoomsEl = document.getElementById('occupied-rooms');
  const cleaningRoomsEl = document.getElementById('cleaning-rooms');
  
  const totalGuestsEl = document.getElementById('total-guests');
  const totalBookingsEl = document.getElementById('total-bookings');
  const paidBookingsEl = document.getElementById('paid-bookings');
  const pendingPaymentsEl = document.getElementById('pending-payments');
  
  const totalRevenueEl = document.getElementById('total-revenue');
  const revenueCardEl = document.getElementById('revenue-card');
  const guestStatsCol = document.getElementById('guest-stats-col');
  const bookingStatsCol = document.getElementById('booking-stats-col');
  
  const recentBookingsTableBody = document.getElementById('recent-bookings-body');
  const recentBookingsCard = document.getElementById('recent-bookings-card');

  // Role based UI adaptation
  if (user.role === 'housekeeper') {
    // Housekeeper can only see Rooms Stats. Hide guests, bookings and revenue
    if (guestStatsCol) guestStatsCol.classList.add('d-none');
    if (bookingStatsCol) bookingStatsCol.classList.add('d-none');
    if (revenueCardEl) revenueCardEl.classList.add('d-none');
    if (recentBookingsCard) recentBookingsCard.classList.add('d-none');
  } else if (user.role === 'receptionist') {
    // Receptionist cannot see Revenue
    if (revenueCardEl) revenueCardEl.classList.add('d-none');
  }

  try {
    const data = await apiRequest('/dashboard');
    const { stats, recentBookings } = data;

    // Update Room Stats (all roles can see this)
    if (totalRoomsEl) totalRoomsEl.innerText = stats.totalRooms;
    if (availableRoomsEl) availableRoomsEl.innerText = stats.availableRooms;
    if (occupiedRoomsEl) occupiedRoomsEl.innerText = stats.occupiedRooms;
    if (cleaningRoomsEl) cleaningRoomsEl.innerText = stats.cleaningRooms;

    // Update Guest/Booking Stats (only admin & receptionist)
    if (user.role !== 'housekeeper') {
      if (totalGuestsEl) totalGuestsEl.innerText = stats.totalGuests;
      if (totalBookingsEl) totalBookingsEl.innerText = stats.totalBookings;
      if (paidBookingsEl) paidBookingsEl.innerText = stats.paidBookings;
      if (pendingPaymentsEl) pendingPaymentsEl.innerText = stats.pendingPayments;
    }

    // Update Revenue (only admin)
    if (user.role === 'admin' && totalRevenueEl) {
      totalRevenueEl.innerText = `$${stats.totalRevenue.toLocaleString()}`;
    }

    // Render Recent Bookings Table (only admin & receptionist)
    if (user.role !== 'housekeeper' && recentBookingsTableBody) {
      if (recentBookings.length === 0) {
        recentBookingsTableBody.innerHTML = `<tr><td colspan="6" class="text-center text-muted py-4">No bookings found.</td></tr>`;
      } else {
        recentBookingsTableBody.innerHTML = recentBookings.map(b => {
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
              <td>${b.guestName}</td>
              <td><span class="badge bg-secondary">Room ${b.roomNumber}</span></td>
              <td>${b.checkInDate}</td>
              <td>${b.checkOutDate}</td>
              <td>${statusBadge}</td>
              <td>${payBadge}</td>
            </tr>
          `;
        }).join('');
      }
    }

  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    showAlert('Failed to load dashboard statistics. Please refresh the page.', 'danger');
  }
});
