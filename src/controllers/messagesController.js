const pool = require('../config/db')

const getMessages = async (req, res) => {
  try {
    const { roomId } = req.params
    const limit = parseInt(req.query.limit) || 50
    const result = await pool.query(
      `SELECT m.*, u.name as user_name
       FROM messages m
       JOIN users u ON u.id = m.user_id
       WHERE m.room_id = $1
       ORDER BY m.created_at DESC
       LIMIT $2`,
      [roomId, limit]
    )
    res.status(200).json({
      success: true,
      messages: result.rows.reverse()
    })
  } catch (error) {
    console.error('GetMessages error:', error)
    res.status(500).json({ success: false, message: 'Server error' })
  }
}

module.exports = { getMessages }