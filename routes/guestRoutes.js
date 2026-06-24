const express = require('express');
const router = express.Router();
const guestController = require('../controllers/guestController');
const authMiddleware = require('../middleware/authMiddleware');

router.get('/', authMiddleware, guestController.getGuests);
router.get('/:id', authMiddleware, guestController.getGuestById);
router.post('/', authMiddleware, guestController.createGuest);
router.put('/:id', authMiddleware, guestController.updateGuest);
router.delete('/:id', authMiddleware, guestController.deleteGuest);

module.exports = router;
