import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { createCustomerSupportWorkflow } from "./src/agent.js";
import { InMemoryRunner, stringifyContent } from "@google/adk";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Initialize a long-lived runner instance so we persist states in our in-memory session database.
  const apiKey = process.env.GEMINI_API_KEY || '';
  const workflow = createCustomerSupportWorkflow(apiKey);
  const runner = new InMemoryRunner({
    appName: 'customer-support-agent',
    agent: workflow
  });

  // REST API Route to handle customer support interaction
  app.post("/api/chat", async (req, res) => {
    const { message, sessionId = 'default-session' } = req.body;
    const userId = 'customer-generic';

    if (!message || message.trim() === '') {
      return res.status(400).json({ error: "Message is required." });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "GEMINI_API_KEY is not configured in environment secrets." });
    }

    try {
      console.log(`[API /api/chat] Input: "${message}" for Session: "${sessionId}"`);

      // Ensure session is created or retrieved from InMemorySessionService
      await runner.sessionService.getOrCreateSession({
        appName: runner.appName,
        userId,
        sessionId
      });

      const events: any[] = [];
      let replyText = '';
      let routedAgent = 'unknown';

      // Run ADK 2.0 graph workflow!
      for await (const event of runner.runAsync({
        userId,
        sessionId,
        newMessage: { parts: [{ text: message }] }
      })) {
        events.push(event);
        if (event.author) {
          if (event.author === 'ShippingFaqAgent' || event.author === 'DeclineAgent') {
            routedAgent = event.author;
            replyText += stringifyContent(event);
          }
        }
      }

      if (!replyText) {
        // Fallback: compile text from all events if we got no direct agent author events
        replyText = events.map(e => stringifyContent(e)).join('\n');
      }

      console.log(`[API /api/chat] Final decision - Agent: ${routedAgent}`);

      res.json({
        success: true,
        reply: replyText.trim(),
        routedAgent,
        events: events.map(e => ({
          author: e.author,
          text: stringifyContent(e),
          timestamp: e.timestamp
        }))
      });
    } catch (error: any) {
      console.error("[API /api/chat] Error running runner:", error);
      res.status(500).json({ success: false, error: error.message || "Internal error in agent execution." });
    }
  });

  // Vite integration: serve static files or stream via Vite middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on port ${PORT}`);
  });
}

startServer().catch(console.error);
