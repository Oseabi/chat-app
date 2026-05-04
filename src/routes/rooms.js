const express = require('express')
const router = express.Router()
const { getRooms, createRoom, deleteRoom } = require('../controllers/roomsController')
const { protect } = require('../middleware/auth')


router.get('/', protect, getRooms)
router.post('/', protect, createRoom)
router.delete('/:id', protect, deleteRoom)

module.exports = router