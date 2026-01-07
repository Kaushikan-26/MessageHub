
import express from "express";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { Server } from "socket.io";
import dotenv from "dotenv";
import socketHandler, { getSocketId } from "./socket.js";
import startBroker from "./broker.js";

dotenv.config();
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors:{origin:"*"} });

// create stable server id to avoid processing our own published messages
const SERVER_ID = process.env.SERVER_ID || `server-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;

app.use(express.static(path.join(__dirname,"../client")));
// pass server id into socket handler
socketHandler(io, { serverId: SERVER_ID });

// start cloud broker listeners (Pub/Sub, Service Bus)
const broker = startBroker(io, { getSocketId, serverId: SERVER_ID });

// endpoint for AWS SNS HTTP(s) notifications (SubscriptionConfirmation and Notification)
app.post('/sns', express.json({ type: '*/*' }), async (req, res) => {
  const type = req.headers['x-amz-sns-message-type'];
  const body = req.body;

  if(type === 'SubscriptionConfirmation' && body.SubscribeURL){
    try{
      await fetch(body.SubscribeURL);
      return res.send('ok');
    }catch(e){
      console.error('SNS subscribe failed', e);
      return res.status(500).end();
    }
  }

  if(type === 'Notification'){
    try{
      const message = JSON.parse(body.Message);
      if(broker && broker.processNotification) await broker.processNotification(message);
      return res.send('ok');
    }catch(e){
      console.error('SNS notification processing failed', e);
      return res.status(500).end();
    }
  }

  res.send('ok');
});

server.listen(process.env.PORT, '0.0.0.0', () => {
  const port = process.env.PORT || 3000;
  console.log(`MessageHub running on:`);
  console.log(`  Local: http://localhost:${port}`);
  console.log(`  Network: http://<your-ip>:${port}`);
  console.log(`To find your IP, run: ipconfig`);
});
