/** Realistic, entirely fictional resume text, as a PDF extractor would return it. */

export type ResumeFixture = {
  id: string;
  text: string;
  expect: Partial<{
    status: "ok" | "partial" | "no_text";
    fullName: string;
    headline: string;
    email: string;
    phone: string;
    linkedin: string;
    github: string;
    portfolio: string;
    experienceYears: number | null;
    internshipMonths: number;
    skills: string[];
    notSkills: string[];
    familiar: string[];
    companies: string[];
    degrees: number;
  }>;
};

const filler = "\nInterests\nReading about technology, long distance running and weekend cooking.";

export const RESUMES: ResumeFixture[] = [
  {
    id: "standard single column",
    text: `Priya Iyer
Frontend Engineer
priya.iyer@example.com | +91 98765 43210 | linkedin.com/in/priya-iyer | github.com/priyaiyer

Experience
Frontend Engineer at Northwind Labs
Jan 2022 – Present
• Built dashboards with React and TypeScript.

Skills
React, TypeScript, Next.js, Tailwind CSS, Jest

Education
B.Tech Computer Science, Example Institute of Technology, 2021`,
    expect: {
      status: "ok",
      fullName: "Priya Iyer",
      headline: "Frontend Engineer",
      email: "priya.iyer@example.com",
      phone: "+919876543210",
      linkedin: "https://www.linkedin.com/in/priya-iyer",
      github: "https://github.com/priyaiyer",
      experienceYears: 4.9,
      skills: ["react", "typescript", "next.js", "tailwind css", "jest"],
      companies: ["Northwind Labs"],
      degrees: 1,
    },
  },
  {
    id: "title above company, apostrophe dates",
    text: `CURRICULUM VITAE
ROHAN MEHTA
rohan@example.in
09876543210

WORK EXPERIENCE
Software Developer
Kestrel Pay
Jun'21 - Mar'23
Backend Engineer
Meridian Cloud
Apr 2023 - Till date

TECHNICAL SKILLS
Java | Spring Boot | PostgreSQL | Docker | AWS

EDUCATION
BE Information Technology - Example College of Engineering - 2021`,
    expect: {
      fullName: "Rohan Mehta",
      phone: "+919876543210",
      experienceYears: 5.5,
      skills: ["java", "spring boot", "postgresql", "docker", "aws"],
      companies: ["Kestrel Pay", "Meridian Cloud"],
    },
  },
  {
    id: "numeric dates and overlap",
    text: `Neha Reddy | Full Stack Developer
neha.reddy@example.com

Employment History
Full Stack Developer, Quanta Retail, 06/2020 - 03/2023
Consultant, Lumen Health, 01/2023 - 12/2023

Skills
Node.js, ExpressJS, MongoDB, ReactJS
${filler}`,
    expect: { fullName: "Neha Reddy", headline: "Full Stack Developer", experienceYears: 3.6, skills: ["node.js", "express", "mongodb", "react"] },
  },
  {
    id: "year-only ranges",
    text: `Vikram Kapoor
vikram@example.com
Professional Journey
Platform Engineer at Basalt Security 2021-2023
Tech Stack
Kubernetes, Terraform, Go, Python`,
    expect: { experienceYears: 2, skills: ["kubernetes", "terraform", "go", "python"], companies: ["Basalt Security"] },
  },
  {
    id: "fresher with internships",
    text: `Ananya Nair
ananya.nair@example.com
Final year student

Internships
Software Development Intern, Orbit Freight, May 2025 - Jul 2025
Web Developer Intern, Cobalt Systems, Jan 2026 - Jun 2026

Skills
HTML, CSS, JavaScript, React

Education
B.Tech Electronics, Example University, 2026`,
    expect: { experienceYears: 0, internshipMonths: 9, skills: ["html", "css", "javascript", "react"], degrees: 1 },
  },
  {
    id: "intern by title inside experience",
    text: `Karthik Menon
karthik@example.com
Experience
Data Analyst Intern at Harbor Analytics, Jan 2023 - Jun 2023
Data Analyst at Harbor Analytics, Jul 2023 - Present
Skills
SQL, Python, Power BI, Excel`,
    expect: { internshipMonths: 6, experienceYears: 3.4, skills: ["sql", "python", "power bi", "excel"] },
  },
  {
    id: "familiar and negated skills",
    text: `Meera Joshi
meera@example.com
Summary
Backend developer with no experience in Java. Familiar with Rust and Kafka.
Experience
Backend Developer, Tessellate, Mar 2022 - Present
Skills
Python, Django, PostgreSQL
Exposure to Kubernetes, Redis`,
    expect: { skills: ["python", "django", "postgresql"], familiar: ["rust", "kafka", "kubernetes", "redis"], notSkills: ["java"] },
  },
  {
    id: "ambiguous words in prose",
    text: `Siddharth Gupta
siddharth@example.com
Experience
Sales Engineer, Juniper Mobility, 2022 - 2024
• Helped the team go to market faster and express ideas clearly.
• Grade C certification; worked in R&D with a swift turnaround.
Skills
JavaScript, SQL`,
    expect: { skills: ["javascript", "sql"], notSkills: ["go", "express", "c", "r", "swift"] },
  },
  {
    id: "C family",
    text: `Isha Rao
isha@example.com
Skills
C, C++, C#, R, .NET, ASP.NET
Experience
Software Engineer, Saffron Social, Aug 2021 - Aug 2024`,
    expect: { skills: ["c", "c++", "c#", "r", ".net", "asp.net"], experienceYears: 3.1 },
  },
  {
    id: "java is not javascript",
    text: `Arjun Das
arjun@example.com
Skills: Java, JavaScript, TypeScript
Experience
Developer, Fernway Software, since Jan 2024`,
    expect: { skills: ["java", "javascript", "typescript"], experienceYears: 2.9 },
  },
  {
    id: "stated experience only",
    text: `Divya Pillai
divya@example.com
Summary
QA professional with 3.5+ years of experience in test automation.
Skills
Selenium, Cypress, Postman, JIRA`,
    expect: { experienceYears: 3.5, skills: ["selenium", "cypress", "postman", "jira"] },
  },
  {
    id: "no experience information at all",
    text: `Nikhil Banerjee
nikhil@example.com
Skills
Figma, Wireframing, Prototyping, Photoshop
${filler}`,
    expect: { status: "partial", experienceYears: null, skills: ["figma", "wireframing", "prototyping", "photoshop"] },
  },
  {
    id: "no headings",
    text: `Aditi Sharma
aditi@example.com
I build mobile apps with Flutter and Firebase and have shipped two apps used by thousands of people across India.`,
    expect: { status: "partial", skills: ["flutter", "firebase"], companies: [] },
  },
  {
    id: "image only",
    text: "   \n  Page 1 ",
    expect: { status: "no_text", fullName: "" },
  },
  {
    id: "word export artefacts",
    text: `Mr. Rahul Verma
rahul.verma @example.com
E X P E R I E N C E
Software Engineer – Northwind Labs – Feb 2022 – Present
 Wrote efﬁcient APIs in Node.js
S K I L L S
Node.js, GraphQL, Mongo DB, micro-
services`,
    expect: { fullName: "Rahul Verma", email: "rahul.verma@example.com", skills: ["node.js", "graphql", "mongodb", "microservices"] },
  },
  {
    id: "repeated header and footer",
    text: `Sneha Kulkarni
sneha@example.com
Confidential resume of Sneha
Skills
Android, Kotlin, Jetpack Compose
Confidential resume of Sneha
Experience
Android Developer at Orbit Freight, Jan 2021 - Dec 2022
Confidential resume of Sneha`,
    expect: { fullName: "Sneha Kulkarni", skills: ["android", "kotlin", "jetpack compose"], experienceYears: 2 },
  },
  {
    id: "initials and several contacts",
    text: `K R Narayanan
Email: kr.n@example.com, narayanan.alt@example.org
Phone: +91-9123456780 / 9988776655
Skills
AWS, Docker, Jenkins, Linux`,
    expect: { fullName: "K R Narayanan", email: "kr.n@example.com", phone: "+919123456780" },
  },
  {
    id: "roll number is not a phone",
    text: `Farhan Ali
farhan@example.com
Roll No: 2021004521
Skills
Python, Machine Learning, TensorFlow, Pandas, NumPy
${filler}`,
    expect: { phone: "", skills: ["python", "machine learning", "tensorflow", "pandas", "numpy"] },
  },
  {
    id: "foreign number and portfolio",
    text: `Lena Fischer
lena@example.com | +49 30 1234 5678 | lenafischer.dev | https://www.coursera.org/verify/abc
Skills
Svelte, TypeScript, Vite`,
    expect: { phone: "+49 30 1234 5678", portfolio: "https://lenafischer.dev", skills: ["svelte", "typescript", "vite"] },
  },
  {
    id: "non English name",
    text: `अनिल कुमार
anil@example.com
Skills
PHP, Laravel, MySQL
Experience
PHP Developer, Cobalt Systems, 2019 - 2022
${filler}`,
    expect: { fullName: "अनिल कुमार", skills: ["php", "laravel", "mysql"], experienceYears: 3 },
  },
  {
    id: "bad dates are ignored",
    text: `Tanvi Shah
tanvi@example.com
Experience
Developer, Alpha, Mar 2024 - Jan 2022
Developer, Beta, Jan 2035 - Present
Developer, Gamma, Jan 2022 - Dec 2022
Skills
Ruby, Rails`,
    expect: { experienceYears: 1, skills: ["ruby", "ruby on rails"] },
  },
  {
    id: "education dates are not work",
    text: `Gaurav Singh
gaurav@example.com
Education
MCA, Example University, 2019 - 2021
BCA, Example College, 2016 - 2019
Class XII, Example School, 2016
Experience
Associate Developer, Kestrel Pay, Jul 2021 - Present
Skills
Angular, TypeScript, RxJS`,
    expect: { experienceYears: 5.4, degrees: 3 },
  },
  {
    id: "freelance",
    text: `Pooja Bhatt
pooja@example.com
Experience
Freelance Web Developer, Jan 2023 - Dec 2024
Skills
WordPress, PHP, HTML, CSS`,
    expect: { companies: ["Freelance"], experienceYears: 2 },
  },
  {
    id: "stated disagrees with dates",
    text: `Manish Yadav
manish@example.com
Summary
7 years of experience building data pipelines.
Experience
Data Engineer, Meridian Cloud, Jan 2023 - Dec 2024
Skills
Spark, Airflow, Snowflake, dbt`,
    expect: { experienceYears: 2, skills: ["spark", "airflow", "snowflake", "dbt"] },
  },
  {
    id: "company colon title, school above degree",
    text: `VARUN SAMPLE
9000000001 | varun.sample@example.com | linkedin.com/in/varun-sample
SKILLS
• Database Administration, Java, C/C++ Programming, Software Testing, Artificial Intelligence
WORK EXPERIENCE
EXAMPLEWORKS: Consultant 07/2026 – Present
• Built billing modules for order processing and customer management.
SAMPLEPOST: Software Developer Intern 06/2025 – 06/2026
• Building a mobile application using React Native and TypeScript.
Example Research Pvt Ltd: Data Analyst Intern 06/2024 – 07/2024
• Analysed datasets for operational questions.
EDUCATION
Example World University || Pune, Maharashtra 2025 – 2028
B.Tech In Computer Engineering
Sample Polytechnic Thane || Thane, Maharashtra 2022 – 2025
Diploma In Computer Engineering
ACCOMPLISHMENTS
• Minor in advanced technologies 90%`,
    expect: {
      status: "ok",
      fullName: "Varun Sample",
      headline: "Consultant",
      experienceYears: 0.4,
      internshipMonths: 15,
      skills: ["database administration", "java", "c", "c++", "software testing", "artificial intelligence"],
      companies: ["EXAMPLEWORKS", "SAMPLEPOST", "Example Research Pvt Ltd"],
      degrees: 2,
    },
  },
  {
    id: "current and now words",
    text: `Ritu Sen
ritu@example.com
Experience
Site Reliability Engineer, Basalt Security, March 2023 to Now
Cloud Engineer, Quanta Retail, 2020/01 until 2023/02
Skills
Prometheus, Grafana, Kubernetes, Ansible`,
    expect: { experienceYears: 6.9, skills: ["prometheus", "grafana", "kubernetes", "ansible"] },
  },
];
