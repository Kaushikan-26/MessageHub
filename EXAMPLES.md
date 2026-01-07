# Multi-Cloud Real-Time Chat - Example Scenarios

This file contains practical examples for different deployment scenarios.

## Scenario 1: Local Development (No Cloud)

**Use Case**: Quick local testing without cloud services

### Setup
```bash
npm install
npm start
```

### Test
- Open http://localhost:3000 in two browser windows
- Login as "alice" and "bob"
- Send messages between them
- All communication happens via Socket.IO only

### Console Output
```
GCP Pub/Sub not configured (GCP_PROJECT_ID or GCP_SUBSCRIPTION missing).
Azure ServiceBus listener started (if configured)
WhatsApp Ultimate running on http://localhost:3000
```

---

## Scenario 2: GCP Pub/Sub Integration

**Use Case**: Multiple servers publishing/subscribing to the same topic for scale

### Setup

1. Create GCP resources:
```bash
# Set project
gcloud config set project my-project-id

# Create topic
gcloud pubsub topics create chat-messages

# Create subscription
gcloud pubsub subscriptions create chat-messages-subscription \
  --topic=chat-messages \
  --ack-deadline=60
```

2. Create service account:
```bash
# Create service account
gcloud iam service-accounts create chat-app

# Grant Pub/Sub permissions
gcloud projects add-iam-policy-binding my-project-id \
  --member=serviceAccount:chat-app@my-project-id.iam.gserviceaccount.com \
  --role=roles/pubsub.editor

# Create and download key
gcloud iam service-accounts keys create key.json \
  --iam-account=chat-app@my-project-id.iam.gserviceaccount.com
```

3. Configure .env:
```env
PORT=3000
SERVER_ID=server-prod-01
GCP_PROJECT_ID=my-project-id
GCP_TOPIC=chat-messages
GCP_SUBSCRIPTION=chat-messages-subscription
```

4. Start server:
```bash
export GOOGLE_APPLICATION_CREDENTIALS=$(pwd)/key.json
npm start
```

### Testing

In one terminal, start the server:
```bash
npm start
```

In another terminal, publish a test message:
```bash
gcloud pubsub topics publish chat-messages \
  --message='{"from":"external","to":"alice","text":"Hello from Pub/Sub!","serverId":"server-test"}'
```

The message will be delivered to Alice if she's connected.

### Multi-Server Setup

Start two servers with different ports:
```bash
# Terminal 1
PORT=3000 npm start

# Terminal 2
PORT=3001 npm start
```

Now:
- Open localhost:3000 and login as "alice"
- Open localhost:3001 and login as "bob"
- Send message from alice to bob via localhost:3000
- Message is published to Pub/Sub
- Server on localhost:3001 receives it and delivers to bob

---

## Scenario 3: AWS SNS Integration

**Use Case**: Sending push notifications for offline users

### Setup

1. Create AWS SNS topic:
```bash
aws sns create-topic --name chat-notifications --region us-east-1
# Returns TopicArn: arn:aws:sns:us-east-1:123456789012:chat-notifications
```

2. Create IAM user:
```bash
aws iam create-user --user-name chat-app
aws iam attach-user-policy --user-name chat-app \
  --policy-arn arn:aws:iam::aws:policy/AmazonSNSFullAccess
aws iam create-access-key --user-name chat-app
# Save AccessKeyId and SecretAccessKey
```

3. For HTTP notifications, subscribe your server:
```bash
aws sns subscribe \
  --topic-arn arn:aws:sns:us-east-1:123456789012:chat-notifications \
  --protocol https \
  --notification-endpoint https://your-domain.com/sns
```

4. Configure .env:
```env
AWS_REGION=us-east-1
AWS_SNS_TOPIC_ARN=arn:aws:sns:us-east-1:123456789012:chat-notifications
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY
```

5. Deploy on public domain or use ngrok for testing:
```bash
# In another terminal
ngrok http 3000
# Copy https URL and use in SNS subscription
```

6. Start server:
```bash
npm start
```

### Testing

Manually publish to SNS:
```bash
aws sns publish \
  --topic-arn arn:aws:sns:us-east-1:123456789012:chat-notifications \
  --message '{"from":"alice","to":"bob","text":"Hi Bob!","timestamp":1234567890}'
```

Server will receive the notification at `/sns` endpoint and deliver to bob.

---

## Scenario 4: Azure Service Bus Integration

**Use Case**: Reliable offline message queueing with guaranteed delivery

### Setup

1. Create Azure Service Bus namespace:
```bash
az servicebus namespace create \
  --resource-group mygroup \
  --name myns \
  --location eastus
```

2. Create queue:
```bash
az servicebus queue create \
  --resource-group mygroup \
  --namespace-name myns \
  --name offline-messages
```

3. Get connection string:
```bash
az servicebus namespace authorization-rule keys list \
  --resource-group mygroup \
  --namespace-name myns \
  --name RootManageSharedAccessKey \
  --query primaryConnectionString -o tsv
```

4. Configure .env:
```env
AZURE_SERVICEBUS_CONNECTION=Endpoint=sb://myns.servicebus.windows.net/;SharedAccessKeyName=RootManageSharedAccessKey;SharedAccessKey=xxx
AZURE_QUEUE=offline-messages
```

5. Start server:
```bash
npm start
```

### Testing

Send a message to an offline user:
1. Have alice online
2. Simulate bob being offline (close his tab or different server)
3. alice sends message to bob
4. Message is queued in Azure Service Bus
5. When bob comes back online, message is delivered

Check queue:
```bash
az servicebus queue show \
  --resource-group mygroup \
  --namespace-name myns \
  --name offline-messages \
  --query "countDetails.activeMessageCount" -o tsv
```

---

## Scenario 5: Full Multi-Cloud Production Setup

**Use Case**: Production deployment with redundancy and scaling

### Architecture
```
┌─────────────┐     ┌─────────────┐
│ Load        │     │ Load        │
│ Balancer    │     │ Balancer    │
└──────┬──────┘     └──────┬──────┘
       │                   │
   ┌───▼────┐          ┌───▼────┐
   │Server A │          │Server B │
   │:3000   │          │:3000   │
   └───┬────┘          └───┬────┘
       │                   │
       └───────┬───────────┘
               │
       ┌───────┴────────┬────────────┬──────────────┐
       │                │            │              │
     GCP             AWS SNS      Azure SB        Redis
   Pub/Sub        Notifications   Offline       Message
   Messages       + Broadcast      Queue         Bus
```

### Setup .env
```env
PORT=3000
SERVER_ID=server-prod-01
NODE_ENV=production

# GCP
GCP_PROJECT_ID=prod-project
GCP_TOPIC=chat-messages-prod
GCP_SUBSCRIPTION=chat-messages-prod-sub

# AWS
AWS_REGION=us-east-1
AWS_SNS_TOPIC_ARN=arn:aws:sns:us-east-1:123456789012:chat-notifications-prod
AWS_ACCESS_KEY_ID=PROD_KEY
AWS_SECRET_ACCESS_KEY=PROD_SECRET

# Azure
AZURE_SERVICEBUS_CONNECTION=Endpoint=sb://prod-ns.servicebus.windows.net/;...
AZURE_QUEUE=offline-messages-prod

# Redis (for Socket.IO scaling)
REDIS_URL=redis://redis.prod.internal:6379
```

### Message Flow in Production

1. **alice sends message to bob**:
   - Socket A (Server A) → publish to GCP Pub/Sub + SNS + Azure
   
2. **Both servers receive from Pub/Sub**:
   - Server A ignores (same serverId)
   - Server B checks if bob is connected → delivers via Socket B
   
3. **SNS broadcasts to all subscribed servers**:
   - Can trigger push notifications or logging
   
4. **If bob offline**:
   - Azure Service Bus queues the message
   - When bob reconnects: broker retrieves from queue and delivers

### Deployment

```bash
# Using Docker
docker build -t chat-app .
docker run -d \
  -p 3000:3000 \
  --env-file .env \
  --name chat-server-1 \
  chat-app

# Using Kubernetes
kubectl apply -f k8s/deployment.yaml
```

---

## Message Flow Examples

### Example 1: Alice sends "Hello" to Bob (both online, same server)

```
Client A (alice)                Server                Client B (bob)
    │                              │                        │
    ├─"login"─────────────────────►│                        │
    │                              │                        │
    ├─"private-message"──────────►│                        │
    │  {from:alice,to:bob,text}   │                        │
    │                              ├─publish GCP────────────┤ (async)
    │                              │                        │
    │                              ├─send SNS─────────────┐ │ (async)
    │                              │                       │ │
    │                              ├─find bob's socket────┐ │
    │                              │                      │ │
    │◄─────"message" delivered────┤◄─deliver message─────┤ │
    │                              │                      │ │
    │                              │◄─SNS notification────┘ │
    │                              │
```

### Example 2: Alice sends "Hello" to Bob (bob offline, different server)

```
Client A (alice)          Server A             Server B             Azure Queue
    │                         │                  │                       │
    ├─"private-message"────────►│                │                       │
    │                          │                │                       │
    │                          ├─publish GCP───────────►(subscribers)    │
    │                          │                │                       │
    │                          ├─send SNS─────────────────────────►     │
    │                          │                │                       │
    │                          ├─bob not found │                       │
    │                          │                │                       │
    │                          ├─queue offline──────────────────────────►│
    │                          │                │                       │
    │◄─status:sent─────────────┤                │                       │
    │                          │                │                       │

(Later, when bob comes online on Server B...)

Server B                                      Client B
    │                                            │
    ├─retrieve from Azure───►                    │
    │                                            │
    ├────deliver message───►│
    │                        │
    │◄─"message" received────┤
```

### Example 3: Two servers with shared Pub/Sub

```
Server A:alice               GCP Pub/Sub             Server B:bob
    │                             │                        │
    ├─publish message──────────────►                       │
    │                             │                        │
    │   (all servers subscribed)  │                        │
    │◄─receive────────────────────┤─────deliver───────────►│
    │ (ignored, same serverId)    │                        │
    │                             │                        │
```

---

## Debugging Tips

### Enable Debug Logging

Add to socket.js:
```javascript
if(process.env.DEBUG){
  console.log('Message from:', msg.from, 'to:', msg.to);
  console.log('Publishing to cloud services...');
}
```

Run with debug:
```bash
DEBUG=true npm start
```

### Monitor Cloud Services

**GCP**:
```bash
gcloud pubsub subscriptions pull chat-messages-subscription --auto-ack --limit 10
```

**AWS**:
```bash
aws sns list-subscriptions --topic-arn arn:aws:sns:us-east-1:123456789012:chat-notifications
```

**Azure**:
```bash
az servicebus queue list --resource-group mygroup --namespace-name myns
```

### Check Socket.IO Connections

```javascript
// In browser console
io()._on()  // list all events
io().id     // current socket id
```

---

## Common Issues & Solutions

| Issue | Cause | Solution |
|-------|-------|----------|
| Messages not delivering between servers | Different serverId in cloud message | Set same SERVER_ID in .env or allow broadcast |
| Azure keeps retrying with connection error | Missing AZURE_SERVICEBUS_CONNECTION | Remove Azure vars or provide valid connection string |
| GCP errors about credentials | Missing GOOGLE_APPLICATION_CREDENTIALS | Set env var or download service account JSON |
| SNS endpoint not receiving notifications | URL not public or SNS not subscribed | Use ngrok, verify subscription in AWS console |
| Messages stuck in queue | Azure receiver not running | Ensure broker.js started, check logs |

