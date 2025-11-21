
import { GoogleGenAI } from "@google/genai";

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  throw new Error("API_KEY environment variable not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

/**
 * Analyzes an image frame and returns the corresponding Colombian Sign Language (LSC) gloss.
 * @param base64Image The base64 encoded image data.
 * @returns A promise that resolves to the recognized gloss as a string.
 */
export const getGlossFromImage = async (base64Image: string): Promise<string> => {
  const model = 'gemini-2.5-flash';
  
  const imagePart = {
    inlineData: {
      mimeType: 'image/jpeg',
      data: base64Image,
    },
  };

  const textPart = {
      text: "Eres un experto en Lengua de Señas Colombiana (LSC). Analiza el gesto en esta imagen e identifica la glosa correspondiente (la palabra en español). Responde únicamente con la palabra que representa la seña. Si no puedes identificar una seña de forma clara, responde con '[No se reconoce]'. No añadas ninguna explicación adicional."
  };

  try {
    const response = await ai.models.generateContent({
        model: model,
        contents: { parts: [imagePart, textPart] },
    });
    
    return response.text.trim();
  } catch (error) {
    console.error("Error calling Gemini API for gloss recognition:", error);
    throw new Error("Failed to get gloss from image.");
  }
};

/**
 * Takes a sequence of LSC glosses and constructs a grammatically correct Spanish sentence.
 * @param glosses An array of LSC glosses in the order they were signed.
 * @returns A promise that resolves to the final constructed sentence.
 */
export const getSentenceFromGlosses = async (glosses: string[]): Promise<string> => {
    const model = 'gemini-2.5-flash';
    const glossSequence = glosses.join(' ');

    const prompt = `A partir de la siguiente secuencia de glosas de la Lengua de Señas Colombiana (LSC): "${glossSequence}", construye una frase gramaticalmente correcta y lógica en español, como la entendería una persona oyente. La frase final debe ser natural y fluida. Responde únicamente con la frase construida.`;

    try {
        const response = await ai.models.generateContent({
            model: model,
            contents: prompt,
        });

        let sentence = response.text.trim();
        // Remove potential quotes around the sentence
        if (sentence.startsWith('"') && sentence.endsWith('"')) {
            sentence = sentence.substring(1, sentence.length - 1);
        }
        return sentence;
    } catch (error) {
        console.error("Error calling Gemini API for sentence construction:", error);
        throw new Error("Failed to construct sentence from glosses.");
    }
};
