const express = require('express')
const http = require('http')
const { Server } = require('socket.io')
const cors = require('cors')
require('dotenv').config()

const pool = require('./src/config/db')
const { verifySocketToken } = require('./src/middleware/auth')

const authRoutes = require('./src/routes/auth')
const roomsRoutes = require('./src/routes/rooms')
const messagesRoutes = require('./src/routes/messages')

console.log('authRoutes:', typeof authRoutes)
console.log('roomsRoutes:', typeof roomsRoutes)
console.log('messagesRoutes:', typeof messagesRoutes)

const app = express()
const server = http.createServer(app)
const io = new Server(server, {
  cors: {
    origin: 'http://localhost:5173',
    methods: ['GET', 'POST']
  }
})

const PORT = process.env.PORT || 5002

app.use(cors())
app.use(express.json())

app.use('/api/auth', authRoutes)
app.use('/api/rooms', roomsRoutes)
app.use('/api/messages', messagesRoutes)

app.get('/', (req, res) => {
  res.json({ success: true, message: 'Chat API is running' })
})

const onlineUsers = new Map()

io.use((socket, next) => {
  const token = socket.handshake.auth.token
  if (!token) return next(new Error('Authentication required'))
  const decoded = verifySocketToken(token)
  if (!decoded) return next(new Error('Invalid token'))
  socket.user = decoded
  next()
})

io.on('connection', (socket) => {
  console.log(`User connected: ${socket.user.name}`)

  onlineUsers.set(socket.user.id, {
    id: socket.user.id,
    name: socket.user.name,
    socketId: socket.id
  })

  io.emit('online_users', Array.from(onlineUsers.values()))

  socket.on('join_room', async (roomId) => {
    socket.join(roomId)
    socket.to(roomId).emit('user_joined', {
      userId: socket.user.id,
      name: socket.user.name,
      roomId
    })
  })

  socket.on('leave_room', (roomId) => {
    socket.leave(roomId)
    socket.to(roomId).emit('user_left', {
      userId: socket.user.id,
      name: socket.user.name,
      roomId
    })
  })

  socket.on('send_message', async (data) => {
    const { roomId, content } = data
    if (!content || !content.trim()) return
    try {
      const result = await pool.query(
        'INSERT INTO messages (room_id, user_id, content) VALUES ($1, $2, $3) RETURNING id, room_id, user_id, content, created_at',
        [roomId, socket.user.id, content.trim()]
      )
      const message = { ...result.rows[0], user_name: socket.user.name }
      io.to(roomId).emit('new_message', message)
    } catch (error) {
      console.error('Message error:', error)
      socket.emit('message_error', { message: 'Could not send message' })
    }
  })

  socket.on('typing_start', (roomId) => {
    socket.to(roomId).emit('user_typing', {
      userId: socket.user.id,
      name: socket.user.name
    })
  })

  socket.on('typing_stop', (roomId) => {
    socket.to(roomId).emit('user_stopped_typing', {
      userId: socket.user.id
    })
  })

  socket.on('disconnect', () => {
    console.log(`User disconnected: ${socket.user.name}`)
    onlineUsers.delete(socket.user.id)
    io.emit('online_users', Array.from(onlineUsers.values()))
  })
})

server.listen(PORT, () => {
  console.log(`Chat server running on http://localhost:${PORT}`)
})