# Free Cloud Setup (No Payments Required)

All three cloud providers offer **free tiers** that are perfect for this demo!

---

## 1. GCP Pub/Sub (FREE - $300 free credits + always free)

### Step 1: Create Free Account
- Go to https://cloud.google.com/free
- Click "Get started free"
- Sign in with Google account
- Verify phone number
- **Gets $300 free credits for 90 days** + Always free tier

### Step 2: Create Project
```bash
gcloud projects create my-chat-app
gcloud config set project my-chat-app
```

### Step 3: Enable Pub/Sub (FREE)
```bash
gcloud services enable pubsub.googleapis.com
```

### Step 4: Create Topic & Subscription (FREE)
```bash
gcloud pubsub topics create chat-messages
gcloud pubsub subscriptions create chat-messages-subscription --topic=chat-messages --ack-deadline=60
```

### Step 5: Create Service Account & Get Key
```bash
gcloud iam service-accounts create chat-app
gcloud projects add-iam-policy-binding my-chat-app \
  --member=serviceAccount:chat-app@my-chat-app.iam.gserviceaccount.com \
  --role=roles/pubsub.editor

gcloud iam service-accounts keys create gcp-key.json \
  --iam-account=chat-app@my-chat-app.iam.gserviceaccount.com
```

**Result:** `gcp-key.json` file created

### Step 6: Update .env
```env
GCP_PROJECT_ID=my-chat-app
GCP_TOPIC=chat-messages
GCP_SUBSCRIPTION=chat-messages-subscription
```

### Step 7: Set Environment Variable
```powershell
$env:GOOGLE_APPLICATION_CREDENTIALS = "$(pwd)\gcp-key.json"
```

---

## 2. AWS SNS (FREE - 1,000,000 requests/month free)

### Step 1: Create Free Account
- Go to https://aws.amazon.com/free
- Click "Create AWS Account"
- Sign up (no payment required for free tier)
- **Gets 1,000,000 SNS requests free per month**

### Step 2: Create SNS Topic (FREE)
```bash
# First, configure AWS CLI
aws configure
# Enter: Access Key (from IAM), Secret Key, Region (us-east-1), Output (json)

# Create topic
aws sns create-topic --name chat-notifications --region us-east-1
# Copy the TopicArn returned
```

### Step 3: Create IAM User for Access (FREE)
```bash
# Create user
aws iam create-user --user-name chat-app-user

# Attach SNS policy
aws iam attach-user-policy \
  --user-name chat-app-user \
  --policy-arn arn:aws:iam::aws:policy/AmazonSNSFullAccess

# Create access key
aws iam create-access-key --user-name chat-app-user
# Save the AccessKeyId and SecretAccessKey
```

### Step 4: Update .env
```env
AWS_REGION=us-east-1
AWS_SNS_TOPIC_ARN=arn:aws:sns:us-east-1:YOUR_ACCOUNT_ID:chat-notifications
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=wJalr...
```

---

## 3. Azure Service Bus (FREE - 1 GB/month free)

### Step 1: Create Free Account
- Go to https://azure.microsoft.com/en-us/free
- Click "Start free"
- Sign in with Microsoft account
- Verify phone
- **Gets $200 free credits for 30 days + Always free 1 GB/month**

### Step 2: Create Service Bus Namespace (FREE)
```bash
# First login
az login

# Create resource group
az group create \
  --name myResourceGroup \
  --location eastus

# Create Service Bus (FREE tier)
az servicebus namespace create \
  --resource-group myResourceGroup \
  --name my-chat-namespace \
  --location eastus \
  --sku Free
```

### Step 3: Create Queue (FREE)
```bash
az servicebus queue create \
  --resource-group myResourceGroup \
  --namespace-name my-chat-namespace \
  --name offline-messages
```

### Step 4: Get Connection String (FREE)
```bash
az servicebus namespace authorization-rule keys list \
  --resource-group myResourceGroup \
  --namespace-name my-chat-namespace \
  --name RootManageSharedAccessKey \
  --query primaryConnectionString -o tsv
```

### Step 5: Update .env
```env
AZURE_SERVICEBUS_CONNECTION=Endpoint=sb://my-chat-namespace.servicebus.windows.net/;SharedAccessKeyName=RootManageSharedAccessKey;SharedAccessKey=YOUR_KEY
AZURE_QUEUE=offline-messages
```

---

## Complete Free .env

```env
PORT=3000
SERVER_ID=free-server-01

# GCP (Free: $300 credits + always free tier)
GCP_PROJECT_ID=my-chat-app
GCP_TOPIC=chat-messages
GCP_SUBSCRIPTION=chat-messages-subscription

# AWS (Free: 1M messages/month)
AWS_REGION=us-east-1
AWS_SNS_TOPIC_ARN=arn:aws:sns:us-east-1:123456789012:chat-notifications
AWS_ACCESS_KEY_ID=AKIA_YOUR_KEY_HERE
AWS_SECRET_ACCESS_KEY=wJalr_YOUR_SECRET_HERE

# Azure (Free: 1 GB/month)
AZURE_SERVICEBUS_CONNECTION=Endpoint=sb://my-chat-namespace.servicebus.windows.net/;SharedAccessKeyName=RootManageSharedAccessKey;SharedAccessKey=YOUR_KEY
AZURE_QUEUE=offline-messages
```

---

## Start Server

```powershell
# Set GCP credentials
$env:GOOGLE_APPLICATION_CREDENTIALS = "$(pwd)\gcp-key.json"

# Start
npm start
```

Server should show:
```
GCP Pub/Sub listener started
WhatsApp Ultimate running on http://localhost:3000
```

---

## Cost Summary (Monthly)

| Service | Free Tier | Cost if Exceeded |
|---------|-----------|-----------------|
| **GCP Pub/Sub** | $300 (90 days) + 10 GB/month forever free | $0.04/GB after |
| **AWS SNS** | 1,000,000 requests/month | $0.50 per million |
| **Azure Service Bus** | 1 GB/month | $0.50 per GB |

**Total for demo: $0 per month** ✅

---

## Easiest Quick Start

If you just want to test **without signing up for accounts**:

```bash
npm start
```

App works 100% locally! Cloud is optional.

---

## Questions?

Which service do you want to set up first? I can walk through the exact steps!
