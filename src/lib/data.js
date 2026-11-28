import resume from "../../content/resume.json";
export { resume };

/* Add your profile links here to show the buttons */
export const RESUME_PDF = "/Subham_Sahu_Resume.pdf";
export const RESUME_FILE = "Subham_Sahu_Resume.pdf";
export const PROFILE_LINKS = { linkedin: "https://www.linkedin.com/in/subhamsahu21", github: "https://github.com/SubhAMmmm" };

export const STAGES = [
  { name: "Plan", title: "Every change starts as a branch", body: "GitFlow branching, pull-request reviews, and GitHub Environment approvals, so nothing reaches production unreviewed.", tools: ["GitFlow", "GitHub", "Environment gates"] },
  { name: "Code", title: "Services and agents in Python", body: "FastAPI and Django services, plus LangGraph agent workflows that retrieve, reason, and answer over documents, audio, and video.", tools: ["Python", "FastAPI", "Django", "LangGraph"] },
  { name: "Build", title: "Every service in its own container", body: "Dockerized microservices pushed to Azure Container Registry, built on self-hosted runners inside a private network.", tools: ["Docker", "ACR", "Self-hosted runners"] },
  { name: "Test", title: "Gated from DEV to UAT to PROD", body: "Each promotion is checked and approved before it moves forward. On the Coca-Cola platform, 100% of releases pass these gates.", tools: ["GitHub Actions", "Approvals", "RBAC"] },
  { name: "Release", title: "Under 30 minutes, start to finish", body: "End-to-end CI/CD that takes a merge to a live deployment in under half an hour, with Service Principal authentication instead of stored passwords.", tools: ["GitHub Actions", "Jenkins", "Service Principals"] },
  { name: "Deploy", title: "Git is the source of truth", body: "Argo CD reconciles Kubernetes from Git, and the same discipline carries to App Services, Container Apps, and Elastic Beanstalk.", tools: ["Argo CD", "Kubernetes", "App Services", "Elastic Beanstalk"] },
  { name: "Operate", title: "Infrastructure you can rebuild", body: "VNets, private endpoints, Functions, Service Bus, and Event Grid written in Terraform. A whole environment comes up from one apply.", tools: ["Terraform", "VNet", "Private DNS", "Secrets Manager"] },
  { name: "Monitor", title: "Know before the users do", body: "Azure Monitor, Application Insights, and Log Analytics watch the running system, and what they show feeds the next plan.", tools: ["Azure Monitor", "App Insights", "Log Analytics"] }
];

export const WORK = [
  { client: "Klarifai Notebook", metric: { value: 70, prefix: "~", suffix: "%", label: "lower document-parsing cost" }, cloud: "Azure", kind: "GenAI platform",  title: "A multimodal agentic RAG platform", body: "A B2B product that answers questions across documents, audio, and video, used by Johnson & Johnson, VISA, and Coca-Cola. I built the LangGraph agent workflows on Azure OpenAI and Gemini, with pgvector and FAISS retrieval and AI guardrails, developed the Notebook features, and shipped it to Azure through CI/CD.", outcome: "Cut document parsing costs by about 70% by reworking the LlamaParse pipeline.", stack: ["Python", "Django", "LangGraph", "Azure OpenAI", "Gemini", "pgvector", "FAISS"] },
  { client: "RCG Platform, The Coca-Cola Company", metric: { value: 30, prefix: "<", suffix: " min", label: "from merge to production" }, cloud: "Azure", kind: "CI/CD",  title: "Azure CI/CD with gates at every step", body: "End-to-end GitHub Actions pipelines for an Angular 17 and .NET 10 application on Azure App Services. GitFlow branching, self-hosted runners on a private network, Service Principal authentication, and least-privilege RBAC.", outcome: "Releases go out in under 30 minutes, and every DEV → UAT → PROD promotion passes PR and environment approvals.", stack: ["GitHub Actions", "Azure App Services", "GitFlow", "RBAC", "Azure Monitor"] },
  { client: "VISA Process Automation System", metric: { value: 1, prefix: "", suffix: " apply", label: "brings up the whole environment" }, cloud: "Azure", kind: "IaC + microservices",  title: "Event-driven microservices, all in Terraform", body: "VNet, Container Apps, Functions, ADLS Gen2, Service Bus, ACR, and Event Grid, written as code. Seven-plus FastAPI services for ETL, translation, weighting, and open-ended coding, each containerized and deployed on its own, talking through Service Bus events over private endpoints.", outcome: "The full environment comes up from one terraform apply, and each service ships independently.", stack: ["Terraform", "Container Apps", "Functions", "Service Bus", "Event Grid", "FastAPI", "Docker"] },
  { client: "MarinkAI User Management Platform", metric: { value: 0, prefix: "", suffix: "", label: "manual steps per deploy" }, cloud: "AWS", kind: "Cloud architecture",  title: "AWS, designed from zero", body: "A .NET 10 and Angular 17 app with no cloud footprint. I designed the architecture from scratch: Elastic Beanstalk for the API, S3 and CloudFront for the frontend, SES for email, and Secrets Manager with scoped IAM roles, all delivered through GitHub Actions.", outcome: "Every merge deploys with zero manual steps, and no secrets live in the code.", stack: ["Elastic Beanstalk", "S3", "CloudFront", "SES", "Secrets Manager", "IAM"] }
];

export const SKILLS = [
  { name: "Azure", items: ["App Services", "Container Apps", "Functions", "Service Bus", "Event Grid", "ADLS Gen2", "ACR", "Azure Monitor", "Application Insights", "Log Analytics", "VNet", "Private DNS", "RBAC"] },
  { name: "AWS", items: ["Elastic Beanstalk", "S3", "CloudFront", "SES", "IAM", "Secrets Manager", "Security Groups", "VPC"] },
  { name: "DevOps & CI/CD", items: ["GitHub Actions", "Jenkins", "Argo CD", "Docker", "Kubernetes", "Terraform", "GitFlow", "GitOps"] },
  { name: "GenAI & ML", items: ["Agentic RAG", "LangGraph", "LangChain", "LlamaIndex", "Azure OpenAI", "Gemini", "Multimodal Q&A", "Embeddings", "pgvector", "FAISS", "Prompt engineering", "AI guardrails", "Machine learning"] },
  { name: "Languages & data", items: ["Python", "FastAPI", "Django", "SQL", "PostgreSQL", "JavaScript", "React", "ETL", "Microservices", "Event-driven architecture"] }
];

export const EMAIL = resume.email;
