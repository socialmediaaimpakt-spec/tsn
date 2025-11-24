import fetch from "node-fetch";
import FormData from "form-data";

const REMOVEBG_API_URL = "https://api.remove.bg/v1.0/removebg";

export interface RemoveBgOptions {
  size?: "preview" | "small" | "regular" | "medium" | "hd" | "full" | "auto";
  format?: "auto" | "png" | "jpg" | "zip";
  channels?: "rgba" | "alpha";
  bgColor?: string;
}

export async function removeBackground(
  imageBuffer: Buffer,
  options: RemoveBgOptions = {}
): Promise<Buffer> {
  const apiKey = process.env.REMOVEBG_API_KEY;
  
  if (!apiKey) {
    throw new Error("REMOVEBG_API_KEY is not set in environment variables");
  }

  const formData = new FormData();
  formData.append("image_file", imageBuffer, {
    filename: "image.jpg",
    contentType: "image/jpeg",
  });

  // Add optional parameters
  formData.append("size", options.size || "full");
  
  if (options.format) {
    formData.append("format", options.format);
  }
  if (options.channels) {
    formData.append("channels", options.channels);
  }
  if (options.bgColor) {
    formData.append("bg_color", options.bgColor);
  }

  try {
    const response = await fetch(REMOVEBG_API_URL, {
      method: "POST",
      headers: {
        "X-Api-Key": apiKey,
        ...formData.getHeaders(),
      },
      body: formData as any,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Remove.bg API error (${response.status}): ${errorText}`
      );
    }

    const buffer = await response.buffer();
    return buffer;
  } catch (error) {
    console.error("Background removal failed:", error);
    throw error;
  }
}
