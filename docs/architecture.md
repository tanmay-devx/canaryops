# canaryOps Architecture (UC06 — Serverless REST API with Canary Releases)

## 1. Runtime Request & Monitoring Architecture

```mermaid
flowchart LR
  FE["Frontend (Vite / HTML / CSS / JS)"] -->|HTTPS + CORS| APIGW["Amazon API Gateway HTTP API ($default)"]

  APIGW -->|GET /api/health| HFN["HealthFunction (Node.js 22)"]
  APIGW -->|OPTIONS /api/*| OFN["OptionsFunction (Node.js 22)"]
  APIGW -->|/api/feedback*| LIVE["FeedbackFunction Alias: live"]
  APIGW -->|/api/courses*| CFN["CoursesFunction (Node.js 22)"]
  APIGW -->|/api/teachers*| TFN["TeachersFunction (Node.js 22)"]
  APIGW -->|/api/settings| SFN["SettingsFunction (Node.js 22)"]

  LIVE -->|90% stable / 10% canary| FVER["FeedbackFunction Versions"]

  FVER --> DDB_F[("DynamoDB: canaryops-dev-Feedback")]
  CFN --> DDB_C[("DynamoDB: canaryops-dev-Courses")]
  TFN --> DDB_T[("DynamoDB: canaryops-dev-Teachers")]
  SFN --> DDB_S[("DynamoDB: canaryops-dev-Settings")]

  FVER -->|Logs & Error Metrics| CW["Amazon CloudWatch"]
  CFN -->|Logs| CW
  TFN -->|Logs| CW
  SFN -->|Logs| CW
  APIGW -->|5XX Metrics| CW
  CW -->|Alarm: FeedbackCanaryErrors| CD["AWS CodeDeploy (Rollback Trigger)"]
```

## 2. Automated CI/CD & Canary Deployment Flow

```mermaid
flowchart TD
  GH["GitHub Repository (main branch)"] -->|Push / DetectChanges| CP["AWS CodePipeline (canaryops-pipeline)"]
  CP -->|SourceArtifact -> S3| S3P[("S3: campusvoice-pipeline-artifacts")]
  CP -->|BuildAndDeploy| CB["AWS CodeBuild (BUILD_GENERAL1_MEDIUM)"]
  CB -->|1. npm ci & npm test| TEST["Backend Unit Tests (node --test)"]
  TEST -->|2. sam validate --lint & sam build| SAM["AWS SAM Packaging -> S3"]
  SAM -->|3. sam deploy| CFN["AWS CloudFormation (canaryops-dev)"]
  CFN -->|Publish New Version| LV["Lambda Version (N+1)"]
  LV -->|Trigger Deployment| CD["AWS CodeDeploy (LambdaCanary10Percent5Minutes)"]
  CD -->|Shift 10% traffic to live alias| MON["Monitor 5 Minutes via CloudWatch Alarm"]
  MON -->|0 Errors| FULL["Shift 100% Traffic to New Version"]
  MON -->|Errors >= 1| RB["Automatic Rollback to Previous Version"]
```

## 3. Flow Explanations

- **Request Flow**: The Vite frontend sends HTTPS requests to API Gateway (`zkymvbzvwb.execute-api.ap-south-1.amazonaws.com/api`). `OptionsFunction` handles browser CORS preflight `OPTIONS` requests (`204`), while CRUD routes invoke their respective Node.js 22 Lambda functions backed by DynamoDB (`PAY_PER_REQUEST`, SSE enabled).
- **CI/CD Flow**: Pushing to `main` triggers `canaryops-pipeline` via `CodeStarSourceConnection` (`canaryops-pipeline-github`). CodeBuild runs `pipeline/buildspec.yml` (`npm ci`, `npm test`, `sam validate --lint`, `sam build`, `sam deploy`), passing `CloudFormationDeployRole` to update `canaryops-dev`.
- **Canary Traffic Shifting**: `FeedbackFunction` uses `AutoPublishAlias: live` and `DeploymentPreference: Type: Canary10Percent5Minutes`. CloudFormation delegates alias weight shifting to CodeDeploy, which routes 10% of `live` traffic to the new version for 5 minutes before shifting to 100%.
- **Monitoring & Rollback**: `FeedbackCanaryErrorAlarm` (`canaryops-dev-FeedbackCanaryErrors`) watches `AWS/Lambda` `Errors` (`Sum >= 1` in 60s) on `FeedbackFunction:live`. If triggered during the canary window, CodeDeploy halts and rolls back `live` to the previous stable version.
