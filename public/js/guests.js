// Guests Management JavaScript File

let allGuests = [];

document.addEventListener('DOMContentLoaded', async () => {
  const user = checkAuth();
  if (!user) return;

  // Enforce access control
  checkPagePermission(['admin', 'receptionist']);

  setupSidebarAndHeader();

  // Elements
  const guestsTableBody = document.getElementById('guests-table-body');
  const addGuestBtnContainer = document.getElementById('add-guest-btn-container');
  const searchInput = document.getElementById('search-guest');
  
  // Modals and Forms
  const guestModalEl = document.getElementById('guestModal');
  const guestModal = guestModalEl ? new bootstrap.Modal(guestModalEl) : null;
  const guestForm = document.getElementById('guest-form');
  const modalTitle = document.getElementById('guestModalLabel');
  
  // Form fields
  const guestIdInput = document.getElementById('guest-id');
  const guestNameInput = document.getElementById('guest-name');
  const guestPassportInput = document.getElementById('guest-passport');
  const guestPhoneInput = document.getElementById('guest-phone');
  const guestEmailInput = document.getElementById('guest-email');
  const guestAddressInput = document.getElementById('guest-address');

  // Add Guest button visibility (both admin and receptionist can add guests)
  if (addGuestBtnContainer) {
    addGuestBtnContainer.innerHTML = `
      <button class="btn btn-warning fw-bold text-dark d-flex align-items-center gap-2 shadow-sm" id="btn-open-create-modal">
        <i class="bi bi-person-plus-fill"></i> Add Guest
      </button>
    `;
    
    document.getElementById('btn-open-create-modal').addEventListener('click', () => {
      openGuestModal();
    });
  }

  // Load Guests function
  async function loadGuests() {
    try {
      const qSearch = searchInput.value;
      let queryParams = `?search=${encodeURIComponent(qSearch)}`;
      const guests = await apiRequest(`/guests${queryParams}`);
      allGuests = guests;
      renderGuests(guests);
    } catch (error) {
      console.error('Failed to fetch guests:', error);
      showAlert('Failed to load guests list.', 'danger');
    }
  }

  // Render Guests function
  function renderGuests(guests) {
    if (!guestsTableBody) return;

    if (guests.length === 0) {
      guestsTableBody.innerHTML = `<tr><td colspan="6" class="text-center text-muted py-4">No guests found.</td></tr>`;
      return;
    }

    guestsTableBody.innerHTML = guests.map(guest => {
      // Action buttons depending on role
      let editBtnHtml = `
        <button class="btn btn-outline-primary btn-edit" data-id="${guest.id}" title="Edit Guest">
          <i class="bi bi-pencil-fill"></i>
        </button>
      `;

      let deleteBtnHtml = '';
      if (user.role === 'admin') {
        deleteBtnHtml = `
          <button class="btn btn-outline-danger btn-delete" data-id="${guest.id}" title="Delete Guest">
            <i class="bi bi-trash-fill"></i>
          </button>
        `;
      }

      return `
        <tr>
          <td class="fw-bold">#${guest.id}</td>
          <td>
            <div class="fw-bold text-dark fs-6">${guest.fullName}</div>
            <span class="text-muted small">${guest.email}</span>
          </td>
          <td><span class="badge bg-light text-dark font-monospace px-2 py-1 fs-7">${guest.passportNumber}</span></td>
          <td>${guest.phone}</td>
          <td><div class="text-truncate" style="max-width: 180px;">${guest.address || 'N/A'}</div></td>
          <td>
            <div class="btn-group btn-group-sm">
              <a href="/guest-profile?id=${guest.id}" class="btn btn-outline-info" title="View Profile">
                <i class="bi bi-eye-fill"></i>
              </a>
              ${editBtnHtml}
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
        openGuestModal(id);
      });
    });

    if (user.role === 'admin') {
      document.querySelectorAll('.btn-delete').forEach(btn => {
        btn.addEventListener('click', async (e) => {
          const id = parseInt(e.currentTarget.getAttribute('data-id'), 10);
          if (confirm('Are you sure you want to delete this guest profile? This is irreversible.')) {
            try {
              await apiRequest(`/guests/${id}`, { method: 'DELETE' });
              showAlert('Guest profile deleted successfully.');
              loadGuests();
            } catch (err) {
              showAlert(err.message, 'danger');
            }
          }
        });
      });
    }
  }

  // Open Edit/Create Guest Modal
  function openGuestModal(guestId = null) {
    if (!guestForm || !guestModal) return;
    
    guestForm.reset();
    guestIdInput.value = '';

    if (guestId) {
      // Edit Mode
      const guest = allGuests.find(g => g.id === guestId);
      if (!guest) return;

      guestIdInput.value = guest.id;
      guestNameInput.value = guest.fullName;
      guestPassportInput.value = guest.passportNumber;
      guestPhoneInput.value = guest.phone;
      guestEmailInput.value = guest.email;
      guestAddressInput.value = guest.address || '';

      modalTitle.innerText = `Edit Guest: ${guest.fullName}`;
    } else {
      // Create Mode
      modalTitle.innerText = 'Add New Guest';
    }

    guestModal.show();
  }

  // Handle Form Submission
  if (guestForm) {
    guestForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const guestId = guestIdInput.value;
      const isEdit = guestId !== '';

      const guestData = {
        fullName: guestNameInput.value,
        passportNumber: guestPassportInput.value,
        phone: guestPhoneInput.value,
        email: guestEmailInput.value,
        address: guestAddressInput.value
      };

      try {
        let endpoint = '/guests';
        let method = 'POST';

        if (isEdit) {
          endpoint = `/guests/${guestId}`;
          method = 'PUT';
        }

        await apiRequest(endpoint, {
          method,
          body: JSON.stringify(guestData)
        });

        showAlert(isEdit ? 'Guest profile updated successfully.' : 'Guest profile created successfully.');
        if (guestModal) guestModal.hide();
        loadGuests();
      } catch (err) {
        showAlert(err.message, 'danger');
      }
    });
  }

  // Bind Search
  if (searchInput) searchInput.addEventListener('input', loadGuests);

  // Initial Load
  loadGuests();
});
