# TwinMind Copilot

TwinMind Copilot is a real-time AI meeting assistant that listens to your conversations, transcribes them live, and surfaces useful suggestions as the discussion unfolds. Think of it as a second brain sitting quietly in the room, ready to help you ask the right question, catch a claim worth verifying, or pick up on something that slipped past you.

## What it does

While you talk, TwinMind records your audio and sends it to Groq's Whisper model for transcription. Every 30 seconds or so, it reads the last few hundred words of that transcript and generates three contextual suggestions. These might be a pointed question to ask, a fact worth checking, a talking point to raise, or a direct answer to something that just came up. You can click any suggestion to open a full chat where the AI expands on it with more detail and next steps.

The chat panel keeps the full conversation history and always has the live transcript in context, so answers stay grounded in what was actually said rather than generic advice.

## Getting started

You will need a Groq API key. Groq offers a free tier that covers both the Whisper transcription model and the GPT-OSS 120B model used here.

1. Clone the repository and install dependencies.

```bash
npm install
```

2. Start the development server.

```bash
npm run dev
```

3. Open the app in your browser, click the settings icon in the top right, and paste your Groq API key. Hit Save.

4. Click Start Recording. The transcript panel on the left will fill in as you speak, suggestions will appear in the middle panel, and you can chat with the AI in the right panel at any time.

## How the prompts work

The suggestion prompt instructs the AI to extract concrete topics, names, numbers, and questions from the transcript before generating anything. It is strict about grounding every word in what was actually said, which keeps suggestions relevant rather than generic. If the conversation is just small talk, it holds back and waits for something meaningful to surface.

The chat prompt tells the AI to answer directly in the first sentence, use the transcript to make answers specific to the current conversation, and keep responses tight. It avoids hedging language and filler phrases like "based on the transcript."

Both prompts are fully editable in the Settings modal if you want to tune the behaviour for a specific use case.

## Prompt strategy and tradeoffs

Suggestion generation uses a chain-of-thought approach. Before generating anything, the model is instructed to silently extract concrete anchors from the transcript — specific names, numbers, claims, and questions actually said. Suggestions are only allowed to reference those extracted anchors, which eliminates hallucination and keeps every card grounded in the conversation.

Each refresh passes the last few batches of suggestion previews back to the model so it avoids repeating angles already surfaced. The context window is kept at 300 words rather than 500 — recency beats volume for live suggestions.

When the transcript is low-signal (small talk, transitions, under 50 words), the model holds back rather than generating filler.

Five suggestion types are defined — question, fact-check, talking-point, clarification, and answer. Fact-checks only trigger on verifiable claims, not subjective opinions. Talking-points only surface non-obvious angles the speakers have not already implied.

The main tradeoff is transcription frequency. Audio is sent to Whisper every 5 seconds rather than accumulating longer chunks. This increases API calls but makes the transcript feel live. Temperature is set to 0.4 — low enough to stay grounded, high enough to vary suggestion types across batches.

## Customisation

Inside Settings you can adjust:

- The suggestions prompt and chat prompt text directly
- How many words of transcript context to feed into suggestions (default 300)
- How many words to feed into chat responses (default 1000)
- How often suggestions refresh in seconds (default 30)


## Exporting a session

The Export button in the header saves the full transcript, all suggestion batches, and the chat history as a JSON file. Useful if you want a record of the meeting or want to process the data elsewhere.

## Tech stack

- React 19 with Vite
- Tailwind CSS
- Groq API: Whisper large v3 for transcription, GPT-OSS 120B for suggestions and chat. Same model for everyone so we are comparing prompt quality.
