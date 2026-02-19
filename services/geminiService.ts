
import { GoogleGenAI, GenerateContentResponse, Modality } from "@google/genai";
import { SYSTEM_PROMPT } from "../constants";
import { FileData } from "../types";

export class GeminiService {
  private ai: GoogleGenAI;
  private chatSession: any;

  constructor() {
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  }

  async initializeChat(history: any[] = []) {
    this.chatSession = this.ai.chats.create({
      model: 'gemini-3-flash-preview',
      config: {
        systemInstruction: SYSTEM_PROMPT,
        temperature: 0.7,
      },
      history: history
    });
  }

  async sendMessage(message: string, file?: FileData, onUpdate?: (text: string) => void, history: any[] = []) {
    if (!this.chatSession) {
      await this.initializeChat(history);
    }

    let parts: any[] = [];
    
    if (file) {
      if (file.isImageOrPdf) {
        const base64Data = file.data.includes('base64,') ? file.data.split('base64,')[1] : file.data;
        parts.push({
          inlineData: {
            data: base64Data,
            mimeType: file.type
          }
        });
      } else {
        parts.push({ text: `CONTEXTUAL DOCUMENT CONTENT:\n${file.data}\n\n` });
      }
    }

    parts.push({ text: message });

    try {
      const response = await this.chatSession.sendMessageStream({ message: parts });
      let fullText = "";
      for await (const chunk of response) {
        const c = chunk as GenerateContentResponse;
        const chunkText = c.text;
        if (chunkText) {
          fullText += chunkText;
          if (onUpdate) onUpdate(fullText);
        }
      }
      return fullText;
    } catch (error) {
      console.error("Gemini Error:", error);
      this.chatSession = null;
      throw error;
    }
  }

  async generateSpeech(text: string): Promise<Uint8Array> {
    const response = await this.ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: `Read this academic insight clearly and professionally: ${text.substring(0, 1000)}` }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) throw new Error("No audio data returned");
    
    return this.decode(base64Audio);
  }

  public decode(base64: string): Uint8Array {
    const binaryString = atob(base64);
    const len = binaryString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return bytes;
  }

  public async decodeAudioData(
    data: Uint8Array,
    ctx: AudioContext,
    sampleRate: number = 24000,
    numChannels: number = 1,
  ): Promise<AudioBuffer> {
    const dataInt16 = new Int16Array(data.buffer);
    const frameCount = dataInt16.length / numChannels;
    const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

    for (let channel = 0; channel < numChannels; channel++) {
      const channelData = buffer.getChannelData(channel);
      for (let i = 0; i < frameCount; i++) {
        channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
      }
    }
    return buffer;
  }
}

export const gemini = new GeminiService();
