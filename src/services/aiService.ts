import { GoogleGenAI } from "@google/genai";
import { SYSTEM_PROMPT } from "../constants";
import { Platform } from "../types";

const ai = new GoogleGenAI({ 
  apiKey: process.env.GEMINI_API_KEY || '' 
});

export async function runAudit(imageBase64: string, mimeType: string, platform: Platform, additionalContext?: string): Promise<string> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        {
          parts: [
            { text: SYSTEM_PROMPT },
            { 
              inlineData: {
                data: imageBase64,
                mimeType: mimeType
              }
            },
            { text: `Please perform the 5-step accessibility and inclusive language audit on this screenshot. The user has specified that this interface is from a ${platform}. ${additionalContext ? `Additional context provided by the user: "${additionalContext}".` : ''} Use this context to provide more accurate feedback (e.g., touch targets for mobile, layout/navigation for desktop).` }
          ]
        }
      ],
      config: {
        temperature: 0.1,
      }
    });

    return response.text || "No analysis could be generated.";
  } catch (error) {
    console.error("AI Audit Error:", error);
    throw new Error(error instanceof Error ? error.message : "Failed to run audit");
  }
}

export async function runUrlAudit(html: string, url: string, platform: Platform, additionalContext?: string): Promise<string> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: [
        {
          parts: [
            { text: SYSTEM_PROMPT },
            { text: `The following is the HTML content of the website: ${url}. 
            
            Website Content:
            ${html.substring(0, 30000)} // Truncate to avoid token limits while keeping core structure
            ` },
            { text: `Please perform the 5-step accessibility and inclusive language audit based on the structural and textual content of this website. 
            The user has specified that this interface is from a ${platform}. 
            ${additionalContext ? `Additional context provided by the user: "${additionalContext}".` : ''} 
            Focus on areas detectable via structure and text, such as:
            - Semantic HTML usage
            - Language complexity in text sections
            - Multi-step idioms in navigation/labels
            - WCAG structure concerns (Headings, buttons, labels)
            - Implicit contrast recommendations based on common patterns if visual data is missing.
            ` }
          ]
        }
      ],
      config: {
        temperature: 0.1,
      }
    });

    return response.text || "No analysis could be generated.";
  } catch (error) {
    console.error("AI URL Audit Error:", error);
    throw new Error(error instanceof Error ? error.message : "Failed to run URL audit");
  }
}
