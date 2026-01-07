
# WhatsApp Ultimate - Multi-Cloud Chat Application

A real-time chat application built with Socket.IO that integrates with multiple cloud messaging services:
- **Google Cloud Pub/Sub** for real-time message publishing
- **AWS SNS** for push notifications  
- **Azure Service Bus** for offline message queuing

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Client (Socket.IO)                     │
└────────────┬────────────────────────────────────────────────┘
             │
┌────────────▼────────────────────────────────────────────────┐
│              Express Server + Socket.IO Handler             │
├──────────────────────────────────────────────────────────────┤
│  • Real-time message delivery via Socket.IO                │
│  • User presence tracking (login/logout)                   │
│  • Message status management (sent/delivered/read)         │
│  • HTTP endpoint for SNS notifications                     │
└────────────┬────────────────────────────────────────────────┘
             │
     ┌───────┴────────┬────────────────┬──────────────────┐
     │                │                │                  │
     ▼                ▼                ▼                  ▼
┌──────────┐   ┌────────────┐   ┌──────────────┐   ┌──────────────┐
│  GCP     │   │   AWS      │   │   Azure      │   │ Local Queue  │
│ Pub/Sub  │   │    SNS     │   │ Service Bus  │   │  (optional)  │
└──────────┘   └────────────┘   └──────────────┘   └──────────────┘
   Publish       Notifications    Offline Msgs        Dev Testing
   Messages
```

## Features

✅ **Real-time Private Messaging** - Messages delivered instantly when both users are online
✅ **Multi-Cloud Support** - Seamlessly publish to GCP, notify via AWS SNS, and queue offline messages on Azure
✅ **Offline Message Handling** - Messages from offline users are queued and delivered when they reconnect
✅ **Message Status Tracking** - Single ✓ (sent), double ✓✓ (delivered), blue ✓✓ (read)
✅ **User Presence** - See when users come online/offline (last seen timestamps)
✅ **Service Isolation** - Cloud services operate independently; one service failure doesn't block the app
✅ **Cross-Server Broadcasting** - Multiple server instances can communicate via cloud brokers

## Project Structure

```
.
├── server/
│   ├── index.js              # Express + Socket.IO setup, SNS HTTP endpoint
│   ├── socket.js             # Socket.IO connection handlers
│   ├── broker.js             # Cloud provider subscription handlers
│   ├── gcp-pubsub.js         # Google Cloud Pub/Sub publisher
│   ├── aws-sns.js            # AWS SNS publisher
│   └── azure-servicebus.js   # Azure Service Bus queue publisher
├── client/
│   └── index.html            # Rich UI with message history & contact management
├── package.json
├── .env.example
└── README.md
```

## Installation

### Prerequisites
- Node.js 16+
- npm or yarn

### Setup

1. **Clone/Extract the project:**
```bash
cd whatsapp-ultimate-multicloud
```

2. **Install dependencies:**
```bash
npm install
```

3. **Configure environment variables:**
```bash
cp .env.example .env
# Edit .env with your cloud credentials
```

4. **Start the server:**
```bash
npm start
```

5. **Open in browser:**
```
http://localhost:3000
```

## Configuration

### Required Environment Variables

Create a `.env` file (copy from `.env.example`):

```env
PORT=3000
SERVER_ID=server-prod-01

# GCP Pub/Sub (optional but recommended for real-time)
GCP_PROJECT_ID=your-project-id
GCP_TOPIC=chat-messages
GCP_SUBSCRIPTION=chat-messages-subscription

# AWS SNS (optional for notifications)
AWS_REGION=us-east-1
AWS_SNS_TOPIC_ARN=arn:aws:sns:region:account:topic
AWS_ACCESS_KEY_ID=your-key
AWS_SECRET_ACCESS_KEY=your-secret

# Azure Service Bus (optional for offline queuing)
AZURE_SERVICEBUS_CONNECTION=Endpoint=sb://...
AZURE_QUEUE=offline-messages
```

**Note:** All cloud services are optional. The app works fine with just Socket.IO for local testing.

## Cloud Provider Setup

### Google Cloud Pub/Sub

1. Create a GCP project and enable Pub/Sub API
2. Create a topic (e.g., `chat-messages`)
3. Create a pull subscription (e.g., `chat-messages-subscription`)
4. Create a service account and download JSON key
5. Set environment variables:
```bash
export GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account-key.json
export GCP_PROJECT_ID=your-project-id
export GCP_TOPIC=chat-messages
export GCP_SUBSCRIPTION=chat-messages-subscription
```

### AWS SNS

1. Create an SNS topic (e.g., `chat-notifications`)
2. Create an IAM user with SNS publish permissions
3. Get Access Key ID and Secret Access Key
4. Create an HTTPS subscription pointing to `https://your-domain/sns` with raw message delivery enabled
5. Set environment variables:
```bash
export AWS_REGION=us-east-1
export AWS_SNS_TOPIC_ARN=arn:aws:sns:us-east-1:123456789012:chat-notifications
export AWS_ACCESS_KEY_ID=your-access-key
export AWS_SECRET_ACCESS_KEY=your-secret-key
```

### Azure Service Bus

1. Create an Azure Service Bus namespace
2. Create a queue (e.g., `offline-messages`)
3. Get the connection string from Access Policies
4. Set environment variables:
```bash
export AZURE_SERVICEBUS_CONNECTION="Endpoint=sb://your-namespace.servicebus.windows.net/;SharedAccessKeyName=RootManageSharedAccessKey;SharedAccessKey=your-key"
export AZURE_QUEUE=offline-messages
```

## API Reference

### Client-Server Events

#### Client → Server

```javascript
// Login
socket.emit("login", "alice");

// Send private message
socket.emit("private-message", {
  from: "alice",
  to: "bob",
  text: "Hello!",
  timestamp: Date.now()
});

// Send group message (optional feature)
socket.emit("group-message", {
  group: "group-name",
  from: "alice",
  text: "Group message",
  timestamp: Date.now()
});
```

#### Server → Client

```javascript
// Login confirmation
socket.on("login-success", (userId) => {});

// Incoming message
socket.on("message", (msg) => {
  // { from, to, text, timestamp, status: 'sent|delivered|read' }
});

// Message read confirmation
socket.on("read", (msg) => {});

// User last seen
socket.on("lastseen", (data) => {
  // { user: "alice", time: timestamp }
});

// Group message (if subscribed)
socket.on("group-message", (data) => {});
```

### Message Flow

#### Online User Sends Message
```
Client A → Socket.IO → Server:
  1. Store message locally
  2. Publish to GCP Pub/Sub (async)
  3. Send SNS notification (async)
  4. Check if recipient online
  5. If yes: deliver via Socket.IO
  6. If no: queue on Azure Service Bus
```

#### Cloud Broker Receives Message
```
GCP/Azure → Server Broker:
  1. Check serverId (ignore if same server)
  2. Look up recipient socket
  3. Deliver via Socket.IO if connected
  4. Otherwise: re-queue for retry
```

#### SNS Notification (HTTP Callback)
```
AWS SNS → /sns endpoint:
  1. Verify SNS signature
  2. Parse message body
  3. Process via broker
  4. Deliver to recipient
```

## Development & Testing

### Local Testing (No Cloud Services Required)

1. Start the server:
```bash
npm start
```

2. Open multiple browser tabs/windows
3. Login as different users (e.g., "alice", "bob")
4. Send messages between tabs
5. Messages are delivered in real-time via Socket.IO

### Testing with GCP Pub/Sub

Use the GCP Cloud Console to publish test messages to your topic:

```bash
gcloud pubsub topics publish chat-messages --message='{"from":"external","to":"alice","text":"Test"}'
```

### Testing with AWS SNS

Subscribe to your SNS topic and manually trigger notifications via AWS Console.

### Testing with Azure Service Bus

Use Azure Storage Explorer or Azure CLI to monitor the queue:

```bash
az servicebus queue list --resource-group mygroup --namespace-name myns
```

## Troubleshooting

### Port Already in Use
```bash
# Change PORT in .env
PORT=3001 npm start

# Or kill the process using port 3000
lsof -i :3000
kill -9 <PID>
```

### Cloud Service Connection Errors
- **GCP**: Ensure `GOOGLE_APPLICATION_CREDENTIALS` env var points to a valid key file
- **AWS**: Verify IAM user has SNS publish permissions
- **Azure**: Check connection string syntax and namespace is reachable

### Messages Not Delivering
1. Check browser console for Socket.IO connection errors
2. Check server logs for broker errors
3. Verify cloud credentials are correctly set in `.env`
4. Try local-only testing first (no cloud services)

## Performance Considerations

- **Socket.IO**: Handles 10k+ concurrent connections per server
- **GCP Pub/Sub**: ~100ms latency, scales to millions of messages/sec
- **AWS SNS**: ~200ms latency, suitable for notifications
- **Azure Service Bus**: ~150ms latency, reliable queuing

For production, consider:
- Load balancing across multiple server instances
- Redis adapter for Socket.IO scaling (socket.io-redis)
- Message deduplication to prevent duplicates from multiple sources
- Dead letter queues for failed message delivery

## Security Recommendations

⚠️ **Development Only**: This is a demonstration application. For production:

1. **Authentication**: Implement user authentication (JWT, OAuth)
2. **Authorization**: Verify users can only access their own messages
3. **Encryption**: Use TLS/SSL for Socket.IO connections
4. **API Keys**: Rotate AWS/GCP/Azure keys regularly
5. **Rate Limiting**: Implement rate limits on message publishing
6. **Input Validation**: Sanitize all message content
7. **CORS**: Restrict origin in production (not `*`)

## License

MIT

## Author

Created as a demonstration of multi-cloud real-time messaging architecture.
