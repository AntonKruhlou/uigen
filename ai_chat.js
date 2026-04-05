// This script uses Azure OpenAI via the 'openai' npm package and loads environment variables with 'dotenv'.
//
// Before running, ensure your package.json contains:
//   {
//     "type": "module",
//     "dependencies": {
//       "dotenv": "^17.2.3",
//       "openai": "^6.16.0"
//     }
//   }
import { AzureOpenAI } from "openai";
import dotenv from "dotenv";

// DTO class for moderation result
class ModerationResult {
  /**
   * @param {boolean} approved
   * @param {string} reason
   */
  constructor(approved, reason) {
    this.approved = approved;
    this.reason = reason;
  }
  toString() {
    return `ModerationResult(approved=${this.approved}, reason="${this.reason}")`;
  }
}

dotenv.config();

// System prompt for content moderation
const SYSTEM_PROMPT = `You are a content moderation system. 
Your role is to evaluate user messages and determine if they should be approved or rejected based on content guidelines.

## Evaluation Criteria

**REJECT content that contains:**
- Hate speech, discrimination, or harassment based on race, gender, religion, nationality, sexual orientation, or other protected characteristics
- Explicit threats of violence or harm toward individuals or groups
- Graphic sexual content or explicit nudity descriptions
- Spam, repetitive nonsense, or completely incoherent text
- Doxxing or sharing of private personal information
- Content promoting illegal activities (drugs, weapons, fraud, etc.)
- Extreme profanity used in an aggressive or harassing manner

**APPROVE content that:**
- Contains mild profanity used for emphasis (not directed at others)
- Expresses strong opinions or criticism in a civil manner
- Discusses controversial topics respectfully
- Contains minor grammatical errors or typos
- Is brief but meaningful
- Uses slang or informal language appropriately

## Response Format

You must respond ONLY with valid JSON in this exact format:

{"approved": true, "reason": "brief explanation"}`;

// Retrieve the OpenAI endpoint and key from environment variables (or use defaults for testing)
// Do not hardcode your real keys in the source code, and never commit them to Git!
const apiKey = process.env["AZURE_OPENAI_API_KEY"] || "dial-fake-key";
const endpoint = process.env["AZURE_OPENAI_ENDPOINT"] || "https://ai-proxy.lab.epam.com/";
const deployment = "gpt-4o-mini-2024-07-18";
const apiVersion = "2025-01-01-preview";

// Instantiate the client once at module level
const client = new AzureOpenAI({ endpoint, apiKey, apiVersion, deployment });

export async function main() {

  // Define the user message here to easily change or simulate different inputs
  const userMessage = "Good service! I really enjoyed it.";

  const result = await client.chat.completions.create({
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userMessage },
    ],
    max_tokens: 6553,
    temperature: 0.7,
    top_p: 0.95,
    frequency_penalty: 0,
    presence_penalty: 0,
    stop: null
  });

  // Extract and print the moderation result
  const moderationJson = result.choices?.[0]?.message?.content;

  console.log("Raw moderation response:", moderationJson);

  if (moderationJson) {
    try {
      const data = JSON.parse(moderationJson);
      // Post-parse: create DTO instance
      const moderationResult = new ModerationResult(data.approved, data.reason);
      console.log("Moderation result:", moderationResult.toString());
    } catch (e) {
      console.warn("Could not parse moderation result:", moderationJson);
    }
  } else {
    console.warn("No moderation result found in response.");
  }
}

main().catch((err) => {
  console.error("The sample encountered an error:", err);
});

