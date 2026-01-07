
import AWS from "aws-sdk";
AWS.config.update({ region: process.env.AWS_REGION });
const sns = new AWS.SNS();

export async function sendNotification(msg){
  if(!process.env.AWS_SNS_TOPIC_ARN) return;
  try{
    return await sns.publish({
      TopicArn: process.env.AWS_SNS_TOPIC_ARN,
      Message: JSON.stringify(msg)
    }).promise();
  }catch(e){
    console.error('SNS publish failed:', e.message);
  }
}
