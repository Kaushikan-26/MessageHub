# API & Integration Guide

## Table of Contents
1. [Socket.IO Events](#socketio-events)
2. [HTTP Endpoints](#http-endpoints)
3. [Cloud Service Integrations](#cloud-service-integrations)
4. [Message Schema](#message-schema)
5. [Error Handling](#error-handling)

---

## Socket.IO Events

### Client → Server Events

#### `login`
Authenticate a user and establish presence.

```javascript
socket.emit('login', 'alice');

// Server response
socket.on('login-success', (userId) => {
  console.log('Logged in as:', userId);
});
```

**Parameters:**
- `userId` (string): Unique user identifier

**Response:** `login-success` event with the userId

---

#### `private-message`
Send a message to another user.

```javascript
socket.emit('private-message', {
  from: 'alice',
  to: 'bob',
  text: 'Hello!',
  timestamp: Date.now(),
  status: 'sent'
});
```

**Parameters:**
- `msg` (object):
  - `from` (string): Sender's user ID
  - `to` (string): Recipient's user ID
  - `text` (string): Message content
  - `timestamp` (number): Message timestamp (ms)
  - `status` (string): Optional, defaults to 'sent'

**Side Effects:**
- Publishes to GCP Pub/Sub
- Sends AWS SNS notification
- Queues to Azure Service Bus if recipient offline
- Delivers via Socket.IO if recipient online

---

#### `group-message`
Send a message to a group (optional feature).

```javascript
socket.emit('group-message', {
  group: 'developers',
  from: 'alice',
  text: 'Meeting at 3pm',
  timestamp: Date.now()
});
```

**Parameters:**
- `data` (object):
  - `group` (string): Group name
  - `from` (string): Sender's user ID
  - `text` (string): Message content
  - `timestamp` (number): Message timestamp (ms)

**Side Effects:**
- Broadcasts to all users in the group

---

### Server → Client Events

#### `message`
Incoming message from another user.

```javascript
socket.on('message', (msg) => {
  console.log(`From ${msg.from}: ${msg.text}`);
  // { from, to, text, timestamp, status: 'sent|delivered|read' }
});
```

**Message Object:**
```javascript
{
  from: 'alice',
  to: 'bob',
  text: 'Hello!',
  timestamp: 1234567890000,
  status: 'delivered', // 'sent', 'delivered', or 'read'
  serverId: 'server-prod-01'
}
```

---

#### `read`
Message read confirmation.

```javascript
socket.on('read', (msg) => {
  console.log('Message read by recipient');
});
```

---

#### `lastseen`
User's last activity timestamp.

```javascript
socket.on('lastseen', (data) => {
  console.log(`${data.user} was last seen at ${new Date(data.time)}`);
});
```

**Data Object:**
```javascript
{
  user: 'alice',
  time: 1234567890000
}
```

---

#### `group-message`
Incoming group message.

```javascript
socket.on('group-message', (data) => {
  console.log(`${data.from} in ${data.group}: ${data.text}`);
});
```

**Data Object:**
```javascript
{
  group: 'developers',
  from: 'alice',
  text: 'Meeting at 3pm',
  timestamp: 1234567890000
}
```

---

## HTTP Endpoints

### `POST /sns`
AWS SNS HTTP callback endpoint for receiving notifications.

**Headers:**
```
x-amz-sns-message-type: Notification
```

**Body (SNS Notification):**
```json
{
  "Type": "Notification",
  "MessageId": "22b80b92-fdea-4c2c-8f9d-bdfb0c7bbe05",
  "TopicArn": "arn:aws:sns:us-east-1:123456789012:chat-notifications",
  "Message": "{\"from\":\"alice\",\"to\":\"bob\",\"text\":\"Hello!\"}",
  "Timestamp": "2024-01-15T12:00:00.000Z",
  "SignatureVersion": "1",
  "Signature": "...",
  "SigningCertUrl": "https://sns.amazonaws.com/cert.pem",
  "UnsubscribeUrl": "https://sns.amazonaws.com/unsubscribe"
}
```

**Response:**
- `200 OK` - Message processed successfully
- `500 Internal Server Error` - Processing failed

**Notes:**
- Automatically handles SNS subscription confirmations
- Parses message body and passes to broker
- Ignores messages from the same serverId

---

## Cloud Service Integrations

### Google Cloud Pub/Sub

#### Publishing

**Trigger:** When a user sends a message

**Code:**
```javascript
// In gcp-pubsub.js
export async function publishRealtime(msg){
  await pubsub.topic(process.env.GCP_TOPIC)
    .publishMessage({ data: Buffer.from(JSON.stringify(msg)) });
}
```

**Payload:**
```json
{
  "from": "alice",
  "to": "bob",
  "text": "Hello!",
  "timestamp": 1234567890000,
  "serverId": "server-prod-01",
  "status": "sent"
}
```

#### Subscribing

**Trigger:** On server startup

**Code:**
```javascript
// In broker.js
const sub = pubsub.subscription(process.env.GCP_SUBSCRIPTION);

sub.on('message', message => {
  const payload = JSON.parse(message.data.toString());
  processMessage(payload);
  message.ack();
});
```

**Use Case:** 
- Multi-server message distribution
- Cross-region message delivery
- Real-time synchronization

---

### AWS SNS

#### Publishing

**Trigger:** When a user sends a message

**Code:**
```javascript
// In aws-sns.js
export function sendNotification(msg){
  return sns.publish({
    TopicArn: process.env.AWS_SNS_TOPIC_ARN,
    Message: JSON.stringify(msg)
  }).promise();
}
```

**Payload:**
```json
{
  "from": "alice",
  "to": "bob",
  "text": "Hello!",
  "timestamp": 1234567890000,
  "serverId": "server-prod-01",
  "status": "sent"
}
```

#### Subscribing

**Setup:**
```bash
aws sns subscribe \
  --topic-arn arn:aws:sns:us-east-1:123456789012:chat-notifications \
  --protocol https \
  --notification-endpoint https://your-domain.com/sns
```

**Use Case:**
- Push notifications to mobile apps
- Logging and auditing
- Third-party integrations
- SMS/Email notifications

---

### Azure Service Bus

#### Publishing (Queueing)

**Trigger:** When a message recipient is offline

**Code:**
```javascript
// In azure-servicebus.js
export async function enqueueOffline(msg){
  await sender.sendMessages({ body: msg });
}
```

**Payload:**
```javascript
{
  from: 'alice',
  to: 'bob',
  text: 'Hello!',
  timestamp: 1234567890000,
  serverId: 'server-prod-01',
  status: 'sent'
}
```

#### Subscribing

**Trigger:** On server startup

**Code:**
```javascript
// In broker.js (via azure-servicebus.js)
const receiver = sbClient.createReceiver(process.env.AZURE_QUEUE);

receiver.subscribe({
  processMessage: async (message) => {
    const payload = message.body;
    await processMessage(payload);
    await message.complete();
  }
});
```

**Use Case:**
- Reliable offline message storage
- Message ordering guarantees
- Dead letter queue for failed messages
- Message expiration and TTL

---

## Message Schema

### Standard Message Object

All messages flowing through the system follow this schema:

```typescript
interface Message {
  from: string;           // Sender's user ID
  to: string;             // Recipient's user ID
  text: string;           // Message content
  timestamp: number;      // Unix timestamp (ms)
  status?: 'sent' | 'delivered' | 'read';
  serverId?: string;      // Server that published the message
  retries?: number;       // Number of delivery retries
  ttl?: number;          // Time to live (ms)
}

interface GroupMessage {
  group: string;          // Group name
  from: string;           // Sender's user ID
  text: string;           // Message content
  timestamp: number;      // Unix timestamp (ms)
}
```

### Status Lifecycle

```
┌─────────┐    ┌───────────┐    ┌──────────┐
│  sent   │───►│ delivered │───►│   read   │
└─────────┘    └───────────┘    └──────────┘
```

- **sent**: Message published to cloud, awaiting delivery
- **delivered**: Received by recipient (or server on behalf of offline user)
- **read**: Recipient opened/viewed the message

---

## Error Handling

### Client-Side

```javascript
socket.on('connect_error', (error) => {
  console.error('Connection error:', error);
});

socket.on('disconnect', (reason) => {
  if (reason === 'io server disconnect') {
    // Server forcibly disconnected
  } else if (reason === 'io client namespace disconnect') {
    // Client disconnected
  }
});
```

### Server-Side

#### GCP Pub/Sub Errors

```javascript
sub.on('error', err => {
  console.error('PubSub subscription error', err);
  // Auto-reconnect is handled by GCP SDK
});
```

Common errors:
- `PERMISSION_DENIED`: Invalid service account credentials
- `NOT_FOUND`: Topic or subscription doesn't exist
- `UNAVAILABLE`: Temporary network issue (auto-retry)

#### AWS SNS Errors

```javascript
sns.publish({...}).promise().catch(err => {
  if (err.code === 'InvalidParameter') {
    console.error('Invalid SNS topic ARN');
  }
});
```

Common errors:
- `InvalidParameter`: Invalid topic ARN or message
- `AuthorizationError`: Invalid AWS credentials
- `TopicNotFound`: Topic was deleted

#### Azure Service Bus Errors

```javascript
receiver.subscribe({
  processError: async (err) => {
    console.error('Azure ServiceBus error', err);
    // Receiver auto-reconnects
  }
});
```

Common errors:
- `ServiceBusError`: Connection string invalid
- `GeneralError` with ENOTFOUND: Namespace unreachable
- `EntityNotFound`: Queue doesn't exist

### Graceful Degradation

The app continues to function even if cloud services fail:

1. **GCP Pub/Sub down** → No cross-server sync, but local Socket.IO still works
2. **AWS SNS down** → No external notifications, local delivery still works
3. **Azure Service Bus down** → Offline messages not queued, but online delivery works

All errors are logged to console and don't crash the server.

---

## Integration Examples

### Example 1: Custom Message Parser

```javascript
// Extend message processing in broker.js
export default function startBroker(io, { getSocketId, serverId } = {}){
  function processMessage(msg){
    // Custom validation
    if (!msg.from || !msg.to || !msg.text) {
      console.warn('Invalid message format:', msg);
      return;
    }

    // Custom routing
    if (msg.to.startsWith('bot-')) {
      handleBotMessage(msg);
      return;
    }

    // Standard delivery
    if(msg.serverId === serverId) return; // skip own messages
    
    const toSocket = getSocketId(msg.to);
    if(toSocket) io.to(toSocket).emit('message', msg);
  }

  // ... rest of broker code
}
```

### Example 2: AWS Lambda Handler

For serverless deployment, expose an async handler:

```javascript
// In index.js or separate handler.js
export async function handleMessage(event, context) {
  const msg = JSON.parse(event.body);
  
  // Validate and process
  await publishRealtime(msg);
  await sendNotification(msg);
  
  return {
    statusCode: 200,
    body: JSON.stringify({ received: true })
  };
}
```

### Example 3: Message Encryption

```javascript
// In gcp-pubsub.js
import crypto from 'crypto';

export async function publishRealtime(msg){
  const encrypted = crypto
    .createCipher('aes256', process.env.ENCRYPTION_KEY)
    .update(JSON.stringify(msg), 'utf8', 'hex')
    .final();

  await pubsub.topic(process.env.GCP_TOPIC)
    .publishMessage({ data: Buffer.from(encrypted) });
}
```

---

## Monitoring & Observability

### Metrics to Track

```javascript
// In socket.js
const metrics = {
  totalMessages: 0,
  totalUsers: 0,
  messagesByProvider: { pubsub: 0, sns: 0, azure: 0 },
  averageDeliveryTime: 0
};

socket.on('private-message', async msg => {
  const start = Date.now();
  // ... processing ...
  metrics.averageDeliveryTime = 
    (metrics.averageDeliveryTime + (Date.now() - start)) / 2;
});
```

### Logging

```javascript
// Add structured logging
import pino from 'pino';
const logger = pino();

socket.on('private-message', async msg => {
  logger.info({
    event: 'message.sent',
    from: msg.from,
    to: msg.to,
    timestamp: msg.timestamp
  });
});
```

---

## Testing

### Unit Test Example

```javascript
import { publishRealtime } from './gcp-pubsub.js';

describe('publishRealtime', () => {
  it('should publish message to GCP topic', async () => {
    const msg = {
      from: 'alice',
      to: 'bob',
      text: 'Hello',
      timestamp: Date.now()
    };

    await publishRealtime(msg);

    // Verify message was published
    // (requires mocking GCP SDK)
  });
});
```

### Integration Test Example

```javascript
it('should deliver message between online users', (done) => {
  const client1 = io('http://localhost:3000');
  const client2 = io('http://localhost:3000');

  client1.on('connect', () => {
    client1.emit('login', 'alice');
  });

  client2.on('connect', () => {
    client2.emit('login', 'bob');
  });

  client2.on('message', (msg) => {
    expect(msg.from).toBe('alice');
    expect(msg.text).toBe('Hello');
    client1.disconnect();
    client2.disconnect();
    done();
  });

  client1.emit('private-message', {
    from: 'alice',
    to: 'bob',
    text: 'Hello'
  });
});
```

