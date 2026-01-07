# Complete Cloud Setup - All 3 Services

## Prerequisites
- GCP Account (free tier: https://cloud.google.com/free)
- AWS Account (free tier: https://aws.amazon.com/free)
- Azure Account (free credits: https://azure.microsoft.com/en-us/free)
- Google Cloud CLI installed (https://cloud.google.com/sdk/docs/install)
- AWS CLI installed (https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html)
- Azure CLI installed (https://learn.microsoft.com/en-us/cli/azure/install-azure-cli)

---

## 1. GCP Pub/Sub Setup (Real-time messaging)

### A. Create GCP Project
```bash
gcloud projects create chat-multicloud
gcloud config set project chat-multicloud
gcloud auth application-default login
```

### B. Enable APIs
```bash
gcloud services enable pubsub.googleapis.com
```

### C. Create Topic & Subscription
```bash
gcloud pubsub topics create chat-messages
gcloud pubsub subscriptions create chat-messages-subscription \
  --topic=chat-messages \
  --ack-deadline=60
```

### D. Create Service Account & Key
```bash
gcloud iam service-accounts create chat-app-service
gcloud projects add-iam-policy-binding chat-multicloud \
  --member=serviceAccount:chat-app-service@chat-multicloud.iam.gserviceaccount.com \
  --role=roles/pubsub.editor

gcloud iam service-accounts keys create gcp-key.json \
  --iam-account=chat-app-service@chat-multicloud.iam.gserviceaccount.com
```

### E. Update .env
```env
GCP_PROJECT_ID=chat-multicloud
GCP_TOPIC=chat-messages
GCP_SUBSCRIPTION=chat-messages-subscription
```

### F. Set Environment Variable (Windows PowerShell)
```powershell
$env:GOOGLE_APPLICATION_CREDENTIALS = "$(pwd)\gcp-key.json"
```

---

## 2. AWS SNS Setup (Push notifications)

### A. Create SNS Topic
```bash
aws sns create-topic --name chat-notifications --region us-east-1
# Returns: "TopicArn": "arn:aws:sns:us-east-1:123456789012:chat-notifications"
```

### B. Create IAM User (for programmatic access)
```bash
aws iam create-user --user-name chat-app-user

# Attach SNS policy
aws iam attach-user-policy \
  --user-name chat-app-user \
  --policy-arn arn:aws:iam::aws:policy/AmazonSNSFullAccess

# Create access key
aws iam create-access-key --user-name chat-app-user
# Returns: AccessKeyId and SecretAccessKey
```

### C. Update .env
Replace with your actual values from above:
```env
AWS_REGION=us-east-1
AWS_SNS_TOPIC_ARN=arn:aws:sns:us-east-1:123456789012:chat-notifications
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY
```

### D. Configure AWS CLI (Optional)
```bash
aws configure
# Enter: Access Key ID, Secret Access Key, Region, Output format
```

---

## 3. Azure Service Bus Setup (Offline message queue)

### A. Create Service Bus Namespace
```bash
az servicebus namespace create \
  --resource-group myResourceGroup \
  --name my-chat-namespace \
  --location eastus
```

### B. Create Queue
```bash
az servicebus queue create \
  --resource-group myResourceGroup \
  --namespace-name my-chat-namespace \
  --name offline-messages
```

### C. Get Connection String
```bash
az servicebus namespace authorization-rule keys list \
  --resource-group myResourceGroup \
  --namespace-name my-chat-namespace \
  --name RootManageSharedAccessKey \
  --query primaryConnectionString -o tsv
```

### D. Update .env
```env
AZURE_SERVICEBUS_CONNECTION=Endpoint=sb://my-chat-namespace.servicebus.windows.net/;SharedAccessKeyName=RootManageSharedAccessKey;SharedAccessKey=YOUR_KEY_HERE
AZURE_QUEUE=offline-messages
```

---

## Complete .env Template

Create `.env` in your project root with all values:

```env
# Server
PORT=3000
SERVER_ID=prod-server-01
NODE_ENV=production

# GCP Pub/Sub (Real-time sync across servers)
GCP_PROJECT_ID=chat-multicloud
GCP_TOPIC=chat-messages
GCP_SUBSCRIPTION=chat-messages-subscription

# AWS SNS (Push notifications)
AWS_REGION=us-east-1
AWS_SNS_TOPIC_ARN=arn:aws:sns:us-east-1:123456789012:chat-notifications
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY

# Azure Service Bus (Offline message queue)
AZURE_SERVICEBUS_CONNECTION=Endpoint=sb://my-chat-namespace.servicebus.windows.net/;SharedAccessKeyName=RootManageSharedAccessKey;SharedAccessKey=YOUR_KEY
AZURE_QUEUE=offline-messages
```

---

## Start Server with Cloud Features

### Windows PowerShell
```powershell
# Set GCP credentials
$env:GOOGLE_APPLICATION_CREDENTIALS = "$(pwd)\gcp-key.json"

# Start server
npm start
```

### macOS/Linux
```bash
export GOOGLE_APPLICATION_CREDENTIALS="$(pwd)/gcp-key.json"
npm start
```

Server output should show:
```
GCP Pub/Sub listener started
WhatsApp Ultimate running on http://localhost:3000
```

---

## Test All Cloud Features

### Test 1: Local Messaging (Always works)
1. Open http://localhost:3000 in two browser windows
2. Login as "alice" and "bob"
3. Send messages - should appear instantly
4. Check server console for logs

### Test 2: GCP Pub/Sub
```bash
gcloud pubsub topics publish chat-messages \
  --message='{"from":"external","to":"alice","text":"Message from Pub/Sub","serverId":"test"}'
```
Message should appear in alice's chat if she's online.

### Test 3: AWS SNS
```bash
aws sns publish \
  --topic-arn arn:aws:sns:us-east-1:123456789012:chat-notifications \
  --message '{"from":"bob","to":"alice","text":"SNS notification test"}'
```

### Test 4: Azure Service Bus
1. Send message to offline user (close one browser tab)
2. Message gets queued
3. Reopen browser and login - message delivered from queue

---

## Verify All Services Running

Check server logs when starting:
```
GCP Pub/Sub not configured ← If this shows, GCP values are wrong
WhatsApp Ultimate running on http://localhost:3000
```

Watch console when sending message:
```
Message from alice to bob: "hi"
Users connected: bob
Looking for bob, socket: SOCKET_ID
Delivering to socket SOCKET_ID
```

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| GCP "Unable to detect a Project Id" | Set `GOOGLE_APPLICATION_CREDENTIALS` env var |
| AWS "Invalid credentials" | Check AccessKeyId and SecretAccessKey in .env |
| Azure "ENOTFOUND" | Verify namespace name and connection string |
| Messages not delivered | Check server console logs, verify user is online |

---

## Next Steps

1. Follow steps 1-3 above for each cloud provider
2. Update `.env` with real credentials
3. Set `GOOGLE_APPLICATION_CREDENTIALS` environment variable
4. Run `npm start`
5. Test in browser and verify cloud logs

All three services will work together - messages sync via GCP, notify via AWS, and queue offline on Azure!
