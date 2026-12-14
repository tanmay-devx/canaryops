
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  ScanCommand,
  UpdateCommand,
  DeleteCommand,
} from "@aws-sdk/lib-dynamodb";

const client = new DynamoDBClient({
  region: process.env.AWS_REGION || "ap-south-1",
});

const dynamoDB = DynamoDBDocumentClient.from(client);

export async function getAll(tableName) {
  const result = await dynamoDB.send(
    new ScanCommand({
      TableName: tableName,
    })
  );

  return result.Items ?? [];
}

export async function getById(tableName, id) {
  const result = await dynamoDB.send(
    new GetCommand({
      TableName: tableName,
      Key: { id },
    })
  );

  return result.Item ?? null;
}

export async function create(tableName, item) {
  await dynamoDB.send(
    new PutCommand({
      TableName: tableName,
      Item: item,
      ConditionExpression: "attribute_not_exists(id)",
    })
  );

  return item;
}

export async function upsert(tableName, item) {
  await dynamoDB.send(
    new PutCommand({
      TableName: tableName,
      Item: item,
    })
  );

  return item;
}

export async function update(tableName, id, updates) {
  const entries = Object.entries(updates);

  if (entries.length === 0) {
    throw new Error("No update fields provided.");
  }

  const ExpressionAttributeNames = {};
  const ExpressionAttributeValues = {};
  const expressions = [];

  entries.forEach(([key, value], index) => {
    const name = `#field${index}`;
    const val = `:value${index}`;

    ExpressionAttributeNames[name] = key;
    ExpressionAttributeValues[val] = value;
    expressions.push(`${name} = ${val}`);
  });

  const result = await dynamoDB.send(
    new UpdateCommand({
      TableName: tableName,
      Key: { id },
      UpdateExpression: `SET ${expressions.join(", ")}`,
      ConditionExpression: "attribute_exists(id)",
      ExpressionAttributeNames,
      ExpressionAttributeValues,
      ReturnValues: "ALL_NEW",
    })
  );

  return result.Attributes;
}

export async function remove(tableName, id) {
  await dynamoDB.send(
    new DeleteCommand({
      TableName: tableName,
      Key: { id },
      ConditionExpression: "attribute_exists(id)",
    })
  );

  return true;
}
