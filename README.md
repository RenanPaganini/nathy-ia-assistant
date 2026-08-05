# Nathy AI Assistant - Next.js 14

## Setup

```bash
npm install
```

## Environment Variables

Create a `.env.local` file:

```
NEXT_PUBLIC_GEMINI_API_KEY=your_api_key_here
```

## Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Production

```bash
npm run build
npm run start
```

## Features

- Multi-conversation chat interface
- Agent mode with custom system prompts
- Auto conversation titles (first message, max 20 chars)
- Message streaming from Google Gemini
- Persistent chat state (Zustand + localStorage)
- Responsive design with Tailwind CSS
