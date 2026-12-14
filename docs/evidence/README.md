# canaryOps (UC06) — Evaluation Evidence Checklist

This folder tracks verification evidence for **canaryOps — Serverless REST API with Canary Releases**.

| # | Evidence Item | Status | Verification Source / Console Location |
| :- | :--- | :--- | :--- |
| 1 | **AWS Architecture Diagram** | Verified | [docs/architecture.md](../architecture.md) (Mermaid diagrams for Runtime + CI/CD + Canary) |
| 2 | **API Gateway Endpoints** | Verified | `https://zkymvbzvwb.execute-api.ap-south-1.amazonaws.com` (`GET /api/health`, `/api/feedback`, `/api/courses`, `/api/teachers`, `/api/settings`, `OPTIONS` `204`) |
| 3 | **DynamoDB Tables** | Verified | `canaryops-dev-Feedback`, `canaryops-dev-Courses`, `canaryops-dev-Teachers`, `canaryops-dev-Settings` (`ACTIVE`, `PAY_PER_REQUEST`, `SSE: ENABLED`) |
| 4 | **Lambda Functions & Versions** | Verified | 6 functions (`nodejs22.x`); `FeedbackFunction` has published versions `1`, `2`, `3` |
| 5 | **Lambda `live` Alias** | Verified | `aws lambda get-alias --function-name canaryops-dev-FeedbackFunction-iHQPU9poYt8U --name live` → Version `5` |
| 6 | **CodeDeploy Deployment Group** | Verified | `canaryops-dev-FeedbackFunctionDeploymentGroup-n9kTWBccUwlv` (`CodeDeployDefault.LambdaCanary10Percent5Minutes`, AutoRollback enabled) |
| 7 | **Successful Canary Deployment** | Verified | Deployment `d-ZSFPC017M` (and `d-403UTISW9`) → Status: `Succeeded` |
| 8 | **Intermediate 10% Traffic Shift** | Verified | Observed during `d-ZSFPC017M`: `FunctionVersion: "4"`, `AdditionalVersionWeights: { "5": 0.1 }` (10% on v5) before shifting 100% to v5 |
| 9 | **CodePipeline Successful Execution** | Verified | Execution `0917bb27-55e1-4833-9e5d-954c375da704` (`Trigger: Webhook` from commit `1aaa06c`) → Status: `Succeeded` |
| 10 | **CodeBuild Successful Build** | Verified | Build `canaryops-pipeline-build:a0cab457-c313-43e3-ad2c-47ab96c7120c` (`BUILD_GENERAL1_MEDIUM`) → `SUCCEEDED` |
| 11 | **CloudWatch Alarm** | Verified | `canaryops-dev-FeedbackCanaryErrors` (`OK`) + `canaryops-dev-Api5xxErrors` (`OK`) |
| 12 | **CloudWatch Logs** | Verified | 6 `/aws/lambda/canaryops-dev-*` log groups with 14-day retention |
| 13 | **Postman API Tests** | Verified | [postman/canaryOps_API.postman_collection.json](../../postman/canaryOps_API.postman_collection.json) (import & run in Postman) |
| 14 | **Frontend Live API Integration** | Pending Browser | `.env` configured with `VITE_USE_MOCK_DATA=false`; verify all 7 pages in browser via `npm run dev` |
| 15 | **Backend Unit Test Results** | Verified | `npm --prefix backend test` → `14/14` tests passing (`health`, `feedback`, `courses`, `teachers`, `settings`) |

---

## Manual Screenshot Guide (AWS Console — `ap-south-1`)

If your assignment requires PNG screenshots in this folder:
1. **API Gateway**: AWS Console → API Gateway → `canaryops-dev` → Routes.
2. **DynamoDB**: AWS Console → DynamoDB → Tables (`canaryops-dev-*`).
3. **Lambda & Live Alias**: AWS Console → Lambda → `canaryops-dev-FeedbackFunction-*` → Aliases → `live`.
4. **CodeDeploy Canary**: AWS Console → CodeDeploy → Deployments → `d-403UTISW9` (shows 10% → 100% traffic shift timeline).
5. **CodePipeline & CodeBuild**: AWS Console → CodePipeline → `canaryops-pipeline` (shows `Source` and `BuildAndDeploy` green).
6. **CloudWatch**: AWS Console → CloudWatch → Alarms (`canaryops-dev-FeedbackCanaryErrors`).
