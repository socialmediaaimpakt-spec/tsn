import FormData from "form-data";
import fetch from "node-fetch";

const PHOTOROOM_API_URL = "https://sdk.photoroom.com/v1/segment";

export interface PhotoroomOptions {
  format?: "png" | "jpg" | "webp";
  channels?: "rgba" | "alpha";
  bgColor?: string;
  size?: "preview" | "medium" | "full" | "hd";
}

export async function removeBackground(
  imageBuffer: Buffer,
  options: PhotoroomOptions = {}
): Promise<Buffer> {
  const apiKey = process.env.PHOTOROOM_API_KEY;
  
  if (!apiKey) {
    throw new Error("PHOTOROOM_API_KEY is not set in environment variables");
  }

  const formData = new FormData();
  formData.append("image_file", imageBuffer, {
    filename: "image.jpg",
    contentType: "image/jpeg",
  });

  // Add optional parameters
  if (options.format) {
    formData.append("format", options.format);
  }
  if (options.channels) {
    formData.append("channels", options.channels);
  }
  if (options.bgColor) {
    formData.append("bg_color", options.bgColor);
  }
  if (options.size) {
    formData.append("size", options.size);
  }

  try {
    const response = await fetch(PHOTOROOM_API_URL, {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        ...formData.getHeaders(),
      },
      body: formData as any,
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(
        `Photoroom API error (${response.status}): ${errorText}`
      );
    }

    const buffer = await response.buffer();
    return buffer;
  } catch (error) {
    console.error("Background removal failed:", error);
    throw error;
  }
}
