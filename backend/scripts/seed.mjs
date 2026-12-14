import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand } from "@aws-sdk/lib-dynamodb";
import {
  INITIAL_COURSES,
  INITIAL_FEEDBACK,
  INITIAL_SETTINGS,
  INITIAL_TEACHERS,
} from "../../src/data/mock-data.js";

const REGION = process.env.AWS_REGION || "ap-south-1";
const STACK = process.env.STACK_NAME || "canaryops-dev";

const client = new DynamoDBClient({ region: REGION });
const docClient = DynamoDBDocumentClient.from(client);

async function seedTable(tableName, items) {
  let inserted = 0;
  let skipped = 0;

  for (const item of items) {
    try {
      await docClient.send(
        new PutCommand({
          TableName: tableName,
          Item: item,
          ConditionExpression: "attribute_not_exists(id)",
        })
      );
      inserted += 1;
    } catch (err) {
      if (err.name === "ConditionalCheckFailedException") {
        skipped += 1;
      } else {
        throw err;
      }
    }
  }

  console.log(`${tableName}: inserted=${inserted}, skipped=${skipped}`);
}

async function main() {
  await seedTable(`${STACK}-Courses`, INITIAL_COURSES);
  await seedTable(`${STACK}-Teachers`, INITIAL_TEACHERS);
  await seedTable(`${STACK}-Feedback`, INITIAL_FEEDBACK);
  await seedTable(`${STACK}-Settings`, [{ id: "default", ...INITIAL_SETTINGS }]);
  console.log("Seeding complete.");
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
