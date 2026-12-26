<h1 align="center">Mailguard</h1>

<p align="center">
  <strong>A local AI agent that investigates suspicious emails and drafts a response.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-3178C6.svg?logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/React-20232A.svg?logo=react&logoColor=61DAFB" alt="React">
  <img src="https://img.shields.io/badge/Tailwind_CSS-06B6D4.svg?logo=tailwindcss&logoColor=white" alt="Tailwind CSS">
  <img src="https://img.shields.io/badge/Node.js-339933.svg?logo=nodedotjs&logoColor=white" alt="Node.js">
  <img src="https://img.shields.io/badge/SQLite-003B57.svg?logo=sqlite&logoColor=white" alt="SQLite">
  <img src="https://img.shields.io/badge/Ollama-000000.svg?logo=ollama&logoColor=white" alt="Ollama">
</p>

---

## Description

Mailguard is a web app that runs on your own computer. Upload an `.eml` file and it checks the sender and message, lets a local AI agent investigate further, explains its verdict and suggests a draft. No paid or cloud AI API is used.

## Features

- **Phishing checks:** Lookalike domains, Reply-To mismatches, deceptive links, pressure wording and prompt injection.
- **AI agent:** A local model chooses which extra checks to run.
- **Live timeline:** Follow each agent step as it happens.
- **Highlighted evidence:** Risky words and links are marked in the message.
- **Risk-based drafts:** A reply, a verification request or an IT report.
- **Sender lists:** Manage flagged senders and trusted domains.
- **Export:** Download the findings as a text report.

## Getting started

### Requirements

- [Node.js](https://nodejs.org) 24 or newer
- [Git](https://git-scm.com)
- [Ollama](https://ollama.com)

### Run it locally

```bash
# 1. Clone the repository
git clone https://github.com/Darsh-sudo-cloud/mailguard.git
cd mailguard

# 2. Download the model
ollama pull llama3.2

# 3. Start the backend
cd server
npm install
npm run dev
```

In a second terminal, from the `mailguard` folder:

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173.

## Example result

Uploading `data/phish/injection.eml` flags it as **Suspicious**:

```
paypa1.com looks like paypal.com
DMARC pass not found, so the sender is unverified
Pressures you to act quickly
Asks about money or credentials
Contains text aimed at manipulating an AI
```

## Project structure

```
mailguard/
├── client/
│   └── src/
│       ├── main.tsx      Web interface
│       └── index.css     Styling
├── server/
│   └── src/
│       ├── index.ts      API routes
│       ├── checks.ts     Rule-based checks
│       ├── agent.ts      AI agent and its tools
│       ├── draft.ts      Draft creation
│       ├── db.ts         Database setup
│       └── evaluate.ts   Accuracy testing
├── data/                 Test emails
└── README.md
```

## How it works

1. Code rules score the email and give a first verdict.
2. The agent calls tools to check links, sender history and the domain.
3. The agent can make the verdict stricter, never safer.
4. Safe emails get an AI-written reply. Others get a fixed template.

## What I learned

- **Tool calling:** A model can choose actions, while code controls what it's allowed to do.
- **Guardrails:** Email content is untrusted, so rules limit the model's influence.
- **Streaming:** The server sends each agent step to the page as it happens.
- **Prepared statements:** `?` placeholders protect queries from SQL injection.

## Limitations

This is a prototype, and a safe verdict is no guarantee. Authentication results are read from email headers, not verified again. The domain check needs internet access.

## Model licence

Llama 3.2 is provided under Meta's Llama 3.2 Community License and is not included in this repository.

## Author

Made by **Darsh Vora**.