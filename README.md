# canaryOps — Student Feedback Management Platform (UC06)

canaryOps is a full-stack serverless university student feedback management platform built for **UC06 — Serverless REST API with Canary Releases**.

## 1. Project Overview & Problem Statement

Universities need a reliable, low-cost way for students to submit course and instructor feedback while giving academic administrators real-time analytics and moderation tools. canaryOps solves this with a lightweight **Vite + Vanilla ES6+** frontend backed by a **serverless AWS REST API** (API Gateway, Lambda, DynamoDB) with **automated CI/CD** (GitHub → CodePipeline → CodeBuild → SAM/CloudFormation) and **canary releases** (`LambdaCanary10Percent5Minutes` + CloudWatch rollback).

---

## 2. Features

- **Overview Dashboard**: KPI cards, 4 Chart.js visualizations (submissions over time, rating distribution, course-wise volume, teacher-wise ratings), and searchable recent feedback.
- **Feedback Management**: Search by student ID or course, filter by rating/status/date range, sort columns, paginate, inspect details, edit, and delete with confirmation.
- **Submit Feedback**: Validated form with interactive 1–5 star rating, character counter, and automatic live/mock dataset refresh.
- **Analytics**: Date-range filtered metrics and charts derived from the central dataset.
- **Courses & Teachers**: Course catalog CRUD and searchable faculty directory with derived feedback counts and ratings.
- **Settings**: Admin profile, light/dark theme toggle, table density, pagination size, and notification preferences.

---

## 3. Architecture & Technology Stack

See [docs/architecture.md](docs/architecture.md) for full Mermaid diagrams and flow descriptions.

- **Frontend**: Vite, HTML5, CSS3, Vanilla JavaScript (ES6+), Chart.js, Lucide Icons
- **Backend**: Node.js 22 (ES Modules), AWS SDK v3 (`@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb`), Node built-in test runner (`node --test`)
- **AWS Services**: API Gateway HTTP API, AWS Lambda, Amazon DynamoDB, AWS SAM / CloudFormation, AWS CodePipeline, AWS CodeBuild, AWS CodeDeploy, Amazon CloudWatch, Amazon S3, AWS IAM

---

## 4. Repository Structure

```text
canaryOps/
├── backend/
│   ├── src/
│   │   ├── handlers/       # health.js, options.js, feedback.js, courses.js, teachers.js, settings.js
│   │   ├── repositories/   # dynamodb.repository.js
│   │   ├── services/       # courses.service.js, teachers.service.js, settings.service.js
│   │   └── utils/          # errors.js, http.js
│   ├── tests/              # health.test.js, feedback.test.js, courses.test.js, teachers.test.js, settings.test.js
│   ├── package.json
│   └── package-lock.json
├── docs/
│   ├── architecture.md     # Mermaid runtime, CI/CD, and canary diagrams
│   ├── cost-estimate.md    # AWS Free Tier & monthly cost breakdown
│   └── evidence/           # Verification checklist & console screenshot guide
├── infrastructure/
│   ├── template.yaml       # SAM template (API Gateway, Lambdas, DynamoDB, Canary, CloudWatch)
│   └── samconfig.toml
├── pipeline/
│   ├── buildspec.yml       # CodeBuild install, test, validate, build, deploy
│   └── pipeline.yaml       # CodePipeline, CodeBuild, S3 artifacts, IAM roles
├── postman/
│   └── canaryOps_API.postman_collection.json
├── public/
│   └── favicon.svg
├── src/                    # Vite frontend (components, pages, services, styles, utils, data)
├── .env.example
├── .gitignore
├── index.html
├── package.json
└── vite.config.js
```

---

## 5. API Endpoints & DynamoDB Schema

**Base URL:** `https://zkymvbzvwb.execute-api.ap-south-1.amazonaws.com/api`

| Resource | Endpoints | DynamoDB Table (`PAY_PER_REQUEST`, SSE) | Key |
| :--- | :--- | :--- | :--- |
| Health | `GET /health` | — | — |
| Feedback | `GET /feedback`, `GET /feedback/{id}`, `POST /feedback`, `PATCH /feedback/{id}`, `DELETE /feedback/{id}` | `canaryops-dev-Feedback` | `id` (S) |
| Courses | `GET /courses`, `GET /courses/{id}`, `POST /courses`, `PATCH /courses/{id}`, `DELETE /courses/{id}` | `canaryops-dev-Courses` | `id` (S) |
| Teachers | `GET /teachers`, `GET /teachers/{id}`, `POST /teachers`, `PATCH /teachers/{id}`, `DELETE /teachers/{id}` | `canaryops-dev-Teachers` | `id` (S) |
| Settings | `GET /settings`, `PUT /settings` | `canaryops-dev-Settings` | `id` (S, `"default"`) |

---

## 6. Local Development, Testing & Build

### Environment Variables

Copy `.env.example` to `.env`:

```ini
VITE_APP_NAME=canaryOps
VITE_USE_MOCK_DATA=false
VITE_API_BASE_URL=https://zkymvbzvwb.execute-api.ap-south-1.amazonaws.com/api
```

Set `VITE_USE_MOCK_DATA=true` to run offline against local mock data. Never store AWS credentials or secrets in `VITE_*` variables.

### Commands

```bash
# Install frontend & backend dependencies
npm install
cd backend && npm ci && cd ..

# Run backend unit tests (14 tests, mocked DynamoDB)
cd backend && npm test && cd ..

# Run frontend dev server / production build
npm run dev
npm run build
```

---

## 7. SAM Deployment, CI/CD & Canary Releases

### Manual SAM Validation, Build & Deploy

```bash
sam validate --lint --template-file infrastructure/template.yaml
sam build --template-file infrastructure/template.yaml --build-dir infrastructure/.aws-sam/build
sam deploy --template-file infrastructure/.aws-sam/build/template.yaml \
  --stack-name canaryops-dev \
  --s3-bucket canaryops-sam-artifacts-774055931789-ap-south-1 \
  --s3-prefix canaryops-dev \
  --region ap-south-1 \
  --profile canaryops \
  --capabilities CAPABILITY_IAM
```

### Automated CI/CD Pipeline (`canaryops-pipeline`)

1. Deploy pipeline stack:
   ```bash
   aws cloudformation deploy \
     --template-file pipeline/pipeline.yaml \
     --stack-name canaryops-pipeline \
     --capabilities CAPABILITY_NAMED_IAM \
     --profile canaryops \
     --region ap-south-1
   ```
2. Authorize the one-time GitHub connection (`canaryops-pipeline-github`) in **AWS Developer Tools → Connections** (`ap-south-1`).
3. Every push to `main` triggers CodePipeline (`Source` → `BuildAndDeploy` via [pipeline/buildspec.yml](pipeline/buildspec.yml)).

### Canary Traffic Shifting & CloudWatch Monitoring

- `FeedbackFunction` uses `AutoPublishAlias: live` and `DeploymentPreference: Type: Canary10Percent5Minutes`.
- CodeDeploy shifts **10%** of `live` traffic to the new Lambda version for **5 minutes**, monitoring `canaryops-dev-FeedbackCanaryErrors` (`AWS/Lambda` `Errors >= 1`).
- If an alarm triggers, CodeDeploy automatically rolls back `live` to the previous version. Otherwise, it shifts **100%** of traffic.
- `canaryops-dev-Api5xxErrors` monitors API Gateway `5xx` errors, and Lambda log groups use **14-day** retention.

```bash
# Check CodeDeploy deployment & live alias
aws deploy list-deployments --application-name canaryops-dev-ServerlessDeploymentApplication-ODMK1FEInLsY \
  --deployment-group-name canaryops-dev-FeedbackFunctionDeploymentGroup-n9kTWBccUwlv --profile canaryops --region ap-south-1
aws lambda get-alias --function-name canaryops-dev-FeedbackFunction-iHQPU9poYt8U --name live --profile canaryops --region ap-south-1
aws cloudwatch describe-alarms --alarm-names canaryops-dev-FeedbackCanaryErrors canaryops-dev-Api5xxErrors --profile canaryops --region ap-south-1
```

---

## 8. Postman Collection

Import [postman/canaryOps_API.postman_collection.json](postman/canaryOps_API.postman_collection.json) into Postman. The `baseUrl` variable defaults to `https://zkymvbzvwb.execute-api.ap-south-1.amazonaws.com/api`, and `POST` requests automatically store created IDs for subsequent `GET`/`PATCH`/`DELETE` requests.

---

## 9. Security Considerations & Cost Estimate

- **Security**: `.env` is excluded via `.gitignore`; IAM roles are least-privilege and table-scoped; DynamoDB tables use SSE; API Gateway enforces HTTPS. **Known limitation:** `CampusVoiceApi` does not currently have a Cognito/JWT authorizer and uses `AllowOrigins: ["*"]` for academic demo access—use synthetic data only and add a Cognito JWT Authorizer before production use.
- **Cost Estimate**: See [docs/cost-estimate.md](docs/cost-estimate.md) (~$0.00–$0.15/month under academic usage).

---

## 10. Troubleshooting & Resource Cleanup

- **CORS errors in browser**: Ensure `OptionsFunction` is deployed for `OPTIONS /api/*` routes.
- **CodeBuild `AccountLimitExceededException`**: Ensure `L-9D07B6EF` / `L-2DC20C30` service quota in `ap-south-1` is `>= 1`.

### Cleanup Commands

```bash
# 1. Remove CI/CD pipeline stack
aws s3 rm s3://campusvoice-pipeline-artifacts-774055931789-ap-south-1 --recursive --profile canaryops --region ap-south-1
aws cloudformation delete-stack --stack-name canaryops-pipeline --profile canaryops --region ap-south-1

# 2. Remove application stack (only when tearing down the project)
aws cloudformation delete-stack --stack-name canaryops-dev --profile canaryops --region ap-south-1
```
