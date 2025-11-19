import express, { json } from 'express';
import dotenv from 'dotenv';
dotenv.config();
import cors from 'cors';
import OpenAI from 'openai';
import { GoogleGenerativeAI } from '@google/generative-ai';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(json());

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

app.post('/api/chat', async (req, res) => {
  try {
    const { message, model, history = [] } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'Message is required' });
    }

    let response;

    if (model.startsWith('gpt')) {
      response = await chatWithOpenAI(message, model, history);
    } 
    else if (model.startsWith('gemini')) {
      response = await chatWithGemini(message, history);
    } 
    else {
      return res.status(400).json({ error: 'Invalid model' });
    }

    res.json({ response });

  } catch (error) {
    console.error('SERVER ERROR:', error);
    res.status(500).json({
      error: 'Failed to process message',
      details: error.message
    });
  }
});

async function chatWithOpenAI(message, model, history) {
  const messages = [...history, { role: "user", content: message }];

  const completion = await openai.chat.completions.create({
    model: model,
    messages,
    temperature: 0.7,
    max_tokens: 1000,
  });

  return completion.choices[0].message.content;
}

async function chatWithGemini(message, history) {
  const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash"
  });

  const prompt =
    (history || [])
      .map(h => `${h.role}: ${h.content}`)
      .join("\n") +
    `\nuser: ${message}`;

  let retries = 3;
  while (retries > 0) {
    try {
      const result = await model.generateContent(prompt);
      return result.response.text();
    } catch (err) {
      if (err.message.includes("overloaded")) {
        retries--;
        await new Promise(res => setTimeout(res, 500));
      } else {
        throw err;
      }
    }
  }

  throw new Error("Gemini is overloaded, try again later");
}



app.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
});
