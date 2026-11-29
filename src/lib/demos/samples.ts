/** One-click demo payloads — resume + JD for Backend / BA / Annotation. */

export type DemoId = "backend" | "ba" | "annotation";

export type DemoSample = {
  id: DemoId;
  label: string;
  hint: string;
  resume: string;
  jd: string;
};

const DEMO_RESUME = `Waqas Rashid
+92 334 8076605 | waqasdotdev@gmail.com | linkedin.com/in/waqas-rashid1 | github.com/waqas-rashid1

Profile Summary
Computer Science graduate with hands-on Python, Django, and full-stack delivery. Turns ambiguous requirements into shipped products with clear documentation and reliable execution.

Education
BSc. Computer Science                                                                        Nov 2021 – May 2025
University of Engineering and Technology                                                                 Lahore, PK
  – CGPA: 3.1/4.0

Experience
Freelance Full Stack Developer                                                                  Apr 2022 – Present
Self Employed — Fiverr                                                                                   Lahore, PK
  – Delivered full-stack projects using Django, React, Node.js, PHP, MySQL and PostgreSQL, achieving 95%+ client satisfaction.
  – Built custom desktop applications in C# (WinForms) to streamline business workflows for SMEs.
  – Integrated third-party APIs into client platforms, enhancing functionality and reducing development time.
  – Technologies Used: Python, Django, React, Node.js, PostgreSQL, Git
Generative AI Intern                                                                          July 2023 – Sep 2023
Startup Product (Remote)                                                                                 Canada
  – Integrated ChatGPT and Whisper APIs using Python scripts to automate content generation and transcription.
  – Built a proof-of-concept backend using Python, reducing manual workload by 70%.
  – Contributed to product roadmapping and lean MVP planning using Agile methodology.
Python Instructor                                                                             Sep 2023 – Aug 2024
Ustadam                                                                                                 Lahore, PK
  – Delivered Python workshops under a 3-month internship program, training over 60 students in advanced concepts.
  – Guided interns in developing real-world projects using Django, REST APIs, and data analysis tools, achieving a 75% project completion rate.

Projects
Elevatr – Job Application Tracker | Django, NLP, MySQL, JS, REST API
  – Developed a Django-based application to manage and visualize job applications with role tagging.
Askyla – AI-Powered Mental Health Companion | OpenAI API, Rust, Tailwind CSS, JS
  – Built an AI-driven web application offering emotional support through personalized chat interactions.

Technical Skills
Languages: Python, SQL, PostgreSQL, JavaScript, C++, C#
Frameworks & Libraries: Django, Angular, Node.js, FastAPI, Pandas, NumPy, scikit-learn
Tools: Git, Docker, GitHub Actions, Postman, Linux, VS Code

Non Technical Skills
Code Documentation, Strategic Thinking, Communication, Remote Teamwork, Problem Solving, Adaptability
`;

export const DEMO_SAMPLES: DemoSample[] = [
  {
    id: "backend",
    label: "Try Backend",
    hint: "Python FastAPI / pipelines JD",
    resume: DEMO_RESUME,
    jd: `Job: Backend Engineer (Python) — Grainline Analytics
Type: Full-time, hybrid NYC

Build APIs and pipelines that turn warehouse events into customer-facing insights.

Stack: Python 3.11, FastAPI, PostgreSQL, Redis, Celery, Docker, AWS (ECS, S3, SQS)

Responsibilities
* Design idempotent ingestion workers and REST/GraphQL surfaces
* Optimize slow SQL; introduce indexes, partitioning, and query budgets
* Instrument OpenTelemetry traces and structured logging
* Own CI/CD and production reliability for core services
* Collaborate with ML on feature store contracts (no model training required)

Requirements: 5+ years Python backends, strong SQL, CI/CD (GitHub Actions), API design taste
Plus: Kafka, Terraform, pytest mastery`,
  },
  {
    id: "ba",
    label: "Try BA",
    hint: "Business Analyst / Product Owner JD",
    resume: DEMO_RESUME,
    jd: `Role: Business Analyst / Product Owner
Team: Platform Delivery — Meridian Health Ops

This is not an engineering role. You will translate stakeholder needs into scoped delivery.

Responsibilities
- Elicit requirements and write user stories with clear acceptance criteria
- Maintain the product roadmap and prioritize the backlog in Jira
- Facilitate sprint planning, UAT, and stakeholder demos
- Define KPI dashboards and track adoption after each release
- Manage scope changes without derailing delivery

Requirements: 3+ years as BA, PO, or technical project manager; strong written communication
Tools: Jira, Confluence, Figma (read), Google Sheets`,
  },
  {
    id: "annotation",
    label: "Try Annotation",
    hint: "AI data labeling JD",
    resume: DEMO_RESUME,
    jd: `Role: AI Data Annotator
Company: LabelCraft Labs

Responsibilities
- Log into the remote annotation platform and complete assigned labeling tasks daily
- Categorize text, highlight entities, and evaluate AI-generated responses against guidelines
- Follow labeling guidelines and maintain consistency across batches
- Flag ambiguous examples and escalate edge cases to reviewers
- Meet weekly throughput targets while protecting label quality

Requirements
Attention to detail, clear written English, comfort with web tools, remote teamwork
Nice: prior NLP or content moderation experience`,
  },
];
