const express = require('express')
const http = require("http");
const { initSocket, getIO, getOnlineUsers } = require("./socket");




const connectDB = require('./config/dbConfig')
const serverConfig = require('./config/serverConfig')
const userRouter = require('./routes/userRouter')
const authRouter = require('./routes/authRouter')
const rideRouter = require('./routes/rideRouter')
const riderRouter = require('./routes/riderRouter')
const deliveryRouter = require('./routes/deliveryroute')

const cors = require('cors')
const cookieParser = require('cookie-parser')
const PORT = serverConfig.PORT  
const app = express()

const server = http.createServer(app);

app.use(cookieParser())
app.use(express.json())
app.use(express.urlencoded({ extended: true }));
app.use(express.text());



app.use(cors({
  origin: [
    'https://on-way.vercel.app',
    'https://on-way-pilot.vercel.app',
    'http://localhost:5173',
    'http://localhost:5174'
  ],
  credentials: true
}));


 


const path = require('path');


app.use('/uploads', express.static(path.join(__dirname, 'uploads')));


app.use('/users',userRouter)
app.use('/auth',authRouter)
app.use('/ride',rideRouter)
app.use('/rider', riderRouter);
app.use('/delivery', deliveryRouter);



app.get('/hii',(req,res)=>{
  console.log(' /hii route hit');
    return res.json({message:'hello'})

})

// Temporary debug endpoint to force a ride_accepted emit for testing
app.post('/debug/emit-ride-accepted', (req, res) => {
  try {
    const { rideId, userId, pilot } = req.body || {};
    if (!rideId || !userId) {
      return res.status(400).json({ error: 'rideId and userId required' });
    }

    const io = getIO();
    if (!io) return res.status(500).json({ error: 'Socket.IO not initialized' });

    const payload = { rideId, pilot: pilot || { id: 'debug', name: 'Debug Pilot', phone: '', vehicleType: 'bike', location: { lat: 0, lng: 0 } } };

    // inspect internal onlineUsers mapping if available
    let socketIdFound = null;
    try {
      const online = getOnlineUsers();
      socketIdFound = online && online[userId] ? online[userId] : null;
    } catch (e) {
      // ignore
    }

    // try emit to direct socket id if found, otherwise emit to room
    if (socketIdFound) {
      io.to(socketIdFound).emit('ride_accepted', payload);
      console.log(`[debug] Emitted ride_accepted to socket ${socketIdFound} payload=`, payload);
      return res.json({ ok: true, method: 'socket', socketId: socketIdFound });
    } else {
      const room = `user_${userId}`;
      io.to(room).emit('ride_accepted', payload);
      console.log(`[debug] Emitted ride_accepted to room ${room} payload=`, payload);
      return res.json({ ok: true, method: 'room', room });
    }
  } catch (err) {
    console.error('debug emit error', err);
    return res.status(500).json({ error: 'internal' });
  }
});

// Quick test endpoint: emit to the first online user (if any)
app.get('/debug/run-sample', (req, res) => {
  try {
    const io = getIO();
    if (!io) return res.status(500).json({ error: 'Socket.IO not initialized' });

    const online = getOnlineUsers();
    const firstUserId = online ? Object.keys(online)[0] : null;
    if (!firstUserId) return res.status(404).json({ error: 'no online users found' });

    const payload = { rideId: 'sample_' + Date.now(), pilot: { id: 'debug', name: 'Debug Pilot', phone: '', vehicleType: 'bike', location: { lat: 0, lng: 0 } } };
    const socketId = online[firstUserId];
    io.to(socketId).emit('ride_accepted', payload);
    console.log(`[debug] run-sample emitted to user ${firstUserId} socket ${socketId}`);
    return res.json({ ok: true, userId: firstUserId, socketId });
  } catch (err) {
    console.error('debug run-sample error', err);
    return res.status(500).json({ error: 'internal' });
  }
});
server.listen(PORT, async () => {
  await connectDB();
  initSocket(server);
  console.log(`Server running on ${PORT}`);
});

