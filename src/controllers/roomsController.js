console.log('roomsController loaded')
const pool = require('../config/db')

const getRooms = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT r.*, COUNT(m.id) as message_count,
        MAX(m.created_at) as last_message_at
       FROM rooms r
       LEFT JOIN messages m ON m.room_id = r.id
       GROUP BY r.id
       ORDER BY last_message_at DESC NULLS LAST, r.created_at DESC`
    )
    res.status(200).json({ success: true, rooms: result.rows })
  } catch (error) {
    console.error('GetRooms error:', error)
    res.status(500).json({ success: false, message: 'Server error' })
  }
}

const createRoom = async (req, res) => {
  try {
    const { name, description } = req.body
    if (!name) {
      return res.status(400).json({ success: false, message: 'Room name is required' })
    }
    const existing = await pool.query('SELECT id FROM rooms WHERE LOWER(name) = LOWER($1)', [name])
    if (existing.rows.length > 0) {
      return res.status(409).json({ success: false, message: 'A room with this name already exists' })
    }
    const result = await pool.query(
      `INSERT INTO rooms (name, description, created_by)
       VALUES ($1, $2, $3) RETURNING *`,
      [name, description || '', req.user.id]
    )
    res.status(201).json({ success: true, room: result.rows[0] })
  } catch (error) {
    console.error('CreateRoom error:', error)
    res.status(500).json({ success: false, message: 'Server error' })
  }
}

const deleteRoom = async (req, res) => {
  try {
    const room = await pool.query('SELECT * FROM rooms WHERE id = $1', [req.params.id])
    if (room.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Room not found' })
    }
    if (room.rows[0].created_by !== req.user.id) {
      return res.status(403).json({ success: false, message: 'Only the room creator can delete it' })
    }
    await pool.query('DELETE FROM rooms WHERE id = $1', [req.params.id])
    res.status(200).json({ success: true, message: 'Room deleted' })
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' })
  }
}

module.exports = { getRooms, createRoom, deleteRoom }