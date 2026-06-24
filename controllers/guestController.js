const { readData, writeData } = require('../utils/fileHandler');

// Helper to check if role can manage guests
function checkGuestAccess(req, res, needWrite = false) {
  const { role } = req.user;
  if (role === 'housekeeper') {
    res.status(403).json({ error: 'Forbidden: Housekeepers cannot access guest information.' });
    return false;
  }
  return true;
}

// GET /api/guests
function getGuests(req, res) {
  if (!checkGuestAccess(req, res)) return;

  const data = readData();
  let guests = data.guests || [];

  // Search by guest name, passport number or phone
  if (req.query.search) {
    const query = req.query.search.toString().trim().toLowerCase();
    guests = guests.filter(g => 
      (g.fullName && g.fullName.toLowerCase().includes(query)) ||
      (g.passportNumber && g.passportNumber.toLowerCase().includes(query)) ||
      (g.phone && g.phone.toLowerCase().includes(query)) ||
      (g.email && g.email.toLowerCase().includes(query))
    );
  }

  res.json(guests);
}

// GET /api/guests/:id
function getGuestById(req, res) {
  if (!checkGuestAccess(req, res)) return;

  const id = parseInt(req.params.id, 10);
  const data = readData();
  const guest = data.guests.find(g => g.id === id);

  if (!guest) {
    return res.status(404).json({ error: 'Guest not found.' });
  }

  // Get bookings history for this guest
  const bookings = (data.bookings || []).filter(b => b.guestId === id);
  const bookingsWithRooms = bookings.map(b => {
    const room = (data.rooms || []).find(r => r.id === b.roomId);
    return {
      ...b,
      roomNumber: room ? room.roomNumber : 'Unknown',
      roomType: room ? room.type : 'Unknown',
      roomPrice: room ? room.price : 0
    };
  });

  // Find currently assigned room (bookingStatus is 'Checked-In')
  const activeBooking = bookings.find(b => b.bookingStatus === 'Checked-In');
  let currentRoom = null;
  if (activeBooking) {
    currentRoom = (data.rooms || []).find(r => r.id === activeBooking.roomId) || null;
  }

  res.json({
    guest,
    currentRoom,
    bookings: bookingsWithRooms
  });
}

// POST /api/guests
function createGuest(req, res) {
  if (!checkGuestAccess(req, res, true)) return;

  const { fullName, passportNumber, phone, email, address } = req.body;

  if (!fullName || !passportNumber || !phone || !email) {
    return res.status(400).json({ error: 'Full name, passport number, phone, and email are required.' });
  }

  const data = readData();

  // Check if passport number already exists
  const existingGuest = (data.guests || []).find(g => g.passportNumber.toString().trim().toLowerCase() === passportNumber.toString().trim().toLowerCase());
  if (existingGuest) {
    return res.status(400).json({ error: `Guest with passport number ${passportNumber} already exists.` });
  }

  const newId = data.guests.length > 0 ? Math.max(...data.guests.map(g => g.id)) + 1 : 1;
  const newGuest = {
    id: newId,
    fullName,
    passportNumber,
    phone,
    email,
    address: address || ''
  };

  data.guests.push(newGuest);
  writeData(data);

  res.status(201).json(newGuest);
}

// PUT /api/guests/:id
function updateGuest(req, res) {
  if (!checkGuestAccess(req, res, true)) return;

  const id = parseInt(req.params.id, 10);
  const { fullName, passportNumber, phone, email, address } = req.body;

  const data = readData();
  const guestIndex = (data.guests || []).findIndex(g => g.id === id);

  if (guestIndex === -1) {
    return res.status(404).json({ error: 'Guest not found.' });
  }

  const existingGuest = data.guests[guestIndex];

  if (passportNumber !== undefined) {
    // Check conflict
    const conflict = data.guests.find(g => g.id !== id && g.passportNumber.toString().trim().toLowerCase() === passportNumber.toString().trim().toLowerCase());
    if (conflict) {
      return res.status(400).json({ error: `Passport number ${passportNumber} is already used by another guest.` });
    }
    existingGuest.passportNumber = passportNumber;
  }

  if (fullName !== undefined) existingGuest.fullName = fullName;
  if (phone !== undefined) existingGuest.phone = phone;
  if (email !== undefined) existingGuest.email = email;
  if (address !== undefined) existingGuest.address = address;

  data.guests[guestIndex] = existingGuest;
  writeData(data);

  res.json(existingGuest);
}

// DELETE /api/guests/:id
function deleteGuest(req, res) {
  // Only Admin can delete a guest
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: Only administrators can delete guest profiles.' });
  }

  const id = parseInt(req.params.id, 10);
  const data = readData();
  const guestIndex = (data.guests || []).findIndex(g => g.id === id);

  if (guestIndex === -1) {
    return res.status(404).json({ error: 'Guest not found.' });
  }

  // Check if guest has active bookings
  const activeBooking = (data.bookings || []).find(b => b.guestId === id && (b.bookingStatus === 'Confirmed' || b.bookingStatus === 'Checked-In'));
  if (activeBooking) {
    return res.status(400).json({ error: 'Cannot delete guest with active bookings.' });
  }

  data.guests.splice(guestIndex, 1);
  writeData(data);

  res.json({ message: 'Guest deleted successfully.' });
}

module.exports = {
  getGuests,
  getGuestById,
  createGuest,
  updateGuest,
  deleteGuest
};
