
import { publishRealtime } from "./gcp-pubsub.js";
import { sendNotification } from "./aws-sns.js";
import { enqueueOffline } from "./azure-servicebus.js";

let SERVER_ID = null;
const users = {};
const groups = {};

export function setServerId(id){ SERVER_ID = id; }
export function getSocketId(user){ return users[user]; }

export default function socketHandler(io, { serverId } = {}){
  setServerId(serverId || `server-${Date.now()}-${Math.random().toString(36).slice(2,8)}`);

  io.on("connection", socket => {

    socket.on("login", user => {
      socket.user = user;
      users[user] = socket.id;
      console.log(`User logged in: ${user} (socket: ${socket.id})`);
      socket.emit("login-success", user);
    });

    socket.on("private-message", async msg => {
      try{
        console.log(`Message from ${msg.from} to ${msg.to}: "${msg.text}"`);
        console.log(`Users connected: ${Object.keys(users).join(', ')}`);
        
        msg.status = "sent";
        // tag the message with this server's id so subscribers can ignore echoes
        msg.serverId = SERVER_ID;

        await publishRealtime(msg);
        await sendNotification(msg);

        const toSocket = users[msg.to];
        console.log(`Looking for ${msg.to}, socket: ${toSocket}`);
        
        if(toSocket){
          msg.status = "delivered";
          console.log(`Delivering to socket ${toSocket}`);
          io.to(toSocket).emit("message", msg);
          socket.emit("read", msg);
        } else {
          console.log(`${msg.to} not online, queueing...`);
          await enqueueOffline(msg);
        }
      }catch(e){
        console.error('Error handling private message:', e);
        socket.emit('error', {message: 'Message delivery failed'});
      }
    });

    socket.on("group-message", async data => {
      if(!groups[data.group]) groups[data.group]=[];
      if(!groups[data.group].includes(socket.id))
        groups[data.group].push(socket.id);

      groups[data.group].forEach(id => {
        io.to(id).emit("group-message", data);
      });
    });

    socket.on("disconnect", () => {
      if(socket.user){
        delete users[socket.user];
        socket.broadcast.emit("lastseen", {
          user: socket.user,
          time: Date.now()
        });
      }
    });
  });
}
