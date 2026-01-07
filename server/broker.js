import { PubSub } from "@google-cloud/pubsub";
import { startReceiver as startAzureReceiver } from "./azure-servicebus.js";

export default function startBroker(io, { getSocketId, serverId } = {}){
  const subscriptionsStarted = [];

  // GCP Pub/Sub subscriber
  if(process.env.GCP_PROJECT_ID && process.env.GCP_SUBSCRIPTION){
    try{
      const pubsub = new PubSub({ projectId: process.env.GCP_PROJECT_ID });
      const sub = pubsub.subscription(process.env.GCP_SUBSCRIPTION);

      sub.on('message', message => {
        try{
          const payload = JSON.parse(message.data.toString());
          processMessage(payload);
        }catch(e){
          console.error('Invalid pubsub message', e);
        }finally{
          message.ack();
        }
      });

      sub.on('error', err => console.error('PubSub subscription error', err));
      subscriptionsStarted.push('gcp-pubsub');
      console.log('GCP Pub/Sub listener started');
    }catch(e){
      console.error('Failed to start GCP Pub/Sub listener', e);
    }
  } else {
    console.warn('GCP Pub/Sub not configured (GCP_PROJECT_ID or GCP_SUBSCRIPTION missing).');
  }

  // Azure Service Bus receiver / Firestore offline queue listener
  if(process.env.GCP_PROJECT_ID){
    try{
      startAzureReceiver(async (payload) => {
        try{
          await processMessage(payload);
        }catch(e){
          console.error('Error processing offline message:', e.message);
        }
      });
      subscriptionsStarted.push('firestore-offline-queue');
      console.log('Firestore offline queue listener started');
    }catch(e){
      console.warn('Firestore offline queue startup skipped:', e.message);
    }
  } else {
    console.warn('GCP_PROJECT_ID not configured, Firestore offline queue disabled.');
  }

  function processMessage(msg){
    if(!msg || typeof msg !== 'object') return;

    // avoid processing our own published messages
    if(msg.serverId && serverId && msg.serverId === serverId) return;

    // private message path
    if(msg.to){
      try{
        const toSocket = getSocketId && getSocketId(msg.to);
        if(toSocket){
          msg.status = msg.status || 'delivered';
          io.to(toSocket).emit('message', msg);
        } else {
          // recipient offline - you can enqueue if desirable
          console.log('recipient offline, message:', msg.to);
        }
      }catch(e){
        console.error('Error delivering private message', e);
      }
    }

    // group messages could be handled similarly (omitted for brevity)
  }

  return {
    processNotification: processMessage,
    subscriptionsStarted
  };
}
