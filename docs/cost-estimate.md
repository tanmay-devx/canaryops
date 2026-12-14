# canaryOps — AWS Cost Estimate (`ap-south-1`)

This document estimates monthly operating costs for **canaryOps** in **Asia Pacific (Mumbai) `ap-south-1`** for an academic / low-traffic workload.

> **Disclaimer:** AWS Free Tier benefits apply within account eligibility limits. canaryOps is **not** guaranteed to be 100% free if usage exceeds Free Tier thresholds or after the 12-month Free Tier period expires.

---

## 1. Service-by-Service Breakdown

| AWS Service | Configuration | Free Tier Eligibility | Estimated Academic Usage | Estimated Monthly Cost (USD) |
| :--- | :--- | :--- | :--- | :--- |
| **API Gateway (HTTP API)** | `$default` stage | 1M calls/month (first 12 months) | ~5,000–20,000 requests/mo | **$0.00** (Free Tier) / ~$0.02 after |
| **AWS Lambda** | 5 functions, 128 MB, Node.js 22 | 1M requests + 400,000 GB-s/mo (always free) | ~5,000–20,000 invocations/mo | **$0.00** |
| **Amazon DynamoDB** | 4 tables, `PAY_PER_REQUEST` | 25 GB storage + 25 WCUs/RCUs equivalent (always free) | < 1 MB data, < 50k R/W units | **$0.00** |
| **Amazon CloudWatch** | Logs + 2 Metric Alarms | 5 GB log ingestion + 10 alarms/mo (always free) | < 100 MB logs, 2 alarms | **$0.00** |
| **AWS CodeDeploy** | Lambda canary (`Canary10Percent5Minutes`) | Free for AWS Lambda deployments | 2–10 deployments/mo | **$0.00** |
| **AWS CodePipeline** | V1 pipeline (`canaryops-pipeline`) | 1 free active pipeline/mo (always free) | 1 active pipeline | **$0.00** |
| **AWS CodeBuild** | `BUILD_GENERAL1_MEDIUM`, Linux | 100 build minutes/mo (`BUILD_GENERAL1_SMALL`); `MEDIUM` is ~$0.01/min | ~3–5 builds/mo (~2 min each = 10 min) | **$0.00 – $0.10** |
| **Amazon S3** | 2 buckets (SAM + Pipeline artifacts, 14-day expiry) | 5 GB standard storage (first 12 months) | < 50 MB artifacts | **$0.00 – $0.01** |

**Estimated Total:** **~$0.00 – $0.15 / month** during academic evaluation.

---

## 2. Cost-Control Measures Implemented

- **No NAT Gateways, EC2 instances, or Load Balancers**: 100% serverless architecture.
- **DynamoDB On-Demand (`PAY_PER_REQUEST`)**: Zero cost when idle.
- **CodePipeline V1**: Eligible for the 1 free active pipeline/month tier.
- **S3 Lifecycle Rule**: `PipelineArtifactsBucket` automatically expires artifacts after **14 days**.
- **CloudWatch Log Retention**: 14-day retention prevents indefinite log storage growth.
